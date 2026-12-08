// Lambda Core kernel: pure, deterministic, dependency-free (SPEC §5.1).
export { classifyCommand, isCommitCommand, isCommitOnly, isTestFile, commandKey, segments } from './classify.mjs';
export { fingerprint, normaliseOutput, parseTestSummary, hashContent } from './fingerprint.mjs';
export { parseReport, detectCompletionClaim } from './report.mjs';
export { initialState, ingest, fold } from './state.mjs';
export { conditions, primaryLabel, isStale, isResolved, PRECEDENCE } from './conditions.mjs';
export { gate, explain, REPAIRS } from './gate.mjs';
export { brief, toolNote, DIGEST } from './brief.mjs';
export { DEFAULT_PARAMS, PROVENANCE, LEVELS, mergeParams } from './params.mjs';

export const KERNEL_VERSION = '0.3.0';
