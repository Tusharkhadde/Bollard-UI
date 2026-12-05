// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import type { FindingId, PolicyFinding } from "./policy"

/** Presentation states only. Never invent a pass without confirmed findings. */
export type UiValidationState = "idle" | "checking" | "passed" | "warning" | "failed"

/** Every FindingId the audit can emit — the score ring counts clear slots against this set. */
export const NIST_CHECK_SLOTS: readonly FindingId[] = [
  "composition",
  "expiry",
  "min-length",
  "max-length",
  "max-below-min",
  "paste",
  "breach",
  "questions",
  "hints",
  "rate-limit",
] as const

export const NIST_CHECK_TOTAL = NIST_CHECK_SLOTS.length

/**
 * Maps existing audit results to UI chrome.
 * `passed` is returned only when findings is empty (existing logic confirmed).
 */
export function mapValidationToUiState(input: {
  findings: ReadonlyArray<Pick<PolicyFinding, "level">>
  pending?: boolean
}): UiValidationState {
  if (input.pending) return "checking"
  const findings = input.findings ?? []
  if (findings.some((finding) => finding.level === "shall")) return "failed"
  if (findings.some((finding) => finding.level === "should")) return "warning"
  if (findings.length === 0) return "passed"
  return "idle"
}

/** Clear NIST check slots derived only from existing findings — not a password-strength score. */
export function nistClearScore(findings: ReadonlyArray<Pick<PolicyFinding, "id">>) {
  const open = new Set(findings.map((finding) => finding.id))
  const clear = NIST_CHECK_SLOTS.filter((id) => !open.has(id)).length
  return {
    clear,
    total: NIST_CHECK_TOTAL,
    ratio: clear / NIST_CHECK_TOTAL,
  }
}

export function checklistFromFindings(findings: ReadonlyArray<PolicyFinding>) {
  const byId = new Map(findings.map((finding) => [finding.id, finding]))
  return NIST_CHECK_SLOTS.map((id) => {
    const finding = byId.get(id)
    return {
      id,
      met: !finding,
      level: finding?.level,
      finding,
    }
  })
}
