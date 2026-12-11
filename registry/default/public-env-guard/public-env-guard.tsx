"use client"

// Bollard UI — public-env-guard · MIT licence · https://bollard-ui.vercel.app/components/public-env-guard

import * as React from "react"
import { CircleAlert, Globe, Info, RotateCcwKey, Server, TriangleAlert, WandSparkles, X } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  BlastRadiusChip,
  ConsequenceBoard,
  FieldHazardStatus,
  FieldNotice,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"
import { renameEnvKey, scanPublicEnv, type EnvFramework, type PublicEnvEntry } from "@/registry/default/public-env-guard/scan-public-env"

export { jwtClaims, parseEnvText, publicPrefix, renameEnvKey, scanPublicEnv, PUBLIC_PREFIXES, type EnvFramework, type PublicEnvEntry, type PublicEnvIssue, type PublicEnvIssueKind } from "@/registry/default/public-env-guard/scan-public-env"

const DEFAULT_MESSAGES = {
  label: "Environment variables",
  placeholder: "Paste your .env here\nNEXT_PUBLIC_API_URL=https://…",
  bundleHeading: "Ships to the browser",
  bundleEmpty: "No variable here reaches the browser.",
  serverOnly: "{count} stay on the server",
  serverHeading: "Stays on the server",
  serverEmpty: "Nothing is server-only yet.",
  everyVisitor: "Every visitor",
  refusedEntry: "Refused: rename before it ships",
  clean: "No secrets in the browser bundle.",
  problems: "{errors} to move off the client · {warnings} to check",
  "secret-value": "This {shape} would be inlined into every visitor's JavaScript. Read it in server code instead.",
  "service-role": "A Supabase service_role key bypasses row-level security. It must never reach the browser.",
  "url-credentials": "This URL carries a username and password, and every visitor would get them.",
  "secret-name": "The name says secret, and {prefix} puts it in the client bundle.",
  "high-entropy": "This looks like a credential. Anything behind {prefix} is readable in DevTools.",
  "dead-prefix": "{framework} doesn't expose {prefix}, so client code reads undefined.",
  "misleading-prefix": "Safe today, since {framework} doesn't expose {prefix}, but the name invites someone to make it public.",
  "google-key": "Google keys may be public, but restrict this one by referrer so nobody can run up your bill.",
  duplicate: "{fix} is already set for the server, so this public copy can go.",
  rename: "Rename to {fix}",
  remove: "Remove public copy",
  keepPublic: "It's public",
  fixAll: "Move {count} to server",
  rotate: "Moved {key} off the client. If it was ever deployed, rotate it: old builds still contain the value.",
  dismiss: "Dismiss",
  masked: "hidden",
  auto: "any framework",
  next: "Next.js",
  vite: "Vite",
  cra: "Create React App",
  expo: "Expo",
  sveltekit: "SvelteKit",
  astro: "Astro",
  nuxt: "Nuxt",
}
export type PublicEnvGuardMessages = typeof DEFAULT_MESSAGES

const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))
const mask = (value: string) => (value.length <= 8 ? "•".repeat(value.length) : `${value.slice(0, 4)}••••${value.slice(-2)}`)
const fixClass = (error: boolean) =>
  cn(
    fieldFixClass,
    "h-auto min-h-7 max-w-full text-left [overflow-wrap:anywhere]",
    error && "border-red-500/40 text-red-800 hover:bg-red-500/10 dark:text-red-200",
  )

/** Announces `text` only after typing settles, so screen readers don't chatter on every keystroke. */
function useSettled(text: string, delay = 900) {
  const [settled, setSettled] = React.useState(text)
  React.useEffect(() => {
    const timer = setTimeout(() => setSettled(text), delay)
    return () => clearTimeout(timer)
  }, [text, delay])
  return settled
}

export interface PublicEnvGuardProps extends Omit<React.ComponentProps<"textarea">, "value" | "defaultValue" | "onChange"> {
  /** Controlled .env text. */
  value?: string
  /** Initial text when uncontrolled. */
  defaultValue?: string
  /** Called with the new text on every edit or fix. */
  onValueChange?: (value: string) => void
  /** Which bundler reads this file. Decides which prefixes are public; "auto" treats every known prefix as public. */
  framework?: EnvFramework
  /** Keys you've confirmed are meant to be public, so they're never flagged. */
  publicKeys?: string[]
  /** Called when the user marks a flagged key as public. */
  onMarkPublic?: (key: string) => void
  /** Called after a key is moved off the client, so you can open a rotation task. */
  onMoveToServer?: (from: string, to: string | null) => void
  /** Visible label; shorthand for `messages.label`. */
  label?: string
  /** Every visible string. `{key}`, `{fix}`, `{prefix}`, `{shape}`, `{framework}`, `{count}` are filled in. */
  messages?: Partial<PublicEnvGuardMessages>
}

/**
 * A .env field that shows exactly what a client prefix (NEXT_PUBLIC_, VITE_,
 * REACT_APP_, EXPO_PUBLIC_, PUBLIC_, NUXT_PUBLIC_) will inline into the
 * browser bundle, and catches secrets that would ship with it: known key
 * shapes, Supabase service_role JWTs, passwords in URLs, secret-sounding names
 * and high-entropy strings. One tap renames a key to server-only (or drops the
 * public copy when the server name already exists) and reminds you to rotate.
 */
export function PublicEnvGuard({
  value,
  defaultValue = "",
  onValueChange,
  framework = "auto",
  publicKeys = [],
  onMarkPublic,
  onMoveToServer,
  label,
  messages,
  rows = 6,
  id,
  className,
  ref,
  "aria-describedby": describedBy,
  ...props
}: PublicEnvGuardProps) {
  const t = { ...DEFAULT_MESSAGES, ...messages, ...(label !== undefined && { label }) }
  const [inner, setInner] = React.useState(defaultValue)
  const [markedPublic, setMarkedPublic] = React.useState<string[]>([])
  const [moved, setMoved] = React.useState<string[]>([])
  const textarea = React.useRef<HTMLTextAreaElement>(null)
  const list = React.useRef<HTMLUListElement>(null)
  const refocus = React.useRef<number | null>(null)
  const autoId = React.useId()
  const inputId = id ?? autoId
  const text = value ?? inner
  React.useImperativeHandle(ref, () => textarea.current as HTMLTextAreaElement)

  const entries = React.useMemo(() => scanPublicEnv(text, framework, [...publicKeys, ...markedPublic]), [text, framework, publicKeys, markedPublic])
  const exposed = entries.filter((entry) => entry.prefix || entry.issue)
  const issues = exposed.flatMap((entry) => (entry.issue && entry.issue.severity !== "info" ? [entry.issue] : []))
  const errors = issues.filter((issue) => issue.severity === "error").length
  const movable = exposed.filter((entry) => entry.issue?.severity === "error" && entry.issue.fix !== undefined)
  const summary = !entries.length ? "" : issues.length ? fill(t.problems, { errors, warnings: issues.length - errors }) : t.clean
  const announced = useSettled(summary)
  const frameworkName = t[framework]
  const serverEntries = entries.filter((entry) => !entry.prefix && !entry.issue)
  const uiState = mapFieldState({ failed: errors > 0, warning: issues.length > errors, passed: entries.length > 0 && issues.length === 0 })

  const update = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  // The tapped button disappears with its issue, so focus moves to the next fix (or the field) instead of the page.
  React.useEffect(() => {
    if (refocus.current === null) return
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>("button[data-fix]") ?? []
    ;(buttons[Math.min(refocus.current, buttons.length - 1)] ?? textarea.current)?.focus()
    refocus.current = null
  }, [text, markedPublic])
  const fixIndex = (button: HTMLElement) => [...(list.current?.querySelectorAll("button[data-fix]") ?? [])].indexOf(button)
  const move = (targets: PublicEnvEntry[]) => {
    // Apply bottom-up so earlier line numbers stay valid when a public copy is deleted.
    const next = [...targets].sort((a, b) => b.line - a.line).reduce((acc, entry) => renameEnvKey(acc, entry, entry.issue?.fix ?? null), text)
    update(next)
    setMoved((prev) => [...new Set([...prev, ...targets.map((entry) => entry.key)])])
    targets.forEach((entry) => onMoveToServer?.(entry.key, entry.issue?.fix ?? null))
  }

  return (
    <div data-slot="public-env-guard" data-ui-state={uiState} className={cn("grid w-full grid-cols-[minmax(0,1fr)] max-w-xl min-w-0 gap-1.5 text-sm", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <label htmlFor={inputId} className="font-medium">
          {t.label}
        </label>
        <span className="rounded-md border px-1.5 py-0.5 font-mono text-xs text-muted-foreground">{frameworkName}</span>
      </div>
      <textarea
        ref={textarea}
        id={inputId}
        rows={rows}
        value={text}
        onChange={(event) => update(event.target.value)}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        wrap="off"
        placeholder={t.placeholder}
        aria-invalid={errors > 0 || undefined}
        aria-describedby={[describedBy, `${inputId}-status`].filter(Boolean).join(" ")}
        data-state={uiState === "idle" ? undefined : uiState}
        className={cn(fieldControlClass, "h-auto resize-y py-2 font-mono leading-5 md:text-xs")}
        {...props}
      />
      <span role="status" className="sr-only">
        {announced}
      </span>
      <div id={`${inputId}-status`} className="mt-1.5 empty:hidden">
        {summary && (
          <FieldHazardStatus state={uiState} title={summary}>
            {movable.length > 1 && (
              <button type="button" onClick={() => {
                  refocus.current = 0
                  move(movable)
                }} className={cn(fixClass(true), "mt-2")}>
                <WandSparkles aria-hidden className="size-3.5" />
                {fill(t.fixAll, { count: movable.length })}
              </button>
            )}
          </FieldHazardStatus>
        )}
      </div>
      {/* The live region stays mounted so the rotate reminder is announced when it appears. */}
      <div aria-live="polite" className="empty:hidden">
        {moved.length > 0 && (
          <FieldNotice
            state="warning"
            icon={<RotateCcwKey />}
            action={
              <button type="button" aria-label={t.dismiss} onClick={() => {
                  setMoved([])
                  textarea.current?.focus()
                }} className="grid size-6 shrink-0 place-items-center rounded-sm outline-none hover:bg-foreground/10 focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <X aria-hidden className="size-3" />
              </button>
            }
          >
            {fill(t.rotate, { key: moved.join(", ") })}
          </FieldNotice>
        )}
      </div>
      {entries.length > 0 && (
        <section aria-labelledby={`${inputId}-bundle`} className="mt-1 rounded-lg bg-muted/30 p-2.5">
          <h3 id={`${inputId}-bundle`} className="sr-only">
            {t.bundleHeading} · {fill(t.serverOnly, { count: serverEntries.length })}
          </h3>
          <ConsequenceBoard
            leftTitle={`${t.bundleHeading} · ${exposed.length}`}
            rightTitle={`${t.serverHeading} · ${serverEntries.length}`}
            left={
              exposed.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t.bundleEmpty}</p>
              ) : (
            <ul ref={list} className="grid gap-1.5 text-xs">
              {exposed.map((entry) => {
                const issue = entry.issue
                const hidden = issue && issue.kind !== "dead-prefix" && issue.kind !== "google-key"
                const Icon = issue?.severity === "error" ? CircleAlert : issue?.severity === "warning" ? TriangleAlert : Info
                return (
                  <li key={entry.line} data-severity={issue?.severity} className="grid gap-1 rounded-md border bg-background px-2 py-1.5 data-[severity=error]:border-dashed data-[severity=error]:border-red-500/50 data-[severity=warning]:border-amber-500/40">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 font-mono">
                      {entry.deadPrefix ? null : <Globe aria-hidden className="size-3 shrink-0 self-center text-muted-foreground" />}
                      <span className="min-w-0 font-medium break-all">
                        <span className="text-muted-foreground">{entry.prefix}</span>
                        {entry.key.slice(entry.prefix.length)}
                      </span>
                      <span className="ml-auto max-w-full min-w-0 truncate text-muted-foreground">
                        {entry.deadPrefix ? <span className="italic">undefined</span> : hidden ? <span aria-label={t.masked}>{mask(entry.value)}</span> : entry.value}
                      </span>
                    </div>
                    {issue?.severity === "error" && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BlastRadiusChip label={t.everyVisitor} tone="failed" />
                        <span className="text-[11px] font-medium text-red-800 dark:text-red-200">{t.refusedEntry}</span>
                      </div>
                    )}
                    {issue && (() => {
                      const message = (
                        <>
                          {fill(t[issue.kind], { shape: issue.shape ?? "", prefix: entry.prefix || entry.deadPrefix, framework: frameworkName })}
                          {issue.fix === null && ` ${fill(t.duplicate, { fix: entry.bare })}`}
                        </>
                      )
                      const actions = (
                        <span className="flex flex-wrap items-center gap-1.5">
                          {issue.fix !== undefined && (
                            <button
                              type="button"
                              data-fix=""
                              onClick={(event) => {
                                refocus.current = fixIndex(event.currentTarget)
                                if (issue.kind === "dead-prefix") update(renameEnvKey(text, entry, issue.fix ?? entry.key))
                                else move([entry])
                              }}
                              className={fixClass(issue.severity === "error")}
                            >
                              {issue.fix === null ? t.remove : fill(t.rename, { fix: issue.fix })}
                            </button>
                          )}
                          {issue.kind === "high-entropy" && (
                            <button
                              type="button"
                              data-fix=""
                              onClick={(event) => {
                                refocus.current = fixIndex(event.currentTarget)
                                setMarkedPublic((prev) => [...prev, entry.key])
                                onMarkPublic?.(entry.key)
                              }}
                              className={fixClass(false)}
                            >
                              {t.keepPublic}
                            </button>
                          )}
                        </span>
                      )
                      return issue.severity === "info" ? (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
                          <Icon aria-hidden className="size-3.5 shrink-0" />
                          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{message}</span>
                          {actions}
                        </div>
                      ) : (
                        <FieldNotice state={issue.severity === "error" ? "failed" : "warning"} icon={<Icon />} action={actions}>
                          {message}
                        </FieldNotice>
                      )
                    })()}
                  </li>
                )
              })}
            </ul>
              )
            }
            right={
              serverEntries.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t.serverEmpty}</p>
              ) : (
                <ul className="grid gap-1 text-xs">
                  {serverEntries.map((entry) => (
                    <li key={entry.line} className="flex min-w-0 items-center gap-1.5 rounded-md border border-emerald-500/30 bg-background px-2 py-1 font-mono">
                      <Server aria-hidden className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="min-w-0 truncate">{entry.key}</span>
                    </li>
                  ))}
                </ul>
              )
            }
          />
        </section>
      )}
    </div>
  )
}
