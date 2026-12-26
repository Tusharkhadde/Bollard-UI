"use client"

// Bollard UI — regex-field · MIT licence · https://bollard-ui.vercel.app/components/regex-field

import * as React from "react"
import { Check, CircleX, Plus, Timer, TriangleAlert, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import { anchor, escapeDots, findBacktrackingRisk, findGreedyDot, findUnescapedDots, isAnchored, runRegex, type MatchResult } from "./regex-analyze"

export { anchor, escapeDots, findBacktrackingRisk, findGreedyDot, findUnescapedDots, isAnchored, runRegex } from "./regex-analyze"
export type { BacktrackingRisk, GreedyDot, MatchResult } from "./regex-analyze"

export interface RegexTest {
  text: string
  /** What the pattern should do with this string; drives the pass/fail mark. */
  expect: "match" | "no-match"
}

/** Every user-visible string, so the field can be translated. */
export const REGEX_FIELD_MESSAGES = {
  label: "Pattern",
  flags: "Flags",
  testsLabel: "Test strings",
  addLabel: "Add test",
  testString: (n: number) => `Test string ${n}`,
  removeTest: (n: number) => `Remove test string ${n}`,
  expectMatch: "match",
  expectNoMatch: "no match",
  passes: "Passes",
  fails: "Fails",
  tooSlow: "Stopped: too slow",
  toggle: (shouldMatch: boolean, verdict: string) => `Should ${shouldMatch ? "match" : "not match"}.${verdict ? ` ${verdict}.` : ""} Toggle expectation.`,
  exponential: (part: string) => `Catastrophic backtracking: ${part} can try exponentially many ways to fail, freezing on a long input.`,
  polynomial: (part: string) => `${part} repeats overlapping characters, which gets slow on long input.`,
  timeout: (ms: number) => `Stopped after ${ms} ms: this pattern hangs on that test string.`,
  dot: "An unescaped . matches any character, not just a dot.",
  anchors: (text: string, part: string) => `“${text}” passes because only “${part}” has to match.`,
  greedy: (stop: string) => `.* is greedy: it runs on to the last “${stop}”, not the first.`,
  trySample: "Add the slow input",
  escapeDot: "Escape it",
  addAnchors: "Add ^ and $",
  useClass: (stop: string) => `Stop at the first “${stop}”`,
}
export type RegexFieldMessages = typeof REGEX_FIELD_MESSAGES

export interface RegexFieldProps extends Omit<React.ComponentProps<"div">, "defaultValue"> {
  /** Visible label of the pattern. */
  label?: string
  /** Controlled pattern (without slashes). */
  value?: string
  /** Initial pattern when uncontrolled. */
  defaultValue?: string
  /** Called with the pattern on every change, including one-tap fixes. */
  onValueChange?: (value: string) => void
  /** Controlled flags, e.g. "i". */
  flags?: string
  /** Initial flags when uncontrolled. */
  defaultFlags?: string
  /** Called when the flags change. */
  onFlagsChange?: (flags: string) => void
  /** Controlled test strings with what each should do. */
  tests?: RegexTest[]
  /** Initial test strings when uncontrolled. */
  defaultTests?: RegexTest[]
  /** Called when test strings change. */
  onTestsChange?: (tests: RegexTest[]) => void
  /** Matching budget in ms; past it the worker is killed and the string is marked as hanging. */
  timeLimit?: number
  /** Longest test string accepted. */
  maxLength?: number
  /** @deprecated Use `messages.testsLabel`. */
  testsLabel?: string
  /** @deprecated Use `messages.addLabel`. */
  addLabel?: string
  /** Every visible string: hints, fix labels and accessible names (see `REGEX_FIELD_MESSAGES`). */
  messages?: Partial<RegexFieldMessages>
}

const REGEX_KEYFRAMES = `
@keyframes bollard-regex-mark { from { background-color: transparent; } }
@media (prefers-reduced-motion: no-preference) {
  [data-regex-mark] { animation: bollard-regex-mark 220ms ease-out both; }
}
`

const pillFixClass =
  "inline-flex h-6.5 shrink-0 items-center rounded-full border border-amber-500/45 bg-amber-500/[0.08] px-2.5 text-[11px] font-medium text-amber-900 outline-none transition-[background-color,border-color,transform] duration-150 hover:border-amber-500/70 hover:bg-amber-500/15 active:scale-[0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-amber-400/40 dark:bg-amber-400/[0.1] dark:text-amber-200 motion-reduce:transition-none motion-reduce:transform-none"

function Hint({ children, fix, onFix, tone = "warn" }: { children: React.ReactNode; fix?: string; onFix?: () => void; tone?: "warn" | "slow" }) {
  const Icon = tone === "slow" ? Timer : TriangleAlert
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-l-amber-500/75 pl-2.5 text-amber-800 dark:text-amber-200">
      <span className="inline-flex min-w-0 flex-1 items-start gap-1.5">
        <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{children}</span>
      </span>
      {fix ? (
        <button type="button" onClick={onFix} className={pillFixClass}>
          {fix}
        </button>
      ) : null}
    </div>
  )
}

function TestRow({
  test,
  ranges,
  maxLength,
  onChange,
  onToggle,
  onRemove,
  index,
  t,
}: {
  test: RegexTest
  ranges: MatchResult[number] | undefined
  maxLength: number
  index: number
  t: RegexFieldMessages
  onChange: (text: string) => void
  onToggle: () => void
  onRemove: () => void
}) {
  const backdrop = React.useRef<HTMLDivElement>(null)
  const matched = Array.isArray(ranges) ? ranges.length > 0 : undefined
  const pass = matched === undefined ? undefined : matched === (test.expect === "match")
  const parts: React.ReactNode[] = []
  let last = 0
  if (Array.isArray(ranges)) {
    for (const [s, e] of ranges) {
      parts.push(test.text.slice(last, s))
      parts.push(
        <mark
          key={s}
          data-regex-mark=""
          className="rounded-[3px] bg-sky-500/25 text-transparent dark:bg-sky-400/25"
        >
          {test.text.slice(s, e) || "\u200b"}
        </mark>,
      )
      last = e
    }
  }
  parts.push(test.text.slice(last))
  const verdict = ranges === "timeout" ? t.tooSlow : pass === undefined ? "" : pass ? t.passes : t.fails

  return (
    <li className="flex flex-wrap items-center gap-2 px-3 py-1.5 transition-colors duration-150 hover:bg-muted/25 motion-reduce:transition-none">
      <div className="relative h-8 min-w-[140px] flex-1">
        <div
          ref={backdrop}
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden font-mono text-xs leading-8 whitespace-pre text-transparent"
        >
          {parts}
        </div>
        <input
          value={test.text}
          maxLength={maxLength}
          spellCheck={false}
          aria-label={t.testString(index + 1)}
          onChange={(event) => onChange(event.target.value)}
          onScroll={(event) => backdrop.current && (backdrop.current.scrollLeft = event.currentTarget.scrollLeft)}
          className="relative h-full w-full bg-transparent font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground/45"
          placeholder="Sample input…"
        />
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onToggle}
          aria-label={t.toggle(test.expect === "match", verdict)}
          className={cn(
            "inline-flex h-6.5 items-center gap-1 rounded-full border px-2 text-[11px] font-medium outline-none transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.94] focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:transform-none",
            pass === true && "border-emerald-500/35 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-400",
            pass === false && "border-red-500/35 bg-red-500/[0.08] text-red-700 dark:text-red-300",
            ranges === "timeout" && "border-amber-500/40 bg-amber-500/[0.08] text-amber-800 dark:text-amber-300",
            pass === undefined && ranges !== "timeout" && "border-border/75 text-muted-foreground",
          )}
        >
          {ranges === "timeout" ? (
            <Timer aria-hidden className="size-3" />
          ) : pass === false ? (
            <X aria-hidden className="size-3" />
          ) : (
            <Check aria-hidden className="size-3" />
          )}
          {test.expect === "match" ? t.expectMatch : t.expectNoMatch}
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t.removeTest(index + 1)}
          className="grid size-6.5 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <X aria-hidden className="size-3" />
        </button>
      </div>
    </li>
  )
}

/**
 * A regex input that catches the patterns that look right but aren't: a dot that matches any
 * character, a missing ^…$ that lets "abc123x" through, a greedy .* that runs to the last
 * delimiter, and catastrophic backtracking like (a+)+. Test strings carry an expected result and
 * show their matches live; matching runs in a throwaway Web Worker that is killed after
 * `timeLimit` ms, so even a pathological pattern can't freeze the page.
 */
export function RegexField({
  label,
  value,
  defaultValue = "",
  onValueChange,
  flags: flagsProp,
  defaultFlags = "",
  onFlagsChange,
  tests: testsProp,
  defaultTests = [],
  onTestsChange,
  timeLimit = 100,
  maxLength = 1000,
  testsLabel,
  addLabel,
  messages,
  className,
  id,
  ...props
}: RegexFieldProps) {
  const t: RegexFieldMessages = {
    ...REGEX_FIELD_MESSAGES,
    ...messages,
    ...(label !== undefined && { label }),
    ...(testsLabel !== undefined && { testsLabel }),
    ...(addLabel !== undefined && { addLabel }),
  }
  const [inner, setInner] = React.useState(defaultValue)
  const [innerFlags, setInnerFlags] = React.useState(defaultFlags)
  const [innerTests, setInnerTests] = React.useState(defaultTests)
  const flags = flagsProp ?? innerFlags
  const tests = testsProp ?? innerTests
  const [results, setResults] = React.useState<{ main: MatchResult; lazy?: MatchResult } | null>(null)
  const autoId = React.useId()
  const fieldId = id ?? autoId
  const pattern = value ?? inner

  const error = React.useMemo(() => {
    try {
      new RegExp(pattern, flags)
      return null
    } catch (e) {
      return (e as Error).message.replace(/^Invalid (regular expression|flags)[^:]*: (\/.*\/[a-z]*: )?/i, "")
    }
  }, [pattern, flags])
  const risk = error || !pattern ? null : findBacktrackingRisk(pattern)
  const dots = error || !pattern ? [] : findUnescapedDots(pattern)
  const greedy = error || !pattern ? null : findGreedyDot(pattern)
  const texts = React.useMemo(() => tests.map((x) => x.text), [tests])
  const lazySource = greedy?.lazy

  React.useEffect(() => {
    if (error || !pattern) return
    const runs: Array<{ cancel: () => void }> = []
    const timer = setTimeout(() => {
      try {
        const main = runRegex(pattern, flags, texts, timeLimit)
        const lazy = lazySource ? runRegex(lazySource, flags, texts, timeLimit) : null
        runs.push(main, ...(lazy ? [lazy] : []))
        Promise.all([main.result, lazy?.result]).then(([m, l]) => setResults({ main: m, lazy: l }), () => setResults(null))
      } catch {
        setResults(null)
      }
    }, 120)
    return () => {
      clearTimeout(timer)
      runs.forEach((r) => r.cancel())
    }
  }, [pattern, flags, texts, error, timeLimit, lazySource])

  const current = results && pattern && !error ? results : null
  const setPattern = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  const updateTests = (next: RegexTest[]) => {
    if (testsProp === undefined) setInnerTests(next)
    onTestsChange?.(next)
  }

  const main = current?.main
  const partial = main && !isAnchored(pattern)
    ? tests.map((x, i) => ({ x, r: main[i] })).find(({ x, r }) => Array.isArray(r) && r.length > 0 && x.expect === "no-match" && !(r[0][0] === 0 && r[0][1] === x.text.length))
    : undefined
  const timedOut = main?.some((r) => r === "timeout")
  const greedyBites = greedy && current?.lazy && main?.some((r, i) => JSON.stringify(r) !== JSON.stringify(current.lazy![i]))
  const hasWarn = !!(risk || dots.length || partial || greedyBites)
  const uiState = mapFieldState({
    failed: !!error || !!timedOut,
    warning: hasWarn,
    passed: !!pattern.trim() && !error && !timedOut && !hasWarn,
  })

  return (
    <div data-ui-state={uiState} data-slot="regex-field" className={cn("grid w-full max-w-sm gap-2", className)} {...props}>
      <style href="bollard-regex-field" precedence="default">{REGEX_KEYFRAMES}</style>

      <label htmlFor={fieldId} className="w-fit text-sm font-medium tracking-tight text-foreground">
        {t.label}
      </label>

      {/* Clean devtool / pattern / flags bar */}
      <div
        className={cn(
          "flex h-10 items-center rounded-xl border bg-muted/20 font-mono text-sm transition-[border-color,box-shadow] duration-150 focus-within:ring-[3px] focus-within:ring-ring/45 motion-reduce:transition-none",
          error
            ? "border-red-500/80 dark:border-red-400/80"
            : hasWarn
              ? "border-amber-500/75 dark:border-amber-400/75"
              : uiState === "passed"
                ? "border-emerald-500/55 dark:border-emerald-400/55"
                : "border-border/80 hover:border-foreground/30",
        )}
      >
        <span aria-hidden className="pl-3 text-muted-foreground/60 select-none">/</span>
        <input
          id={fieldId}
          value={pattern}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${fieldId}-hints`}
          onChange={(event) => setPattern(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent px-1 text-foreground outline-none"
        />
        <span aria-hidden className="text-muted-foreground/60 select-none">/</span>
        <input
          value={flags}
          aria-label={t.flags}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          onChange={(event) => {
            if (flagsProp === undefined) setInnerFlags(event.target.value)
            onFlagsChange?.(event.target.value)
          }}
          className="h-full w-10 bg-transparent pr-3 pl-1 text-muted-foreground outline-none focus:text-foreground"
        />
      </div>

      {/* Diagnostic hints */}
      <div id={`${fieldId}-hints`} aria-live="polite" className="grid gap-1.5 text-xs empty:hidden">
        {error ? (
          <p role="alert" className="inline-flex items-start gap-1.5 border-l-2 border-l-red-500/75 pl-2.5 text-red-700 dark:text-red-300">
            <CircleX aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </p>
        ) : null}
        {risk ? (
          <Hint
            tone="slow"
            fix={texts.includes(risk.sample) ? undefined : t.trySample}
            onFix={() => updateTests([...tests, { text: risk.sample, expect: "no-match" }])}
          >
            {(risk.severity === "exponential" ? t.exponential : t.polynomial)(pattern.slice(risk.start, risk.end))}
          </Hint>
        ) : null}
        {timedOut ? <Hint tone="slow">{t.timeout(timeLimit)}</Hint> : null}
        {dots.length ? <Hint fix={t.escapeDot} onFix={() => setPattern(escapeDots(pattern, dots))}>{t.dot}</Hint> : null}
        {partial && Array.isArray(partial.r) ? (
          <Hint fix={t.addAnchors} onFix={() => setPattern(anchor(pattern))}>
            {t.anchors(partial.x.text, partial.x.text.slice(partial.r[0][0], partial.r[0][1]))}
          </Hint>
        ) : null}
        {greedyBites && greedy ? (
          <Hint fix={t.useClass(greedy.stop)} onFix={() => setPattern(greedy.fixed)}>
            {t.greedy(greedy.stop)}
          </Hint>
        ) : null}
      </div>

      {/* Unified hairline test ledger */}
      <div className="overflow-hidden rounded-xl border border-border/80 bg-card/55">
        <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
          <span className="text-xs font-medium tracking-tight text-foreground">{t.testsLabel}</span>
          <button
            type="button"
            onClick={() => updateTests([...tests, { text: "", expect: "match" }])}
            className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <Plus aria-hidden className="size-3" />
            {t.addLabel}
          </button>
        </div>
        {tests.length > 0 ? (
          <ul className="divide-y divide-border/50">
            {tests.map((test, i) => (
              <TestRow
                key={i}
                index={i}
                test={test}
                maxLength={maxLength}
                t={t}
                ranges={main?.[i]}
                onChange={(text) => updateTests(tests.map((x, j) => (j === i ? { ...x, text } : x)))}
                onToggle={() => updateTests(tests.map((x, j) => (j === i ? { ...x, expect: x.expect === "match" ? "no-match" : "match" } : x)))}
                onRemove={() => updateTests(tests.filter((_, j) => j !== i))}
              />
            ))}
          </ul>
        ) : (
          <p className="px-3 py-3 text-center text-[11px] text-muted-foreground">No test strings yet.</p>
        )}
      </div>
    </div>
  )
}
