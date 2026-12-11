"use client"

// Bollard UI — yaml-field · MIT licence · https://bollard-ui.vercel.app/components/yaml-field

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  ConsequenceSentence,
  FieldHazardStatus,
  FieldNotice,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import { checkYaml, fixYaml, type YamlIssue, type YamlMistake } from "./yaml-rules"

export { checkYaml, fixYaml, readsAs } from "./yaml-rules"
export type { YamlEdit, YamlIssue, YamlMistake } from "./yaml-rules"

const DEFAULT_FIX_LABELS: Record<YamlMistake, string> = {
  tab: "Use spaces",
  indent: "Line it up",
  dedent: "Line it up",
  boolean: "Quote it",
  version: "Quote it",
  octal: "Quote it",
  sexagesimal: "Quote it",
  duplicate: "",
}
const QUOTABLE: YamlMistake[] = ["boolean", "version", "octal", "sexagesimal"]

export interface YamlFieldProps
  extends Omit<React.ComponentProps<"textarea">, "value" | "defaultValue" | "onChange"> {
  /** Visible label. */
  label?: string
  /** Helper text shown while the field is empty. */
  hint?: string
  /** Controlled value. */
  value?: string
  /** Initial value when uncontrolled. */
  defaultValue?: string
  /** Called with the text on every change, including fixes. */
  onValueChange?: (value: string) => void
  /** Pause in ms before problems show while typing. Leaving the field shows them at once. */
  delay?: number
  /** How many problems are listed at once. */
  maxShown?: number
  /** Heading of the list; `{count}` is filled in. */
  summary?: string
  /** Label of the button that quotes every value read as the wrong type; `{count}` is filled in. */
  quoteAllLabel?: string
  /** Shown when nothing was found. */
  validMessage?: string
  /** Labels of the one-tap fixes, per mistake. */
  fixLabels?: Partial<Record<YamlMistake, string>>
  /** Label of the button that jumps to the first copy of a duplicate key; `{line}` is filled in. */
  firstLabel?: string
  /** Shown when more problems exist than `maxShown`; `{count}` is filled in. */
  moreLabel?: string
  /** Column headings of the parsed-meaning overlay. */
  wroteLabel?: string
  readsLabel?: string
  /** Sentence under the overlay; `{count}` is filled in. */
  meaningMessage?: string
}

const fixClass = fieldFixClass
const linkClass =
  "h-6 rounded-md px-1.5 font-medium underline-offset-2 hover:underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"

/**
 * A YAML textarea that catches the config mistakes that load without an error and break later:
 * the Norway problem (NO, yes, on, off become booleans), versions like 1.10 read as 1.1, 0755
 * read as octal, 22:22 read as base-60, duplicate keys where the last one silently wins, tabs and
 * indentation that doesn't line up. Each problem shows its line and column, what the parser will
 * really read, and a one-tap fix. No dependencies.
 */
export function YamlField({
  label = "YAML",
  hint,
  value,
  defaultValue = "",
  onValueChange,
  delay = 600,
  maxShown = 4,
  summary = "{count} to check",
  quoteAllLabel = "Quote all {count}",
  validMessage = "No YAML traps found",
  fixLabels,
  firstLabel = "Go to line {line}",
  moreLabel = "+{count} more",
  wroteLabel = "You wrote",
  readsLabel = "Loader will read",
  meaningMessage = "{count} won't mean what you typed once the file loads.",
  id,
  className,
  rows = 8,
  onBlur,
  ref,
  ...props
}: YamlFieldProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const [settled, setSettled] = React.useState(defaultValue)
  const areaRef = React.useRef<HTMLTextAreaElement>(null)
  const autoId = React.useId()
  const fieldId = id ?? autoId
  const text = value ?? inner

  React.useImperativeHandle(ref, () => areaRef.current as HTMLTextAreaElement)

  React.useEffect(() => {
    const timer = setTimeout(() => setSettled(text), delay)
    return () => clearTimeout(timer)
  }, [text, delay])

  const issues = React.useMemo(() => checkYaml(text), [text])
  const shown = settled === text ? issues : []
  const quotable = shown.filter((issue) => QUOTABLE.includes(issue.mistake))
  const labels = { ...DEFAULT_FIX_LABELS, ...fixLabels }
  const plural = (n: number) => (n === 1 ? "1 value" : `${n} values`)
  const ghosts = shown.filter((issue) => issue.reads)
  const uiState = mapFieldState({ warning: shown.length > 0, passed: !!text.trim() && settled === text && issues.length === 0 })

  const update = (next: string, settle = true) => {
    if (value === undefined) setInner(next)
    if (settle) setSettled(next)
    onValueChange?.(next)
  }

  const select = (from: number, to: number) => {
    const area = areaRef.current
    if (!area) return
    area.focus()
    area.setSelectionRange(from, to)
    const lineHeight = parseFloat(getComputedStyle(area).lineHeight) || 20
    area.scrollTop = Math.max(0, (text.slice(0, from).split("\n").length - 3) * lineHeight)
  }
  const selectLine = (line: number) => {
    const start = text.split("\n").slice(0, line - 1).join("\n").length + (line > 1 ? 1 : 0)
    select(start, (text.indexOf("\n", start) + 1 || text.length + 1) - 1)
  }

  return (
    <div data-slot="yaml-field" data-ui-state={uiState} className={cn("grid w-full max-w-md gap-1.5", className)}>
      <label htmlFor={fieldId} className="w-fit text-sm font-medium">
        {label}
      </label>
      <textarea
        ref={areaRef}
        id={fieldId}
        rows={rows}
        wrap="off"
        value={text}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        onChange={(event) => update(event.target.value, false)}
        onBlur={(event) => {
          setSettled(text)
          onBlur?.(event)
        }}
        aria-describedby={`${fieldId}-status`}
        data-warning={shown.length ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={cn(fieldControlClass, "h-auto resize-y py-2 font-mono leading-5 [tab-size:2] md:text-sm")}
        {...props}
      />
      <div id={`${fieldId}-status`} aria-live="polite" className="text-xs">
        {shown.length ? (
          <div className="grid gap-2">
            <FieldHazardStatus state="warning" title={summary.replace("{count}", shown.length === 1 ? "1 spot" : `${shown.length} spots`)}>
              {quotable.length > 1 ? (
                <button type="button" onClick={() => update(fixYaml(text, quotable))} className={cn(fixClass, "mt-2")}>
                  {quoteAllLabel.replace("{count}", plural(quotable.length))}
                </button>
              ) : null}
            </FieldHazardStatus>
            {ghosts.length > 0 && (
              <div data-meaning-overlay="" className="grid gap-1.5 rounded-lg bg-muted/40 p-2.5">
                <div role="table" aria-label={`${wroteLabel} / ${readsLabel}`} className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-[11px]">
                  <div role="row" className="contents font-sans text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    <span role="columnheader" />
                    <span role="columnheader">{wroteLabel}</span>
                    <span role="columnheader">{readsLabel}</span>
                  </div>
                  {ghosts.map((issue) => (
                    <div role="row" key={`ghost-${issue.index}`} className="contents">
                      <span role="cell" className="tabular-nums text-muted-foreground">{issue.line}</span>
                      <span role="cell" className="min-w-0 truncate">{text.slice(issue.index, issue.index + issue.length)}</span>
                      <span role="cell" className="min-w-0 truncate font-medium text-amber-900 underline decoration-amber-500 decoration-dotted underline-offset-2 dark:text-amber-100">{issue.reads}</span>
                    </div>
                  ))}
                </div>
                <ConsequenceSentence>{meaningMessage.replace("{count}", plural(ghosts.length))}</ConsequenceSentence>
              </div>
            )}
            <ul className="grid gap-1">
              {shown.slice(0, maxShown).map((issue: YamlIssue) => (
                <li key={`${issue.mistake}-${issue.index}`}>
                  <FieldNotice
                    state="warning"
                    action={
                      <span className="flex flex-wrap items-center gap-1.5">
                        {issue.fix && labels[issue.mistake] ? (
                          <button type="button" onClick={() => update(fixYaml(text, [issue]))} className={fixClass}>
                            {labels[issue.mistake]}
                          </button>
                        ) : null}
                        {issue.firstLine ? (
                          <button type="button" onClick={() => selectLine(issue.firstLine!)} className={linkClass}>
                            {firstLabel.replace("{line}", String(issue.firstLine))}
                          </button>
                        ) : null}
                      </span>
                    }
                  >
                    <button
                      type="button"
                      onClick={() => select(issue.index, issue.index + issue.length)}
                      aria-label={`Line ${issue.line}, column ${issue.column}`}
                      className="mr-1.5 rounded-sm font-mono text-[11px] text-muted-foreground tabular-nums hover:text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {issue.line}:{issue.column}
                    </button>
                    {issue.message}
                  </FieldNotice>
                </li>
              ))}
            </ul>
            {shown.length > maxShown ? (
              <p className="text-muted-foreground">{moreLabel.replace("{count}", String(shown.length - maxShown))}</p>
            ) : null}
          </div>
        ) : text.trim() && settled === text ? (
          <FieldNotice state="passed" className="mt-1.5">{validMessage}</FieldNotice>
        ) : hint && !text.trim() ? (
          <p className="mt-1.5 text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    </div>
  )
}
