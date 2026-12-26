"use client"

// Bollard UI — mrz-paste-input · MIT licence · https://bollard-ui.vercel.app/components/mrz-paste-input

import * as React from "react"
import { CircleAlert, CircleCheck, CircleX, ScanLine, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import { parseMrz, type MrzField, type MrzIssue, type MrzResult } from "./mrz"

export { checkDigit, cleanMrz, parseMrz, type MrzField, type MrzFields, type MrzIssue, type MrzResult } from "./mrz"

/** Every visible string. `{…}` placeholders are filled in. */
export const MRZ_MESSAGES = {
  label: "Passport MRZ",
  hint: "Paste or type the two lines of letters and < at the bottom of the photo page.",
  line: "Line {n}: {count}/44",
  name: "Name",
  number: "Passport no.",
  nationality: "Nationality",
  birthDate: "Date of birth",
  expiryDate: "Expires",
  sex: "Sex",
  sexes: { M: "Male", F: "Female", X: "Unspecified", "<": "Unspecified" } as Record<string, string>,
  checked: "check digit OK",
  failed: "check digit wrong",
  pending: "check digit OK only after the fix below",
  length: "A passport MRZ is 2 lines of 44 characters. This has {lengths}.",
  padLine: "Fill line 1 with <",
  idCard: "This looks like an ID card ({format}), not a passport. Paste the passport's two 44-character lines.",
  swapped: "The lines are in the wrong order: the line starting with P comes first.",
  swap: "Swap lines",
  notPassport: "Line 1 starts with {code}. A passport MRZ starts with P.",
  badChar: "Line {line} has \"{char}\" at position {position}. An MRZ only has A–Z, 0–9 and <.",
  ocrDigits: "\"{from}\" in a date or check digit should be \"{to}\": those places are numbers only.",
  ocrLetters: "\"{from}\" in the name or country should be \"{to}\": those places are letters only.",
  ocrFiller: "\"{from}\" here is probably the < filler read as K.",
  ocrSeparator: "No << between surname and given names. Was \"KK\" meant to be <<?",
  useFix: "Use {to}",
  check: "The {field} check digit is {found} but the {field} works out to {expected}.",
  checkComposite: "The final check digit is {found} but the line works out to {expected}.",
  fixDigit: "Make it {to}",
  fixData: "Read {from} as {to}",
  fields: { number: "passport number", birthDate: "date of birth", expiryDate: "expiry date", personalNumber: "personal number", composite: "final" } as Record<MrzField, string>,
  badDate: "{value} isn't a real date ({field}).",
  unknownBirthDate: "Part of the date of birth is unknown (shown as <), which passports are allowed to do. Check what your form expects.",
  birthYear: "{year}, day or month unknown",
  truncated: "The name fills the whole line, so it may be cut short. Check it against the photo page.",
  expired: "This passport expired on {date}.",
  expiresSoon: "This passport expires on {date}, in {days} days. Many countries want 6 months left.",
  valid: "MRZ checks out",
  loom: "Line 2 check digits",
  thread: "Position {position}: {found} → {expected}",
}
export type MrzMessages = typeof MRZ_MESSAGES

const fill = (s: string, v: Record<string, string | number | undefined>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m))
/** TD3 line 2 layout: each checked field's data span and its check-digit position (0-based). */
const TD3_CHECKS: { field: MrzField; from: number; to: number; digit: number }[] = [
  { field: "number", from: 0, to: 8, digit: 9 },
  { field: "birthDate", from: 13, to: 18, digit: 19 },
  { field: "expiryDate", from: 21, to: 26, digit: 27 },
  { field: "personalNumber", from: 28, to: 41, digit: 42 },
  { field: "composite", from: 43, to: 42, digit: 43 },
]

export interface MrzPasteInputProps extends Omit<React.ComponentProps<"textarea">, "value" | "defaultValue" | "onChange"> {
  /** Controlled MRZ text. */
  value?: string
  /** Initial text when uncontrolled. */
  defaultValue?: string
  /** Called with the text on every edit or fix. */
  onValueChange?: (value: string) => void
  /** Called when the parse result changes; `result.valid` is true once every check passes. */
  onParse?: (result: MrzResult) => void
  /** "Today", for the expiry check and the birth-year century. Pass it for deterministic rendering. */
  today?: Date
  /** Locale for dates. */
  locale?: string
  /** Pause in ms before problems are read out after typing. */
  delay?: number
  /** Any visible string; `fields` and `sexes` may be partial. */
  messages?: Partial<Omit<MrzMessages, "fields" | "sexes">> & { fields?: Partial<MrzMessages["fields"]>; sexes?: Partial<MrzMessages["sexes"]> }
}

/**
 * Turns a pasted or typed passport MRZ (ICAO 9303 TD3) into checked fields so a booking or KYC form never
 * stores a misread passport number or date. It verifies every check digit, catches OCR slips (O for 0, K for <,
 * swapped lines, CRLF and stray spaces), proposes the likeliest fix for a wrong check digit and flags an
 * expired or soon-expiring passport.
 */
export function MrzPasteInput({
  value, defaultValue = "", onValueChange, onParse, today, locale = "en-IN", delay = 700, messages,
  className, id: idProp, "aria-describedby": describedBy, ...props
}: MrzPasteInputProps) {
  const t = { ...MRZ_MESSAGES, ...messages, fields: { ...MRZ_MESSAGES.fields, ...messages?.fields }, sexes: { ...MRZ_MESSAGES.sexes, ...messages?.sexes } }
  const [inner, setInner] = React.useState(defaultValue)
  const text = value ?? inner
  const now = React.useMemo(() => today ?? new Date(), [today])
  const result = React.useMemo(() => parseMrz(text, now), [text, now])
  const rootRef = React.useRef<HTMLDivElement>(null)
  const areaRef = React.useRef<HTMLTextAreaElement>(null)
  const [status, setStatus] = React.useState("")
  const autoId = React.useId()
  const id = idProp ?? `${autoId}-mrz`

  const date = (iso: string | null) => (iso ? new Intl.DateTimeFormat(locale, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(Date.parse(iso)) : "—")
  const commit = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  /** After a fix, go to the next fix, else back to the field. */
  const applyFix = (fixed: string) => {
    commit(fixed)
    requestAnimationFrame(() => (rootRef.current?.querySelector<HTMLElement>("[data-fix]") ?? areaRef.current)?.focus())
  }
  const fix = (label: string, fixed: string) => (
    <button key={label} type="button" data-fix onClick={() => applyFix(fixed)}
      className={fieldFixClass}>
      {label}
    </button>
  )

  const render = (issue: MrzIssue): [string, React.ReactNode[]] => {
    switch (issue.kind) {
      case "length": return [fill(t.length, { lengths: issue.lengths.join(" + ") }), issue.fixed ? [fix(t.padLine, issue.fixed)] : []]
      case "idCard": return [fill(t.idCard, { format: issue.format }), []]
      case "swapped": return [t.swapped, [fix(t.swap, issue.fixed)]]
      case "notPassport": return [fill(t.notPassport, { code: issue.code }), []]
      case "badChar": return [fill(t.badChar, { line: issue.line, position: issue.position, char: issue.char }), []]
      case "ocr": {
        const msg = issue.what === "digits" ? t.ocrDigits : issue.what === "letters" ? t.ocrLetters : issue.certain ? t.ocrFiller : t.ocrSeparator
        return [fill(msg, { from: issue.from, to: issue.to }), [fix(fill(t.useFix, { to: issue.to }), issue.fixed)]]
      }
      case "check": {
        const msg = fill(issue.field === "composite" ? t.checkComposite : t.check, { field: t.fields[issue.field], found: issue.found, expected: issue.expected })
        return [msg, issue.fixes.map((f) => fix(fill(f.change === "digit" ? t.fixDigit : t.fixData, f), f.fixed))]
      }
      case "badDate": return [fill(t.badDate, { value: issue.value, field: t.fields[issue.field] }), []]
      case "unknownBirthDate": return [t.unknownBirthDate, []]
      case "truncated": return [t.truncated, []]
      case "expired": return [fill(t.expired, { date: date(issue.date) }), []]
      case "expiresSoon": return [fill(t.expiresSoon, { date: date(issue.date), days: issue.days }), []]
    }
  }

  const parseKey = JSON.stringify(result)
  const onParseRef = React.useRef(onParse)
  onParseRef.current = onParse
  React.useEffect(() => {
    if (text) onParseRef.current?.(JSON.parse(parseKey) as MrzResult)
  }, [parseKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const spoken = text ? (result.issues.length ? result.issues.map((i) => render(i)[0]).join(" ") : t.valid) : ""
  React.useEffect(() => {
    const timer = setTimeout(() => setStatus(spoken), delay)
    return () => clearTimeout(timer)
  }, [spoken, delay])

  const badDates = new Set<string>(result.issues.flatMap((i) => (i.kind === "badDate" ? [i.field] : [])))
  const state = (check: MrzField) => (badDates.has(check) ? "fail" : result.checks[check] ?? "fail")
  const unknownDob = result.issues.find((i) => i.kind === "unknownBirthDate")
  const f = result.fields
  const row = (label: string, content: React.ReactNode, check?: MrzField, bad?: boolean) => (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("flex min-w-0 items-center gap-1 font-medium break-words", bad && "text-red-700 dark:text-red-400")}>
        <span className="min-w-0">{content}</span>
        {check && (state(check) === "fail"
          ? <CircleX role="img" aria-label={t.failed} className="size-3.5 shrink-0 text-red-600 dark:text-red-400" />
          : state(check) === "pending"
            ? <CircleAlert role="img" aria-label={t.pending} className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            : <CircleCheck role="img" aria-label={t.checked} className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />)}
      </dd>
    </div>
  )
  const lines = result.lines.length ? result.lines : [""]
  const expired = result.issues.some((i) => i.kind === "expired")
  const uiState = mapFieldState({ failed: !!text && (!result.valid || expired), warning: !!text && result.issues.length > 0, passed: !!text && result.valid && !result.issues.length })
  const line2 = lines[1] ?? ""
  const checkIssues = result.issues.flatMap((i) => (i.kind === "check" ? [i] : []))
  const cellOf = (index: number) => {
    const span = TD3_CHECKS.find((c) => c.digit === index || (index >= c.from && index <= c.to))
    if (!span) return { state: null, digit: false }
    return { state: state(span.field), digit: span.digit === index }
  }

  return (
    <div ref={rootRef} data-slot="mrz-paste-input" data-state={!text ? "empty" : result.valid ? (expired ? "expired" : "valid") : "invalid"} data-ui-state={uiState} className={cn("grid w-full max-w-md min-w-0 gap-3 text-sm", className)}>
      <style href="bollard-mrz-paste-input" precedence="default">{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes bollard-mrz-in {
            from { opacity: 0; transform: translateY(3px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .bollard-mrz-reveal {
            animation: bollard-mrz-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
          }
        }
      `}</style>
      <label htmlFor={id} className="flex items-center gap-1.5 font-medium text-foreground">
        <ScanLine aria-hidden className="size-4 text-muted-foreground" />
        {t.label}
      </label>
      <textarea
        ref={areaRef}
        id={id}
        rows={2}
        wrap="off"
        spellCheck={false}
        autoCapitalize="characters"
        autoComplete="off"
        value={text}
        aria-invalid={(!!text && !result.valid) || undefined}
        aria-describedby={cn(`${autoId}-hint`, text && `${autoId}-res`, describedBy) || undefined}
        onChange={(e) => commit(e.target.value)}
        data-state={uiState === "idle" ? undefined : uiState}
        className="h-auto min-h-16 w-full resize-none overflow-x-auto rounded-xl border border-border/80 bg-card/40 px-3.5 py-2.5 font-mono text-xs leading-5 tracking-wide uppercase text-foreground outline-none transition-colors duration-150 placeholder:normal-case placeholder:text-muted-foreground/45 focus:border-foreground aria-invalid:border-destructive md:text-xs"
        {...props}
      />
      <p id={`${autoId}-hint`} className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        <span>{t.hint}</span>
        {text && (
          <span className="font-mono tabular-nums">
            {lines.slice(0, 3).map((l, i) => (
              <span key={i} className={cn("mr-2", l.length !== 44 && "text-amber-600 dark:text-amber-400")}>{fill(t.line, { n: i + 1, count: l.length })}</span>
            ))}
          </span>
        )}
      </p>

      {text && (
        <div id={`${autoId}-res`} className="bollard-mrz-reveal grid gap-2.5">
          {f && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-xl border border-border/80 bg-card/55 px-4 py-3">
              <div className="col-span-2">{row(t.name, `${f.surname}${f.givenNames ? `, ${f.givenNames}` : ""}` || "—")}</div>
              {row(t.number, <span className="font-mono">{f.number || "—"}</span>, "number")}
              {row(t.nationality, f.nationality || "—")}
              {row(t.birthDate, unknownDob?.kind === "unknownBirthDate" && unknownDob.year ? fill(t.birthYear, { year: unknownDob.year }) : date(f.birthDate), "birthDate")}
              {row(t.expiryDate, date(f.expiryDate), "expiryDate", expired)}
              {row(t.sex, t.sexes[f.sex] ?? f.sex)}
            </dl>
          )}
          {line2.length >= 30 && (
            <figure data-check-loom="" className="grid gap-1.5 rounded-xl border border-border/80 bg-card/55 px-4 py-3">
              <figcaption className="text-[11px] text-muted-foreground">{t.loom}</figcaption>
              <div aria-hidden className="flex overflow-x-auto pb-0.5 font-mono text-[11px] leading-5">
                {[...line2].map((char, index) => {
                  const cell = cellOf(index)
                  return (
                    <span
                      key={index}
                      data-cell={cell.digit ? "check" : cell.state ? "data" : undefined}
                      className={cn(
                        "inline-block w-[1.05ch] shrink-0 text-center",
                        cell.state && !cell.digit && "border-b-2",
                        cell.state === "ok" && !cell.digit && "border-emerald-500/60",
                        cell.state === "pending" && !cell.digit && "border-amber-500/70",
                        cell.state === "fail" && !cell.digit && "border-red-500/70",
                        cell.digit && "rounded-sm font-bold",
                        cell.digit && cell.state === "ok" && "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300",
                        cell.digit && cell.state === "pending" && "bg-amber-500/25 text-amber-950 dark:text-amber-100",
                        cell.digit && cell.state === "fail" && "bg-red-500/25 text-red-800 dark:text-red-200",
                        !cell.state && "text-muted-foreground",
                      )}
                    >
                      {char}
                    </span>
                  )
                })}
              </div>
              {checkIssues.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {checkIssues.map((issue) => {
                    const span = TD3_CHECKS.find((c) => c.field === issue.field)
                    return (
                      <span
                        key={issue.field}
                        className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 font-mono text-[11px] text-destructive"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-hidden />
                        {`${t.fields[issue.field]} · ${fill(t.thread, { position: (span?.digit ?? 0) + 1, found: issue.found, expected: issue.expected })}`}
                      </span>
                    )
                  })}
                </div>
              )}
            </figure>
          )}
          {result.issues.length > 0 ? (
            <ul className="grid gap-2">
              {result.issues.map((issue, i) => {
                const [msg, fixes] = render(issue)
                const red = issue.kind === "expired"
                const Icon = red ? CircleX : TriangleAlert
                return (
                  <li
                    key={`${issue.kind}-${i}`}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-2 border-l-2 pl-2.5 text-xs",
                      red ? "border-destructive/60" : "border-amber-500/60"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <Icon
                        aria-hidden
                        className={cn(
                          "mt-0.5 size-3.5 shrink-0",
                          red ? "text-destructive" : "text-amber-500"
                        )}
                      />
                      <span className={red ? "font-medium text-destructive" : "text-amber-600 dark:text-amber-400"}>
                        {msg}
                      </span>
                    </div>
                    {fixes.length > 0 && <span className="flex flex-wrap gap-1.5">{fixes}</span>}
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
              <CircleCheck aria-hidden className="size-3.5 shrink-0" />
              <span>{t.valid}</span>
            </div>
          )}
        </div>
      )}
      <span aria-live="polite" className="sr-only">{status}</span>
    </div>
  )
}
