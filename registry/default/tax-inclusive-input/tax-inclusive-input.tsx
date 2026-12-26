"use client"

// Bollard UI — tax-inclusive-input · MIT licence · https://bollard-ui.vercel.app/components/tax-inclusive-input

import * as React from "react"
import { Undo2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

export interface TaxPrice {
  /** The number typed in the field, or null when empty. */
  amount: number | null
  /** Tax rate in percent (18 means 18%). */
  rate: number
  /** True when `amount` already contains the tax. */
  includesTax: boolean
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Net, tax and gross for a price, rounded to the minor unit. */
export function taxBreakdown({ amount, rate, includesTax }: TaxPrice) {
  if (amount === null || !Number.isFinite(amount)) return null
  const net = round2(includesTax ? amount / (1 + rate / 100) : amount)
  const gross = round2(includesTax ? amount : amount * (1 + rate / 100))
  return { net, tax: round2(gross - net), gross }
}

/** India's GST slabs since 22 Sep 2025 (12% and 28% were removed). */
export const GST_RATES = [0, 5, 18, 40]

/**
 * A rate that is probably a typo: a fraction (0.18), a multiplier (1.18), a slipped
 * digit (180) or anything over 50%. Returns the likely rate, or `null` with a note.
 */
export function checkRate(rate: number, known: number[] = GST_RATES): { likely: number | null; note: string } | null {
  const near = (r: number) => known.find((k) => k > 0 && Math.abs(k - r) < 0.001)
  if (rate > 0 && rate < 1 && near(rate * 100)) return { likely: near(rate * 100)!, note: "{rate}% looks like a fraction." }
  if (rate > 1 && rate < 2 && near((rate - 1) * 100)) return { likely: near((rate - 1) * 100)!, note: "{rate}% looks like a multiplier." }
  if (rate >= 50 && near(rate / 10)) return { likely: near(rate / 10)!, note: "{rate}% is unusually high." }
  if (rate >= 50) return { likely: null, note: "{rate}% is unusually high for a sales tax." }
  if (known.length && !known.includes(rate)) return { likely: null, note: "{rate}% isn't one of the usual rates ({known})." }
  return null
}

/**
 * True when an amount marked "excludes tax" divides back to a round net price,
 * like ₹1,180 at 18% (= ₹1,000): the tax is probably already in it.
 */
export function looksTaxInclusive(amount: number, rate: number, step = 50) {
  if (rate <= 0 || amount % step === 0) return false
  const net = amount / (1 + rate / 100)
  return Math.abs(net - Math.round(net)) < 0.005 && Math.round(net) % step === 0
}

export interface TaxInclusiveInputProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Visible label of the amount field. */
  label?: string
  /** Amount, rate and includes-tax flag (controlled). */
  value?: TaxPrice
  /** Starting price when uncontrolled. */
  defaultValue?: TaxPrice
  /** Called with the price after every change. */
  onValueChange?: (value: TaxPrice) => void
  /** ISO currency code. */
  currency?: string
  /** Locale for money formatting. */
  locale?: string
  /** "GST", "VAT", "sales tax". */
  taxName?: string
  /** Rates that are normal where you sell; others get a gentle note. Pass [] to skip that check. */
  rates?: number[]
  /** Templates: {net}, {tax}, {gross}, {rate}, {taxName} and {amount} are filled in. */
  inclusiveReadback?: string
  /** Readback when the amount excludes tax. */
  exclusiveReadback?: string
  /** Label of the includes-tax option. */
  includesLabel?: string
  /** Label of the excludes-tax option. */
  excludesLabel?: string
  /** Warning when an excludes-tax amount looks already taxed. */
  alreadyTaxedText?: string
  /** Warning when switching mode changed the total. */
  switchedText?: string
  /** Label of the keep-the-total fix. */
  keepTotalLabel?: string
  /** Label of the use-likely-rate fix. */
  useRateLabel?: string
  /** Label of the treat-as-inclusive fix. */
  alreadyTaxedFixLabel?: string
}

const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m)
const parse = (text: string) => (text.trim() === "" ? null : Number(text.replace(/[,\s]/g, "")))

const pillFixClass =
  "inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-amber-500/45 bg-amber-500/[0.08] px-2.5 text-xs font-medium text-amber-900 outline-none transition-[background-color,border-color,transform] duration-150 hover:border-amber-500/70 hover:bg-amber-500/15 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-amber-400/40 dark:bg-amber-400/[0.1] dark:text-amber-200 motion-reduce:transition-none motion-reduce:transform-none"

const TAX_KEYFRAMES = `
@keyframes bollard-tax-enter { from { opacity: 0; transform: translate3d(0, 4px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@media (prefers-reduced-motion: no-preference) {
  [data-tax-enter] { animation: bollard-tax-enter 200ms cubic-bezier(.16,1,.3,1) both; }
}
`

function TaxSplitBar({
  entered,
  net,
  tax,
  rate,
  includesTax,
  warn,
}: {
  entered: number
  net: number
  tax: number
  rate: number
  includesTax: boolean
  warn: boolean
}) {
  if (entered <= 0 || !Number.isFinite(entered)) return null
  const clampedRate = Math.max(0, Math.min(Number.isFinite(rate) ? rate : 0, 100))
  const anchorPct = (1 / (1 + clampedRate / 100)) * 100
  const netPct = includesTax ? (net / Math.max(net + tax, 0.0001)) * anchorPct : anchorPct
  const taxPct = includesTax ? Math.max(0, anchorPct - netPct) : Math.max(0, 100 - anchorPct)

  return (
    <div aria-hidden className="relative pt-3 pb-1">
      {/* Fixed anchor tick marking the entered price */}
      <div
        style={{ left: `${anchorPct}%` }}
        className="pointer-events-none absolute top-0 bottom-0 z-10 flex -translate-x-1/2 flex-col items-center"
      >
        <span className="size-1.5 rounded-full bg-foreground" />
        <span className="w-px flex-1 bg-foreground/65" />
      </div>
      <div className="relative flex h-2 w-full overflow-hidden rounded-full bg-muted/55">
        <div
          style={{ width: `${Math.min(100, Math.max(0, netPct))}%` }}
          className="h-full bg-foreground/85 transition-[width] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none"
        />
        <div
          style={{ width: `${Math.min(100, Math.max(0, taxPct))}%` }}
          className={cn(
            "h-full transition-[width,background-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
            warn ? "bg-amber-500/80 dark:bg-amber-400/80" : "bg-emerald-500/75 dark:bg-emerald-400/75",
          )}
        />
      </div>
    </div>
  )
}

/**
 * A price field that makes "does this include tax?" an explicit choice and reads the
 * split back (₹1,180 incl. 18% GST = ₹1,000 + ₹180). It catches tax added twice (an
 * "excludes" price that divides back to a round number, or a mode switch that silently
 * changed the total) and rates that are typos (0.18, 1.18, 180), each with a one-tap fix.
 */
export function TaxInclusiveInput({
  label = "Price",
  value,
  defaultValue = { amount: null, rate: 18, includesTax: true },
  onValueChange,
  currency = "INR",
  locale = "en-IN",
  taxName = "GST",
  rates = GST_RATES,
  inclusiveReadback = "{gross} incl. {rate}% {taxName} = {net} + {tax}",
  exclusiveReadback = "{net} + {rate}% {taxName} ({tax}) = {gross}",
  includesLabel = "Includes {taxName}",
  excludesLabel = "Excludes {taxName}",
  alreadyTaxedText = "{amount} is exactly {net} + {rate}%. Is {taxName} already in it?",
  switchedText = "Switching changed the total from {before} to {gross}.",
  keepTotalLabel = "Keep {before}",
  useRateLabel = "Use {rate}%",
  alreadyTaxedFixLabel = "Yes, it includes {taxName}",
  className,
  ...props
}: TaxInclusiveInputProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const price = value ?? inner
  const [text, setText] = React.useState(price.amount?.toString() ?? "")
  const [rateText, setRateText] = React.useState(String(price.rate))
  const [switchedFrom, setSwitchedFrom] = React.useState<number | null>(null)
  const totalRef = React.useRef<HTMLElement>(null)
  const id = React.useId()

  // Follow outside changes (a controlled value, a one-tap fix) without fighting the caret while typing.
  if (parse(text) !== price.amount && !(price.amount === null && text === "")) setText(price.amount?.toString() ?? "")
  if (Number(rateText) !== price.rate) setRateText(String(price.rate))

  const symbol = React.useMemo(() => {
    try {
      return new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? ""
    } catch {
      return ""
    }
  }, [locale, currency])

  const money = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)

  const update = (next: TaxPrice) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  const breakdown = taxBreakdown(price)
  const vars = breakdown && {
    net: money(breakdown.net),
    tax: money(breakdown.tax),
    gross: money(breakdown.gross),
    rate: String(price.rate),
    taxName,
    amount: money(price.amount!),
    before: switchedFrom === null ? "" : money(switchedFrom),
  }
  const rateIssue = checkRate(price.rate, rates)
  const doubleTax = !price.includesTax && price.amount !== null && looksTaxInclusive(price.amount, price.rate)
  const switched = switchedFrom !== null && breakdown && breakdown.gross !== switchedFrom
  const hasWarning = !!(switched || doubleTax || rateIssue)

  React.useEffect(() => {
    if (switchedFrom === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    totalRef.current?.animate([{ backgroundColor: "rgb(245 158 11 / 0.35)" }, {}], { duration: 380, easing: "ease-out" })
  }, [switchedFrom, price.includesTax])

  const setMode = (includesTax: boolean) => {
    if (includesTax === price.includesTax) return
    setSwitchedFrom(breakdown?.gross ?? null)
    update({ ...price, includesTax })
  }
  const keepTotal = () => {
    if (switchedFrom === null) return
    update({ ...price, amount: price.includesTax ? switchedFrom : round2(switchedFrom / (1 + price.rate / 100)) })
    setSwitchedFrom(null)
  }

  const uiState = mapFieldState({
    warning: hasWarning,
    passed: !!breakdown && !hasWarning,
  })

  return (
    <div data-slot="tax-inclusive-input" data-ui-state={uiState} className={cn("grid w-full max-w-sm gap-2.5", className)} {...props}>
      <style href="bollard-tax-inclusive-input" precedence="default">{TAX_KEYFRAMES}</style>

      {/* Open hairline amount + rate row */}
      <div className="flex items-end gap-3">
        <div className="grid min-w-0 flex-1 gap-1">
          <label htmlFor={`${id}-amount`} className="w-fit text-sm font-medium tracking-tight text-foreground">
            {label}
          </label>
          <div className="relative flex items-center">
            {symbol && (
              <span aria-hidden className="pointer-events-none mr-1.5 text-sm font-medium text-muted-foreground">
                {symbol}
              </span>
            )}
            <input
              id={`${id}-amount`}
              inputMode="decimal"
              value={text}
              placeholder="0"
              onChange={(e) => {
                const raw = e.target.value.replace(/[^\d.,]/g, "")
                setText(raw)
                setSwitchedFrom(null)
                const amount = parse(raw)
                if (amount === null || Number.isFinite(amount)) update({ ...price, amount })
              }}
              data-warning={doubleTax ? "" : undefined}
              data-state={uiState === "idle" ? undefined : uiState}
              aria-describedby={`${id}-readback`}
              className={cn(
                "h-9 w-full min-w-0 border-b border-border bg-transparent text-base font-medium tabular-nums outline-none transition-colors duration-150 placeholder:text-muted-foreground/50 hover:border-foreground/35 focus-visible:border-foreground md:text-sm motion-reduce:transition-none",
                doubleTax && "border-amber-500/80 dark:border-amber-400/80",
                uiState === "passed" && "focus-visible:border-emerald-500 dark:focus-visible:border-emerald-400",
              )}
            />
          </div>
        </div>

        <div className="grid w-16 shrink-0 gap-1">
          <span aria-hidden className="text-right text-[11px] font-medium text-muted-foreground">
            {taxName}
          </span>
          <div className="relative flex items-center">
            <input
              aria-label={`${taxName} rate in percent`}
              inputMode="decimal"
              value={rateText}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^\d.]/g, "")
                setRateText(raw)
                if (Number.isFinite(Number(raw))) update({ ...price, rate: Number(raw) })
              }}
              data-warning={rateIssue?.likely != null ? "" : undefined}
              className={cn(
                "h-9 w-full min-w-0 border-b border-border bg-transparent pr-4 text-right text-base font-medium tabular-nums outline-none transition-colors duration-150 hover:border-foreground/35 focus-visible:border-foreground md:text-sm motion-reduce:transition-none",
                rateIssue && "border-amber-500/80 dark:border-amber-400/80",
              )}
            />
            <span aria-hidden className="pointer-events-none absolute right-0 text-xs text-muted-foreground">%</span>
          </div>
        </div>
      </div>

      {/* Sliding-thumb mode toggle + optional slab pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="radiogroup"
          aria-label={`Does the price include ${taxName}?`}
          className="relative grid flex-1 basis-52 grid-cols-2 rounded-full border border-border/70 bg-muted/45 p-0.5"
        >
          <span
            aria-hidden
            style={{ transform: price.includesTax ? "translateX(0%)" : "translateX(100%)" }}
            className="pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-background shadow-[0_1px_2px_rgb(0_0_0/0.12)] transition-transform duration-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none dark:bg-card"
          />
          {[true, false].map((inc) => (
            <button
              key={String(inc)}
              type="button"
              role="radio"
              aria-checked={price.includesTax === inc}
              onClick={() => setMode(inc)}
              className="relative z-10 h-7 rounded-full px-2.5 text-xs font-medium text-muted-foreground outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-checked:text-foreground motion-reduce:transition-none"
            >
              {fill(inc ? includesLabel : excludesLabel, { taxName })}
            </button>
          ))}
        </div>

        {rates.length > 0 && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`Common ${taxName} rates`}>
            {rates.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={price.rate === r}
                onClick={() => update({ ...price, rate: r })}
                className={cn(
                  "h-6 rounded-full border px-2 text-[11px] font-medium tabular-nums outline-none transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:transform-none",
                  price.rate === r
                    ? "border-foreground bg-foreground text-background"
                    : "border-border/65 text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                )}
              >
                {r}%
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Gliding proportional Tax Split Ruler */}
      <div id={`${id}-readback`} className="grid gap-1.5 text-xs tabular-nums">
        {vars && breakdown && (
          <>
            <span className="sr-only">
              {fill(price.includesTax ? inclusiveReadback : exclusiveReadback, vars)}
            </span>
            <TaxSplitBar
              entered={price.amount ?? 0}
              net={breakdown.net}
              tax={breakdown.tax}
              rate={price.rate}
              includesTax={price.includesTax}
              warn={hasWarning}
            />
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="inline-flex flex-wrap items-center gap-x-2 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-1.5 rounded-full bg-foreground/85" />
                  <span>Net <span className="font-mono font-medium text-foreground">{vars.net}</span></span>
                </span>
                <span aria-hidden className="text-border">+</span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className={cn("size-1.5 rounded-full", hasWarning ? "bg-amber-500" : "bg-emerald-500")} />
                  <span>{taxName} <span className="font-mono font-medium text-foreground">{vars.tax}</span></span>
                </span>
              </span>
              <span ref={totalRef} className="rounded px-1 font-mono text-xs font-semibold text-foreground">
                {vars.gross}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Calm dot-led warnings + rounded-full one-tap fixes */}
      <div aria-live="polite" className="grid gap-1.5 text-xs empty:hidden">
        {switched && vars && (
          <div data-tax-enter className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
            <span className="min-w-0 flex-1 text-amber-800 dark:text-amber-200">{fill(switchedText, vars)}</span>
            <button type="button" onClick={keepTotal} className={pillFixClass}>
              <Undo2 aria-hidden className="size-3" />
              {fill(keepTotalLabel, vars)}
            </button>
          </div>
        )}
        {!switched && doubleTax && vars && (
          <div data-tax-enter className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
            <span className="min-w-0 flex-1 text-amber-800 dark:text-amber-200">
              {fill(alreadyTaxedText, { ...vars, net: money(Math.round(price.amount! / (1 + price.rate / 100))) })}
            </span>
            <button type="button" onClick={() => update({ ...price, includesTax: true })} className={pillFixClass}>
              {fill(alreadyTaxedFixLabel, { taxName })}
            </button>
          </div>
        )}
        {rateIssue && (
          <div data-tax-enter className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
            <span className="min-w-0 flex-1 text-amber-800 dark:text-amber-200">
              {fill(rateIssue.note, { rate: String(price.rate), known: rates.map((r) => `${r}%`).join(", ") })}
            </span>
            {rateIssue.likely !== null && (
              <button type="button" onClick={() => update({ ...price, rate: rateIssue.likely! })} className={pillFixClass}>
                {fill(useRateLabel, { rate: String(rateIssue.likely) })}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
