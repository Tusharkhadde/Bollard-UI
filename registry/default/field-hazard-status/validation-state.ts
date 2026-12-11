// Bollard UI — field-hazard-status · MIT licence · https://bollard-ui.vercel.app/components/field-hazard-status

/**
 * Presentation states for security / validation field chrome.
 * Never invent `passed` — only return it when the caller has confirmed clear.
 */
export type FieldValidationState = "idle" | "checking" | "passed" | "warning" | "failed"

/** Maps advisory / hard findings to chrome. `passed` only when explicitly confirmed. */
export function mapFieldState(input: {
  pending?: boolean
  failed?: boolean
  warning?: boolean
  /** Set only when validation has positively cleared (e.g. empty audit, confirmed fix). */
  passed?: boolean
}): FieldValidationState {
  if (input.pending) return "checking"
  if (input.failed) return "failed"
  if (input.warning) return "warning"
  if (input.passed) return "passed"
  return "idle"
}
