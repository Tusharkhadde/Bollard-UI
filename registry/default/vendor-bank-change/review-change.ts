// Bollard UI — vendor-bank-change · MIT licence · https://bollard-ui.vercel.app/components/vendor-bank-change

export interface BankAccount {
  bank: string
  account: string
  code?: string
}

export interface BankChangeInput {
  vendor: string
  previous: BankAccount
  next: BankAccount
  /** Phone already on file for this vendor. */
  knownPhone?: string
  /** Phone printed on the change request. */
  requestPhone?: string
  requestFrom?: string
  knownEmail?: string
}

export type BankChangeRisk = "ok" | "warn" | "danger"

export interface BankChangeReview {
  risk: BankChangeRisk
  changed: boolean
  accountChanged: boolean
  bankChanged: boolean
  phoneMismatch: boolean
  emailMismatch: boolean
  reasons: string[]
}

const digits = (value: string | undefined) => String(value ?? "").replace(/\D/g, "")
const norm = (value: string | undefined) => String(value ?? "").replace(/\s+/g, "").toLowerCase()

/** Reviews a vendor remittance change. A matching email domain is not proof the request is honest. */
export function reviewBankChange(input: BankChangeInput): BankChangeReview {
  const accountChanged = norm(input.previous.account) !== norm(input.next.account)
  const bankChanged = norm(input.previous.bank) !== norm(input.next.bank) || norm(input.previous.code) !== norm(input.next.code)
  const changed = accountChanged || bankChanged
  const known = digits(input.knownPhone)
  const asked = digits(input.requestPhone)
  const phoneMismatch = Boolean(known && asked && known !== asked)
  const emailMismatch = Boolean(
    input.knownEmail && input.requestFrom && input.knownEmail.trim().toLowerCase() !== input.requestFrom.trim().toLowerCase(),
  )
  const reasons: string[] = []
  if (accountChanged) reasons.push("The account number is different from the one on file.")
  if (bankChanged) reasons.push("The bank or routing code changed.")
  if (phoneMismatch) reasons.push("The phone number on the request is not the number already on file.")
  if (emailMismatch) reasons.push("The request came from a different address than the vendor on file.")
  if (changed && !input.knownPhone) reasons.push("No trusted callback number is on file.")
  const risk: BankChangeRisk = !changed ? "ok" : phoneMismatch || emailMismatch || !input.knownPhone ? "danger" : "warn"
  return { risk, changed, accountChanged, bankChanged, phoneMismatch, emailMismatch, reasons }
}

export function maskAccount(account: string) {
  const clean = String(account ?? "").replace(/\s+/g, "")
  if (clean.length <= 4) return clean
  return `${"•".repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`
}
