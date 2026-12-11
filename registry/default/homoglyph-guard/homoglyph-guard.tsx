"use client"

// Bollard UI — homoglyph-guard · MIT licence · https://bollard-ui.vercel.app/components/homoglyph-guard

import * as React from "react"
import { Info, ShieldAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { BlastRadiusChip, FieldNotice, fieldControlClass, fieldFixClass, mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import { detectHomoglyphs, type HomoglyphFinding } from "./homoglyph"

export { detectHomoglyphs, skeleton } from "./homoglyph"
export type { HomoglyphFinding, HomoglyphKind, HomoglyphReport } from "./homoglyph"

export interface HomoglyphGuardProps
  extends Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange"> {
  /** Visible label. */
  label?: string
  /** Helper text shown while nothing looks suspicious. */
  hint?: string
  /** Controlled value. */
  value?: string
  /** Initial value when uncontrolled. */
  defaultValue?: string
  /** Called with the new value on every change. */
  onValueChange?: (value: string) => void
  /** Names this field must not imitate (your brand, staff handles). "paypa1" or "rnicrosoft" is flagged against them. */
  protectedNames?: string[]
  /** Shown when look-alike, styled or invisible characters are found. */
  warningMessage?: string
  /** Shown before a protected name the value imitates. */
  impersonationMessage?: string
  /** Text on the fix button, before the plain-ASCII value. */
  fixLabel?: string
  /** Shown when only ambiguous plain characters (0/O, 1/l/I) are present. */
  misreadMessage?: string
  /** Text before the character each finding imitates. */
  looksLikeLabel?: string
}

const fieldClass = fieldControlClass
const fixClass = cn(fieldFixClass, "max-w-full")
const NO_NAMES: string[] = []
const flash = "motion-safe:animate-[cui-homoglyph-guard-flash_400ms_ease-out]"
const keyframes = `@keyframes cui-homoglyph-guard-flash{0%{transform:scale(1.35);background-color:rgb(245 158 11 / .6)}100%{transform:scale(1)}}`

/** The value as typed, in a monospace readback, with every suspicious character marked and invisibles made visible. */
function Readback({ chars, findings }: { chars: string[]; findings: HomoglyphFinding[] }) {
  return (
    <p className="font-mono text-sm break-all whitespace-pre-wrap text-foreground">
      {chars.map((ch, i) => {
        const f = findings.find((x) => x.index === i)
        if (!f) return <span key={i}>{ch}</span>
        const tone = f.kind === "ambiguous" ? "bg-sky-500/15 text-sky-900 dark:text-sky-200" : "bg-amber-300/60 text-amber-950 dark:bg-amber-400/25 dark:text-amber-100"
        return f.kind === "invisible" ? (
          <mark key={`${i}${ch}`} title={f.name} className={cn("mx-px inline-block rounded-sm border border-dashed border-amber-500 px-0.5 align-middle font-sans text-[10px] leading-4", tone, flash)}>
            {f.codePoint.slice(2)}
          </mark>
        ) : (
          <mark key={`${i}${ch}`} title={f.name} className={cn("inline-block rounded-sm px-px", tone, flash)}>{ch}</mark>
        )
      })}
    </p>
  )
}

/**
 * A username, handle or domain field that catches look-alike characters before they reach
 * a signup, an allow-list or a payee: a Cyrillic "а" in "pаypal", a Greek "ο", a zero-width
 * space, fullwidth letters, a name written wholly in look-alikes ("ѕсоре"), and ambiguous
 * 0/O and 1/l/I. It names each suspicious character with its real script and code point and
 * offers the plain-ASCII version, while leaving names written in one real script ("иван") alone.
 */
export function HomoglyphGuard({
  label = "Username",
  hint,
  value,
  defaultValue = "",
  onValueChange,
  protectedNames = NO_NAMES,
  warningMessage = "Contains characters that only look like plain letters.",
  impersonationMessage = "Looks like",
  fixLabel = "Use",
  misreadMessage = "Easy to misread when someone reads or types it:",
  looksLikeLabel = "looks like",
  id,
  className,
  ref,
  ...props
}: HomoglyphGuardProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const text = value ?? inner
  const autoId = React.useId()
  const inputId = id ?? autoId
  const report = React.useMemo(() => detectHomoglyphs(text, protectedNames), [text, protectedNames])
  const chars = Array.from(text)
  const serious = report.findings.some((f) => f.kind !== "ambiguous")
  const warn = serious || !!report.impersonates
  const unique = report.findings.filter((f, i, all) => all.findIndex((x) => x.char === f.char) === i)
  const uiState = mapFieldState({ failed: !!report.impersonates, warning: warn })

  const update = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  const fix = report.ascii ? (
    <button type="button" onClick={() => update(report.ascii!)} aria-label={`${fixLabel} ${report.ascii}`} className={fixClass}>
      {fixLabel} <span className="truncate font-mono">{report.ascii}</span>
    </button>
  ) : null

  return (
    <div data-slot="homoglyph-guard" data-ui-state={uiState} className={cn("grid w-full max-w-sm gap-1.5", className)}>
      <style>{keyframes}</style>
      <label htmlFor={inputId} className="w-fit text-sm font-medium">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={text}
        onChange={(event) => update(event.target.value)}
        aria-describedby={`${inputId}-report`}
        data-warning={warn ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={fieldClass}
        {...props}
      />
      <div id={`${inputId}-report`} aria-live="polite" className="min-h-6 text-xs">
        {report.findings.length > 0 || report.impersonates ? (
          <div className="grid gap-2">
            {warn ? (
              <FieldNotice state={report.impersonates ? "failed" : "warning"} icon={<ShieldAlert />} action={fix}>
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  {serious && <span>{warningMessage}</span>}
                  {report.impersonates && (
                    <>
                      <span>{impersonationMessage}</span>
                      <BlastRadiusChip label={report.impersonates} tone="failed" className="font-mono" />
                    </>
                  )}
                </span>
              </FieldNotice>
            ) : (
              <div className="flex gap-1.5 text-muted-foreground">
                <span className="flex h-6 shrink-0 items-center"><Info aria-hidden className="size-3.5" /></span>
                <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                  <span className="py-1">{misreadMessage}</span>
                  {fix}
                </span>
              </div>
            )}
            {report.findings.length > 0 ? (
              <div className="grid gap-2 rounded-md border bg-muted/40 p-2">
                <Readback chars={chars} findings={report.findings} />
                <ul className="grid gap-1 text-muted-foreground">
                  {unique.map((f) => (
                    <li key={f.char} className="flex items-center gap-2">
                      <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-sm border bg-background px-1 font-mono text-sm text-foreground">
                        {f.kind === "invisible" ? <span className="text-[10px] text-amber-700 dark:text-amber-400">∅</span> : f.char}
                      </span>
                      <span className="min-w-0">
                        <span className="text-foreground">{f.script === "Common" ? "" : `${f.script} · `}</span>
                        <span className="font-mono">{f.codePoint}</span> <span className="lowercase">{f.name}</span>
                        {f.looksLike ? <> · {looksLikeLabel} <span className="font-mono text-foreground">{f.looksLike}</span></> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : hint ? (
          <p className="py-1 text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    </div>
  )
}
