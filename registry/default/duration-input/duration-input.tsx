"use client"

// Bollard UI — duration-input · MIT licence · https://bollard-ui.vercel.app/components/duration-input

import * as React from "react"
import { Timer } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import {
  compactDuration,
  formatDuration,
  parseDuration,
  type ColonMode,
  type DurationUnit,
} from "@/registry/default/duration-input/duration"

export * from "@/registry/default/duration-input/duration"

/** Default messages. `{typed}`, `{alt}`, `{limit}` are filled in. */
export const DURATION_MESSAGES = {
  error: "Couldn't read that. Try 1h 30m, 90m, 1.5h or 1:30.",
  clock: "{typed} hours means .{digits} of an hour, not {digits} minutes.",
  decimal: "decimal hours",
  ambiguous: "Is {typed} hours and minutes, or minutes and seconds?",
  tooShort: "Shorter than the {limit} minimum.",
  tooLong: "Longer than the {limit} maximum.",
  use: "Use {value}",
  perDay: "{hours}-hour days",
}

export interface DurationInputProps
  extends Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type" | "min" | "max"> {
  /** Visible label. */
  label?: string
  /** Controlled text, as typed. */
  value?: string
  /** Initial text when uncontrolled. */
  defaultValue?: string
  /** Called with the text and the duration in seconds, or null while it can't be read, is ambiguous or out of range. */
  onValueChange?: (text: string, seconds: number | null) => void
  /** Unit of a bare number such as "90". */
  unit?: DurationUnit
  /** How "1:30" is read. "auto" uses min/max and asks when both readings fit. */
  colon?: ColonMode
  /** Smallest allowed duration, in seconds. */
  min?: number
  /** Largest allowed duration, in seconds. */
  max?: number
  /** Hours in a "day", e.g. 8 for work-day estimates. */
  hoursPerDay?: number
  /** Helper text shown while the field is empty. */
  hint?: string
  /** Override any of the default messages. */
  messages?: Partial<typeof DURATION_MESSAGES>
}

const DUR_KEYFRAMES = `
@keyframes bollard-dur-flash { 0% { background-color: color-mix(in oklab, var(--color-emerald-400) 32%, transparent); } 100% { background-color: transparent; } }
@media (prefers-reduced-motion: no-preference) {
  [data-dur-flash] { animation: bollard-dur-flash 380ms ease-out both; }
}
`

const pillFixClass =
  "inline-flex h-7 shrink-0 items-center rounded-full border border-amber-500/45 bg-amber-500/[0.08] px-2.5 text-xs font-medium text-amber-900 outline-none transition-[background-color,border-color,transform] duration-150 hover:border-amber-500/70 hover:bg-amber-500/15 active:scale-[0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-amber-400/40 dark:bg-amber-400/[0.1] dark:text-amber-200 motion-reduce:transition-none motion-reduce:transform-none"

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))

/**
 * A duration field that reads "1h30", "90m", "1.5h", "1:30", "2d 4h" or "PT1H30M" and reads it back in
 * words, so what was understood is never a guess. It catches the timesheet classic, "1.50" typed for
 * 1 h 50 min (decimal hours make it 1 h 30 min), and a "1:30" that could be h:mm or m:ss: it settles
 * that from the min/max limits and asks only when both readings fit. Out-of-range values get a one-tap
 * clamp to the limit.
 */
export function DurationInput({
  label = "Duration",
  value,
  defaultValue = "",
  onValueChange,
  unit = "m",
  colon = "auto",
  min,
  max,
  hoursPerDay = 24,
  hint,
  messages,
  placeholder = "1h 30m",
  id,
  className,
  ref,
  ...props
}: DurationInputProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const [flash, setFlash] = React.useState(0)
  const autoId = React.useId()
  const inputId = id ?? autoId
  const text = value ?? inner
  const t = { ...DURATION_MESSAGES, ...messages }
  const options = { unit, colon, min, max, hoursPerDay }
  const result = parseDuration(text, options)
  const days = /\d\s*d/i.test(text) ? hoursPerDay : undefined
  const words = (s: number) => formatDuration(s, days)

  const seconds = result.kind === "ok" ? result.seconds : null
  const limit = seconds === null ? null : min !== undefined && seconds < min ? min : max !== undefined && seconds > max ? max : null

  const commit = (next: string) => {
    const parsed = parseDuration(next, options)
    const ok = parsed.kind === "ok" && (min === undefined || parsed.seconds >= min) && (max === undefined || parsed.seconds <= max)
    if (value === undefined) setInner(next)
    onValueChange?.(next, ok && parsed.kind === "ok" ? parsed.seconds : null)
  }
  const apply = (s: number) => {
    commit(compactDuration(s, days))
    setFlash((n) => n + 1)
  }

  const typed = text.trim()
  const hasClockWarning = result.kind === "ok" && result.clockMinutes !== undefined
  const hasWarning = result.kind === "ambiguous" || limit !== null || hasClockWarning
  const uiState = mapFieldState({ failed: result.kind === "error", warning: hasWarning, passed: seconds !== null && !hasWarning })

  return (
    <div data-slot="duration-input" data-ui-state={uiState} className={cn("grid w-full max-w-sm gap-2", className)}>
      <style href="bollard-duration-input" precedence="default">{DUR_KEYFRAMES}</style>

      {/* Header with single live readback (never duplicated!) */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="w-fit text-sm font-medium tracking-tight text-foreground">
          {label}
        </label>
        {seconds !== null && !hasClockWarning && (
          <span
            key={flash}
            data-dur-flash={flash > 0 ? "" : undefined}
            className={cn(
              "inline-flex items-center gap-1 rounded px-1 text-xs font-medium tabular-nums",
              hasWarning ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-400",
            )}
          >
            <Timer aria-hidden className="size-3 shrink-0" />
            <span>{words(seconds)}</span>
            {result.kind === "ok" && result.decimal && <span className="font-normal text-muted-foreground">· {t.decimal}</span>}
            {days && hoursPerDay !== 24 && <span className="font-normal text-muted-foreground">· {fill(t.perDay, { hours: hoursPerDay })}</span>}
          </span>
        )}
      </div>

      {/* Open hairline duration input */}
      <input
        ref={ref}
        id={inputId}
        type="text"
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        value={text}
        placeholder={placeholder}
        onChange={(event) => commit(event.target.value)}
        aria-invalid={result.kind === "error" ? true : undefined}
        aria-describedby={`${inputId}-status`}
        data-warning={hasWarning ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={cn(
          "h-9 w-full min-w-0 border-b bg-transparent font-mono text-base font-medium tabular-nums text-foreground outline-none transition-colors duration-150 placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/50 hover:border-foreground/35 focus-visible:border-foreground md:text-sm motion-reduce:transition-none",
          result.kind === "error"
            ? "border-red-500/85 dark:border-red-400/85"
            : hasWarning
              ? "border-amber-500/85 dark:border-amber-400/85"
              : uiState === "passed"
                ? "border-emerald-500/65 dark:border-emerald-400/65"
                : "border-border",
        )}
        {...props}
      />

      <div id={`${inputId}-status`} aria-live="polite" className="grid min-h-5 gap-2 text-xs">
        {result.kind === "error" ? (
          <p role="alert" className="border-l-2 border-l-red-500/75 pl-2.5 text-red-700 dark:text-red-300">
            {t.error}
          </p>
        ) : result.kind === "ambiguous" ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
            <span className="text-amber-800 dark:text-amber-200">{fill(t.ambiguous, { typed })}</span>
            <span className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => apply(result.hm)} className={pillFixClass}>{words(result.hm)}</button>
              <button type="button" onClick={() => apply(result.ms)} className={pillFixClass}>{words(result.ms)}</button>
            </span>
          </div>
        ) : limit !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
            <span className="text-amber-800 dark:text-amber-200">{fill(limit === min ? t.tooShort : t.tooLong, { limit: words(limit) })}</span>
            <button type="button" onClick={() => apply(limit)} className={pillFixClass}>{fill(t.use, { value: words(limit) })}</button>
          </div>
        ) : hasClockWarning && seconds !== null ? (
          <div className="space-y-2.5">
            {/* Proportional Decimal vs Clock comparison bar */}
            {(() => {
              const clockSecs = result.clockMinutes as number
              const maxSecs = Math.max(seconds, clockSecs, 1)
              const decPct = (seconds / maxSecs) * 100
              const clkPct = (clockSecs / maxSecs) * 100
              const number = typed.match(/[\d.,]+/)?.[0] ?? typed
              return (
                <>
                  <div className="space-y-1.5 pt-0.5">
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="text-muted-foreground">Decimal hours</span>
                        <span className="font-mono font-medium tabular-nums text-foreground">{words(seconds)}</span>
                      </div>
                      <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted/50">
                        <div style={{ width: `${decPct}%` }} className="h-full rounded-full bg-foreground/75 transition-[width] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="text-amber-800 dark:text-amber-300">Clock reading</span>
                        <span className="font-mono font-medium tabular-nums text-amber-800 dark:text-amber-300">{words(clockSecs)}</span>
                      </div>
                      <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted/50">
                        <div style={{ width: `${clkPct}%` }} className="h-full rounded-full bg-amber-500/80 transition-[width] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none dark:bg-amber-400/80" />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5">
                    <span className="min-w-0 flex-1 text-amber-800 dark:text-amber-200">
                      {fill(t.clock, { typed: number, digits: number.split(/[.,]/)[1] ?? "" })}
                    </span>
                    <button type="button" onClick={() => apply(clockSecs)} className={pillFixClass}>
                      {fill(t.use, { value: words(clockSecs) })}
                    </button>
                  </div>
                </>
              )
            })()}
          </div>
        ) : hint ? (
          <p className="text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    </div>
  )
}
