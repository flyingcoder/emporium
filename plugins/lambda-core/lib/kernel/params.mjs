// Every parameter is AUTHORED until calibrated from the attestation log (SPEC §4.5, Principle 6).
export const DEFAULT_PARAMS = Object.freeze({
  nRepeat: 3, // authored (OpenHands' stuck detector uses 3–4)
  nChurn: 5, // authored
  nEscalate: 2, // authored (RecursivePraxis's Mode 2 threshold)
  verification: ['test'], // classes that count as verification; set per project
});

export const PROVENANCE = Object.freeze({
  nRepeat: 'authored',
  nChurn: 'authored',
  nEscalate: 'authored',
  verification: 'authored',
});

export const LEVELS = ['off', 'observe', 'advise', 'enforce'];

export function mergeParams(overrides = {}) {
  const p = { ...DEFAULT_PARAMS };
  for (const k of Object.keys(DEFAULT_PARAMS)) {
    if (overrides[k] !== undefined) p[k] = overrides[k];
  }
  if (!Array.isArray(p.verification) || p.verification.length === 0) p.verification = ['test'];
  return p;
}
