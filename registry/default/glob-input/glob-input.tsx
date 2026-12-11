"use client"

// Bollard UI — glob-input · MIT licence · https://bollard-ui.vercel.app/components/glob-input

import * as React from "react"
import { Check, Minus } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  BlastRadiusChip,
  FieldNotice,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import { checkGlob, globstarHint, matchFiles, splitPatterns, type GlobIssue } from "@/registry/default/glob-input/glob"

export * from "@/registry/default/glob-input/glob"

/** Default messages. `{count}`, `{total}`, `{pattern}`, `{deeper}`, `{example}` are filled in. */
export const GLOB_MESSAGES = {
  summary: "{count} of {total} files match",
  "inner-globstar": "** only spans folders as a whole segment, so here it acts like *.",
  "dot-slash": "Paths are matched without a leading ./, so this matches nothing.",
  backslash: "Use / between folders. \\ escapes the next character.",
  "only-negations": "Only ! patterns, so nothing is included to exclude from.",
  case: "Matches nothing, but {count} files differ only in case.",
  none: "Matches none of the {total} files.",
  all: "Matches every file, {example} included.",
  shallow: "{pattern} stops at the first /, so it skips {count} files in subfolders.",
  use: "Use {fix}",
  excluded: "excluded by {pattern}",
  wouldAdd: "with **",
  list: "Files and whether they match",
}

export interface GlobInputProps extends Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange"> {
  /** The relative, "/"-separated paths the pattern runs against. */
  files: string[]
  /** Visible label. */
  label?: string
  /** Controlled pattern text. Several patterns are separated by spaces. */
  value?: string
  /** Initial pattern when uncontrolled. */
  defaultValue?: string
  /** Called with the text and the files it matches. */
  onValueChange?: (value: string, matches: string[]) => void
  /** Match letter case exactly, as Linux and git do. */
  caseSensitive?: boolean
  /** Override any of the default messages. */
  messages?: Partial<typeof GLOB_MESSAGES>
}

const fieldClass = cn(fieldControlClass, "font-mono")
const fixClass = fieldFixClass
const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))

/**
 * A glob field (**, *, ?, [a-z], {a,b}, !negation) that runs the pattern live against a real file
 * list, so what it catches is never a guess. It flags patterns that match nothing or everything,
 * the `*` vs `**` mix-up (src/*.ts silently skipping src/utils/), `**` glued to a name (**.ts), a
 * leading ./, backslashes and case-only misses, with one-tap fixes, and flashes files as they flip.
 */
export function GlobInput({
  files,
  label = "Files to include",
  value,
  defaultValue = "",
  onValueChange,
  caseSensitive = true,
  messages,
  placeholder = "src/**/*.ts",
  id,
  className,
  ref,
  ...props
}: GlobInputProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const listRef = React.useRef<HTMLUListElement>(null)
  const previous = React.useRef<Map<string, boolean>>(null)
  const autoId = React.useId()
  const inputId = id ?? autoId
  const t = { ...GLOB_MESSAGES, ...messages }
  const text = value ?? inner
  const options = { caseSensitive }
  const results = matchFiles(splitPatterns(text), files, options)
  const count = results.filter((r) => r.match).length
  const issue = checkGlob(text, files, options)
  const hint = issue ? null : globstarHint(text, files, options)
  const added = new Set(hint?.added)

  const commit = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next, matchFiles(splitPatterns(next), files, options).filter((r) => r.match).map((r) => r.file))
  }

  // Flash the rows whose match flipped, so the effect of each keystroke is visible.
  React.useEffect(() => {
    const now = new Map(results.map((r) => [r.file, r.match]))
    const before = previous.current
    previous.current = now
    if (!before || !listRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    listRef.current.querySelectorAll<HTMLElement>("[data-file]").forEach((row) => {
      const file = row.dataset.file as string
      if (before.has(file) && before.get(file) !== now.get(file))
        row.animate([{ backgroundColor: now.get(file) ? "rgb(16 185 129 / .35)" : "rgb(148 163 184 / .35)" }, { backgroundColor: "transparent" }], { duration: 350, easing: "ease-out" })
    })
  })

  const issueText = (i: GlobIssue) =>
    fill(t[i.kind], { count: "count" in i ? i.count : 0, total: files.length, example: "example" in i && i.example ? i.example : "" })
  const warning = issue
    ? { text: issueText(issue), fix: "fix" in issue ? issue.fix : undefined, id: issue.kind }
    : hint
      ? { text: fill(t.shallow, { pattern: hint.pattern, count: hint.added.length }), fix: hint.fix, id: "shallow" }
      : null
  const uiState = mapFieldState({ warning: !!warning, passed: !!text.trim() && !warning })

  return (
    <div data-slot="glob-input" data-ui-state={uiState} className={cn("grid w-full min-w-0 max-w-sm grid-cols-1 content-start gap-1.5", className)}>
      <label htmlFor={inputId} className="w-fit text-sm font-medium">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        type="text"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        value={text}
        onChange={(event) => commit(event.target.value)}
        aria-describedby={`${inputId}-status`}
        data-warning={warning ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={fieldClass}
        {...props}
      />
      <div id={`${inputId}-status`} aria-live="polite" className="grid min-h-6 grid-cols-1 gap-1 text-xs">
        {warning && (
          <FieldNotice
            state="warning"
            className="font-sans"
            action={
              warning.fix ? (
                <button type="button" onClick={() => commit(warning.fix as string)} className={cn(fixClass, "min-w-0 max-w-full font-mono")}>
                  <span className="truncate">{fill(t.use, { fix: warning.fix })}</span>
                </button>
              ) : undefined
            }
          >
            <span data-warning-id={warning.id}>{warning.text}</span>
          </FieldNotice>
        )}
        {text.trim() && (
          <p className="flex flex-wrap items-center gap-2 py-1">
            <BlastRadiusChip
              label={fill(t.summary, { count, total: files.length })}
              tone={warning?.id === "all" ? "failed" : warning ? "warning" : "passed"}
            />
          </p>
        )}
      </div>
      <ul ref={listRef} aria-label={t.list} className="max-h-60 overflow-auto rounded-md border py-1 font-mono text-xs">
        {results.map(({ file, match, excludedBy }) => (
          <li
            key={file}
            data-file={file}
            data-match={match || undefined}
            className="flex items-center gap-2 px-2.5 py-1 text-muted-foreground data-match:text-foreground"
          >
            {match ? (
              <Check aria-label="matches" className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Minus aria-label="no match" className="size-3.5 shrink-0 opacity-50" />
            )}
            <span className={cn("min-w-0 truncate", excludedBy && "line-through decoration-muted-foreground/60")}>{file}</span>
            {excludedBy && <span className="ml-auto shrink-0 font-sans">{fill(t.excluded, { pattern: excludedBy })}</span>}
            {added.has(file) && (
              <span className="ml-auto shrink-0 rounded-sm border border-dashed border-amber-500/50 px-1 font-sans text-amber-700 dark:text-amber-400">{t.wouldAdd}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
