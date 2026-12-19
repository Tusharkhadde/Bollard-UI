"use client"

// Bollard UI — kyc-name-match · MIT licence · https://bollard-ui.vercel.app/components/kyc-name-match

import * as React from "react"
import { CircleCheck, IdCard } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  BlastRadiusChip,
  FieldHazardStatus,
  FieldNotice,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import { checkPanName, compareNames, nameTokens, notLatin, recordConflicts, type IdRecord, type MatchLevel, type NameComparison, type PanNameFinding } from "./name-match"

export { PAN_HOLDER_TYPES, checkPanName, compareNames, nameTokens, notLatin, recordConflicts, type IdRecord, type MatchLevel, type NameComparison, type PanNameFinding, type RecordConflict } from "./name-match"

/** Every visible string. `{doc}`, `{words}`, `{letter}`, `{holder}`, `{word}`, `{a}`, `{b}` and `{docs}` are filled in. */
export const KYC_NAME_MATCH_MESSAGES = {
  label: "Full name",
  hint: "Exactly as on your documents",
  levels: { exact: "Matches", order: "Small difference", initials: "Small difference", missing: "Small difference", spelling: "Small difference", different: "Won't match" } as Record<MatchLevel, string>,
  order: "Same words in a different order.",
  initials: "You use initials for {words}.",
  initialsDoc: "{doc} uses initials for {words}.",
  missingDoc: "{doc} also has {words}.",
  missingDocInitial: "{doc} also has the initial {words}.",
  missingYours: "Yours adds {words}, which {doc} doesn't have.",
  spelling: "Spelt differently: {words}.",
  different: "A different name.",
  useName: "Use this name",
  panOk: "PAN: {holder}; 5th letter {letter} matches {word}.",
  panSurnameElsewhere: "Your PAN's 5th letter is {letter}, so it was issued with {word} as the surname. Where a form asks for a surname, use {word}.",
  panNoWord: "Your PAN's 5th letter is {letter}, but no part of this name starts with {letter}. Check that it's your PAN.",
  panFormat: "This PAN isn't in the AAAAA9999A format.",
  panHolder: "{letter} isn't a PAN holder type, so this PAN can't be right.",
  dob: "{a} and {b} have different dates of birth. Verification fails until one is corrected.",
  gender: "{a} and {b} have different genders. Verification fails until one is corrected.",
  summaryFail: "This will likely fail checks against {docs}. Use the name exactly as on {first}, or correct the document first.",
  summaryMinor: "Small differences usually mean an extra step, like an Aadhaar OTP or a bank asking you to update your name.",
  summaryConflict: "The name is close enough, but fix the date of birth or gender first: verification compares them exactly.",
  summaryOk: "Matches every document.",
  latinOnly: "Type your name in English letters, exactly as printed on your documents.",
  used: "Name set to {name}.",
  and: " and ",
}

export type KycNameMatchMessages = typeof KYC_NAME_MATCH_MESSAGES

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))
const title = (w: string) => w.charAt(0) + w.slice(1).toLowerCase()
const list = (words: string[], and: string) => words.map(title).join(and)

export interface KycNameMatchProps extends Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "size"> {
  /** Controlled name as the user will submit it. */
  value?: string
  /** Initial name when uncontrolled. */
  defaultValue?: string
  /** Called on typing and one-tap fixes. */
  onValueChange?: (name: string) => void
  /** Names as printed on each document (from OCR, DigiLocker, a PAN or bank lookup), most authoritative first. */
  records: IdRecord[]
  /** Class for the outer wrapper; `className` goes on the input. */
  wrapperClassName?: string
  /** Any visible string. */
  messages?: Partial<KycNameMatchMessages>
}

/**
 * Stops a KYC form being submitted with a name that won't match the documents it is checked against. It compares the
 * typed name with each document word by word (order, initials, a missing middle name, transliteration like Laxmi and
 * Lakshmi), checks the PAN's 5th letter against the surname, flags date of birth or gender that differ between
 * documents, and offers each document's name in one tap.
 */
export function KycNameMatch({ value, defaultValue, onValueChange, records, wrapperClassName, messages, className, id: idProp, "aria-describedby": describedBy, ...props }: KycNameMatchProps) {
  const t = { ...KYC_NAME_MATCH_MESSAGES, ...messages, levels: { ...KYC_NAME_MATCH_MESSAGES.levels, ...messages?.levels } }
  const [inner, setInner] = React.useState(defaultValue ?? "")
  const [status, setStatus] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const autoId = React.useId()
  const id = idProp ?? autoId
  const name = typeof value === "string" ? value : inner
  const docs = (Array.isArray(records) ? records : []).filter((r): r is IdRecord => !!r && typeof r === "object" && typeof r.name === "string").slice(0, 8)
  const typed = nameTokens(name).length > 0

  const results = docs.map((doc) => ({ doc, cmp: compareNames(name, doc.name) }))
  const pan = docs.find((d) => d.pan)
  const panFinding = pan ? checkPanName(pan.pan, typed ? name : pan.name) : null
  const conflicts = recordConflicts(docs)
  const labelOf = (docId: string) => docs.find((d) => d.id === docId)?.label ?? docId
  const failing = typed ? results.filter((r) => r.cmp.level === "different") : []
  const minor = typed && results.some((r) => r.cmp.level !== "exact" && r.cmp.level !== "different")
  const panBad = panFinding && panFinding.kind !== "ok" && panFinding.kind !== "surnameElsewhere"
  const severity = failing.length || conflicts.length || panBad ? "fail" : minor || panFinding?.kind === "surnameElsewhere" ? "minor" : typed ? "ok" : "empty"

  const explain = (cmp: NameComparison, doc: IdRecord) => {
    switch (cmp.level) {
      case "exact": return ""
      case "order": return t.order
      case "initials": {
        const x = nameTokens(name)
        const y = nameTokens(doc.name)
        const yours = y.filter((w, i) => x[i]?.length === 1 && w.length > 1)
        return yours.length ? fill(t.initials, { words: list(yours, t.and) }) : fill(t.initialsDoc, { doc: doc.label, words: list(x.filter((w, i) => y[i]?.length === 1 && w.length > 1), t.and) })
      }
      case "missing": return fill(cmp.extra?.side === "b" ? (cmp.extra.words.every((w) => w.length === 1) ? t.missingDocInitial : t.missingDoc) : t.missingYours, { doc: doc.label, words: list(cmp.extra?.words ?? [], t.and) })
      case "spelling": return fill(t.spelling, { words: list(cmp.differing, t.and) })
      case "different": return t.different
    }
  }
  const panText = (f: PanNameFinding) => {
    switch (f.kind) {
      case "ok": return fill(t.panOk, { holder: f.holder, letter: f.letter, word: title(f.word) })
      case "surnameElsewhere": return fill(t.panSurnameElsewhere, { letter: f.letter, word: title(f.word) })
      case "noWord": return fill(t.panNoWord, { letter: f.letter })
      case "format": return t.panFormat
      case "holder": return fill(t.panHolder, { letter: f.letter })
    }
  }
  const summary = notLatin(name) ? t.latinOnly
    : severity === "fail" && !failing.length && !panBad ? t.summaryConflict
      : severity === "fail" ? fill(t.summaryFail, { docs: (failing.length ? failing.map((r) => r.doc.label) : docs.map((d) => d.label)).join(", "), first: docs[0]?.label ?? "" })
      : severity === "minor" ? t.summaryMinor : severity === "ok" ? t.summaryOk : ""

  // One hidden status, debounced, so typing isn't read out keystroke by keystroke.
  React.useEffect(() => {
    const timer = setTimeout(() => setStatus(summary), 700)
    return () => clearTimeout(timer)
  }, [summary])

  const commit = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  const use = (doc: IdRecord) => {
    const next = doc.name.replace(/^\uFEFF/, "").trim().replace(/\s+/g, " ")
    commit(next)
    setStatus(fill(t.used, { name: next }))
    requestAnimationFrame(() => (rootRef.current?.querySelector<HTMLElement>("[data-fix]") ?? inputRef.current)?.focus())
  }

  const uiState = mapFieldState({ failed: severity === "fail", warning: severity === "minor" || (typed && notLatin(name)), passed: severity === "ok" && !notLatin(name) })

  return (
    <div ref={rootRef} data-slot="kyc-name-match" data-state={severity} data-ui-state={uiState} className={cn("w-full max-w-md space-y-3", wrapperClassName)}>
      <div>
        <label htmlFor={id} className="text-sm font-medium">{t.label}</label>
        <input
          ref={inputRef}
          id={id}
          value={name}
          onChange={(e) => commit(e.target.value.slice(0, 200))}
          autoComplete="name"
          spellCheck={false}
          aria-invalid={failing.length > 0 || !!panBad || undefined}
          aria-describedby={[describedBy, `${id}-hint`, summary ? `${id}-summary` : ""].filter(Boolean).join(" ")}
          data-state={uiState === "idle" ? undefined : uiState}
          className={cn(fieldControlClass, "mt-1.5", className)}
          {...props}
        />
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted-foreground">{t.hint}</p>
      </div>

      {docs.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card text-sm shadow-[0_1px_2px_rgb(0_0_0/0.03)] transition-[border-color,box-shadow] duration-200 hover:border-foreground/20 motion-reduce:transition-none">
          {results.map(({ doc, cmp }) => {
            const show = typed ? cmp.level : "exact"
            const rowState = show === "exact" ? "passed" : show === "different" ? "failed" : "warning"
            return (
              <li key={doc.id} data-match={typed ? show : undefined} className="space-y-1.5 p-3 transition-colors duration-150 hover:bg-muted/35 motion-reduce:transition-none">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"><IdCard aria-hidden className="size-3.5 shrink-0" />{doc.label}</span>
                  {typed && <BlastRadiusChip label={t.levels[show]} tone={rowState} />}
                </div>
                <p className="leading-7 font-medium break-words">
                  {doc.name.trim().split(/\s+/).map((word, i) => {
                    const differs = typed && show !== "exact" && nameTokens(word).some((w) => cmp.differing.includes(w))
                    return (
                      <React.Fragment key={i}>
                        {i > 0 && " "}
                        <span
                          data-differs={differs || undefined}
                          className={cn(
                            "inline-block rounded-md border border-transparent px-1.5 leading-6 transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none",
                            differs ? (show === "different" ? "border-red-500/45 bg-red-500/12" : "border-amber-500/45 bg-amber-500/15") : "bg-muted/50",
                          )}
                        >
                          {word}
                        </span>
                      </React.Fragment>
                    )
                  })}
                </p>
                {typed && show !== "exact" && (
                  <FieldNotice
                    state={show === "different" ? "failed" : "warning"}
                    action={<button type="button" data-fix onClick={() => use(doc)} aria-describedby={`${id}-${doc.id}`} className={fieldFixClass}>{t.useName}</button>}
                  >
                    <span id={`${id}-${doc.id}`}>{explain(cmp, doc)}</span>
                  </FieldNotice>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {(panFinding || conflicts.length > 0) && (
        <ul className="space-y-0.5">
          {panFinding && (
            <li>
              {panFinding.kind === "ok" ? (
                <p className="flex items-start gap-2.5 py-1 pl-3 text-xs text-muted-foreground">
                  <CircleCheck aria-hidden className="mt-px size-3.5 shrink-0" />
                  <span className="min-w-0 break-words">{panText(panFinding)}</span>
                </p>
              ) : (
                <FieldNotice state={panFinding.kind === "surnameElsewhere" ? "warning" : "failed"}>{panText(panFinding)}</FieldNotice>
              )}
            </li>
          )}
          {conflicts.map((c) => (
            <li key={c.kind + c.b}>
              <FieldNotice state="failed">{fill(c.kind === "dob" ? t.dob : t.gender, { a: labelOf(c.a), b: labelOf(c.b) })}</FieldNotice>
            </li>
          ))}
        </ul>
      )}

      {summary && (
        <div id={`${id}-summary`}>
          <FieldHazardStatus state={uiState === "idle" ? "warning" : uiState} title={summary} />
        </div>
      )}
      <span role="status" className="sr-only">{status}</span>
    </div>
  )
}
