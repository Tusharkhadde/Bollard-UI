"use client"

// Bollard UI — code-input · MIT licence · https://bollard-ui.vercel.app/components/code-input

import * as React from "react"
import { Braces, CircleAlert, WandSparkles } from "lucide-react"

import { cn } from "@/lib/utils"
import { FieldNotice, fieldControlClass, fieldFixClass, mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

interface Rule {
  name: string
  /** Replacement, or a function when context decides (e.g. `—force` should become `--force`). */
  fix: string | ((text: string, index: number) => string)
  danger?: boolean
}

/** A dash before a long flag (`—force`, `–dry-run`) was `--`; before `-rf` or between words it was `-`. */
const flagDash = (text: string, index: number) =>
  /^$|\s/.test(text[index - 1] ?? "") && /^[a-z][a-z\d]*(-[a-z\d]+)+|^[a-z][a-z\d]{3,}/i.test(text.slice(index + 1)) ? "--" : "-"

const RULES: Record<string, Rule> = {
  "“": { name: "curly double quote", fix: '"' },
  "”": { name: "curly double quote", fix: '"' },
  "„": { name: "low double quote", fix: '"' },
  "‘": { name: "curly single quote", fix: "'" },
  "’": { name: "curly single quote", fix: "'" },
  "‚": { name: "low single quote", fix: "'" },
  "–": { name: "en dash", fix: flagDash },
  "—": { name: "em dash", fix: flagDash },
  "−": { name: "minus sign", fix: "-" },
  "…": { name: "ellipsis character", fix: "..." },
  "\u00a0": { name: "non-breaking space", fix: " " },
  "\u200b": { name: "zero-width space", fix: "" },
  "\u2060": { name: "word joiner", fix: "" },
  "\ufeff": { name: "byte order mark", fix: "" },
  "\u00ad": { name: "soft hyphen", fix: "" },
  "\u200c": { name: "zero-width non-joiner", fix: "" },
  "\u200d": { name: "zero-width joiner", fix: "" },
  "\u180e": { name: "Mongolian vowel separator", fix: "" },
  "\u3164": { name: "Hangul filler", fix: "" },
  "\u2028": { name: "line separator", fix: "\n" },
  "\u2029": { name: "paragraph separator", fix: "\n" },
}
for (const c of "\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069") RULES[c] = { name: "hidden text-direction control", fix: "", danger: true }
/** Unicode tag characters (U+E0000–E007F) are invisible ASCII look-alikes used to smuggle instructions into prompts and code. */
const TAG: Rule = { name: "hidden tag character", fix: "", danger: true }
const ruleFor = (char: string) => RULES[char] ?? ((char.codePointAt(0) ?? 0) >= 0xe0000 && (char.codePointAt(0) ?? 0) <= 0xe007f ? TAG : undefined)

export interface CodeIssue {
  index: number
  line: number
  column: number
  char: string
  name: string
  replacement: string
  danger: boolean
}

/** Finds every character a phone, word processor or chat app swapped in for plain ASCII. */
export function findCodeIssues(text: string): CodeIssue[] {
  const issues: CodeIssue[] = []
  let line = 1
  let lineStart = 0
  for (let i = 0; i < text.length; i += text.codePointAt(i)! > 0xffff ? 2 : 1) {
    const char = String.fromCodePoint(text.codePointAt(i)!)
    if (char === "\n") {
      line++
      lineStart = i + 1
      continue
    }
    const rule = ruleFor(char)
    if (!rule) continue
    const replacement = typeof rule.fix === "string" ? rule.fix : rule.fix(text, i)
    issues.push({ index: i, line, column: i - lineStart + 1, char, name: rule.name, replacement, danger: !!rule.danger })
  }
  return issues
}

/** Replaces every issue with its plain ASCII replacement. */
export function fixCodeIssues(text: string, issues = findCodeIssues(text)) {
  let out = ""
  let last = 0
  for (const issue of issues) {
    out += text.slice(last, issue.index) + issue.replacement
    last = issue.index + issue.char.length
  }
  return out + text.slice(last)
}

/** JSON.parse error with a line and column, read from V8 or Firefox messages. */
export function jsonError(text: string): { message: string; line?: number; column?: number } | null {
  if (!text.trim()) return null
  try {
    JSON.parse(text)
    return null
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error)
    const message = raw.replace(/^JSON\.parse: /, "").replace(/\s*(in JSON )?at (position|line) \d+.*$/, "")
    const lc = raw.match(/line (\d+) column (\d+)/)
    if (lc) return { message, line: Number(lc[1]), column: Number(lc[2]) }
    const pos = raw.match(/position (\d+)/)
    if (!pos) return { message }
    const before = text.slice(0, Number(pos[1])).split("\n")
    return { message, line: before.length, column: before[before.length - 1].length + 1 }
  }
}

const show = (char: string) => (char.trim() && !ruleFor(char)?.danger && char !== "\u00ad" && !/[\u200c\u200d\u180e\u3164]/.test(char) ? char : "␣")

/** Every sentence the field shows. Override any of them to reword or translate. */
export const CODE_INPUT_MESSAGES = {
  found: (count: number, names: string) => `${count} character${count === 1 ? "" : "s"} won't work in code: ${names}.`,
  danger: "Hidden characters can make code display differently from how it runs.",
  fix: (count: number) => `Fix ${count} character${count === 1 ? "" : "s"}`,
  invalidJson: (line?: number, column?: number) => `Invalid JSON${line ? ` at line ${line}, column ${column}` : ""}`,
  likelyCause: ". The characters above are the likely cause.",
  validJson: "Valid JSON",
  removed: "removed",
}

export interface CodeInputProps
  extends Omit<React.ComponentProps<"textarea">, "value" | "defaultValue" | "onChange"> {
  /** Visible label. */
  label?: string
  /** Helper text shown under the field while there is nothing to warn about. */
  hint?: string
  /** Controlled contents. */
  value?: string
  /** Initial contents when uncontrolled. */
  defaultValue?: string
  /** Called on every edit, including the one-tap fix. */
  onValueChange?: (value: string) => void
  /** Validate the contents as JSON and point at the line and column of the error. */
  json?: boolean
  /** Text shown when the JSON parses. Same as `messages.validJson`. */
  validJsonMessage?: string
  /** Reword or translate any message. */
  messages?: Partial<typeof CODE_INPUT_MESSAGES>
}

const fieldClass = cn(fieldControlClass, "h-auto min-h-9 resize-y py-2 font-mono leading-relaxed md:text-[13px]")
const fixClass = fieldFixClass

/** One source line with each bad character highlighted. */
function MarkedLine({ number, content, issues, removed }: { number: number; content: string; issues: CodeIssue[]; removed: string }) {
  let cursor = 0
  return (
    <div className="flex gap-3 px-2 py-1 whitespace-pre">
      <span className="w-5 shrink-0 text-right text-muted-foreground select-none">{number}</span>
      <span>
        {issues.map((issue) => {
          const start = cursor
          cursor = issue.column - 1 + issue.char.length
          return (
            <React.Fragment key={issue.index}>
              {content.slice(start, issue.column - 1)}
              <mark
                title={`${issue.name} at ${issue.line}:${issue.column} → ${issue.replacement ? JSON.stringify(issue.replacement) : removed}`}
                className="rounded-sm bg-red-200 px-px text-red-900 dark:bg-red-900/70 dark:text-red-100"
              >
                {show(issue.char)}
              </mark>
            </React.Fragment>
          )
        })}
        {content.slice(cursor)}
      </span>
    </div>
  )
}

/**
 * A field for commands, JSON, API keys and env vars that phones and word processors can't sabotage.
 * Autocorrect, capitalization, spellcheck and Grammarly are off, and any curly quote, dash, ellipsis
 * or invisible character that slipped in is pointed out by line and column with a one-tap fix.
 */
export function CodeInput({
  label = "Command",
  hint,
  value,
  defaultValue = "",
  onValueChange,
  json = false,
  validJsonMessage,
  messages,
  rows = 3,
  id,
  className,
  ...props
}: CodeInputProps) {
  const t = { ...CODE_INPUT_MESSAGES, ...messages, ...(validJsonMessage ? { validJson: validJsonMessage } : {}) }
  const [inner, setInner] = React.useState(defaultValue)
  const autoId = React.useId()
  const inputId = id ?? autoId
  const text = value ?? inner
  const issues = React.useMemo(() => findCodeIssues(text), [text])
  const parseError = React.useMemo(() => (json ? jsonError(text) : null), [json, text])

  const update = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  const lines = text.split("\n")
  const problemLines = [...new Set(issues.map((issue) => issue.line))]
  const danger = issues.some((issue) => issue.danger)
  const names = [...new Set(issues.map((issue) => issue.name))].join(", ")
  const uiState = mapFieldState({ failed: danger, warning: issues.length > 0 || !!parseError, passed: json && !parseError && !!text.trim() })

  return (
    <div data-slot="code-input" data-ui-state={uiState} className={cn("group/code grid w-full max-w-sm gap-1.5", className)}>
      <label htmlFor={inputId} className="flex w-fit items-center gap-1.5 text-sm font-medium transition-colors duration-150 group-focus-within/code:text-foreground">
        {json && <Braces aria-hidden className="size-4 text-muted-foreground transition-colors duration-150 group-focus-within/code:text-foreground" />}
        {label}
      </label>
      <textarea
        id={inputId}
        rows={rows}
        value={text}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        translate="no"
        data-gramm="false"
        data-enable-grammarly="false"
        aria-invalid={!!parseError || issues.length > 0 || undefined}
        aria-describedby={`${inputId}-hint`}
        data-warning={issues.length || parseError ? "" : undefined}
        data-danger={danger ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        onChange={(event) => update(event.target.value)}
        className={fieldClass}
        {...props}
      />
      <div id={`${inputId}-hint`} aria-live="polite" className="grid min-h-6 gap-1.5 text-xs">
        {issues.length > 0 && (
          <>
            <FieldNotice
              state={danger ? "failed" : "warning"}
              action={
                <button type="button" onClick={() => update(fixCodeIssues(text, issues))} className={cn(fixClass, "group/fix")}>
                  <WandSparkles aria-hidden className="size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/fix:-rotate-12 group-hover/fix:scale-110 motion-reduce:transform-none" />
                  {t.fix(issues.length)}
                </button>
              }
            >
              {t.found(issues.length, names)}
              {danger && ` ${t.danger}`}
            </FieldNotice>
            <div className="max-h-28 overflow-auto rounded-md border bg-muted/40 py-0.5 font-mono text-[12px] text-foreground transition-[border-color,background-color] duration-150 hover:border-foreground/20 hover:bg-muted/60 motion-reduce:transition-none">
              {problemLines.map((line) => (
                <MarkedLine key={line} number={line} content={lines[line - 1]} issues={issues.filter((issue) => issue.line === line)} removed={t.removed} />
              ))}
            </div>
          </>
        )}
        {parseError && (
          <FieldNotice state="warning" icon={<CircleAlert />}>
            {t.invalidJson(parseError.line, parseError.column)}
            {issues.length > 0 ? t.likelyCause : `: ${parseError.message}`}
          </FieldNotice>
        )}
        {json && !parseError && text.trim() && <FieldNotice state="passed">{t.validJson}</FieldNotice>}
        {!issues.length && !parseError && !(json && text.trim()) && hint && <p className="py-1 text-muted-foreground">{hint}</p>}
      </div>
    </div>
  )
}
