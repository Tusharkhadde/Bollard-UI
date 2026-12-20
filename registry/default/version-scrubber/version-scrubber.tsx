"use client"

// Bollard UI — version-scrubber · MIT licence · https://bollard-ui.vercel.app/components/version-scrubber

import * as React from "react"
import { Hash, History, LoaderCircle, RotateCcw } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import { diffWords, summarizeDiff } from "@/registry/default/text-diff/text-diff"

export interface Version {
  id: string
  text: string
  savedAt: Date | number | string
  author?: string
  /** A name like "Sent to legal". Defaults to v1, v2… */
  label?: string
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => String(values[k] ?? m))
const words = (n: number) => `${n} ${n === 1 ? "word" : "words"}`

const pillBtn =
  "inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap outline-none transition-[background-color,border-color,color,opacity,transform] duration-150 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none motion-reduce:transform-none"

const VER_KEYFRAMES = `
@keyframes bollard-ver-in { from { opacity: 0.35; transform: translate3d(0, 2px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@media (prefers-reduced-motion: no-preference) {
  [data-ver-in] { animation: bollard-ver-in 180ms cubic-bezier(.16,1,.3,1) both; }
}
`

const thumbClass =
  "[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 hover:[&::-webkit-slider-thumb]:scale-115 active:[&::-webkit-slider-thumb]:scale-125 focus-visible:[&::-webkit-slider-thumb]:ring-[3px] focus-visible:[&::-webkit-slider-thumb]:ring-ring/50 [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-foreground"

export interface VersionScrubberProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Saved versions, oldest first. */
  versions: Version[]
  /** The version that is live now. Defaults to the newest. */
  currentId?: string
  /** Controlled selected version. */
  selectedId?: string
  /** Initially selected version when uncontrolled. Defaults to the current one. */
  defaultSelectedId?: string
  /** Called when the user scrubs to another version. */
  onSelectedIdChange?: (id: string) => void
  /** Make this version current. Return a promise to show progress; a rejection shows `errorText`. */
  onRestore: (version: Version) => void | Promise<void>
  /** Formats save times. Runs after mount, so server and client agree. */
  formatTime?: (date: Date) => string
  /** Restore confirmation. `{name}`, `{when}`, `{removed}`, `{added}` are filled in. */
  confirmText?: string
  /** Added to the confirmation when numbers differ; `{numbers}` is "14 → 30". */
  numbersText?: string
  /** Reassurance that restoring is not destructive. */
  keptText?: string
  /** Other visible text and button labels. */
  heading?: string
  /** Badge for the current version. */
  currentLabel?: string
  /** Label of the back-to-current button. */
  backLabel?: string
  /** Label of the Restore button. */
  restoreLabel?: string
  /** Label of the confirm-restore button. */
  confirmLabel?: string
  /** Label of the Cancel button. */
  cancelLabel?: string
  /** Shown when the selected version is current. */
  isCurrentText?: string
  /** Shown when the selected version matches the current one. */
  identicalText?: string
  /** Shown when onRestore rejects. */
  errorText?: string
}

const defaultFormat = (date: Date) =>
  new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date)

/**
 * Scrub through saved versions without losing your place: the preview shows
 * what restoring would change compared with the current text, the current
 * version is pinned directly on the axis, and Restore needs a second, deliberate
 * step that says how many words come back and go away, and which numbers change.
 */
export function VersionScrubber({
  versions,
  currentId = versions[versions.length - 1]?.id,
  selectedId,
  defaultSelectedId,
  onSelectedIdChange,
  onRestore,
  formatTime = defaultFormat,
  confirmText = "Restoring {name} from {when} removes {removed} and brings back {added}.",
  numbersText = "Numbers change: {numbers}.",
  keptText = "The current text stays in the history.",
  heading = "Version history",
  currentLabel = "Current",
  backLabel = "Back to current",
  restoreLabel = "Restore this version…",
  confirmLabel = "Restore {name}",
  cancelLabel = "Cancel",
  isCurrentText = "This is the current version.",
  identicalText = "Same text as the current version.",
  errorText = "Couldn't restore. Nothing was changed.",
  className,
  ...props
}: VersionScrubberProps) {
  const [inner, setInner] = React.useState(defaultSelectedId ?? currentId)
  const [confirming, setConfirming] = React.useState(false)
  const [status, setStatus] = React.useState<"idle" | "pending" | "error">("idle")
  const [mounted, setMounted] = React.useState(false)
  const cancelRef = React.useRef<HTMLButtonElement>(null)
  const id = React.useId()

  React.useEffect(() => setMounted(true), [])
  React.useEffect(() => {
    if (confirming) cancelRef.current?.focus()
  }, [confirming])

  const select = (next: string) => {
    if (selectedId === undefined) setInner(next)
    onSelectedIdChange?.(next)
    setConfirming(false)
    setStatus("idle")
  }

  const lastCurrent = React.useRef(currentId)
  React.useEffect(() => {
    if (lastCurrent.current !== currentId && currentId) select(currentId)
    lastCurrent.current = currentId
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const index = Math.max(0, versions.findIndex((v) => v.id === (selectedId ?? inner)))
  const currentIndex = Math.max(0, versions.findIndex((v) => v.id === currentId))
  const selected = versions[index]
  const current = versions[currentIndex]
  const isCurrent = index === currentIndex
  const parts = React.useMemo(() => diffWords(current?.text ?? "", selected?.text ?? ""), [current, selected])
  const summary = React.useMemo(() => summarizeDiff(parts), [parts])
  const identical = summary.added + summary.removed === 0 && !summary.invisible
  if (!selected || !current) return null

  const nameOf = (v: Version, i: number) => v.label ?? `v${i + 1}`
  const when = (v: Version) => (mounted ? formatTime(new Date(v.savedAt)) : "")
  const values = {
    numbers: summary.numbers.map((n) => `${n.from} → ${n.to}`).join(", "),
    name: nameOf(selected, index),
    when: when(selected),
    removed: words(summary.removed),
    added: words(summary.added),
  }
  const position = (i: number) => `calc(${versions.length > 1 ? i / (versions.length - 1) : 0} * (100% - 1rem) + 0.5rem)`

  const restore = async () => {
    setStatus("pending")
    try {
      await onRestore(selected)
      setConfirming(false)
      setStatus("idle")
    } catch {
      setStatus("error")
    }
  }

  const uiState = mapFieldState({ pending: status === "pending", failed: status === "error", passed: isCurrent })

  return (
    <div
      data-ui-state={uiState}
      data-slot="version-scrubber"
      className={cn("w-full max-w-xl overflow-hidden rounded-xl border border-border/80 bg-card/55 text-xs text-card-foreground", className)}
      {...props}
    >
      <style href="bollard-version-scrubber" precedence="default">{VER_KEYFRAMES}</style>

      {/* Clean header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <span id={`${id}-heading`} className="inline-flex items-center gap-1.5 text-sm font-medium tracking-tight text-foreground">
          <History aria-hidden className="size-3.5 text-muted-foreground" />
          {heading}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{index + 1} / {versions.length}</span>
      </div>

      {/* Single-axis unified detent scrubber */}
      <div className="space-y-2 border-t border-border/60 px-3.5 pt-3 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-medium text-foreground">{nameOf(selected, index)}</span>
            <span className="text-[11px] text-muted-foreground">{[selected.author, when(selected)].filter(Boolean).join(" · ")}</span>
            {isCurrent && (
              <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                {currentLabel}
              </span>
            )}
          </p>
          {!isCurrent && (
            <button
              type="button"
              onClick={() => select(current.id)}
              className="rounded-full px-2 py-0.5 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {backLabel}
            </button>
          )}
        </div>

        <div className="relative flex h-6 items-center">
          {/* Hairline track */}
          <div aria-hidden className="pointer-events-none absolute inset-x-2 h-[2px] rounded-full bg-border" />
          {/* Milestone dots centered directly ON the track axis */}
          {versions.map((v, i) => (
            <button
              key={v.id}
              type="button"
              tabIndex={-1}
              aria-hidden
              title={nameOf(v, i)}
              onClick={() => select(v.id)}
              style={{ left: position(i) }}
              className={cn(
                "absolute top-1/2 z-10 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-150",
                i === currentIndex
                  ? "size-2.5 bg-emerald-500 ring-2 ring-emerald-500/25"
                  : i === index
                    ? "bg-foreground"
                    : "bg-muted-foreground/45 hover:bg-foreground/70",
              )}
            />
          ))}
          <input
            type="range"
            min={0}
            max={versions.length - 1}
            value={index}
            onChange={(e) => select(versions[Number(e.target.value)].id)}
            aria-labelledby={`${id}-heading`}
            aria-valuetext={`${nameOf(selected, index)}${isCurrent ? `, ${currentLabel}` : ""}, ${index + 1} of ${versions.length}${selected.author ? `, by ${selected.author}` : ""}`}
            className={cn(
              "relative z-20 block h-6 w-full cursor-pointer appearance-none bg-transparent outline-none [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:bg-transparent",
              thumbClass,
            )}
          />
          <span
            aria-hidden
            style={{ left: position(currentIndex) }}
            className={cn(
              "absolute -bottom-3 text-[10px] font-medium text-emerald-700 dark:text-emerald-400",
              currentIndex === versions.length - 1 ? "-translate-x-full" : currentIndex === 0 ? "" : "-translate-x-1/2",
            )}
          >
            {currentLabel}
          </span>
        </div>
      </div>

      {/* Hairline diff readout (clean spacing prevents word collisions like 1430 / deliverypurchase!) */}
      <div className="border-t border-border/60">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-muted/20 px-3.5 py-1.5 text-[11px] font-medium tabular-nums">
          {isCurrent || identical ? (
            <span className="text-muted-foreground">{isCurrent ? isCurrentText : identicalText}</span>
          ) : (
            <>
              <span className="text-emerald-700 dark:text-emerald-400">+{summary.added} back</span>
              <span className="text-red-700 dark:text-red-400">−{summary.removed} removed</span>
              {summary.numbers.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                  <Hash aria-hidden className="size-2.5" />
                  <span className="font-mono">{summary.numbers.map((n) => `${n.from} → ${n.to}`).join(", ")}</span>
                </span>
              )}
            </>
          )}
        </div>
        <p
          key={selected.id}
          data-ver-in=""
          className="max-h-56 overflow-auto px-3.5 py-3 text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground/95"
        >
          {parts.map((part, i) => {
            const prev = parts[i - 1]
            const needsGap = prev && prev.type !== "equal" && part.type !== "equal" && !/^\s/.test(part.value) && !/\s$/.test(prev.value)
            if (part.type === "equal") return <span key={i}>{part.value}</span>
            if (part.type === "insert") {
              return (
                <React.Fragment key={i}>
                  {needsGap && " "}
                  <ins className="rounded-[3px] bg-emerald-500/15 px-0.5 text-emerald-800 no-underline dark:text-emerald-300">
                    <span className="sr-only">comes back: </span>
                    {part.value}
                  </ins>
                </React.Fragment>
              )
            }
            return (
              <React.Fragment key={i}>
                {needsGap && " "}
                <del className="rounded-[3px] bg-red-500/12 px-0.5 text-red-700 decoration-red-500/60 dark:text-red-300">
                  <span className="sr-only">removed: </span>
                  {part.value}
                </del>
              </React.Fragment>
            )
          })}
        </p>
      </div>

      {/* Footer action + smooth confirm drawer */}
      <div
        className="border-t border-border/60 bg-muted/15 px-3.5 py-2.5"
        onKeyDown={(e) => e.key === "Escape" && confirming && status !== "pending" && setConfirming(false)}
      >
        {confirming ? (
          <div role="group" aria-label={fill(confirmText, values)} className="grid gap-2.5">
            <p className="border-l-2 border-l-amber-500/75 pl-2.5 text-xs leading-snug text-amber-900 dark:text-amber-100">
              <span className="font-medium">
                {fill(confirmText, values)}
                {summary.numbers.length > 0 && ` ${fill(numbersText, values)}`}
              </span>{" "}
              <span className="text-muted-foreground">{keptText}</span>
            </p>
            {status === "error" && <p role="alert" className="text-xs text-red-700 dark:text-red-400">{errorText}</p>}
            <div className="flex flex-wrap justify-end gap-1.5">
              <button
                ref={cancelRef}
                type="button"
                disabled={status === "pending"}
                onClick={() => setConfirming(false)}
                className={cn(pillBtn, "border border-border/80 bg-background text-foreground hover:bg-accent")}
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={status === "pending"}
                onClick={restore}
                className={cn(pillBtn, "bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-400 dark:text-amber-950 dark:hover:bg-amber-300")}
              >
                {status === "pending" ? <LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" /> : <RotateCcw aria-hidden className="size-3" />}
                {fill(confirmLabel, values)}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={isCurrent || identical}
              onClick={() => setConfirming(true)}
              className={cn(pillBtn, "h-8 bg-foreground px-4 text-background hover:opacity-90")}
            >
              <RotateCcw aria-hidden className="size-3" />
              {restoreLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
