"use client"

// Bollard UI — version-range-input · MIT licence · https://bollard-ui.vercel.app/components/version-range-input

import * as React from "react"
import { Check, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  BlastRadiusChip,
  ConsequenceSentence,
  FieldNotice,
  RadiusDiff,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import {
  boundsOf,
  compareVersions,
  describeRange,
  findRangeSlips,
  formatVersion,
  parseRange,
  parseVersion,
  satisfies,
  type ComparatorSet,
  type SemVer,
} from "./semver"

export * from "./semver"

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)

const fieldClass = cn(fieldControlClass, "font-mono aria-invalid:border-destructive")
const fixClass = cn(fieldFixClass, "font-mono")

export interface VersionRangeInputProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type"
> {
  /** Visible label. */
  label?: string
  /** Controlled value. */
  value?: string
  /** Initial value when uncontrolled. */
  defaultValue?: string
  /** Called with the text on every change. */
  onValueChange?: (value: string) => void
  /** Published versions to test the range against. Invalid entries are ignored. */
  versions?: string[]
  /** Pause in ms before warnings appear while typing. Leaving the field shows them at once. */
  delay?: number
  /** Turns a parsed range into words. Override to translate. */
  describe?: (sets: ComparatorSet[]) => string
  /** Templates: `{range}`, `{allowed}`, `{token}`, `{version}`, `{count}`, `{total}` are filled in. */
  allowsText?: string
  /** Count of matching versions. */
  matchCountText?: string
  /** Shown when the range can't be parsed. */
  invalidText?: string
  /** Warning when commas are used for AND. */
  andText?: string
  /** Warning for a hyphen range without spaces. */
  hyphenText?: string
  /** Warning for ^0.x ranges. */
  zeroMinorText?: string
  /** Warning for ^0.0.x ranges. */
  zeroPatchText?: string
  /** Shown when no published version matches. */
  noMatchText?: string
  /** Shown when the range can never match. */
  neverText?: string
  /** Shown when the latest version is outside the range. */
  latestOutsideText?: string
  /** Badge on the version a fresh install would resolve to. */
  installsLabel?: string
  /** Accessible label of a suggested-range fix button. */
  fixAriaLabel?: (fix: string) => string
  /** Accessible name of the published-versions list. */
  versionsLabel?: string
  /** Screen-reader note on each listed version. */
  matchSrText?: (matches: boolean) => string
}

/**
 * A semver range field (npm-style ^ ~ >= < x || and hyphen ranges) that reads
 * the range back in plain English, marks which published versions match and
 * which one a fresh install picks, and warns about the classic surprises:
 * ^0.x locking to one minor, "1.2.3-2.0.0" being a prerelease rather than a
 * range, commas for AND, and ranges that match nothing that exists.
 */
export function VersionRangeInput({
  label = "Version range",
  value,
  defaultValue = "",
  onValueChange,
  versions = [],
  delay = 500,
  describe = describeRange,
  allowsText = "{range} allows {allowed}.",
  matchCountText = "{count} of {total} published versions match",
  invalidText = "That isn't a valid range.",
  andText = "npm ranges use a space for AND, not a comma or &&.",
  hyphenText = "{token} is a prerelease of one version, not a range.",
  zeroMinorText = "{token} won't reach the next 0.x minor: below 1.0, every minor is treated as breaking.",
  zeroPatchText = "{token} allows only that one version: below 0.1, every patch is breaking.",
  noMatchText = "No published version matches.",
  neverText = "This range can never match any version.",
  latestOutsideText = "Excludes the latest, {version}.",
  installsLabel = "installs",
  id,
  fixAriaLabel = (fix) => `Use ${fix}`,
  versionsLabel = "Published versions",
  matchSrText = (matches) => (matches ? " matches" : " does not match"),
  className,
  onBlur,
  ref,
  ...props
}: VersionRangeInputProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const [settled, setSettled] = React.useState(defaultValue)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const autoId = React.useId()
  const inputId = id ?? autoId
  const range = value ?? inner

  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  React.useEffect(() => {
    const timer = setTimeout(() => setSettled(range), delay)
    return () => clearTimeout(timer)
  }, [range, delay])

  const update = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  const apply = (next: string) => {
    update(next)
    setSettled(next)
    inputRef.current?.focus()
  }

  const published = React.useMemo(
    () =>
      versions
        .map((text) => parseVersion(text))
        .filter((v): v is SemVer => !!v)
        .sort(compareVersions),
    [versions],
  )
  const sets = React.useMemo(() => parseRange(range), [range])
  const ready = settled === range
  const matched = published.map((version) => !!sets && satisfies(version, sets))
  const installs = matched.lastIndexOf(true)
  const stable = published.filter((version) => !version.pre.length)
  const latest = stable[stable.length - 1]
  const never = !!sets && sets.every((set) => boundsOf(set).empty)
  const count = matched.filter(Boolean).length

  const lines: { key: string; text: string; fix?: string }[] = []
  if (ready) {
    for (const slip of findRangeSlips(range)) {
      const template = {
        and: andText,
        hyphen: hyphenText,
        "zero-minor": zeroMinorText,
        "zero-patch": zeroPatchText,
      }[slip.kind]
      lines.push({
        key: `${slip.kind}-${slip.token}`,
        text: fill(template, { token: slip.token }),
        fix: slip.fix,
      })
    }
    if (sets && never) lines.push({ key: "never", text: neverText })
    else if (sets && published.length && count === 0) {
      lines.push({
        key: "none",
        text: noMatchText,
        fix: latest ? `^${formatVersion(latest)}` : undefined,
      })
    }
  }
  const latestIndex = latest ? published.indexOf(latest) : -1
  const latestOutside = ready && sets && count > 0 && latestIndex >= 0 && !matched[latestIndex]
  const uiState = mapFieldState({
    failed: (ready && !!range.trim() && !sets) || never,
    warning: lines.length > 0 || !!latestOutside,
    passed: !!sets && ready && lines.length === 0 && !latestOutside && !never,
  })

  return (
    <div data-slot="version-range-input" data-ui-state={uiState} className={cn("grid w-full max-w-sm gap-1.5", className)}>
      <label htmlFor={inputId} className="w-fit text-sm font-medium">
        {label}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={range}
        onChange={(event) => update(event.target.value)}
        onBlur={(event) => {
          setSettled(range)
          onBlur?.(event)
        }}
        aria-invalid={ready && !sets ? true : undefined}
        aria-describedby={`${inputId}-hint`}
        data-warning={lines.length && sets ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={fieldClass}
        {...props}
      />
      <div id={`${inputId}-hint`} aria-live="polite" className="grid min-h-6 gap-1 text-xs">
        {sets ? (
          <div className="grid gap-1.5 py-1">
            <RadiusDiff leftLabel="Typed" rightLabel="Installs" left={range.trim() || "*"} right={describe(sets)} />
            <ConsequenceSentence state={latestOutside || lines.length ? "warning" : "passed"}>
              {fill(allowsText, { range: range.trim() || "*", allowed: describe(sets) })}
              {latestOutside && latest ? ` ${fill(latestOutsideText, { version: formatVersion(latest) })}` : ""}
            </ConsequenceSentence>
          </div>
        ) : ready && range.trim() ? (
          <FieldNotice state="failed">{invalidText}</FieldNotice>
        ) : null}
        {lines.map(({ key, text, fix }) => (
          <FieldNotice
            key={key}
            state="warning"
            action={
              fix ? (
                <button type="button" onClick={() => apply(fix)} aria-label={fixAriaLabel(fix)} className={fixClass}>
                  {fix}
                </button>
              ) : undefined
            }
          >
            {text}
          </FieldNotice>
        ))}
      </div>
      {published.length > 0 && (
        <div className="grid gap-1.5">
          <BlastRadiusChip
            label={fill(matchCountText, { count: String(count), total: String(published.length) })}
            tone={count === 0 ? "failed" : count === published.length ? "passed" : "warning"}
          />
          <ul className="flex flex-wrap gap-1" aria-label={versionsLabel}>
            {published.map((version, index) => (
              <li
                key={formatVersion(version)}
                data-match={matched[index] || undefined}
                className={cn(
                  "inline-flex h-6 items-center gap-1 rounded-md border px-1.5 font-mono text-xs transition-colors duration-200 ease-out motion-reduce:transition-none",
                  matched[index]
                    ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:text-emerald-300"
                    : "text-muted-foreground/70 line-through decoration-muted-foreground/40",
                )}
              >
                {matched[index] && <Check aria-hidden className="size-3" />}
                {formatVersion(version)}
                <span className="sr-only">{matchSrText(Boolean(matched[index]))}</span>
                {index === installs && (
                  <span className="rounded-sm bg-emerald-600 px-1 font-sans text-[10px] leading-4 font-medium text-white dark:bg-emerald-400 dark:text-emerald-950">
                    {installsLabel}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
