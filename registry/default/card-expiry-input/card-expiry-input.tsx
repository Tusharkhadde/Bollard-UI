"use client"

// Bollard UI — card-expiry-input · MIT licence · https://bollard-ui.vercel.app/components/card-expiry-input

import * as React from "react"
import { CalendarClock, CircleAlert, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import { checkExpiry, formatExpiry, timeLeft } from "@/registry/default/card-expiry-input/card-expiry"

export * from "@/registry/default/card-expiry-input/card-expiry"

/** Default messages. `{date}`, `{left}`, `{month}`, `{years}`, `{fix}`, `{renewal}` are filled in. */
export const CARD_EXPIRY_MESSAGES = {
  valid: "Valid through {date}",
  left: "{left} left",
  thisMonth: "Expires at the end of this month",
  month: "There's no month {month}. Months run 01–12.",
  past: "This card expired on {date}.",
  swapped: "Looks like the year came first.",
  longYear: "Use the 2-digit year printed on the card.",
  far: "That's more than {years} years away. Check the year.",
  renewal: "It runs out before the {renewal} renewal, so that charge would fail.",
  use: "Use {fix}",
}

export interface CardExpiryInputProps
  extends Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> {
  /** Visible label. */
  label?: string
  /** Controlled value, as shown (MM/YY). */
  value?: string
  /** Initial value when uncontrolled. */
  defaultValue?: string
  /** Called with the formatted text, plus `{ month, year }` once it is a valid, unexpired date. */
  onValueChange?: (value: string, expiry: { month: number; year: number } | null) => void
  /** "Today" for the expiry checks. Defaults to the visitor's clock, read after mount. */
  today?: Date
  /** Next date the saved card will be charged. A card that runs out first gets a warning. */
  renewsOn?: Date
  /** Expiries further out than this many years are flagged as a likely wrong year. */
  maxYears?: number
  /** Locale for the dates read back. */
  locale?: string
  /** Override any of the default messages. */
  messages?: Partial<typeof CARD_EXPIRY_MESSAGES>
}

const EXP_KEYFRAMES = `
@keyframes bollard-expiry-flash { 0% { background-color: color-mix(in oklab, var(--color-emerald-400) 32%, transparent); } 100% { background-color: transparent; } }
@media (prefers-reduced-motion: no-preference) {
  [data-expiry-flash] { animation: bollard-expiry-flash 380ms ease-out both; }
}
`

const pillFixClass =
  "inline-flex h-7 shrink-0 items-center rounded-full border border-amber-500/45 bg-amber-500/[0.08] px-2.5 font-mono text-xs font-medium text-amber-900 outline-none transition-[background-color,border-color,transform] duration-150 hover:border-amber-500/70 hover:bg-amber-500/15 active:scale-[0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-amber-400/40 dark:bg-amber-400/[0.1] dark:text-amber-200 motion-reduce:transition-none motion-reduce:transform-none"

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))

/**
 * A card expiry field that types itself into MM/YY and reads the date back as "Valid through
 * 31 Oct 2028", since a card works to the end of its month, not the 1st. It catches month 00 or 13,
 * the year typed first (28/10, or a 2028-10 autofill), a four-digit year, an expired card, a year
 * too far out, and a card that dies before the subscription's next renewal, with one-tap fixes.
 */
export function CardExpiryInput({
  label = "Expiry date",
  value,
  defaultValue = "",
  onValueChange,
  today: todayProp,
  renewsOn,
  maxYears = 20,
  locale = "en-GB",
  messages,
  placeholder = "MM / YY",
  id,
  className,
  ref,
  ...props
}: CardExpiryInputProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const [clock, setClock] = React.useState<Date>()
  const [flash, setFlash] = React.useState(0)
  const autoId = React.useId()
  const inputId = id ?? autoId
  const text = value ?? inner
  const t = { ...CARD_EXPIRY_MESSAGES, ...messages }

  React.useEffect(() => {
    if (!todayProp) setClock(new Date())
  }, [todayProp])
  const today = todayProp ?? clock
  const result = checkExpiry(text, { today, renewsOn, maxYears })
  const date = (d: Date) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(d)

  const commit = (next: string) => {
    const check = checkExpiry(next, { today, renewsOn, maxYears })
    const [mm, yy] = next.split("/")
    const usable = check.kind === "ok" || (check.kind === "warning" && (check.issue === "far" || check.issue === "renewal"))
    if (value === undefined) setInner(next)
    onValueChange?.(next, usable ? { month: Number(mm), year: 2000 + Number(yy) } : null)
  }
  const apply = (fix: string) => {
    commit(fix)
    setFlash((n) => n + 1)
  }

  const expires = result.kind === "ok" || (result.kind === "warning" && result.issue === "renewal") ? result.expires : undefined
  const invalid = result.kind === "error"
  const isWarn = result.kind === "warning"
  const uiState = mapFieldState({ failed: invalid, warning: isWarn, passed: result.kind === "ok" })

  const warningMessage =
    result.kind === "warning"
      ? {
          swapped: t.swapped,
          "long-year": t.longYear,
          far: fill(t.far, { years: maxYears }),
          renewal: renewsOn ? fill(t.renewal, { renewal: date(renewsOn) }) : "",
        }[result.issue]
      : ""

  return (
    <div data-slot="card-expiry-input" data-ui-state={uiState} className={cn("grid w-full max-w-xs content-start gap-2", className)}>
      <style href="bollard-card-expiry-input" precedence="default">{EXP_KEYFRAMES}</style>

      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="w-fit text-sm font-medium tracking-tight text-foreground">
          {label}
        </label>
        {expires && today && (
          <span
            className={cn(
              "font-mono text-[11px] font-medium tabular-nums",
              result.kind === "warning"
                ? "text-amber-700 dark:text-amber-300"
                : result.kind === "ok" && result.thisMonth
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-emerald-700 dark:text-emerald-400",
            )}
          >
            {result.kind === "ok" && result.thisMonth ? "This month" : fill(t.left, { left: timeLeft(today, expires) })}
          </span>
        )}
      </div>

      {/* Open hairline MM / YY checkout line */}
      <input
        ref={ref}
        id={inputId}
        type="text"
        inputMode="numeric"
        autoComplete="cc-exp"
        maxLength={7}
        placeholder={placeholder}
        value={text}
        onChange={(event) => commit(formatExpiry(event.target.value, text))}
        aria-invalid={invalid || undefined}
        aria-describedby={`${inputId}-status`}
        data-warning={isWarn ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={cn(
          "h-9 w-full min-w-0 border-b bg-transparent font-mono text-base font-medium tracking-wider tabular-nums text-foreground outline-none transition-colors duration-150 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground/50 hover:border-foreground/35 focus-visible:border-foreground md:text-sm motion-reduce:transition-none",
          invalid
            ? "border-red-500/85 dark:border-red-400/85"
            : isWarn
              ? "border-amber-500/85 dark:border-amber-400/85"
              : uiState === "passed"
                ? "border-emerald-500/65 dark:border-emerald-400/65"
                : "border-border",
        )}
        {...props}
      />

      <div id={`${inputId}-status`} aria-live="polite" className="grid min-h-5 gap-1.5 text-xs">
        {expires && today && (
          <p
            key={flash}
            data-expiry-flash={flash > 0 ? "" : undefined}
            className="inline-flex w-fit items-center gap-1.5 rounded px-1 text-muted-foreground"
          >
            <CalendarClock aria-hidden className={cn("size-3.5 shrink-0", result.kind === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")} />
            <span className="font-medium text-foreground">{fill(t.valid, { date: date(expires) })}</span>
          </p>
        )}
        {result.kind === "error" && (
          <p role="alert" className="inline-flex items-start gap-1.5 border-l-2 border-l-red-500/75 pl-2.5 text-red-700 dark:text-red-300">
            <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>{result.issue === "month" ? fill(t.month, { month: result.month ?? "" }) : fill(t.past, { date: result.expires ? date(result.expires) : "" })}</span>
          </p>
        )}
        {result.kind === "warning" && (
          <div data-warning-id={result.issue} className="flex flex-col items-start gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
            <span className="inline-flex min-w-0 items-start gap-1.5 text-amber-800 dark:text-amber-200">
              <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              <span>{warningMessage}</span>
            </span>
            {result.fix && (
              <button type="button" onClick={() => apply(result.fix as string)} className={pillFixClass}>
                {fill(t.use, { fix: result.fix })}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
