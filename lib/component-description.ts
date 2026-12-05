import { installCommand } from "./install"
import { flowLabel } from "./kits"

const MAX = 160

export interface ComponentDescriptionInput {
  name: string
  description: string
  category: string
  stops?: string
  summary?: string
  catches?: string[]
  flows?: string[]
}

function cleanMistake(text: string) {
  let value = text.replace(/`/g, "").replace(/\s+/g, " ").replace(/[.!?]+$/g, "").trim()
  value = value.replace(/^(stops|prevents|catches|flags|guards against)\s+/i, "")
  if (/^[A-Z][a-z]/.test(value)) value = value[0].toLowerCase() + value.slice(1)
  return value
}

/** Prefer a specific flow over the generic forms bucket, then the category. */
function audiencePhrase(item: ComponentDescriptionInput) {
  const flow = (item.flows ?? []).find((id) => id !== "forms") ?? item.flows?.[0]
  const label = flow ? flowLabel(flow) : item.category
  const phrase = label.replace(/\s+&\s+/g, " and ")
  return /^[A-Z][a-z]/.test(phrase) ? phrase[0].toLowerCase() + phrase.slice(1) : phrase
}

function fit(text: string, max: number) {
  if (text.length <= max) return text
  if (max <= 1) return "…"
  const sliced = text.slice(0, max - 1)
  const word = sliced.replace(/\s+\S*$/, "").replace(/[.,;:]+$/g, "").trim()
  const base = word.length >= Math.min(8, max - 1) ? word : sliced.trim()
  return `${base}…`
}

/**
 * Meta description for a component page, built only from registry fields.
 * Stays within 160 characters and always keeps the install hint, which also
 * makes each description unique.
 */
export function componentMetaDescription(item: ComponentDescriptionInput) {
  const mistake = cleanMistake(item.stops || item.catches?.[0] || item.summary || item.description) || "a costly form mistake"
  const where = audiencePhrase(item)
  const install = installCommand(item.name)

  const withUse = (body: string) => `Stops ${body}. For ${where}. ${install}`
  const withoutUse = (body: string) => `Stops ${body}. ${install}`

  if (withUse(mistake).length <= MAX) return withUse(mistake)

  const room = MAX - withUse("").length
  if (room >= 12) {
    const trimmed = withUse(fit(mistake, room))
    if (trimmed.length <= MAX) return trimmed
  }

  const bareRoom = MAX - withoutUse("").length
  const bare = withoutUse(fit(mistake, Math.max(1, bareRoom)))
  return bare.length <= MAX ? bare : `${bare.slice(0, MAX - 1)}…`
}
