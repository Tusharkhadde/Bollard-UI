"use client"

// Bollard UI — card-expiry-input · MIT licence · https://bollard-ui.vercel.app/components/card-expiry-input

import * as React from "react"
import { CalendarClock } from "lucide-react"

import { cn } from "@/lib/utils"
import { FieldNotice, fieldControlClass, fieldFixClass, mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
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

const fieldClass = cn(fieldControlClass, "font-mono tabular-nums placeholder:font-sans")
const keyframes = `@keyframes cui-card-expiry-input-flash{0%{background-color:rgb(16 185 129 / .3)}100%{background-color:transparent}}`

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

  let line: React.ReactNode = null
  if (result.kind === "error") {
    line = (
      <div role="alert">
        <FieldNotice state="failed">
          {result.issue === "month" ? fill(t.month, { month: result.month ?? "" }) : fill(t.past, { date: result.expires ? date(result.expires) : "" })}
        </FieldNotice>
      </div>
    )
  } else if (result.kind === "warning") {
    const message = {
      swapped: t.swapped,
      "long-year": t.longYear,
      far: fill(t.far, { years: maxYears }),
      renewal: renewsOn ? fill(t.renewal, { renewal: date(renewsOn) }) : "",
    }[result.issue]
    line = (
      <div data-warning-id={result.issue}>
        <FieldNotice
          state="warning"
          action={
            result.fix && (
              <button type="button" onClick={() => apply(result.fix as string)} className={cn(fieldFixClass, "font-mono")}>
                {fill(t.use, { fix: result.fix })}
              </button>
            )
          }
        >
          {message}
        </FieldNotice>
      </div>
    )
  }

  const expires = result.kind === "ok" || (result.kind === "warning" && result.issue === "renewal") ? result.expires : undefined
  const invalid = result.kind === "error"
  const uiState = mapFieldState({ failed: invalid, warning: result.kind === "warning" })

  return (
    <div data-slot="card-expiry-input" data-ui-state={uiState} className={cn("grid content-start w-full max-w-[16rem] gap-1.5", className)}>
      <style>{keyframes}</style>
      <label htmlFor={inputId} className="w-fit text-sm font-medium">
        {label}
      </label>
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
        data-warning={result.kind === "warning" ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={fieldClass}
        {...props}
      />
      <div id={`${inputId}-status`} aria-live="polite" className="grid min-h-6 gap-1 text-xs">
        {expires && today && (
          <p
            key={flash}
            className={cn(
              "flex w-fit items-center gap-1.5 rounded-sm py-1 pr-1 text-muted-foreground",
              flash > 0 && "motion-safe:animate-[cui-card-expiry-input-flash_400ms_ease-out]",
            )}
          >
            <CalendarClock aria-hidden className="size-3.5 shrink-0" />
            <span>
              <span className="font-medium text-foreground">{fill(t.valid, { date: date(expires) })}</span>
              {" · "}
              {result.kind === "ok" && result.thisMonth ? t.thisMonth : fill(t.left, { left: timeLeft(today, expires) })}
            </span>
          </p>
        )}
        {line}
      </div>
    </div>
  )
}
