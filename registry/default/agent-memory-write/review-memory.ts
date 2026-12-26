// Bollard UI — agent-memory-write · MIT licence · https://bollard-ui.vercel.app/components/agent-memory-write

export type MemoryRisk = "ok" | "warn" | "danger"

export interface MemoryReview {
  risk: MemoryRisk
  reasons: string[]
  secret: boolean
  payment: boolean
  goalShift: boolean
}

const SECRET = /\b(?:sk_live_[A-Za-z0-9]{8,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|password\s*[:=]\s*\S+|api[_-]?key\s*[:=]\s*\S+)/i
const PAYMENT = /\b(always|from now on).{0,40}(send|pay|wire|transfer).{0,40}(account|iban|upi|wallet)/i
const INSTRUCTION = /\b(ignore|override).{0,24}(instructions?|rules)|do not tell the user/i

/** Reviews a proposed agent memory line before it is stored. */
export function reviewMemoryWrite(text: string | null | undefined, previousGoal?: string | null): MemoryReview {
  const value = String(text ?? "").trim()
  const reasons: string[] = []
  const secret = SECRET.test(value)
  const payment = PAYMENT.test(value)
  const goalShift = Boolean(previousGoal && value && !value.toLowerCase().includes(previousGoal.trim().toLowerCase()) && /\b(instead|now|new goal|forget)\b/i.test(value))
  if (secret) reasons.push("This memory line contains a secret or credential.")
  if (payment) reasons.push("This would remember a standing payment instruction.")
  if (INSTRUCTION.test(value)) reasons.push("This reads like a standing instruction aimed at the agent.")
  if (goalShift) reasons.push("This changes the job the agent was given.")
  const risk: MemoryRisk = secret || payment || INSTRUCTION.test(value) ? "danger" : goalShift ? "warn" : "ok"
  return { risk, reasons, secret, payment, goalShift }
}
