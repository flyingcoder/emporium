// Lambda Core kernel: pure, deterministic, dependency-free (SPEC §5.1).
export { analyzeShell, tokenize, setOptions, UNCERTAIN } from './shell.mjs';
export {
  analyzeCommand, classifyCommand, classifySimple, commitOps, isCommitCommand, isCommitOnly, isTestFile,
  isVerificationConfig, commandKey, citationKey, citationMatches, segments, gitSubcommand, exeName, DEFAULT_GATED_GIT, CLASSES,
} from './classify.mjs';
export { fingerprint, normaliseOutput, parseTestSummary, hashContent } from './fingerprint.mjs';
export { extractRefs, normRef, relatedPath } from './refs.mjs';
export {
  assessRun, assessReview, verificationStatus, relateProbe, changeTargets, execOf, outcomeOf, treeId, treeReason,
  REVIEW_REASONS,
} from './evidence.mjs';
export { parseReport, detectCompletionClaim, parseReviewerVerdict, splitItems } from './report.mjs';
export { initialState, ingest, fold } from './state.mjs';
export { conditions, primaryLabel, isStale, isResolved, PRECEDENCE } from './conditions.mjs';
export { gate, explain, REPAIRS, USER_RESOLVABLE } from './gate.mjs';
export { brief, toolNote, DIGEST } from './brief.mjs';
export { DEFAULT_PARAMS, PROVENANCE, LEVELS, VERIFY_CLASSES, mergeParams, normalizeVerification } from './params.mjs';

export const KERNEL_VERSION = '0.3.1-dev';
