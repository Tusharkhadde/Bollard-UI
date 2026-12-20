"use client"

// Bollard UI — payment-reference · MIT licence · https://bollard-ui.vercel.app/components/payment-reference

import * as React from "react"
import { Check, Scissors } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

export interface PaymentRail {
  id: string
  label: string
  /** Characters the rail carries in the reference or remark field. */
  maxLength: number
  /** One allowed character, as a single-character class. Anything else is stripped. */
  allowed: RegExp
  /** True when the rail upper-cases references (UK Faster Payments / Bacs). */
  uppercase?: boolean
  /** How the payee's statement line starts; `{payer}` is replaced with the payer's name. */
  statementPrefix: string
  /** A caveat about this rail, shown while it's selected. */
  note?: string
}

const SWIFT = /[A-Za-z0-9/\-?:().,'+ ]/

/**
 * Sensible defaults; check your bank's own limits. UPI notes: 50 characters, special
 * characters dropped (NPCI). NEFT/RTGS: SWIFT-style character set; many net-banking
 * remark boxes stop at 30. Faster Payments: 18 characters. SEPA: 140 characters.
 */
export const DEFAULT_RAILS: PaymentRail[] = [
  { id: "upi", label: "UPI", maxLength: 50, allowed: /[A-Za-z0-9 ]/, statementPrefix: "UPI/CR/{payer}/" },
  { id: "imps", label: "IMPS", maxLength: 30, allowed: /[A-Za-z0-9 ]/, statementPrefix: "IMPS/{payer}/" },
  { id: "neft", label: "NEFT", maxLength: 30, allowed: SWIFT, statementPrefix: "NEFT CR-{payer}-", note: "Some banks show only the sender and UTR on statements; the remark may need to be requested." },
  { id: "rtgs", label: "RTGS", maxLength: 140, allowed: SWIFT, statementPrefix: "RTGS CR-{payer}-" },
  { id: "fps", label: "UK FPS", maxLength: 18, allowed: /[A-Za-z0-9 /\-.&]/, uppercase: true, statementPrefix: "{payer} " },
  { id: "sepa", label: "SEPA", maxLength: 140, allowed: SWIFT, statementPrefix: "SEPA CT {payer} " },
]

const loose = (s: string) => s.replace(/[^A-Za-z0-9]/g, "").toUpperCase()

export type ReferenceIssue = "missing" | "wrong" | "format" | "altered" | "cut"

/** What the payee receives on a rail, and whether the invoice number survives it intact. */
export function checkReference(text: string, rail: PaymentRail, pattern: RegExp, expected?: string) {
  const shown = rail.uppercase ? text.toUpperCase() : text
  const stripped = [...new Set([...shown].filter((ch) => !rail.allowed.test(ch)))]
  const clean = [...shown].filter((ch) => rail.allowed.test(ch)).join("").replace(/ {2,}/g, " ").trim()
  const sent = clean.slice(0, rail.maxLength)
  const cut = clean.slice(rail.maxLength)
  const flags = pattern.flags.replace("g", "")
  const typedId = text.match(new RegExp(pattern.source, flags))?.[0]
  const sentId = sent.match(new RegExp(pattern.source, flags))?.[0]
  let issue: ReferenceIssue | null = null
  if (expected && !typedId && loose(text).includes(loose(expected))) issue = "format"
  else if (!typedId) issue = "missing"
  else if (expected && loose(typedId) !== loose(expected)) issue = "wrong"
  else if (!sentId && loose(clean).includes(loose(typedId))) issue = loose(sent).includes(loose(typedId)) ? "altered" : "cut"
  else if (!sentId) issue = "altered"
  return { sent, cut, stripped, typedId, issue }
}

export interface PaymentReferenceProps extends Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "pattern"> {
  /** Visible label. */
  label?: string
  /** Controlled value. */
  value?: string
  /** Initial reference when uncontrolled. */
  defaultValue?: string
  /** Called with the reference on every change. */
  onValueChange?: (value: string) => void
  /** The invoice or order number format the payee matches on. */
  pattern?: RegExp
  /** Human-readable form of `pattern`, e.g. "INV-2026-0142". */
  formatHint?: string
  /** The invoice this payment is for, when known. Enables one-tap fixes. */
  expected?: string
  /** Payment rails to offer, with their limits. */
  rails?: PaymentRail[]
  /** Controlled rail id. */
  rail?: string
  /** Initial rail id when uncontrolled. */
  defaultRail?: string
  /** Called with the chosen rail id. */
  onRailChange?: (id: string) => void
  /** Payer name as banks print it, for the statement preview. */
  payerName?: string
  /** Override any issue message. */
  messages?: Partial<Record<ReferenceIssue, (id: string, rail: string) => string>>
}

const pillFixClass =
  "inline-flex h-7 shrink-0 items-center rounded-full border border-amber-500/45 bg-amber-500/[0.08] px-2.5 text-xs font-medium text-amber-900 outline-none transition-[background-color,border-color,transform] duration-150 hover:border-amber-500/70 hover:bg-amber-500/15 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-amber-400/40 dark:bg-amber-400/[0.1] dark:text-amber-200 motion-reduce:transition-none motion-reduce:transform-none"

const MESSAGES: Record<ReferenceIssue, (id: string, rail: string) => string> = {
  missing: (id) => `No invoice number. Without ${id}, the payee can't match this payment.`,
  wrong: (id) => `That's a different invoice. This payment is for ${id}.`,
  format: (id) => `Write it exactly as ${id} so it matches automatically.`,
  altered: (id, rail) => `${rail} changes the invoice number, so ${id} won't match as written.`,
  cut: (id, rail) => `${rail} cuts the reference before ${id} ends.`,
}

function renderSentWithId(sent: string, id?: string, intact?: boolean): React.ReactNode {
  if (!id || !intact) return sent
  const idx = sent.indexOf(id)
  if (idx < 0) return sent
  return (
    <>
      {sent.slice(0, idx)}
      <mark className="rounded-[3px] bg-emerald-500/18 px-0.5 font-medium text-emerald-800 dark:text-emerald-300">
        {sent.slice(idx, idx + id.length)}
      </mark>
      {sent.slice(idx + id.length)}
    </>
  )
}

/**
 * A payment reference field that stops unmatched bank transfers. It requires the
 * invoice or order number in the expected format, checks the reference against
 * each rail's length limit and character set (UPI drops symbols, Faster Payments
 * keeps 18 characters), shows exactly how it lands on the payee's statement, and
 * fixes a cut-off invoice number by moving it to the front.
 */
export function PaymentReference({
  label = "Payment reference",
  value,
  defaultValue = "",
  onValueChange,
  pattern = /INV-\d{4}-\d{4}/,
  formatHint = "INV-2026-0142",
  expected,
  rails = DEFAULT_RAILS,
  rail,
  defaultRail,
  onRailChange,
  payerName = "Your name",
  messages,
  id,
  className,
  ...props
}: PaymentReferenceProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const [innerRail, setInnerRail] = React.useState(defaultRail ?? rails[0]?.id)
  const autoId = React.useId()
  const inputId = id ?? autoId
  const text = value ?? inner
  const active = rails.find((r) => r.id === (rail ?? innerRail)) ?? rails[0]
  const result = checkReference(text, active, pattern, expected)
  const target = expected ?? result.typedId ?? formatHint
  const say = { ...MESSAGES, ...messages }

  const update = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  const pickRail = (next: string) => {
    if (rail === undefined) setInnerRail(next)
    onRailChange?.(next)
  }

  const rest = (inv: string) => text.replace(inv, "").replace(/[^A-Za-z0-9]+$/, "").replace(/\s{2,}/g, " ").trim()
  const fix =
    !result.issue || (!expected && result.issue !== "cut")
      ? null
      : result.issue === "cut"
        ? { label: `Put ${target} first`, next: `${target} ${rest(result.typedId ?? target)}`.trim() }
        : result.issue === "wrong" && result.typedId
          ? { label: `Use ${expected}`, next: text.replace(result.typedId, expected ?? "") }
          : result.issue === "missing" || result.issue === "format"
            ? { label: result.issue === "missing" ? `Add ${expected}` : `Use ${expected}`, next: result.issue === "missing" ? `${expected} ${text}`.trim() : expected ?? "" }
            : null

  const prefix = active.statementPrefix.replace("{payer}", payerName.toUpperCase().slice(0, 16))
  const totalLen = result.sent.length + result.cut.length
  const ratio = Math.min(1, totalLen / Math.max(1, active.maxLength))
  const isCut = !!result.cut
  const uiState = mapFieldState({
    failed: result.issue === "cut" || result.issue === "wrong",
    warning: !!result.issue && result.issue !== "cut" && result.issue !== "wrong",
    passed: !result.issue,
  })

  return (
    <div data-slot="payment-reference" data-ui-state={uiState} className={cn("grid w-full min-w-0 max-w-sm gap-2.5", className)}>
      {/* Open hairline reference input + live capacity meter */}
      <div className="grid gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={inputId} className="text-sm font-medium tracking-tight text-foreground">
            {label}
          </label>
          <span
            className={cn(
              "font-mono text-[11px] font-medium tabular-nums transition-colors duration-150",
              isCut ? "text-red-700 dark:text-red-400" : totalLen > active.maxLength * 0.85 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground",
            )}
          >
            {totalLen} / {active.maxLength}
          </span>
        </div>
        <div className="relative">
          <input
            id={inputId}
            value={text}
            onChange={(e) => update(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder={`${formatHint} …`}
            aria-describedby={`${inputId}-hint`}
            data-warning={result.issue ? "" : undefined}
            className="h-9 w-full min-w-0 border-b border-border bg-transparent text-base font-medium outline-none transition-colors duration-150 placeholder:text-muted-foreground/50 hover:border-foreground/35 focus-visible:border-foreground md:text-sm motion-reduce:transition-none"
            {...props}
          />
          <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-border/35">
            <span
              style={{ transform: `scaleX(${ratio})` }}
              className={cn(
                "block h-full w-full origin-left transition-[transform,background-color] duration-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
                result.issue === "cut"
                  ? "bg-red-500 dark:bg-red-400"
                  : result.issue
                    ? "bg-amber-500 dark:bg-amber-400"
                    : "bg-emerald-500 dark:bg-emerald-400",
              )}
            />
          </span>
        </div>
      </div>

      {/* Inline status + rounded-full one-tap fix */}
      <div id={`${inputId}-hint`} aria-live="polite" className="min-h-6 text-xs">
        {result.issue ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
            <span className="min-w-0 flex-1 text-amber-800 dark:text-amber-200">
              {say[result.issue](target, active.label)}
            </span>
            {fix && (
              <button type="button" className={pillFixClass} onClick={() => update(fix.next)}>
                {fix.label}
              </button>
            )}
          </div>
        ) : (
          <p className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
            <Check aria-hidden className="size-3.5 shrink-0" />
            <span>{result.typedId} reaches the payee intact.</span>
          </p>
        )}
      </div>

      {/* Horizontal rail-fit pills */}
      <div role="radiogroup" aria-label="Paying by" className="flex flex-wrap gap-1.5">
        {rails.map((r) => {
          const fits = checkReference(text, r, pattern, expected)
          const ok = !fits.issue && !fits.cut
          const isActive = r.id === active.id
          return (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => pickRail(r.id)}
              aria-label={`${r.label}: ${ok ? "fits" : fits.issue === "cut" || fits.cut ? "gets cut" : "changed"}`}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium outline-none transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:transform-none",
                isActive
                  ? "border-foreground bg-foreground text-background"
                  : "border-border/75 bg-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  ok
                    ? "bg-emerald-500 dark:bg-emerald-400"
                    : fits.issue === "cut"
                      ? "bg-red-500 dark:bg-red-400"
                      : "bg-amber-500 dark:bg-amber-400",
                )}
              />
              <span>{r.label}</span>
              {isActive && (
                <span className="font-mono text-[10px] opacity-70 tabular-nums">{r.maxLength}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Printed bank-statement tape with dashed red cutoff marker */}
      <figure className="space-y-1.5 border-y border-dashed border-border/80 bg-muted/20 px-3 py-2.5 text-xs">
        <figcaption className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>On payee&apos;s statement · {active.label}</span>
          {result.stripped.length > 0 && (
            <span className="inline-flex flex-wrap items-center gap-1">
              <span>Removed</span>
              {result.stripped.map((c) => (
                <code
                  key={c}
                  className="rounded bg-amber-500/12 px-1 py-0.5 font-mono text-[10px] text-amber-800 dark:text-amber-300"
                >
                  {c === " " ? "space" : c}
                </code>
              ))}
            </span>
          )}
        </figcaption>
        <p className="font-mono text-[12px] leading-relaxed break-all text-foreground">
          <span className="text-muted-foreground/80">{prefix}</span>
          <span>{renderSentWithId(result.sent, result.typedId, !result.issue)}</span>
          {result.cut && (
            <>
              <span
                aria-hidden
                title={`Cut off at ${active.maxLength} characters`}
                className="mx-1 inline-flex items-center gap-0.5 rounded bg-red-500/15 px-1 py-px align-middle font-sans text-[10px] font-semibold text-red-700 dark:text-red-300"
              >
                <Scissors className="size-2.5" />
                {active.maxLength}
              </span>
              <del
                title="Cut by the bank"
                className="text-red-600/65 decoration-red-500/70 dark:text-red-400/65"
              >
                {result.cut}
              </del>
            </>
          )}
        </p>
        {active.uppercase && result.stripped.length === 0 && (
          <p className="text-[11px] text-muted-foreground">{active.label} capitalises letters.</p>
        )}
        {active.note && <p className="text-[11px] leading-snug text-muted-foreground">{active.note}</p>}
      </figure>
    </div>
  )
}
