"use client"

// Bollard UI — cheque-check · MIT licence · https://bollard-ui.vercel.app/components/cheque-check

import * as React from "react"
import { CalendarCheck, CalendarX, Landmark } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  FieldHazardStatus,
  FieldNotice,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import { checkCheque, fromDayNumber, parseChequeDate, withYear, type ChequeCorrection, type ChequeDetails, type ChequeIssue, type ChequeMode, type ChequeRules } from "./cheque"

export { checkCheque, dayNumber, fromDayNumber, lastValidDay, parseChequeDate, sameDateLimit, withYear, type ChequeCorrection, type ChequeDetails, type ChequeIssue, type ChequeMode, type ChequeReadback, type ChequeRules, type ParsedChequeDate } from "./cheque"

/** Every visible string. `{date}`, `{from}`, `{until}`, `{days}`, `{year}` and `{fixed}` are filled in. */
export const CHEQUE_CHECK_MESSAGES = {
  dateLabel: "Date on the cheque",
  datePlaceholder: "DD MM YYYY",
  amountLabel: "Amount",
  correctedLabel: "Anything crossed out or overwritten?",
  corrections: { none: "Nothing", date: "The date", amount: "The amount", payee: "The payee name" } as Record<ChequeCorrection, string>,
  windowReceive: "Deposit between {from} and {until}",
  windowIssue: "They can deposit it from {from} to {until}",
  windowHint: "Valid for {months} months from its date (RBI).",
  incomplete: "Write the date in full: day, month and year.",
  month: "There's no month {month}. Check the middle two boxes.",
  noSuchDay: "There's no {date}. The bank will return it: correct the date and sign in full beside it.",
  shortYear: "Write the year in full ({year}). The boxes have room for four digits, and a two-digit year is easy to alter.",
  stale: "Too late: the last safe day to deposit was {date}. Banks don't pay a cheque more than {months} months after its date, so ask for a fresh one.",
  staleIssue: "Dated more than {months} months ago, so the bank won't pay it. Write today's date instead.",
  fixToday: "Use today, {date}",
  lastDay: "Today, {date}, is exactly {months} months from its date. On the usual legal reading it still counts, but some banks treat it as expired: deposit it at the branch today, or ask for a fresh cheque.",
  lastYear: "This date is a year ago, so the cheque is already expired. Did you mean {year}?",
  soon: "Only {days} left: deposit it by {date}. A cheque that misses the date has to be reissued.",
  postDated: "Post-dated: the bank won't pay it before {date}. Hold it and deposit on or after that day.",
  postDatedIssue: "Post-dated to {date}. Keep the money in the account on that day: a bounced cheque can lead to a case under section 138 of the Negotiable Instruments Act.",
  corrected: "A cheque with a changed {field} is rejected in clearing. Only the date may be corrected, so write a fresh cheque.",
  correctedFields: { amount: "amount", payee: "payee name" },
  dateCorrected: "Date corrections are allowed. Sign in full beside the change, or the bank may return it.",
  positivePayIssue: "Confirm this cheque in your bank's Positive Pay (app, net banking or branch) before you hand it over.",
  positivePayIssueMandatory: "Confirm it in Positive Pay first: many banks return cheques of {limit} and above without it.",
  positivePayReceive: "Ask the payer to confirm it in their bank's Positive Pay, or it may be returned.",
  fixYear: "Use {year}",
  fixLastDay: "Use {fixed}",
  fixFullYear: "Write {year}",
  fixed: "Date changed to {fixed}.",
  ok: "Fine to deposit.",
  okIssue: "Looks right.",
  days: (n: number) => (n === 1 ? "1 day" : `${n} days`),
  /** Marker on the deposit-window strip. */
  todayMarker: "Today",
}

export type ChequeCheckMessages = typeof CHEQUE_CHECK_MESSAGES

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))

const inputClass = cn(fieldControlClass, "aria-invalid:border-red-500/70")

/** The payable window on a line, with today placed before, inside or after it. */
function DepositStrip({ from, until, today, label, fromText, untilText }: { from: number; until: number; today?: number; label: string; fromText: string; untilText: string }) {
  const start = Math.min(from, today ?? from)
  const end = Math.max(until, today ?? until)
  const span = Math.max(1, end - start)
  const at = (n: number) => `${((n - start) / span) * 100}%`
  const where = today === undefined ? "unknown" : today < from ? "before" : today > until ? "after" : "inside"
  return (
    <div aria-hidden data-deposit-window={where} className="px-4 pt-6 pb-1">
      <div className="relative h-2 rounded-full bg-muted">
        <span
          className={cn("absolute inset-y-0 rounded-full", where === "inside" ? "bg-emerald-500/70" : "bg-muted-foreground/30")}
          style={{ left: at(from), width: `calc(${at(until)} - ${at(from)})` }}
        />
        {today !== undefined && (
          <span className="absolute -top-5 flex -translate-x-1/2 flex-col items-center" style={{ left: at(today) }}>
            <span
              className={cn(
                "rounded-sm px-1 text-[10px] leading-4 font-medium",
                where === "inside" ? "bg-emerald-600 text-white" : "bg-red-600 text-white",
              )}
            >
              {label}
            </span>
            <span className={cn("h-3 w-0.5", where === "inside" ? "bg-emerald-600" : "bg-red-600")} />
          </span>
        )}
      </div>
      <div className="mt-1 flex justify-between gap-2 text-[10px] text-muted-foreground tabular-nums">
        <span>{fromText}</span>
        <span>{untilText}</span>
      </div>
    </div>
  )
}

export interface ChequeCheckProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Controlled cheque details. */
  value?: ChequeDetails
  /** Initial details when uncontrolled. */
  defaultValue?: ChequeDetails
  /** Called on every edit and one-tap fix. */
  onValueChange?: (value: ChequeDetails) => void
  /** "receive": you are about to deposit it. "issue": you are writing it. Default "receive". */
  mode?: ChequeMode
  /** "Today" in epoch ms, for deterministic rendering. Read from the clock after mount when omitted. */
  now?: number
  /** Validity, Positive Pay thresholds and the "deposit soon" window. */
  rules?: ChequeRules
  /** Locale for dates and money. */
  locale?: string
  /** ISO currency code for the amount. */
  currency?: string
  /** Hides the amount field when the amount doesn't matter to you. */
  showAmount?: boolean
  /** Any visible string. */
  messages?: Partial<ChequeCheckMessages>
}

/**
 * Stops a cheque being deposited after it has expired, before its date, or with a correction clearing will reject.
 * It reads the date the way it's written in the boxes (so 31 April is caught), shows the exact deposit window under
 * RBI's 3-month rule, catches a January cheque carrying last year's date, and says when Positive Pay is needed.
 */
export function ChequeCheck({
  value,
  defaultValue,
  onValueChange,
  mode = "receive",
  now: nowProp,
  rules,
  locale = "en-IN",
  currency = "INR",
  showAmount = true,
  messages,
  className,
  "aria-describedby": describedBy,
  ...props
}: ChequeCheckProps) {
  const t = { ...CHEQUE_CHECK_MESSAGES, ...messages }
  const [inner, setInner] = React.useState<ChequeDetails>(defaultValue ?? { date: "" })
  const [clock, setClock] = React.useState<number>()
  const [status, setStatus] = React.useState("")
  const dateRef = React.useRef<HTMLInputElement>(null)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const id = React.useId()
  const details: ChequeDetails = value && typeof value === "object" ? value : inner
  const nowMs = nowProp ?? clock

  React.useEffect(() => {
    if (nowProp === undefined) setClock(Date.now())
  }, [nowProp])

  const today = nowMs === undefined || !Number.isFinite(nowMs) ? undefined : (() => {
    const d = new Date(nowMs)
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
  })()
  const read = checkCheque(details, today, mode, rules)
  const months = rules?.validityMonths ?? 3
  const day = (n: number) => {
    const { year, month, day: d } = fromDayNumber(n)
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month - 1, d))
  }
  const monthName = (m: number, d: number) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(Date.UTC(2024, m - 1, Math.min(d, 28))).replace(/\d+/, String(d))

  const money = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(n)
  // The amount keeps its own text so "12." or "1,00,000" can be typed; the number is what's committed.
  const [amountText, setAmountText] = React.useState(details.amount == null ? "" : String(details.amount))
  React.useEffect(() => {
    const parsed = Number(amountText.replace(/[^\d.]/g, ""))
    if ((details.amount ?? null) !== (amountText.trim() && Number.isFinite(parsed) ? parsed : null)) setAmountText(details.amount == null ? "" : String(details.amount))
    // Only re-sync when the value changes from outside.
  }, [details.amount])

  const commit = (next: ChequeDetails) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  // One hidden status, debounced, so typing isn't read out keystroke by keystroke.
  const summary = read.issues.length ? read.issues.map((i) => describe(i)).join(" ") : ""
  React.useEffect(() => {
    const timer = setTimeout(() => setStatus(summary), 700)
    return () => clearTimeout(timer)
  }, [summary])

  function describe(issue: ChequeIssue): string {
    switch (issue.kind) {
      case "incomplete": return t.incomplete
      case "month": return fill(t.month, { month: parseChequeDate(details.date).month ?? "" })
      case "noSuchDay": return fill(t.noSuchDay, { date: monthName(issue.month, issue.day) })
      case "shortYear": return fill(t.shortYear, { year: issue.year })
      case "stale": return fill(mode === "issue" ? t.staleIssue : t.stale, { date: day(issue.expired), months })
      case "lastDay": return fill(t.lastDay, { date: day(issue.day), months })
      case "lastYear": return fill(t.lastYear, { year: issue.suggested })
      case "soon": return fill(t.soon, { days: t.days(issue.days), date: day(issue.until) })
      case "postDated": return fill(t.postDated, { date: day(issue.from) })
      case "postDatedIssue": return fill(t.postDatedIssue, { date: day(issue.from) })
      case "corrected": return fill(t.corrected, { field: t.correctedFields[issue.field] })
      case "dateCorrected": return t.dateCorrected
      case "positivePay": return mode === "issue" ? (issue.mandatory ? fill(t.positivePayIssueMandatory, { limit: money(rules?.positivePayMandatoryFrom ?? 500000) }) : t.positivePayIssue) : t.positivePayReceive
    }
  }

  const fixFor = (issue: ChequeIssue): { label: string; date: string } | null => {
    if (issue.kind === "lastYear") return { label: fill(t.fixYear, { year: issue.suggested }), date: withYear(details.date, issue.suggested) }
    if (issue.kind === "stale" && mode === "issue" && today !== undefined) {
      const { year, month, day: d } = fromDayNumber(today)
      return { label: fill(t.fixToday, { date: day(today) }), date: `${String(d).padStart(2, "0")}-${String(month).padStart(2, "0")}-${year}` }
    }
    if (issue.kind === "shortYear") return { label: fill(t.fixFullYear, { year: issue.year }), date: withYear(details.date, issue.year) }
    if (issue.kind === "noSuchDay" && mode === "issue") {
      const p = parseChequeDate(details.date)
      const last = new Date(Date.UTC(p.year ?? 2000, issue.month, 0)).getUTCDate()
      const date = `${last}-${String(issue.month).padStart(2, "0")}-${p.year ?? ""}`
      return { label: fill(t.fixLastDay, { fixed: monthName(issue.month, last) }), date }
    }
    return null
  }

  const applyFix = (date: string) => {
    commit({ ...details, date })
    setStatus(fill(t.fixed, { fixed: date }))
    requestAnimationFrame(() => (rootRef.current?.querySelector<HTMLElement>("[data-fix]") ?? dateRef.current)?.focus())
  }

  const dateInvalid = read.issues.some((i) => ["incomplete", "month", "noSuchDay", "stale", "lastYear"].includes(i.kind))
  const danger = read.blocked
  // Show what the bank will read: the parsed date when it's readable, else the digits as typed.
  const parsedDate = parseChequeDate(details.date)
  const digits = parsedDate.ok && !parsedDate.shortYear
    ? `${String(parsedDate.day).padStart(2, "0")}${String(parsedDate.month).padStart(2, "0")}${parsedDate.year}`
    : (details.date ?? "").replace(/\D/g, "").slice(0, 8)
  const isInfo = (issue: ChequeIssue) => issue.kind === "dateCorrected" || issue.kind === "positivePay" || issue.kind === "postDatedIssue"
  const isSevere = (issue: ChequeIssue) => ["incomplete", "month", "noSuchDay", "stale", "lastYear", "corrected"].includes(issue.kind)
  const uiState = mapFieldState({
    failed: danger,
    warning: read.issues.some((i) => !isInfo(i)),
    passed: read.from !== undefined && read.issues.length === 0,
  })
  const windowText = read.from !== undefined && read.until !== undefined ? fill(mode === "issue" ? t.windowIssue : t.windowReceive, { from: day(read.from), until: day(read.until) }) : ""

  return (
    <div
      ref={rootRef}
      data-slot="cheque-check"
      data-state={danger ? "blocked" : read.issues.length ? "warning" : "ok"}
      data-ui-state={uiState}
      className={cn("w-full max-w-md space-y-3 rounded-xl border bg-card p-4 text-sm text-card-foreground", className)}
      {...props}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <label htmlFor={`${id}-date`} className="text-sm font-medium">{t.dateLabel}</label>
          <input
            ref={dateRef}
            id={`${id}-date`}
            value={details.date ?? ""}
            onChange={(e) => commit({ ...details, date: e.target.value.slice(0, 14) })}
            inputMode="numeric"
            autoComplete="off"
            placeholder={t.datePlaceholder}
            aria-invalid={dateInvalid || undefined}
            aria-describedby={[describedBy, read.issues.length ? `${id}-issues` : ""].filter(Boolean).join(" ") || undefined}
            data-state={dateInvalid ? "failed" : uiState === "warning" ? "warning" : undefined}
            className={cn(inputClass, "mt-1.5 font-mono tracking-wider")}
          />
        </div>
        {/* The CTS date boxes, filled with what was typed, so a missing digit is visible at a glance. */}
        <div aria-hidden className="flex items-end gap-1 font-mono text-sm">
          {["D", "D", "M", "M", "Y", "Y", "Y", "Y"].map((slot, i) => (
            <span key={i} className={cn("grid h-8 w-5 place-items-center sm:w-6 rounded-sm border bg-background tabular-nums dark:bg-input/30", (i === 2 || i === 4) && "ml-1", !digits[i] && "text-muted-foreground/50")}>
              {digits[i] ?? slot}
            </span>
          ))}
        </div>
      </div>

      <div className={cn("grid grid-cols-1 gap-3", showAmount && "sm:grid-cols-2")}>
        {showAmount && (
          <div className="min-w-0">
            <label htmlFor={`${id}-amount`} className="text-sm font-medium">{t.amountLabel}</label>
            <input
              id={`${id}-amount`}
              inputMode="decimal"
              value={amountText}
              onChange={(e) => {
                const text = e.target.value.slice(0, 20)
                const n = Number(text.replace(/[^\d.]/g, ""))
                setAmountText(text)
                commit({ ...details, amount: text.trim() && Number.isFinite(n) ? n : null })
              }}
              className={cn(inputClass, "mt-1.5 tabular-nums")}
            />
            {Number.isFinite(Number(details.amount)) && Number(details.amount) > 0 && <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{money(Number(details.amount))}</p>}
          </div>
        )}
        <div className="min-w-0">
          <label htmlFor={`${id}-corrected`} className="text-sm font-medium">{t.correctedLabel}</label>
          <select
            id={`${id}-corrected`}
            value={details.corrected ?? "none"}
            onChange={(e) => commit({ ...details, corrected: e.target.value as ChequeCorrection })}
            className={cn(inputClass, "mt-1.5 pr-2")}
          >
            {(Object.keys(t.corrections) as ChequeCorrection[]).map((k) => <option key={k} value={k}>{t.corrections[k]}</option>)}
          </select>
        </div>
      </div>

      {read.from !== undefined && read.until !== undefined && (
        <FieldHazardStatus
          state={danger ? "failed" : uiState === "warning" ? "warning" : uiState === "passed" ? "passed" : "idle"}
          title={windowText}
          detail={fill(t.windowHint, { months })}
        >
          <DepositStrip from={read.from} until={read.until} today={today} label={t.todayMarker} fromText={day(read.from)} untilText={day(read.until)} />
        </FieldHazardStatus>
      )}

      {read.issues.length > 0 ? (
        <ul id={`${id}-issues`} className="space-y-1">
          {read.issues.map((issue, i) => {
            const fix = fixFor(issue)
            const action = fix ? (
              <button type="button" data-fix onClick={() => applyFix(fix.date)} aria-describedby={`${id}-i${i}`} className={fieldFixClass}>
                {fix.label}
              </button>
            ) : undefined
            const text = <span id={`${id}-i${i}`}>{describe(issue)}</span>
            return (
              <li key={issue.kind + i}>
                {isInfo(issue) ? (
                  <p className="flex items-start gap-2.5 py-1 pl-3 text-xs text-muted-foreground">
                    {issue.kind === "positivePay" ? <Landmark aria-hidden className="mt-0.5 size-3.5 shrink-0" /> : <CalendarCheck aria-hidden className="mt-0.5 size-3.5 shrink-0" />}
                    <span className="min-w-0 flex-1 break-words">{text}</span>
                    {action}
                  </p>
                ) : (
                  <FieldNotice state={isSevere(issue) ? "failed" : "warning"} icon={<CalendarX />} action={action}>
                    {text}
                  </FieldNotice>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        read.from !== undefined && <FieldNotice state="passed" icon={<CalendarCheck />}>{mode === "issue" ? t.okIssue : t.ok}</FieldNotice>
      )}
      <span role="status" className="sr-only">{status}</span>
    </div>
  )
}
