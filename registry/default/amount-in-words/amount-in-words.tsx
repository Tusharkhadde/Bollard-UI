"use client"

// Bollard UI — amount-in-words · MIT licence · https://bollard-ui.vercel.app/components/amount-in-words

import * as React from "react"
import { Check, Copy } from "lucide-react"

import { cn } from "@/lib/utils"
import { FieldNotice, RadiusDiff, fieldControlClass, fieldFixClass, mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import { amountToWords, integerToWords, parseAmountWords, type NumberSystem } from "./words"

export { amountToWords, integerToWords, parseAmountWords, CURRENCY_WORDS, type NumberSystem } from "./words"

/** Place value of each digit group, right to left. Indian groups past crore are hundreds of crores. */
const GROUP_NAMES: Record<NumberSystem, string[]> = {
  indian: ["", "thousand", "lakh", "crore", "hundred crore", "ten thousand crore", "ten lakh crore"],
  international: ["", "thousand", "million", "billion", "trillion"],
}

/** "10× more", "100× less", or just "more"/"less" when the two aren't a power of ten apart. */
function describeGap(words: number, figure: number) {
  const direction = words > figure ? "more" : "less"
  const power = Math.log10(Math.max(words / figure, figure / words))
  return Math.abs(power - Math.round(power)) < 1e-9 ? `${10 ** Math.round(power)}× ${direction}` : direction
}

export interface AmountInWordsProps extends Omit<React.ComponentProps<"div">, "defaultValue"> {
  /** The amount in figures, in major units (250000.5 is ₹2,50,000.50). */
  amount: number
  /** ISO currency code. INR, USD, EUR, GBP, AED and SGD have cheque wording built in. */
  currency?: string
  /** Number system for grouping and words. Defaults to `indian` for INR, `international` otherwise. */
  system?: NumberSystem
  /** Shows the amount in the other system too (2.5 lakh = 250 thousand) for readers used to it. */
  showOtherSystem?: boolean
  /** Shows a field that checks words someone typed or wrote against the figure. */
  verify?: boolean
  /** Controlled words typed into the check field. */
  value?: string
  /** Initial words when uncontrolled. */
  defaultValue?: string
  /** Called with the words as they are typed or fixed. */
  onValueChange?: (value: string) => void
  /** Label of the check field. */
  verifyLabel?: string
  /** Shown when the words describe a different amount. Receives the amount the words describe. */
  mismatchMessage?: (wordsAmount: string, gap: string) => string
  /** Why a mismatch matters. Indian law (NI Act §18) pays the amount in words. */
  mismatchNote?: string
  /** Shown when the words match the figure. */
  matchMessage?: string
  /** Shown when the words don't end in "Only". */
  onlyMessage?: string
}

const fieldClass = fieldControlClass
const fixClass = cn(fieldFixClass, "h-auto min-h-7 max-w-full text-left")

/**
 * Shows an amount the way it goes on a cheque or transfer: every digit group named
 * (2 lakh · 50 thousand), the words in cheque style, and the other number system
 * alongside, so ₹2,50,000 can't be read as ₹25,00,000. It also checks words someone
 * wrote against the figure, because on a cheque the words are what the bank pays.
 */
export function AmountInWords({
  amount,
  currency = "INR",
  system = currency === "INR" ? "indian" : "international",
  showOtherSystem = true,
  verify = true,
  value,
  defaultValue = "",
  onValueChange,
  verifyLabel = "Amount in words, as written",
  mismatchMessage = (words, gap) => `These words say ${words}, ${gap} than the figure.`,
  mismatchNote = "If they differ, the amount in words is the one paid.",
  matchMessage = "Words match the figure.",
  onlyMessage = "End with “Only” so nothing can be added after it.",
  className,
  ...props
}: AmountInWordsProps) {
  const [inner, setInner] = React.useState(defaultValue)
  const [copied, setCopied] = React.useState(false)
  const id = React.useId()
  const typed = value ?? inner
  const minorUnits = Math.round(Math.abs(amount) * 100)
  const words = amountToWords(minorUnits, currency, system)
  const locale = system === "indian" ? "en-IN" : "en-US"
  const money = (minor: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(minor / 100)

  const parts = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(minorUnits / 100)
  const groups = parts.filter((p) => p.type === "integer").map((p) => p.value)
  const names = GROUP_NAMES[system]
  const symbol = parts.find((p) => p.type === "currency")?.value ?? ""
  const fraction = parts.find((p) => p.type === "fraction")?.value
  const other = integerToWords(Math.floor(minorUnits / 100), system === "indian" ? "international" : "indian")

  const update = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(words)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  const parsed = typed.trim() ? parseAmountWords(typed) : null
  const unknown = parsed?.unknown[0]
  const mismatch = parsed?.minorUnits != null && parsed.minorUnits !== minorUnits
  const status = !parsed ? null : unknown ? "unknown" : mismatch ? "mismatch" : parsed.minorUnits == null ? null : parsed.endsWithOnly ? "match" : "only"

  return (
    <div data-slot="amount-in-words" data-ui-state={mapFieldState({ failed: status === "mismatch", warning: status === "unknown" || status === "only", passed: status === "match" || (!verify && !!words) })} className={cn("grid w-full max-w-md gap-3", className)} {...props}>
      <div className="rounded-lg border bg-card p-3">
        <p className="flex flex-wrap items-start gap-x-1 font-mono text-2xl font-semibold tabular-nums" aria-label={money(minorUnits)}>
          <span className="-mr-1 leading-8">{symbol}</span>
          {groups.map((group, i) => (
            <span key={i} className="inline-flex flex-col items-center">
              <span className="leading-8">
                {group}
                {i < groups.length - 1 ? <span className="text-muted-foreground">,</span> : fraction ? <span className="text-muted-foreground">.{fraction}</span> : null}
              </span>
              <span aria-hidden className="font-sans text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                {names[groups.length - 1 - i] || "\u00a0"}
              </span>
            </span>
          ))}
        </p>
        <div className="mt-2 flex items-start gap-2">
          <p key={words} className="min-w-0 flex-1 text-sm font-medium motion-safe:animate-[cui-amount-in-words-in_250ms_ease-out]">
            {words}
          </p>
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Copied" : "Copy words"}
            className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {copied ? <Check aria-hidden className="size-4 text-emerald-600 dark:text-emerald-400" /> : <Copy aria-hidden className="size-4" />}
          </button>
        </div>
        {showOtherSystem ? (
          <RadiusDiff className="mt-2" leftLabel={system === "indian" ? "Indian" : "International"} rightLabel={system === "indian" ? "International" : "Indian"} left={<span className="font-mono">{words}</span>} right={<span className="font-mono">{other}</span>} />
        ) : null}
      </div>

      {verify ? (
        <div className="grid gap-1.5">
          <label htmlFor={id} className="w-fit text-sm font-medium">
            {verifyLabel}
          </label>
          <input
            id={id}
            value={typed}
            onChange={(e) => update(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={status === "mismatch" || undefined}
            aria-describedby={`${id}-status`}
            data-warning={status === "unknown" || status === "only" ? "" : undefined}
            data-state={status === "mismatch" ? "failed" : status === "unknown" || status === "only" ? "warning" : status === "match" ? "passed" : undefined}
            className={fieldClass}
          />
          <div id={`${id}-status`} aria-live="polite" className="min-h-6 text-xs">
            {status === "mismatch" && parsed?.minorUnits != null ? (
              <FieldNotice state="failed" action={<button type="button" onClick={() => update(words)} className={cn(fixClass, "border-red-500/40 text-red-800 hover:bg-red-500/10 dark:text-red-200")}>Use “{words}”</button>}>
                <span role="alert"><span className="font-medium">{mismatchMessage(money(parsed.minorUnits), describeGap(parsed.minorUnits, minorUnits))}</span> {mismatchNote}</span>
              </FieldNotice>
            ) : status === "unknown" && unknown ? (
              <FieldNotice
                state="warning"
                action={unknown.suggestion ? (
                  <button
                    type="button"
                    onClick={() => update(typed.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${unknown.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`, "iu"), unknown.suggestion as string))}
                    className={fixClass}
                  >
                    Use “{unknown.suggestion}”
                  </button>
                ) : undefined}
              >
                Can’t read “{unknown.word}”.
              </FieldNotice>
            ) : status === "only" ? (
              <FieldNotice state="warning" action={<button type="button" onClick={() => update(`${typed.trim().replace(/[.\s]+$/, "")} Only`)} className={fixClass}>Add “Only”</button>}>
                {onlyMessage}
              </FieldNotice>
            ) : status === "match" ? (
              <FieldNotice state="passed" icon={<Check />}>{matchMessage}</FieldNotice>
            ) : null}
          </div>
        </div>
      ) : null}
      <style>{`@keyframes cui-amount-in-words-in{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}`}</style>
    </div>
  )
}
