"use client"

// Bollard UI — upi-autopay-review · MIT licence · https://bollard-ui.vercel.app/components/upi-autopay-review

import * as React from "react"
import { ArrowRight, ChevronDown, Loader2, Store } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import { endAfter, pinFreeLimit, reviewMandate, suggestedCap, toTime, worstCaseYear, type AutopayIssue, type Mandate, type MandateFrequency, type MandatePlan } from "./autopay"

export { CYCLES_PER_YEAR, endAfter, pinFreeLimit, reviewMandate, suggestedCap, toTime, worstCaseYear, type AutopayIssue, type Mandate, type MandateCategory, type MandateFrequency, type MandatePlan } from "./autopay"

/** Every visible string. `{cap}`, `{price}`, `{times}`, `{plan}`, `{mandate}`, `{years}`, `{limit}`, `{expected}`, `{actual}` and `{amount}` are filled in. */
export const UPI_AUTOPAY_MESSAGES = {
  heading: "Review AutoPay",
  eachDebit: "Each debit",
  upTo: "Up to {cap}",
  exactly: "Exactly {cap}",
  planPrice: "Your plan is {price}",
  howOften: "How often",
  valid: "Valid",
  untilCancel: "until you cancel",
  worstCase: "Most it can take in a year",
  noYearLimit: "No limit: the merchant picks the dates",
  frequency: {
    onetime: "Once", daily: "Every day", weekly: "Every week", fortnightly: "Every 2 weeks", monthly: "Every month",
    bimonthly: "Every 2 months", quarterly: "Every 3 months", halfyearly: "Every 6 months", yearly: "Every year",
    aspresented: "Whenever the merchant asks",
  } as Record<MandateFrequency, string>,
  capHigh: "The cap is {times}× your {price} plan. The merchant could charge up to {cap} without asking again.",
  fixedHigh: "Every debit is exactly {cap}, but your plan is {price}.",
  asPresented: "“As presented” has no fixed schedule, so debits can come on any day, any number of times.",
  frequencyMismatch: "Your plan bills {plan}, but this mandate allows debits {mandate}.",
  noEnd: "No end date: it runs until you cancel, even after you stop using the service.",
  longEnd: "It stays valid for {years} years.",
  badDates: "The end date is before the start date. Ask the merchant to send it again.",
  merchant: "You meant to pay {expected}, but this mandate is from {actual}.",
  overPinFree: "Debits above {limit} will ask for your UPI PIN each time.",
  lowerCap: "Cap at {amount}",
  endInYear: "End after 1 year",
  summaryIssues: "Check before you approve",
  summaryOk: "Matches your plan",
  rightsTitle: "Your rights on this mandate",
  rights: [
    "Your bank must tell you at least 24 hours before each debit: merchant, amount and date.",
    "You can skip a single debit from that alert, change the end date or cap, or cancel the mandate any time in your UPI app.",
    "Debits up to {limit} go through without your PIN; anything above asks for it.",
    "Setting up AutoPay is free. Nobody may charge you for it.",
  ],
  capped: "Cap lowered to {amount}.",
  ended: "Now ends on {amount}.",
  approve: "Approve",
  approveAnyway: "Approve anyway",
  decline: "Decline",
  youBought: "What you signed up for",
  mandateAllows: "What this mandate allows",
  perYear: "Up to {amount} a year",
  lifetime: "Up to {amount} in total",
  uncapped: "No yearly ceiling",
  openEnded: "Open-ended",
  wrongMerchant: "Different merchant",
  consequence: "{merchant} can take up to {amount} a year from your account without asking you again.",
  consequenceOpen: "{merchant} can debit up to {cap} on any day, as often as it asks, without asking you again.",
}

export type UpiAutopayMessages = typeof UPI_AUTOPAY_MESSAGES

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))

const pillFixClass =
  "inline-flex h-7 shrink-0 items-center rounded-full border border-amber-500/45 bg-amber-500/[0.08] px-2.5 text-xs font-medium text-amber-900 outline-none transition-[background-color,border-color,transform] duration-150 hover:border-amber-500/70 hover:bg-amber-500/15 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-55 dark:border-amber-400/40 dark:bg-amber-400/[0.1] dark:text-amber-200 motion-reduce:transition-none motion-reduce:transform-none"

const pillBtnClass =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-medium outline-none transition-[background-color,border-color,color,opacity,transform] duration-150 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-55 motion-reduce:transition-none motion-reduce:transform-none"

const UPI_KEYFRAMES = `
@keyframes bollard-upi-flash { from { background-color: color-mix(in oklab, var(--color-emerald-400) 35%, transparent); } to { background-color: transparent; } }
@media (prefers-reduced-motion: no-preference) {
  [data-upi-flash] { animation: bollard-upi-flash 420ms ease-out both; }
}
`

function CapMultiplierBar({
  planPrice,
  cap,
  ratio,
  warn,
  money,
}: {
  planPrice: number
  cap: number
  ratio: number
  warn: boolean
  money: (n: number) => string
}) {
  if (planPrice <= 0 || cap <= 0) return null
  const displayRatio = Math.round(ratio * 10) / 10
  // Keep tiny plans visible next to huge caps using a square-root scale floor.
  const planPct = cap <= planPrice ? 100 : Math.max(10, Math.min(96, (planPrice / cap) * 100))
  const capPct = cap >= planPrice ? 100 : Math.max(10, (cap / planPrice) * 100)

  return (
    <div className="space-y-1.5 px-3.5 py-2.5">
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="text-muted-foreground">
          Plan <span className="font-mono font-medium text-foreground">{money(planPrice)}</span>
          <span className="mx-1.5 text-border">vs</span>
          cap <span className="font-mono font-medium text-foreground">{money(cap)}</span>
        </span>
        <span
          className={cn(
            "font-mono font-semibold tabular-nums",
            warn ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-400",
          )}
        >
          {displayRatio}×
        </span>
      </div>
      <div aria-hidden className="relative h-2 w-full overflow-hidden rounded-full bg-muted/55">
        <div
          style={{ width: `${capPct}%` }}
          className={cn(
            "absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
            warn ? "bg-red-500/75 dark:bg-red-400/75" : "bg-emerald-500/75 dark:bg-emerald-400/75",
          )}
        />
        <div
          style={{ width: `${planPct}%` }}
          className="absolute inset-y-0 left-0 rounded-full bg-foreground/90 transition-[width] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none"
        />
      </div>
    </div>
  )
}

export interface UpiAutopayReviewProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Controlled mandate, as it will be approved. */
  value?: Mandate
  /** Initial mandate when uncontrolled: what the merchant sent. */
  defaultValue?: Mandate
  /** Called after a one-tap fix changes the cap or end date. */
  onValueChange?: (mandate: Mandate) => void
  /** What the user signed up for, to compare the cap, schedule and merchant against. */
  plan?: MandatePlan | null
  /** "Now" in epoch ms, for deterministic rendering. Read from the clock after mount when omitted. */
  now?: number
  /** How far above the plan price the cap may sit before it's flagged. Default 1.5. */
  capRatio?: number
  /** Locale for money and dates. */
  locale?: string
  /** Called on Approve. With warnings, the first press goes to the first fix and the second approves. May return a Promise. */
  onApprove?: (mandate: Mandate) => void | Promise<void>
  /** Called on Decline. */
  onDecline?: () => void
  /** Any visible string. */
  messages?: Partial<UpiAutopayMessages>
}

/**
 * Reads a UPI AutoPay mandate back in plain words before the PIN: the cap against the plan price,
 * how often, until when and who. Flags a cap far above the plan, "as presented" schedules, no end
 * date and the wrong merchant, with one-tap fixes to cap it at the plan price or end it in a year.
 */
export function UpiAutopayReview({
  value,
  defaultValue,
  onValueChange,
  plan,
  now: nowProp,
  capRatio,
  locale = "en-IN",
  onApprove,
  onDecline,
  messages,
  className,
  "aria-describedby": describedBy,
  ...props
}: UpiAutopayReviewProps) {
  const t = { ...UPI_AUTOPAY_MESSAGES, ...messages, frequency: { ...UPI_AUTOPAY_MESSAGES.frequency, ...messages?.frequency } }
  const [inner, setInner] = React.useState<Mandate | undefined>(defaultValue)
  const [clock, setClock] = React.useState<number>()
  const [asked, setAsked] = React.useState(false)
  const [rightsOpen, setRightsOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [status, setStatus] = React.useState("")
  const [flash, setFlash] = React.useState<"cap" | "end">()
  const busy = React.useRef(false)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const approveRef = React.useRef<HTMLButtonElement>(null)
  const id = React.useId()
  const raw = value ?? inner
  const mandate: Mandate = raw && typeof raw === "object" ? raw : { merchant: "", maxAmount: 0, frequency: "monthly" }
  const now = nowProp ?? clock

  React.useEffect(() => {
    if (nowProp === undefined) setClock(Date.now())
  }, [nowProp])

  const issues = reviewMandate(mandate, plan, { now, capRatio })
  const warnings = issues.filter((issue) => issue.kind !== "overPinFree")
  const danger = issues.some((issue) => issue.kind === "merchant" || issue.kind === "badDates")
  const money = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "INR", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)
  const day = (time: number) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(time)
  const freq = (f: MandateFrequency) => t.frequency[f] ?? f
  const start = toTime(mandate.start) ?? now
  const end = toTime(mandate.end)
  const yearly = worstCaseYear(mandate)
  const limit = pinFreeLimit(mandate.category)
  const openEnded = issues.some((i) => i.kind === "noEnd")
  const lifetime = yearly !== null && !openEnded && end != null && start != null && end > start ? Math.round(yearly * ((end - start) / (365.25 * 864e5))) : null
  const capIssue = issues.find((i): i is Extract<AutopayIssue, { kind: "capHigh" }> => i.kind === "capHigh")
  const capVal = Math.max(0, Number(mandate.maxAmount) || 0)
  const freqDiffers = !!(plan?.frequency && plan.frequency !== mandate.frequency)

  const describe = (issue: AutopayIssue) => {
    switch (issue.kind) {
      case "capHigh": return fill(issue.fixed ? t.fixedHigh : t.capHigh, { times: Math.round(issue.ratio * 10) / 10, price: money(issue.price), cap: money(issue.cap) })
      case "asPresented": return t.asPresented
      case "frequency": return fill(t.frequencyMismatch, { plan: freq(issue.plan).toLowerCase(), mandate: freq(issue.mandate).toLowerCase() })
      case "noEnd": return t.noEnd
      case "longEnd": return fill(t.longEnd, { years: issue.years })
      case "badDates": return t.badDates
      case "merchant": return fill(t.merchant, { expected: issue.expected, actual: issue.actual })
      case "overPinFree": return fill(t.overPinFree, { limit: money(issue.limit) })
    }
  }

  const commit = (next: Mandate, kind: "cap" | "end", message: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
    setAsked(false)
    setStatus(message)
    setFlash(kind)
    requestAnimationFrame(() => (rootRef.current?.querySelector<HTMLElement>("[data-fix]") ?? approveRef.current)?.focus())
  }

  const fixFor = (issue: AutopayIssue) => {
    if (issue.kind === "capHigh") {
      const cap = issue.fixed ? issue.price : suggestedCap(issue.price)
      return { label: fill(t.lowerCap, { amount: money(cap) }), run: () => commit({ ...mandate, maxAmount: cap }, "cap", fill(t.capped, { amount: money(cap) })) }
    }
    if ((issue.kind === "noEnd" || issue.kind === "longEnd") && now !== undefined) {
      const next = endAfter(mandate, 1, now)
      return { label: t.endInYear, run: () => commit({ ...mandate, end: next }, "end", fill(t.ended, { amount: day(next) })) }
    }
    return null
  }

  const approve = async () => {
    if (warnings.length && !asked) {
      setAsked(true)
      setStatus(`${t.summaryIssues}: ${warnings.map(describe).join(" ")}`)
      ;(rootRef.current?.querySelector<HTMLElement>("[data-fix]") ?? approveRef.current)?.focus()
      return
    }
    if (!onApprove || busy.current) return
    busy.current = true
    setPending(true)
    try {
      await onApprove(mandate)
    } catch {
      // The caller shows approval errors; the button becomes usable again.
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  const uiState = mapFieldState({
    failed: danger,
    warning: !danger && warnings.length > 0,
    passed: warnings.length === 0,
  })

  return (
    <div
      ref={rootRef}
      data-slot="upi-autopay-review"
      data-ui-state={uiState}
      data-state={danger ? "danger" : warnings.length ? "warning" : "ok"}
      className={cn("w-full max-w-md overflow-hidden rounded-xl border border-border/80 bg-card/55 text-sm text-card-foreground", className)}
      {...props}
    >
      <style href="bollard-upi-autopay-review" precedence="default">{UPI_KEYFRAMES}</style>

      {/* Merchant header */}
      <div className="flex min-w-0 items-center justify-between gap-3 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border/70 bg-muted/50 text-foreground">
            <Store aria-hidden className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium tracking-tight text-foreground [overflow-wrap:anywhere]">{mandate.merchant}</p>
            {mandate.merchantVpa && (
              <p className="truncate font-mono text-[11px] text-muted-foreground [overflow-wrap:anywhere]">{mandate.merchantVpa}</p>
            )}
          </div>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium",
            danger ? "text-red-700 dark:text-red-300" : warnings.length ? "text-amber-800 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-400",
          )}
        >
          <span
            aria-hidden
            className={cn("size-1.5 rounded-full", danger ? "bg-red-500" : warnings.length ? "bg-amber-500" : "bg-emerald-500")}
          />
          {danger ? t.wrongMerchant : warnings.length ? t.summaryIssues : t.summaryOk}
        </span>
      </div>

      {/* Signature Cap-vs-Plan Multiplier Gauge */}
      {plan && Number.isFinite(plan.price) && plan.price > 0 && (
        <div className="border-t border-border/60">
          <CapMultiplierBar
            planPrice={plan.price}
            cap={capVal}
            ratio={capVal / plan.price}
            warn={!!capIssue}
            money={money}
          />
        </div>
      )}

      {/* Unified hairline mandate ledger */}
      <dl className="divide-y divide-border/50 border-t border-border/60 text-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2">
          <dt className="text-muted-foreground">{t.eachDebit}</dt>
          <dd className="flex flex-wrap items-center justify-end gap-1.5 text-right tabular-nums">
            {plan && Number.isFinite(plan.price) && capIssue && (
              <>
                <span className="text-muted-foreground line-through">{money(plan.price)}</span>
                <ArrowRight aria-hidden className="size-3 text-muted-foreground/60" />
              </>
            )}
            <span
              data-upi-flash={flash === "cap" ? "" : undefined}
              onAnimationEnd={() => setFlash(undefined)}
              className={cn("rounded px-0.5 font-mono font-medium", capIssue ? "text-red-700 dark:text-red-300" : "text-foreground")}
            >
              {fill(mandate.amountRule === "fixed" ? t.exactly : t.upTo, { cap: money(capVal) })}
            </span>
          </dd>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2">
          <dt className="text-muted-foreground">{t.howOften}</dt>
          <dd className="flex flex-wrap items-center justify-end gap-1.5 text-right">
            {freqDiffers && plan?.frequency && (
              <>
                <span className="text-muted-foreground">{freq(plan.frequency).toLowerCase()}</span>
                <ArrowRight aria-hidden className="size-3 text-muted-foreground/60" />
              </>
            )}
            <span className={cn("font-medium", freqDiffers ? "text-amber-800 dark:text-amber-300" : "text-foreground")}>
              {freq(mandate.frequency)}
            </span>
          </dd>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2">
          <dt className="text-muted-foreground">{t.valid}</dt>
          <dd
            data-upi-flash={flash === "end" ? "" : undefined}
            onAnimationEnd={() => setFlash(undefined)}
            className="rounded px-0.5 font-medium tabular-nums text-foreground"
          >
            {start !== undefined && start !== null ? day(start) : "…"} →{" "}
            <span className={cn(openEnded && "text-amber-800 dark:text-amber-300")}>
              {end !== null && !openEnded ? day(end) : t.untilCancel}
            </span>
          </dd>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 bg-muted/20 px-3.5 py-2.5">
          <dt className="text-muted-foreground">{t.worstCase}</dt>
          <dd className="text-right tabular-nums">
            <span className={cn("font-mono font-semibold", yearly === null || capIssue ? "text-red-700 dark:text-red-300" : "text-foreground")}>
              {yearly === null ? t.noYearLimit : money(yearly)}
            </span>
            {lifetime !== null && (
              <span className="block text-[11px] font-normal text-muted-foreground">{fill(t.lifetime, { amount: money(lifetime) })}</span>
            )}
          </dd>
        </div>
      </dl>

      {/* Calm dot-led issue rows + rounded-full fixes */}
      {issues.length > 0 && (
        <div id={`${id}-summary`} data-slot="upi-autopay-review-radius" className="divide-y divide-border/50 border-t border-border/60">
          {issues.map((issue) => {
            const fix = fixFor(issue)
            const isHard = issue.kind === "merchant" || issue.kind === "badDates" || issue.kind === "capHigh"
            return (
              <div key={issue.kind} className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs">
                <span className="flex min-w-0 flex-1 basis-48 items-start gap-2 leading-snug">
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      isHard ? "bg-red-500 dark:bg-red-400" : "bg-amber-500 dark:bg-amber-400",
                    )}
                  />
                  <span id={`${id}-${issue.kind}`} className="min-w-0 text-foreground/90">{describe(issue)}</span>
                </span>
                {fix && (
                  <button type="button" data-fix onClick={fix.run} disabled={pending} aria-describedby={`${id}-${issue.kind}`} className={pillFixClass}>
                    {fix.label}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Smooth collapsible rights drawer */}
      <div className="border-t border-border/60 text-xs">
        <button
          type="button"
          aria-expanded={rightsOpen}
          aria-controls={`${id}-rights`}
          onClick={() => setRightsOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left font-medium text-muted-foreground outline-none transition-colors hover:bg-muted/25 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50"
        >
          <span>{t.rightsTitle}</span>
          <ChevronDown
            aria-hidden
            className={cn("size-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none", rightsOpen && "rotate-180")}
          />
        </button>
        <div
          id={`${id}-rights`}
          aria-hidden={!rightsOpen || undefined}
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
            rightsOpen ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <ul className="list-disc space-y-1 px-7 pb-3 text-[11px] leading-relaxed text-muted-foreground">
              {t.rights.map((line) => (
                <li key={line}>{fill(line, { limit: money(limit) })}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Footer actions */}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 bg-muted/15 px-3.5 py-2.5">
        {onDecline && (
          <button
            type="button"
            onClick={onDecline}
            disabled={pending}
            className={cn(pillBtnClass, "border border-border/80 bg-background text-foreground hover:bg-accent dark:bg-muted/30")}
          >
            {t.decline}
          </button>
        )}
        <button
          ref={approveRef}
          type="button"
          onClick={approve}
          aria-disabled={pending || undefined}
          aria-describedby={[describedBy, warnings.length ? `${id}-summary` : ""].filter(Boolean).join(" ") || undefined}
          className={cn(
            pillBtnClass,
            asked && warnings.length
              ? "bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-400 dark:text-amber-950"
              : "bg-foreground text-background hover:opacity-90",
          )}
        >
          {pending && <Loader2 aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />}
          {asked && warnings.length ? t.approveAnyway : t.approve}
        </button>
      </div>

      <span role="status" className="sr-only">{status}</span>
    </div>
  )
}
