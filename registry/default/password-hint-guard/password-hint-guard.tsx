"use client"

// Bollard UI — password-hint-guard · MIT licence · https://bollard-ui.vercel.app/components/password-hint-guard

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  BlastRadiusChip,
  FieldNotice,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import { findHintLeak, removeLeak, type HintLeak } from "./hint-leak"

export * from "./hint-leak"

/** Default messages. `{length}`, `{total}`, `{match}` are filled in. */
export const PASSWORD_HINT_MESSAGES = {
  hintLabel: "Password hint",
  answerLabel: "Security answer",
  hintHelp: "Anyone who tries to sign in as you can see this.",
  answerHelp: "Pick something that has nothing to do with your password.",
  whole: "Your hint contains your whole password. Anyone who sees it can sign in as you.",
  wholeReversed: "Your hint contains your password backwards. Anyone who sees it can sign in as you.",
  wholeAnswer: "Your answer contains your whole password. Anyone who learns it can sign in as you.",
  part: "Your hint gives away {length} of your password's {total} characters.",
  partAnswer: "Your answer shares {length} of your password's {total} characters.",
  reuse: "This tells anyone who sees it that you reuse a password from another account.",
  remove: "Remove “{match}”",
  clear: "Clear it",
  safe: "Doesn't give your password away.",
  /** Chips naming how much leaks and to whom. */
  exposedWhole: "Whole password exposed",
  exposedPart: "{length} of {total} characters exposed",
  exposedReuse: "Reuse disclosed",
  audienceHint: "Shown to anyone at sign-in",
  audienceAnswer: "Known to anyone who can guess it",
}

const fill = (s: string, d: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => d[k] ?? m)

export interface PasswordHintGuardProps extends Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange"> {
  /** The password chosen in the same form. Only compared, never shown or stored. */
  password: string
  /** Controlled hint or answer. */
  value?: string
  /** Initial hint when uncontrolled. */
  defaultValue?: string
  /** Called with the hint on every change and fix. */
  onValueChange?: (value: string) => void
  /** A public password hint, or a security-question answer. Changes the copy. */
  kind?: "hint" | "answer"
  /** Visible label. Defaults to the kind's label. */
  label?: string
  /** Shortest shared run, in characters, that counts as giving part of the password away. */
  minRun?: number
  /** Called with the leak (or null) as it changes, so the form can block saving on a whole-password leak. */
  onLeakChange?: (leak: HintLeak | null) => void
  /** Pause in ms before the check runs while typing. Leaving the field runs it at once. */
  delay?: number
  /** Override any message or label. */
  messages?: Partial<typeof PASSWORD_HINT_MESSAGES>
}

/**
 * A password hint or security-answer field that warns when it gives the
 * password away, the way millions of Adobe hints did in 2013: the whole
 * password (also backwards, spaced out or in leetspeak), a big piece of it, or
 * "same as my bank". It never shows the password, quotes only the leaking part
 * of the hint, and removes it in one tap.
 */
export function PasswordHintGuard({
  password,
  value,
  defaultValue = "",
  onValueChange,
  kind = "hint",
  label,
  minRun = 4,
  onLeakChange,
  delay = 400,
  messages,
  id,
  className,
  onBlur,
  ref,
  "aria-describedby": describedBy,
  ...props
}: PasswordHintGuardProps) {
  const t = { ...PASSWORD_HINT_MESSAGES, ...messages }
  const [inner, setInner] = React.useState(defaultValue)
  const hint = value ?? inner
  const [settled, setSettled] = React.useState(hint)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const autoId = React.useId()
  const inputId = id ?? autoId
  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  React.useEffect(() => {
    const timer = setTimeout(() => setSettled(hint), delay)
    return () => clearTimeout(timer)
  }, [hint, delay])

  const leak = React.useMemo(() => (settled.trim() ? findHintLeak(settled, password, minRun) : null), [settled, password, minRun])
  const leakRef = React.useRef(onLeakChange)
  React.useEffect(() => {
    leakRef.current = onLeakChange
  })
  React.useEffect(() => leakRef.current?.(leak), [leak])

  const update = (next: string, settle = false) => {
    if (value === undefined) setInner(next)
    if (settle) setSettled(next)
    onValueChange?.(next)
  }

  const shown = settled === hint ? leak : null
  const answer = kind === "answer"
  const match = shown ? hint.slice(shown.start, shown.end) : ""
  const fixed = shown ? removeLeak(hint, shown) : ""
  const severe = shown?.kind === "whole" || (shown?.kind === "part" && shown.length / shown.total >= 0.6)
  const message = !shown
    ? ""
    : shown.kind === "whole"
      ? answer ? t.wholeAnswer : shown.reversed ? t.wholeReversed : t.whole
      : shown.kind === "part"
        ? fill(answer ? t.partAnswer : t.part, { length: String(shown.length), total: String(shown.total) })
        : t.reuse
  const short = match.length > 24 ? `${match.slice(0, 22)}…` : match
  const isSafe = Boolean(!shown && hint.trim() && password && settled === hint)
  const uiState = mapFieldState({ failed: Boolean(shown && severe), warning: Boolean(shown), passed: isSafe })
  const exposed = !shown
    ? ""
    : shown.kind === "whole"
      ? t.exposedWhole
      : shown.kind === "part"
        ? fill(t.exposedPart, { length: String(shown.length), total: String(shown.total) })
        : t.exposedReuse

  return (
    <div data-slot="password-hint-guard" data-ui-state={uiState} className={cn("grid w-full max-w-sm gap-1.5", className)}>
      <label htmlFor={inputId} className="w-fit text-sm font-medium">{label ?? (answer ? t.answerLabel : t.hintLabel)}</label>
      <input
        ref={inputRef}
        id={inputId}
        autoComplete="off"
        spellCheck={false}
        value={hint}
        onChange={(e) => update(e.target.value)}
        onBlur={(e) => {
          setSettled(hint)
          onBlur?.(e)
        }}
        aria-describedby={[`${inputId}-status`, describedBy].filter(Boolean).join(" ")}
        aria-invalid={severe || undefined}
        data-warning={shown && !severe ? "" : undefined}
        data-state={uiState === "idle" ? undefined : uiState}
        className={fieldControlClass}
        {...props}
      />
      <div id={`${inputId}-status`} aria-live="polite" className="min-h-7 space-y-1.5 text-xs">
        {shown ? (
          <div role={severe ? "alert" : undefined} className="space-y-1.5">
            <p
              aria-hidden
              className="rounded-md bg-muted/40 px-2.5 py-1.5 font-mono text-[12px] leading-relaxed [overflow-wrap:anywhere]"
            >
              <span className="text-muted-foreground">{hint.slice(0, shown.start)}</span>
              <mark
                className={cn(
                  "rounded-sm px-0.5 text-foreground line-through decoration-2",
                  severe ? "bg-red-500/15 decoration-red-600/80" : "bg-amber-500/20 decoration-amber-600/80",
                )}
              >
                {match}
              </mark>
              <span className="text-muted-foreground">{hint.slice(shown.end)}</span>
            </p>
            <FieldNotice
              state={severe ? "failed" : "warning"}
              action={
                <button
                  type="button"
                  onClick={() => {
                    update(fixed, true)
                    inputRef.current?.focus()
                  }}
                  className={cn(fieldFixClass, "max-w-full", severe && "border-red-500/40 text-red-900 hover:bg-red-500/10 dark:text-red-100")}
                >
                  <span className="truncate">{fixed ? fill(t.remove, { match: short }) : t.clear}</span>
                </button>
              }
            >
              {message}
            </FieldNotice>
            <div className="flex flex-wrap gap-1.5 pl-3">
              <BlastRadiusChip label={exposed} tone={severe ? "failed" : "warning"} />
              <BlastRadiusChip label={answer ? t.audienceAnswer : t.audienceHint} tone="neutral" />
            </div>
          </div>
        ) : isSafe ? (
          <FieldNotice state="passed">{t.safe}</FieldNotice>
        ) : (
          <p className="py-1 text-muted-foreground">{answer ? t.answerHelp : t.hintHelp}</p>
        )}
      </div>
    </div>
  )
}
