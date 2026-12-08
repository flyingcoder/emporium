// Conservative shell analysis (SPEC §4.1.1). Deterministic, dependency-free.
//
// This is NOT a shell interpreter. It tokenizes a POSIX/bash command string well enough to answer
// three questions conservatively:
//   1. Which simple commands could execute, and with which (static) arguments?
//   2. Does the host-reported exit status of the whole command line establish the exit status of a
//      given simple command ("attributable")?
//   3. Is anything about what executes uncertain (dynamic command names, eval, control flow …)?
//
// Anything it cannot establish is reported in `reasons`; callers must then refuse to treat the
// command as evidence. Known limits are listed in SPEC §4.1.1 (aliases, functions defined earlier in
// the shell session, scripts' contents, `find -exec`, `make` recipes, PowerShell syntax).

const OPS = ['&&', '||', ';;', '|&', '|', ';', '&', '(', ')', '\n'];
const REDIR = /^(\d*)(>>|>\||>&|>|<<<|<<-|<<|<>|<&|<|&>>|&>)/;
const RESERVED_PREFIX = new Set(['if', 'then', 'elif', 'else', 'do', 'while', 'until', '!', 'time']);
const RESERVED_SKIP = new Set(['fi', 'done', 'esac', '}']);

/** Reasons that make the whole analysis uncertain: the command may not run what it appears to. */
export const UNCERTAIN = new Set([
  'unbalanced-quote', 'unbalanced-paren', 'parse-error', 'dynamic-command', 'eval', 'control-flow',
  'case', 'function-definition', 'heredoc-script', 'stdin-script', 'dynamic-script', 'xargs', 'env-split',
  'too-deep', 'unknown-wrapper-syntax',
]);

/* ------------------------------------------------------------------------------------------------ */
/* Tokenizer                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

function scanBalanced(s, i, open, close) {
  // s[i] is just after the opening delimiter. Returns index just after the matching close, or -1.
  let depth = 1;
  let q = null;
  for (; i < s.length; i++) {
    const c = s[i];
    if (q === "'") {
      if (c === "'") q = null;
      continue;
    }
    if (c === '\\') {
      i++;
      continue;
    }
    if (q === '"') {
      if (c === '"') q = null;
      continue;
    }
    if (c === "'" || c === '"') q = c;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) return i + 1;
  }
  return -1;
}

function scanBacktick(s, i) {
  for (; i < s.length; i++) {
    if (s[i] === '\\') i++;
    else if (s[i] === '`') return i + 1;
  }
  return -1;
}

/**
 * Tokenize. Returns { tokens, reasons, nested } where tokens are
 *   { k: 'word', v, dyn, quoted } | { k: 'op', v } | { k: 'redir', v, fd }
 * and nested = [{ text, kind }] are command-substitution / process-substitution bodies.
 */
export function tokenize(src) {
  const s = String(src ?? '');
  const tokens = [];
  const reasons = new Set();
  const nested = [];
  const heredocs = []; // pending { delim, strip, quoted, token }
  let w = null; // current word { v, dyn, quoted }
  const start = () => (w ||= { k: 'word', v: '', dyn: false, quoted: false });
  const end = () => {
    if (w) tokens.push(w);
    w = null;
  };

  const subst = (i, kind) => {
    // s[i] === '$' and s[i+1] === '(' (or '<(' / '>('): returns new index.
    const open = i + 2;
    if (kind === 'cmd' && s[open] === '(') {
      // $(( arithmetic ))
      const j = scanBalanced(s, open + 1, '(', ')');
      if (j < 0) {
        reasons.add('unbalanced-paren');
        return s.length;
      }
      return s[j] === ')' ? j + 1 : j;
    }
    const j = scanBalanced(s, open, '(', ')');
    if (j < 0) {
      reasons.add('unbalanced-paren');
      return s.length;
    }
    nested.push({ text: s.slice(open, j - 1), kind: kind === 'proc' ? 'process-substitution' : 'command-substitution' });
    return j;
  };

  let i = 0;
  while (i < s.length) {
    const c = s[i];

    // Newline: separator, then consume any pending heredoc bodies.
    if (c === '\n') {
      end();
      tokens.push({ k: 'op', v: '\n' });
      i++;
      while (heredocs.length) {
        const h = heredocs.shift();
        const lines = [];
        let found = false;
        while (i < s.length) {
          const nl = s.indexOf('\n', i);
          const line = s.slice(i, nl < 0 ? s.length : nl);
          i = nl < 0 ? s.length : nl + 1;
          if ((h.strip ? line.replace(/^\t+/, '') : line) === h.delim) {
            found = true;
            break;
          }
          lines.push(line);
        }
        if (!found) reasons.add('parse-error');
        h.token.body = lines.join('\n');
        h.token.bodyDynamic = !h.quoted && /[$`]/.test(h.token.body);
      }
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r') {
      end();
      i++;
      continue;
    }
    if (c === '#' && !w) {
      while (i < s.length && s[i] !== '\n') i++;
      continue;
    }
    if (c === '\\') {
      if (s[i + 1] === '\n') {
        i += 2; // line continuation
        continue;
      }
      start();
      w.quoted = true;
      if (i + 1 < s.length) w.v += s[i + 1];
      i += 2;
      continue;
    }
    if (c === "'") {
      const j = s.indexOf("'", i + 1);
      start();
      w.quoted = true;
      if (j < 0) {
        reasons.add('unbalanced-quote');
        w.v += s.slice(i + 1);
        i = s.length;
      } else {
        w.v += s.slice(i + 1, j);
        i = j + 1;
      }
      continue;
    }
    if (c === '"') {
      start();
      w.quoted = true;
      i++;
      let closed = false;
      while (i < s.length) {
        const d = s[i];
        if (d === '"') {
          closed = true;
          i++;
          break;
        }
        if (d === '\\' && '$`"\\\n'.includes(s[i + 1] ?? '')) {
          if (s[i + 1] !== '\n') w.v += s[i + 1];
          i += 2;
          continue;
        }
        if (d === '$' && s[i + 1] === '(') {
          w.dyn = true;
          i = subst(i, 'cmd');
          continue;
        }
        if (d === '`') {
          const j = scanBacktick(s, i + 1);
          w.dyn = true;
          if (j < 0) {
            reasons.add('unbalanced-quote');
            i = s.length;
          } else {
            nested.push({ text: s.slice(i + 1, j - 1), kind: 'command-substitution' });
            i = j;
          }
          continue;
        }
        if (d === '$' && /[A-Za-z_{0-9@*#?$!-]/.test(s[i + 1] ?? '')) w.dyn = true;
        w.v += d;
        i++;
      }
      if (!closed) reasons.add('unbalanced-quote');
      continue;
    }
    if (c === '$') {
      if (s[i + 1] === '(') {
        start();
        w.dyn = true;
        i = subst(i, 'cmd');
        continue;
      }
      if (s[i + 1] === "'") {
        // ANSI-C quoting $'...': backslash escapes (including \') are honoured.
        start();
        w.quoted = true;
        let j = i + 2;
        let closed = false;
        while (j < s.length) {
          if (s[j] === '\\') {
            w.v += s[j + 1] ?? '';
            j += 2;
            continue;
          }
          if (s[j] === "'") {
            closed = true;
            break;
          }
          w.v += s[j++];
        }
        if (!closed) reasons.add('unbalanced-quote');
        i = closed ? j + 1 : s.length;
        continue;
      }
      if (/[A-Za-z_{0-9@*#?$!-]/.test(s[i + 1] ?? '')) {
        start();
        w.dyn = true;
        w.v += c;
        i++;
        continue;
      }
    }
    if (c === '`') {
      const j = scanBacktick(s, i + 1);
      start();
      w.dyn = true;
      if (j < 0) {
        reasons.add('unbalanced-quote');
        i = s.length;
      } else {
        nested.push({ text: s.slice(i + 1, j - 1), kind: 'command-substitution' });
        i = j;
      }
      continue;
    }
    if ((c === '<' || c === '>') && s[i + 1] === '(') {
      start();
      w.dyn = true;
      i = subst(i, 'proc');
      continue;
    }
    // Redirections (optionally with a leading fd number in the current word).
    if (c === '<' || c === '>' || (c === '&' && s[i + 1] === '>')) {
      let fd = '';
      if (w && !w.quoted && !w.dyn && /^\d+$/.test(w.v)) {
        fd = w.v;
        w = null;
      } else end();
      const m = s.slice(i).match(REDIR);
      const op = m[2];
      const tok = { k: 'redir', v: op, fd };
      tokens.push(tok);
      i += op.length;
      if (op === '<<' || op === '<<-') {
        // Heredoc delimiter: next word (quoted delimiter => body is literal).
        while (s[i] === ' ' || s[i] === '\t') i++;
        let j = i;
        while (j < s.length && !/[\s;&|<>()]/.test(s[j])) j++;
        const rawDelim = s.slice(i, j);
        const quoted = /['"\\]/.test(rawDelim);
        heredocs.push({ delim: rawDelim.replace(/['"\\]/g, ''), strip: op === '<<-', quoted, token: tok });
        tok.target = rawDelim;
        i = j;
      }
      continue;
    }
    const op = OPS.find((o) => s.startsWith(o, i));
    if (op) {
      end();
      tokens.push({ k: 'op', v: op });
      i += op.length;
      continue;
    }
    start();
    w.v += c;
    i++;
  }
  end();
  if (heredocs.length) reasons.add('parse-error');
  return { tokens, reasons, nested };
}

/* ------------------------------------------------------------------------------------------------ */
/* Parser: list / and-or / pipeline / command                                                        */
/* ------------------------------------------------------------------------------------------------ */

function parseTokens(tokens, reasons) {
  let p = 0;
  const peek = () => tokens[p];
  const isOp = (t, ...vs) => t && t.k === 'op' && vs.includes(t.v);

  function parseList(stop) {
    const items = []; // { andor, sep }
    while (p < tokens.length) {
      while (isOp(peek(), '\n', ';')) p++;
      if (p >= tokens.length) break;
      if (stop && isOp(peek(), ')')) break;
      if (isOp(peek(), ')')) {
        reasons.add('unbalanced-paren');
        p++;
        continue;
      }
      const andor = parseAndOr(stop);
      if (!andor) break;
      let sep = null;
      if (isOp(peek(), ';', '&', '\n', ';;')) {
        sep = peek().v;
        if (sep === ';;') reasons.add('case');
        p++;
      }
      items.push({ andor, sep });
    }
    return { type: 'list', items };
  }

  function parseAndOr(stop) {
    const pipes = [parsePipeline(stop)];
    const ops = [];
    while (isOp(peek(), '&&', '||')) {
      ops.push(peek().v);
      p++;
      while (isOp(peek(), '\n')) p++;
      pipes.push(parsePipeline(stop));
    }
    return { type: 'andor', pipes, ops };
  }

  function parsePipeline(stop) {
    let negated = false;
    const cmds = [];
    for (;;) {
      const t = peek();
      if (t && t.k === 'word' && !t.quoted && t.v === '!' && cmds.length === 0) {
        negated = true;
        p++;
        continue;
      }
      cmds.push(parseCommand(stop));
      if (isOp(peek(), '|', '|&')) {
        p++;
        while (isOp(peek(), '\n')) p++;
        continue;
      }
      break;
    }
    return { type: 'pipeline', cmds, negated };
  }

  function parseCommand(stop) {
    const t = peek();
    if (isOp(t, '(')) {
      p++;
      const body = parseList(true);
      if (isOp(peek(), ')')) p++;
      else reasons.add('unbalanced-paren');
      const redirs = [];
      while (peek() && peek().k === 'redir') {
        const r = peek();
        p++;
        if (peek() && peek().k === 'word' && r.v !== '<<' && r.v !== '<<-') r.target = tokens[p++].v;
        redirs.push(r);
      }
      return { type: 'subshell', body, redirs };
    }
    if (t && t.k === 'word' && !t.quoted && t.v === '{') {
      p++;
      const body = parseGroupBody();
      return { type: 'group', body, redirs: [] };
    }
    const simple = parseSimple(stop);
    // name() compound-command  — a function definition; its body runs only when called.
    if (simple.words.length === 1 && isOp(peek(), '(') && isOp(tokens[p + 1], ')')) {
      p += 2;
      while (isOp(peek(), '\n')) p++;
      return { type: 'funcdef', name: simple.words[0].v, body: parseCommand(stop) };
    }
    return simple;
  }

  function parseGroupBody() {
    // Parse until a word '}' at command position.
    const items = [];
    while (p < tokens.length) {
      while (isOp(peek(), '\n', ';')) p++;
      const t = peek();
      if (!t) break;
      if (t.k === 'word' && !t.quoted && t.v === '}') {
        p++;
        return { type: 'list', items };
      }
      const andor = parseAndOr(true);
      let sep = null;
      if (isOp(peek(), ';', '&', '\n')) {
        sep = peek().v;
        p++;
      }
      items.push({ andor, sep });
      if (isOp(peek(), ')')) break;
    }
    reasons.add('parse-error');
    return { type: 'list', items };
  }

  function parseSimple() {
    const words = [];
    const redirs = [];
    while (p < tokens.length) {
      const t = peek();
      if (t.k === 'op') break;
      if (t.k === 'redir') {
        p++;
        if (t.v !== '<<' && t.v !== '<<-') {
          const target = peek();
          if (target && target.k === 'word') {
            t.target = target.v;
            t.targetDyn = target.dyn;
            p++;
          } else reasons.add('parse-error');
        }
        redirs.push(t);
        continue;
      }
      // `}` closes a group only at command position; inside a command it is a plain word.
      if (t.k === 'word' && !t.quoted && t.v === '}' && words.length === 0) break;
      words.push(t);
      p++;
    }
    return { type: 'simple', words, redirs };
  }

  const ast = parseList(false);
  if (p < tokens.length) reasons.add('parse-error');
  return ast;
}

/* ------------------------------------------------------------------------------------------------ */
/* Wrapper unwrapping                                                                                */
/* ------------------------------------------------------------------------------------------------ */

const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);

/** Basename for executables given by absolute path or from a package-manager bin directory. */
export function exeName(v) {
  const s = String(v || '');
  if (!s.includes('/')) return s;
  if (s.startsWith('/') || s.startsWith('~/') || /(^|\/)(node_modules\/\.bin|vendor\/bin|\.venv\/bin|venv\/bin)\//.test(s)) {
    return s.split('/').pop();
  }
  return s;
}

const isAssign = (w) => !w.quoted && /^[A-Za-z_][A-Za-z0-9_]*(\[[^\]]*\])?\+?=/.test(w.v);

/**
 * Strip env assignments and execution wrappers. Returns
 *   { argv: words[], wrappers: string[], script?: { text, dyn, via }, reasons: Set }
 */
function unwrap(words) {
  const reasons = new Set();
  const wrappers = [];
  let a = words.slice();
  while (a.length && isAssign(a[0])) a.shift();
  for (let guard = 0; guard < 16 && a.length; guard++) {
    const name = exeName(a[0].v);
    if (a[0].dyn) break;
    if (name === 'env') {
      wrappers.push('env');
      let i = 1;
      for (; i < a.length; i++) {
        const v = a[i].v;
        if (v === '--') {
          i++;
          break;
        }
        if (v === '-S' || v === '--split-string' || v.startsWith('-S') || v.startsWith('--split-string=')) {
          reasons.add('env-split');
          const str = v === '-S' || v === '--split-string' ? a[++i]?.v ?? '' : v.replace(/^(-S|--split-string=)/, '');
          a = [...str.split(/\s+/).filter(Boolean).map((x) => ({ k: 'word', v: x, dyn: false, quoted: true })), ...a.slice(i + 1)];
          i = 0;
          break;
        }
        if (v === '-u' || v === '-C' || v === '--unset' || v === '--chdir') {
          i++;
          continue;
        }
        if (v.startsWith('-')) continue;
        if (isAssign(a[i])) continue;
        break;
      }
      a = a.slice(i);
      continue;
    }
    if (name === 'command' || name === 'builtin') {
      if (a[1] && /^-[a-zA-Z]*[vV]/.test(a[1].v)) return { argv: a, wrappers, reasons, query: true };
      wrappers.push(name);
      let i = 1;
      while (a[i] && /^-[p]+$/.test(a[i].v)) i++;
      if (a[i] && a[i].v === '--') i++;
      a = a.slice(i);
      continue;
    }
    if (name === 'exec') {
      wrappers.push('exec');
      let i = 1;
      while (a[i] && a[i].v.startsWith('-')) i += a[i].v === '-a' ? 2 : 1;
      a = a.slice(i);
      continue;
    }
    if (name === 'time' || name === 'nohup') {
      wrappers.push(name);
      let i = 1;
      while (a[i] && /^-[pv]+$/.test(a[i].v)) i++;
      if (a[i] && a[i].v === '--') i++;
      a = a.slice(i);
      continue;
    }
    if (name === 'nice') {
      wrappers.push('nice');
      let i = 1;
      while (a[i] && a[i].v.startsWith('-')) {
        i += a[i].v === '-n' ? 2 : 1;
      }
      a = a.slice(i);
      continue;
    }
    if (name === 'timeout' || name === 'gtimeout') {
      wrappers.push('timeout');
      let i = 1;
      while (a[i] && a[i].v.startsWith('-') && a[i].v !== '--') i += a[i].v === '-s' || a[i].v === '-k' ? 2 : 1;
      if (a[i] && a[i].v === '--') i++;
      i++; // duration
      a = a.slice(i);
      continue;
    }
    if (name === 'stdbuf') {
      wrappers.push('stdbuf');
      let i = 1;
      while (a[i] && a[i].v.startsWith('-')) i += /^-[ioe]$/.test(a[i].v) ? 2 : 1;
      a = a.slice(i);
      continue;
    }
    if (name === 'sudo' || name === 'doas') {
      wrappers.push(name);
      let i = 1;
      while (a[i] && a[i].v.startsWith('-') && a[i].v !== '--') i += /^-[ugCDhprtUc]$/.test(a[i].v) ? 2 : 1;
      if (a[i] && a[i].v === '--') i++;
      while (a[i] && isAssign(a[i])) i++;
      a = a.slice(i);
      continue;
    }
    if (name === 'xargs') {
      wrappers.push('xargs');
      reasons.add('xargs');
      let i = 1;
      while (a[i] && a[i].v.startsWith('-') && a[i].v !== '--') i += /^-[IinPLdEsaR]$/.test(a[i].v) ? 2 : 1;
      if (a[i] && a[i].v === '--') i++;
      a = a.slice(i);
      continue;
    }
    if (SHELLS.has(name)) {
      // sh -c 'script' [name args…]  — the script is analysed recursively.
      let i = 1;
      let c = -1;
      for (; i < a.length; i++) {
        const v = a[i].v;
        if (v === '-c' || (/^-[a-zA-Z]+$/.test(v) && v.includes('c'))) {
          c = i + 1;
          break;
        }
        if (v === '-o' || v === '+o' || v === '-O' || v === '+O') {
          i++;
          continue;
        }
        if (/^[-+][a-zA-Z]+$/.test(v) || v === '--' || v.startsWith('--')) continue;
        break;
      }
      if (c > 0) {
        const sw = a[c];
        if (!sw) {
          reasons.add('parse-error');
          return { argv: a, wrappers, reasons };
        }
        return { argv: a, wrappers, reasons, script: { text: sw.v, dyn: sw.dyn, via: name } };
      }
      if (i >= a.length || a[i].v === '-s') return { argv: a, wrappers, reasons, stdinShell: true };
      return { argv: a, wrappers, reasons };
    }
    if (name === 'eval') {
      return { argv: a, wrappers, reasons, script: { text: a.slice(1).map((w) => w.v).join(' '), dyn: a.slice(1).some((w) => w.dyn), via: 'eval' } };
    }
    break;
  }
  return { argv: a, wrappers, reasons };
}

/* ------------------------------------------------------------------------------------------------ */
/* Analysis                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

const MAX_DEPTH = 4;

/**
 * Analyse a command line. Returns:
 * {
 *   commands: [{ argv: string[], exe, text, attributable, piped, pipedTo: string[], background,
 *                negated, context, depth, dynamicArgs, redirs, wrappers, reasons: string[] }],
 *   reasons: string[],       // global reasons (see UNCERTAIN)
 *   certain: boolean,        // false if any reason in UNCERTAIN applies
 *   pipefail, errexit
 * }
 * `attributable` = an overall exit status of 0 implies this command ran and exited 0.
 */
export function analyzeShell(src, depth = 0) {
  const out = { commands: [], reasons: new Set(), pipefail: false, errexit: false };
  if (depth > MAX_DEPTH) {
    out.reasons.add('too-deep');
    return finish(out);
  }
  const { tokens, reasons, nested } = tokenize(src);
  reasons.forEach((r) => out.reasons.add(r));
  const ast = parseTokens(tokens, out.reasons);
  walkList(ast, { attr: true, context: depth ? 'nested' : 'top', depth, top: true }, out);
  for (const n of nested) {
    out.reasons.add(n.kind);
    mergeNested(out, analyzeShell(n.text, depth + 1), n.kind, false);
  }
  return finish(out);
}

function finish(out) {
  const reasons = [...out.reasons];
  return {
    commands: out.commands,
    reasons,
    certain: !reasons.some((r) => UNCERTAIN.has(r)),
    pipefail: out.pipefail,
    errexit: out.errexit,
  };
}

function mergeNested(out, inner, context, attr) {
  inner.reasons.forEach((r) => out.reasons.add(r));
  const tag = (out.nestSeq = (out.nestSeq || 0) + 1);
  for (const c of inner.commands) {
    out.commands.push({ ...c, context: c.context === 'nested' ? context : c.context, attributable: attr && c.attributable, pipe: `${tag}:${c.pipe}` });
  }
}

function walkList(list, ctx, out) {
  const n = list.items.length;
  list.items.forEach((it, idx) => {
    const last = idx === n - 1;
    const background = it.sep === '&';
    // Only the final item's status is the list's status, unless errexit aborts on earlier failures.
    // Under errexit an earlier item aborts the script on failure, but only a lone pipeline is
    // guaranteed to have run: commands before a final &&/|| are exempt from errexit.
    const attr = ctx.attr && !background && (last || (out.errexit && it.andor.pipes.length === 1));
    walkAndOr(it.andor, { ...ctx, attr, background: ctx.background || background }, out);
  });
}

function walkAndOr(ao, ctx, out) {
  const lastOr = ao.ops.lastIndexOf('||');
  ao.pipes.forEach((pl, idx) => {
    // After the last `||`, an overall 0 means each remaining pipeline ran and succeeded.
    const attr = ctx.attr && idx > lastOr;
    walkPipeline(pl, { ...ctx, attr }, out);
  });
}

function walkPipeline(pl, ctx, out) {
  const n = pl.cmds.length;
  const pipe = (out.pipeSeq = (out.pipeSeq || 0) + 1);
  pl.cmds.forEach((cmd, idx) => {
    const lastInPipe = idx === n - 1;
    const attr = ctx.attr && !pl.negated && (lastInPipe || out.pipefail);
    const piped = !lastInPipe;
    const pipedTo = piped ? pl.cmds.slice(idx + 1).map(headWord) : [];
    walkCommand(cmd, { ...ctx, attr, piped, pipedTo, negated: pl.negated, pipe, pipeIndex: idx }, out);
  });
}

function headWord(cmd) {
  if (cmd.type !== 'simple') return `(${cmd.type})`;
  const u = unwrap(cmd.words);
  return u.argv[0] ? exeName(u.argv[0].v) : '';
}

/** Parse `set` arguments: -e, -o pipefail, -euo pipefail, +e, +o pipefail. */
export function setOptions(args) {
  const r = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const m = a.match(/^([-+])([a-zA-Z]+)$/);
    if (!m) continue;
    const on = m[1] === '-';
    for (const ch of m[2]) {
      if (ch === 'e') r.errexit = on;
      if (ch === 'o') {
        const name = args[++i];
        if (name === 'pipefail') r.pipefail = on;
        if (name === 'errexit') r.errexit = on;
      }
    }
  }
  return r;
}

function walkCommand(cmd, ctx, out) {
  if (cmd.type === 'funcdef') {
    out.reasons.add('function-definition');
    walkCommand(cmd.body, { ...ctx, attr: false, context: 'function' }, out);
    return;
  }
  if (cmd.type === 'subshell' || cmd.type === 'group') {
    // pipefail/errexit set inside a subshell do not leak out; approximate by saving and restoring.
    const saved = { pipefail: out.pipefail, errexit: out.errexit };
    walkList(cmd.body, { ...ctx, context: ctx.context === 'top' ? cmd.type : ctx.context, top: false }, out);
    if (cmd.type === 'subshell') Object.assign(out, saved);
    return;
  }
  let words = cmd.words;
  if (!words.length) return;
  // Reserved words: strip known prefixes, flag control flow (we cannot know which branch ran).
  let control = false;
  while (words.length && !words[0].quoted) {
    const v = words[0].v;
    if (RESERVED_SKIP.has(v)) {
      words = words.slice(1);
      control = true;
      continue;
    }
    if (RESERVED_PREFIX.has(v) && v !== 'time') {
      words = words.slice(1);
      control = true;
      continue;
    }
    if (v === 'for' || v === 'select') {
      out.reasons.add('control-flow');
      return; // the loop header itself executes nothing
    }
    if (v === 'case') {
      out.reasons.add('case');
      return;
    }
    if (v === 'function' || (words[1] && words[1].v === '()') || /^[A-Za-z_][\w-]*\(\)$/.test(v)) {
      out.reasons.add('function-definition');
      return;
    }
    if (v === '[[' || v === '((' ) break;
    break;
  }
  if (control) out.reasons.add('control-flow');
  if (!words.length) return;
  const attrBase = ctx.attr && !control;

  const u = unwrap(words);
  u.reasons.forEach((r) => out.reasons.add(r));
  const argv = u.argv;
  if (!argv.length) {
    // Assignment-only command (e.g. `X=1`).
    return;
  }
  const head = argv[0];
  if (head.dyn) out.reasons.add('dynamic-command');
  const exe = exeName(head.v);
  const values = argv.map((w) => w.v);
  values[0] = exe;
  const record = {
    argv: values,
    exe,
    text: values.join(' '),
    attributable: attrBase && !ctx.background,
    piped: !!ctx.piped,
    pipedTo: ctx.pipedTo || [],
    background: !!ctx.background,
    negated: !!ctx.negated,
    context: ctx.context,
    depth: ctx.depth,
    dynamicCommand: !!head.dyn,
    dynamicArgs: argv.slice(1).some((w) => w.dyn),
    redirs: cmd.redirs.map((r) => ({ op: r.v, fd: r.fd, target: r.target ?? null })),
    wrappers: u.wrappers,
    query: !!u.query,
    pipe: ctx.pipe ?? 0,
    pipeIndex: ctx.pipeIndex ?? 0,
  };
  out.commands.push(record);

  // `set -o pipefail` / `set -e` at the top level of this script affect later commands.
  if (exe === 'set' && !ctx.background) {
    const o = setOptions(values.slice(1));
    if (o.pipefail !== undefined) out.pipefail = o.pipefail;
    if (o.errexit !== undefined) out.errexit = o.errexit;
  }

  // Nested scripts: sh -c '…', eval …, heredoc into a shell.
  if (u.script) {
    if (u.script.dyn) out.reasons.add('dynamic-script');
    if (u.script.via === 'eval') out.reasons.add('eval');
    const inner = analyzeShell(u.script.text, ctx.depth + 1);
    mergeNested(out, inner, u.script.via === 'eval' ? 'eval' : 'shell-c', record.attributable);
  } else if (u.stdinShell) {
    // A shell reading its script from stdin: analyse a heredoc body if there is one.
    const hd = cmd.redirs.find((r) => (r.v === '<<' || r.v === '<<-') && typeof r.body === 'string');
    const hs = cmd.redirs.find((r) => r.v === '<<<');
    if (hd || hs) {
      out.reasons.add('heredoc-script');
      if (hd && hd.bodyDynamic) out.reasons.add('dynamic-script');
      const inner = analyzeShell(hd ? hd.body : hs.target ?? '', ctx.depth + 1);
      mergeNested(out, inner, 'heredoc', false);
    } else {
      out.reasons.add('stdin-script');
    }
  }
  // A shell receiving a pipe (`… | sh`) executes unknown text.
  if (ctx.pipedTo && ctx.pipedTo.some((x) => SHELLS.has(x))) out.reasons.add('stdin-script');
}

/** Split into top-level segments, respecting quotes. Kept for API compatibility. */
export function segments(command) {
  return analyzeShell(command).commands.filter((c) => c.depth === 0 || c.context !== 'command-substitution').map((c) => c.text);
}
