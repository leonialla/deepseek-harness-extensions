/** Candidate REA tools for a new sample; callers enable only the subset the task needs. */

/**
 * Upstream tool names covering sample intake: open the artifact, identify it, then read
 * strings, procedures and cross references.
 *
 * The tool description lists these candidates without requiring the whole set or a new intake on every turn.
 * `tests/starting-tools.spec.ts` keeps the description and
 * this list together; `tests/rea.e2e.ts` enables the set against a live REA process, which fails on an unknown name.
 */
export const REA_STARTING_TOOLS = [
  'open_binary',
  'binary_overview',
  'inspect_artifact',
  'inspect_binary_layout',
  'list_strings',
  'search_strings',
  'procedure_pseudo_code',
  'xrefs',
  'search_procedures',
  'trace_feature',
] as const

/** Model-facing discovery and state contract without a mandatory first-call workflow. */
export const REA_TOOLS_DESCRIPTION = `Enable or discover REA tools needed for the current sample-analysis question. One call with names enables those tools for the rest of the conversation, and they are then callable directly. Starting candidates: ${REA_STARTING_TOOLS.join(', ')}. Enable only the subset needed; use query for additional capabilities. For backend analysis, open the sample first unless it is already loaded; reuse the loaded sample and existing evidence. A missing engine fails the call that needs it, not this one. reset closes this conversation's REA process and discards the open sample. Record findings in a case ledger only when project writes are requested and permitted.`
