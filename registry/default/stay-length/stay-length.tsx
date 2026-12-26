"use client"

// Bollard UI — stay-length · MIT licence · https://bollard-ui.vercel.app/components/stay-length

import * as React from "react"
import { ArrowLeftRight, ArrowRight, CalendarRange, MoonStar, PartyPopper } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

/** A date range as calendar dates ("2026-11-03"), never times, so time zones can't shift a day. */
export interface DateRange {
  start: string
  end: string
}

export interface Holiday {
  date: string
  name: string
}

const DAY = 86_400_000
const toTime = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number)
  return Date.UTC(y, m - 1, d)
}
const isDate = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(toTime(iso))
/** "2026-11-03" plus n days, in calendar days. */
export const addDays = (iso: string, n: number) => new Date(toTime(iso) + n * DAY).toISOString().slice(0, 10)
const weekday = (iso: string) => new Date(toTime(iso)).getUTCDay()

/** "Mon 3 Nov", or "Mon 3 Nov 2026" when asked. */
export function formatDay(iso: string, locale = "en-GB", withYear = false) {
  return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: withYear ? "numeric" : undefined, timeZone: "UTC" })
    .format(toTime(iso))
    .replace(",", "")
}

/**
 * Counts a range both ways: nights (check-out minus check-in, how stays are
 * billed) and days (inclusive, how leave is counted), plus the weekend days
 * and holidays inside it.
 */
export function measureRange({ start, end }: DateRange, { weekend = [0, 6], holidays = [] }: { weekend?: number[]; holidays?: Holiday[] } = {}) {
  const nights = Math.round((toTime(end) - toTime(start)) / DAY)
  const dates = Array.from({ length: Math.max(0, nights + 1) }, (_, i) => addDays(start, i))
  const off = dates.filter((d) => weekend.includes(weekday(d)) || holidays.some((h) => h.date === d))
  return { nights, days: nights + 1, dates, off, workingDays: dates.length - off.length, holidays: holidays.filter((h) => dates.includes(h.date)) }
}

/** Every sentence the component writes. `{…}` placeholders are filled in; counts use the singular/plural pairs. */
export const STAY_LENGTH_MESSAGES = {
  night: "{n} night", nights: "{n} nights",
  day: "{n} day", days: "{n} days",
  workingDay: "{n} working day", workingDays: "{n} working days",
  weekendDay: "{n} weekend day", weekendDays: "{n} weekend days",
  /** Joins the last two items of a list: "2 weekend days and Diwali". */
  and: " and ",
  endBeforeStart: "{end} is before {start}.",
  swap: "Swap dates",
  sameDay: "Same day in and out is 0 nights.",
  checkOut: "Check out {date}",
  daysNotNights: "That's {expected} days but {nights}.",
  makeNights: "Make it {expected} nights",
  leaveBothEnds: "{start} to {end} is {days} days off, counting both.",
  makeDays: "Make it {expected} days",
  lastNightOrLeaving: "Is {date} the morning you leave, or your last night?",
  lastNight: "Last night, out {date}",
  leaving: "Leaving {date}",
  includesOff: "Includes {what}: {workingDays} of leave.",
  onlyWorkingDays: "Only {start} – {end}",
  overHolidays: "Over {holidays}: check prices and opening.",
  stayAfter: "Last night {last}, out {end} morning",
  leaveAfter: "Back at work {date}",
}
export type StayLengthMessages = typeof STAY_LENGTH_MESSAGES

export interface StayLengthProps extends Omit<React.ComponentProps<"div">, "defaultValue"> {
  /** "stay" counts nights between check-in and check-out; "leave" counts the days off, both inclusive. */
  mode?: "stay" | "leave"
  /** Controlled range. */
  value?: DateRange
  /** Initial range when uncontrolled. */
  defaultValue?: DateRange
  /** Called with the date range after every change. */
  onValueChange?: (range: DateRange) => void
  /** The length the person asked for elsewhere ("7 nights" in search), to catch an off-by-one. */
  expected?: number
  /** Week days that aren't working days, 0 = Sunday. */
  weekend?: number[]
  /** Public holidays, from your calendar source. */
  holidays?: Holiday[]
  /** Locale for date formatting. */
  locale?: string
  /** Label of the start date. */
  startLabel?: string
  /** Label of the end date. */
  endLabel?: string
  /** Overrides any of the sentences in `STAY_LENGTH_MESSAGES`, e.g. to translate them. */
  messages?: Partial<StayLengthMessages>
}

const STAY_KEYFRAMES = `
@keyframes bollard-stay-pop { from { opacity: 0; transform: scale(0.75); } to { opacity: 1; transform: scale(1); } }
@keyframes bollard-stay-enter { from { opacity: 0; transform: translate3d(0, 4px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@media (prefers-reduced-motion: no-preference) {
  [data-stay-node] { animation: bollard-stay-pop 240ms cubic-bezier(.16,1,.3,1) both; }
  [data-stay-enter] { animation: bollard-stay-enter 200ms cubic-bezier(.16,1,.3,1) both; }
}
`

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, k: string) => (k in values ? String(values[k]) : match))

const weekdayInitial = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" }).format(toTime(iso))

/**
 * Calm visual timeline showing why nights ≠ days (stay mode) and why
 * weekends/holidays don't burn leave (leave mode). Tooltip-only so keyboard
 * and screen-reader flows remain focused on the date inputs and fix pills.
 */
function DayStrip({
  mode,
  dates,
  nights,
  workingDays,
  weekend,
  holidays,
  locale,
  ambiguousEnd,
}: {
  mode: "stay" | "leave"
  dates: string[]
  nights: number
  workingDays: number
  weekend: number[]
  holidays: Holiday[]
  locale: string
  ambiguousEnd: boolean
}) {
  if (nights < 0 || dates.length === 0) return null

  const holidayMap = new Map(holidays.map((h) => [h.date, h.name]))
  const isOff = (iso: string) => weekend.includes(weekday(iso)) || holidayMap.has(iso)

  // Ranges over 14 days collapse gracefully to a compact proportional summary bar.
  if (dates.length > 14) {
    const activeCount = mode === "stay" ? nights : workingDays
    const ratio = dates.length > 0 ? Math.min(1, Math.max(0, activeCount / dates.length)) : 0
    return (
      <div aria-hidden className="space-y-1.5 pt-1">
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            style={{ transform: `scaleX(${ratio})`, transformOrigin: "left center" }}
            className={cn(
              "h-full w-full rounded-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
              mode === "stay" ? "bg-foreground" : "bg-foreground/85",
            )}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
          <span>{formatDay(dates[0], locale)}</span>
          <span>{mode === "stay" ? `${nights} nights` : `${workingDays} of ${dates.length} working days`}</span>
          <span>{formatDay(dates[dates.length - 1], locale)}</span>
        </div>
      </div>
    )
  }

  if (mode === "stay") {
    return (
      <div aria-hidden className="overflow-x-auto py-1">
        <div className="flex min-w-max items-start">
          {dates.map((iso, i) => {
            const isCheckOut = i === dates.length - 1 && nights > 0
            const holiday = holidayMap.get(iso)
            const dayLabel = formatDay(iso, locale)
            const title = isCheckOut
              ? `Check-out · ${dayLabel}`
              : holiday
                ? `Night ${i + 1} · ${dayLabel} (${holiday})`
                : `Night ${i + 1} · ${dayLabel}`
            return (
              <div key={iso} className="flex flex-col items-center gap-1.5">
                <div className="flex items-center">
                  <span
                    data-stay-node=""
                    title={title}
                    style={{ animationDelay: `${i * 22}ms` }}
                    className={cn(
                      "relative grid size-3 shrink-0 place-items-center rounded-full transition-[background-color,border-color,transform] duration-200 motion-reduce:transition-none",
                      isCheckOut
                        ? ambiguousEnd
                          ? "border-2 border-dashed border-amber-500 bg-background dark:border-amber-400"
                          : "border-2 border-foreground bg-background"
                        : holiday
                          ? "bg-amber-500 ring-2 ring-amber-500/25 dark:bg-amber-400"
                          : "bg-foreground",
                    )}
                  />
                  {i < dates.length - 1 && (
                    <span
                      title={`Night ${i + 1} · ${dayLabel}`}
                      className={cn(
                        "h-[2px] w-6 shrink-0 transition-colors duration-200 sm:w-8",
                        holiday ? "bg-amber-500/70 dark:bg-amber-400/70" : "bg-foreground/75",
                      )}
                    />
                  )}
                </div>
                <span
                  className={cn(
                    "self-start pl-[1px] font-mono text-[10px] leading-none",
                    isCheckOut && ambiguousEnd
                      ? "font-semibold text-amber-700 dark:text-amber-400"
                      : holiday
                        ? "font-medium text-amber-700 dark:text-amber-400"
                        : "text-muted-foreground",
                  )}
                >
                  {weekdayInitial(iso, locale)}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // Leave mode: working days burned as solid pills, weekends dashed/muted, holidays amber.
  return (
    <div aria-hidden className="overflow-x-auto py-1">
      <div className="flex min-w-max items-end gap-1.5">
        {dates.map((iso, i) => {
          const holiday = holidayMap.get(iso)
          const wknd = weekend.includes(weekday(iso))
          const off = isOff(iso)
          const title = holiday
            ? `${formatDay(iso, locale)} · ${holiday} (holiday)`
            : wknd
              ? `${formatDay(iso, locale)} · Weekend`
              : `${formatDay(iso, locale)} · Leave day`
          return (
            <div key={iso} title={title} className="flex flex-col items-center gap-1.5">
              <span
                data-stay-node=""
                style={{ animationDelay: `${i * 22}ms` }}
                className={cn(
                  "block w-6 rounded-sm transition-[background-color,border-color,transform] duration-200 sm:w-7 motion-reduce:transition-none",
                  holiday
                    ? "h-2.5 border border-amber-500/50 bg-amber-500/30 dark:border-amber-400/50 dark:bg-amber-400/25"
                    : off
                      ? "h-2 border border-dashed border-foreground/25 bg-muted/40"
                      : "h-4 bg-foreground",
                )}
              />
              <span
                className={cn(
                  "font-mono text-[10px] leading-none",
                  holiday
                    ? "font-semibold text-amber-700 dark:text-amber-400"
                    : off
                      ? "text-muted-foreground/65"
                      : "font-medium text-foreground/85",
                )}
              >
                {weekdayInitial(iso, locale)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * A date range that reads itself back ("Mon 3 Nov – Sun 9 Nov · 6 nights,
 * 7 days") and catches the off-by-one people make with stays and leave: an
 * end before the start, nights confused with days, a check-out that is
 * really the last night, and weekends or holidays that change what leave
 * costs, each with a one-tap fix.
 */
export function StayLength({
  mode = "stay",
  value,
  defaultValue = { start: "", end: "" },
  onValueChange,
  expected,
  weekend = [0, 6],
  holidays = [],
  locale = "en-GB",
  startLabel = mode === "stay" ? "Check-in" : "First day off",
  endLabel = mode === "stay" ? "Check-out" : "Last day off",
  messages,
  className,
  ...props
}: StayLengthProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const [kept, setKept] = React.useState<string>()
  const [focused, setFocused] = React.useState<"start" | "end" | null>(null)
  const range = value ?? inner
  const id = React.useId()
  const set = (next: DateRange) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  const ready = isDate(range.start) && isDate(range.end)
  const m = ready ? measureRange(range, { weekend, holidays }) : null
  const year = ready && range.start.slice(0, 4) !== range.end.slice(0, 4)
  const day = (iso: string) => formatDay(iso, locale, year)
  const key = `${range.start}|${range.end}`
  const holidayNames = m?.holidays.map((h) => `${h.name} (${day(h.date)})`) ?? []
  const t = { ...STAY_LENGTH_MESSAGES, ...messages }
  const plural = (n: number, unit: "night" | "day" | "workingDay" | "weekendDay") => fill(n === 1 ? t[unit] : t[`${unit}s`], { n })
  const list = (items: string[]) => (items.length > 1 ? items.slice(0, -1).join(", ") + t.and + items[items.length - 1] : (items[0] ?? ""))

  type Issue = { icon: typeof MoonStar; text: string; fixLabel?: string; next?: DateRange; error?: boolean; keep?: string }
  let issue: Issue | null = null
  if (m && m.nights < 0) issue = { icon: ArrowLeftRight, error: true, text: fill(t.endBeforeStart, { end: endLabel, start: startLabel.toLowerCase() }), fixLabel: t.swap, next: { start: range.end, end: range.start } }
  else if (m && mode === "stay" && m.nights === 0) issue = { icon: MoonStar, error: true, text: t.sameDay, fixLabel: fill(t.checkOut, { date: day(addDays(range.start, 1)) }), next: { ...range, end: addDays(range.start, 1) } }
  else if (m && expected !== undefined && mode === "stay" && m.days === expected && m.nights !== expected)
    issue = { icon: MoonStar, text: fill(t.daysNotNights, { expected, nights: plural(m.nights, "night") }), fixLabel: fill(t.makeNights, { expected }), next: { ...range, end: addDays(range.start, expected) } }
  else if (m && expected !== undefined && mode === "leave" && m.nights === expected && m.days !== expected)
    issue = { icon: CalendarRange, text: fill(t.leaveBothEnds, { start: day(range.start), end: day(range.end), days: m.days }), fixLabel: fill(t.makeDays, { expected }), next: { ...range, end: addDays(range.start, expected - 1) } }
  else if (m && mode === "stay" && expected === undefined && m.days % 7 === 0 && kept !== key)
    // Mon–Sun reads as "a week", but it's 6 nights: ask whether the end is the morning they leave or the last night.
    issue = { icon: MoonStar, text: fill(t.lastNightOrLeaving, { date: day(range.end) }), fixLabel: fill(t.lastNight, { date: day(addDays(range.end, 1)) }), next: { ...range, end: addDays(range.end, 1) }, keep: fill(t.leaving, { date: day(range.end) }) }
  else if (m && mode === "leave" && m.off.length) {
    const lead = m.dates.findIndex((d) => !m.off.includes(d))
    const trail = [...m.dates].reverse().findIndex((d) => !m.off.includes(d))
    const trimmed = lead > 0 || trail > 0 ? { start: m.dates[Math.max(lead, 0)], end: m.dates[m.dates.length - 1 - Math.max(trail, 0)] } : undefined
    const weekendDays = m.off.length - m.holidays.length
    const what = list([weekendDays ? plural(weekendDays, "weekendDay") : "", ...holidayNames].filter(Boolean))
    issue = {
      icon: PartyPopper,
      text: fill(t.includesOff, { what, workingDays: plural(m.workingDays, "workingDay") }),
      fixLabel: trimmed && m.workingDays ? fill(t.onlyWorkingDays, { start: day(trimmed.start), end: day(trimmed.end) }) : undefined,
      next: trimmed,
    }
  } else if (m && mode === "stay" && holidayNames.length) issue = { icon: PartyPopper, text: fill(t.overHolidays, { holidays: list(holidayNames) }) }

  const readback = m && m.nights >= 0 && (mode === "stay" ? `${plural(m.nights, "night")}, ${plural(m.days, "day")}` : `${plural(m.days, "day")}, ${plural(m.workingDays, "workingDay")}`)
  // Leave ends with the next working day, skipping the weekend and holidays after it.
  let back = ready ? addDays(range.end, 1) : ""
  while (back && (weekend.includes(weekday(back)) || holidays.some((h) => h.date === back))) back = addDays(back, 1)
  const after = m && m.nights >= 0 && (mode === "stay" ? (m.nights > 0 ? fill(t.stayAfter, { last: day(addDays(range.end, -1)), end: day(range.end) }) : "") : fill(t.leaveAfter, { date: day(back) }))

  const uiState = mapFieldState({ failed: !!issue?.error, warning: !!issue && !issue.error, passed: !!m && !issue })
  const ambiguousEnd = Boolean(m && mode === "stay" && expected === undefined && m.days % 7 === 0 && kept !== key && !issue?.error)

  const fixPrimary =
    "group/fix inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-foreground px-3 text-xs font-medium text-background outline-none transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] hover:opacity-90 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:transform-none"
  const fixSecondary =
    "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border bg-transparent px-3 text-xs font-medium text-foreground outline-none transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] hover:border-foreground/30 hover:bg-muted/60 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:transform-none"

  return (
    <div data-ui-state={uiState} data-slot="stay-length" className={cn("grid w-full max-w-sm gap-3", className)} {...props}>
      <style>{STAY_KEYFRAMES}</style>

      {/* Clean open-hairline date pair — exact sibling typography */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2.5 sm:gap-3">
        {(["start", "end"] as const).map((part, idx) => (
          <React.Fragment key={part}>
            <div className="relative grid min-w-0 gap-1">
              <label htmlFor={`${id}-${part}`} className="w-fit text-sm font-medium tracking-tight">
                {part === "start" ? startLabel : endLabel}
              </label>
              <div className="relative border-b border-border transition-colors duration-200 hover:border-foreground/30">
                <input
                  id={`${id}-${part}`}
                  type="date"
                  value={range[part]}
                  min={part === "end" && mode === "stay" ? range.start || undefined : undefined}
                  onFocus={() => setFocused(part)}
                  onBlur={() => setFocused(null)}
                  onChange={(e) => set({ ...range, [part]: e.target.value })}
                  aria-invalid={issue?.error || undefined}
                  aria-describedby={`${id}-read`}
                  className="h-9 w-full min-w-0 bg-transparent text-base font-medium tabular-nums outline-none dark:[color-scheme:dark] md:text-sm"
                />
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-x-0 -bottom-px h-[2px] origin-left transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                    issue?.error
                      ? "scale-x-100 bg-destructive"
                      : issue && part === "end"
                        ? "scale-x-100 bg-amber-500 dark:bg-amber-400"
                        : focused === part
                          ? "scale-x-100 bg-foreground"
                          : "scale-x-0 bg-foreground",
                  )}
                />
              </div>
            </div>
            {idx === 0 && (
              <span
                aria-hidden
                className="flex h-9 items-center text-muted-foreground transition-colors duration-200"
              >
                {issue?.error && m && m.nights < 0 ? (
                  <ArrowLeftRight className="size-3.5 text-destructive" />
                ) : (
                  <ArrowRight className="size-3.5" />
                )}
              </span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Visual Night / Leave strip */}
      {m && m.nights >= 0 && (
        <DayStrip
          mode={mode}
          dates={m.dates}
          nights={m.nights}
          workingDays={m.workingDays}
          weekend={weekend}
          holidays={holidays}
          locale={locale}
          ambiguousEnd={ambiguousEnd}
        />
      )}

      {/* Quiet readback & inline fix pills */}
      <div id={`${id}-read`} aria-live="polite" className="grid min-h-6 gap-1.5 text-xs">
        {readback && (
          <p className="text-xs leading-snug">
            <span className="font-medium text-foreground">{day(range.start)} – {day(range.end)}</span>{" "}
            <span key={readback} data-stay-enter="" className="whitespace-nowrap text-muted-foreground tabular-nums">
              · {readback}
            </span>
          </p>
        )}
        {after && !issue?.error && <p className="text-xs text-muted-foreground">{after}</p>}
        {issue && (
          <div data-stay-enter="" role={issue.error ? "alert" : undefined} className="space-y-2 pt-0.5">
            <p className={cn("flex items-start gap-1.5 text-xs leading-snug", issue.error ? "text-destructive" : "text-amber-700 dark:text-amber-400")}>
              <issue.icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              <span>{issue.text}</span>
            </p>
            {(issue.fixLabel && issue.next) || issue.keep ? (
              <div className="flex flex-wrap items-center gap-2">
                {issue.fixLabel && issue.next && (
                  <button
                    type="button"
                    onClick={() => issue.next && set(issue.next)}
                    className={cn(
                      fixPrimary,
                      issue.error && "bg-destructive text-white hover:bg-destructive/90",
                    )}
                  >
                    <span>{issue.fixLabel}</span>
                    <ArrowRight aria-hidden className="size-3 transition-transform duration-150 group-hover/fix:translate-x-0.5 motion-reduce:transform-none" />
                  </button>
                )}
                {issue.keep && (
                  <button type="button" onClick={() => setKept(key)} className={fixSecondary}>
                    {issue.keep}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
