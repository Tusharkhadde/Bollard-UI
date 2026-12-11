"use client"

// Bollard UI — bulk-runner · MIT licence · https://bollard-ui.vercel.app/components/bulk-runner

import * as React from "react"
import NumberFlow from "@number-flow/react"
import { ChevronDown, CircleAlert, CircleCheck, LoaderCircle, Pause, Play, RotateCcw, Square } from "lucide-react"

import { cn } from "@/lib/utils"
import { BlastRadiusChip, ConsequenceSentence, mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

const KEYFRAMES = "@keyframes cui-bulk-runner-in{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}"
const bar = "h-full transition-[width] duration-300 ease-out motion-reduce:transition-none"

type Status = "queued" | "running" | "done" | "failed"
type Phase = "idle" | "running" | "pausing" | "paused" | "stopping" | "stopped" | "finished"

const action =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium whitespace-nowrap shadow-xs outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-input dark:bg-input/30 dark:hover:bg-input/50"

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))

/** Failure reasons grouped and sorted by how often they happened. */
export function groupFailures(reasons: string[]) {
  const counts = new Map<string, number>()
  for (const reason of reasons) counts.set(reason, (counts.get(reason) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).map(([reason, count]) => ({ reason, count }))
}

export interface BulkRunnerProps<T> extends Omit<React.ComponentProps<"div">, "children"> {
  /** Everything the operation will touch. */
  items: T[]
  /** Processes one item. Throw (or reject) with an Error whose message is the reason it failed. */
  run: (item: T, signal: AbortSignal) => Promise<void>
  /** Name shown for an item in the failure list. Defaults to `String(item)`. */
  getLabel?: (item: T) => string
  /** How many items run at once. */
  concurrency?: number
  /** Start as soon as it mounts instead of showing a Start button. */
  autoStart?: boolean
  /** Heading, e.g. "Email 500 users". */
  title: string
  /** Past tense for finished items: "emailed", "deleted". */
  doneVerb?: string
  /** What the operation didn't do to items it never reached: "were not emailed". */
  untouchedText?: string
  /** Start button text. */
  startLabel?: string
  /** Pause button text. */
  pauseLabel?: string
  /** Resume button text. */
  resumeLabel?: string
  /** Stop button text. */
  stopLabel?: string
  /** Retry-failed button text ({failed} is filled in). */
  retryLabel?: string
  /** Templates: `{done}`, `{failed}`, `{left}`, `{total}`, `{inflight}`, `{verb}` and `{untouched}` are filled in. */
  pausingText?: string
  /** Shown while in-flight items finish after Stop. */
  stoppingText?: string
  /** Shown when the job was stopped. */
  stoppedText?: string
  /** Shown when every item has run. */
  finishedText?: string
}

/**
 * Progress for long bulk jobs that never leaves you guessing what happened.
 * Live done / failed / remaining counts; Pause and Stop let in-flight items
 * finish rather than cutting them off half-done, and Stop then says exactly
 * how many were done, failed and never touched. Failures are grouped by
 * reason and "Retry failed" re-runs only those. The bar's leading edge only
 * ever moves forward: a retried item stays counted until its new result
 * lands, so successes grow into the failed segment instead of the bar jumping back.
 * The counts roll with NumberFlow (digits tick instead of flickering), the
 * bar segments ease, and each new failure reason fades into the summary,
 * so a growing problem is noticed while the job is still running. Reduced
 * motion shows the same numbers without the animation.
 */
export function BulkRunner<T>({
  items,
  run,
  getLabel = String,
  concurrency = 4,
  autoStart = false,
  title,
  doneVerb = "done",
  untouchedText = "were not touched",
  startLabel = "Start",
  pauseLabel = "Pause",
  resumeLabel = "Resume",
  stopLabel = "Stop",
  retryLabel = "Retry {failed} failed",
  pausingText = "Pausing after {inflight} in progress finish…",
  stoppingText = "Stopping after {inflight} in progress finish…",
  stoppedText = "Stopped. {done} {verb}, {failed} failed, {left} {untouched}.",
  finishedText = "Finished. {done} {verb}, {failed} failed.",
  className,
  ...props
}: BulkRunnerProps<T>) {
  const status = React.useRef<Status[]>([])
  const reasons = React.useRef<Map<number, string>>(new Map())
  const queue = React.useRef<number[]>([])
  const inflight = React.useRef(0)
  const mode = React.useRef<"run" | "pause" | "stop">("run")
  const controller = React.useRef<AbortController | null>(null)
  const front = React.useRef(0)
  const [phase, setPhase] = React.useState<Phase>("idle")
  const [, render] = React.useReducer((n: number) => n + 1, 0)
  const [showFailures, setShowFailures] = React.useState(false)

  const settle = React.useCallback(() => {
    if (inflight.current > 0) return
    if (mode.current === "pause") setPhase("paused")
    else if (mode.current === "stop") setPhase("stopped")
    // A retry after Stop still leaves the never-started items untouched, so it ends as "stopped".
    else if (queue.current.length === 0) setPhase(status.current.includes("queued") ? "stopped" : "finished")
  }, [])

  const pump = React.useCallback(() => {
    while (mode.current === "run" && inflight.current < concurrency && queue.current.length > 0) {
      const index = queue.current.shift()!
      status.current[index] = "running"
      inflight.current++
      const signal = controller.current!.signal
      run(items[index], signal)
        .then(() => {
          if (signal.aborted) return
          status.current[index] = "done"
          reasons.current.delete(index)
        })
        .catch((error: unknown) => {
          if (signal.aborted) return
          status.current[index] = "failed"
          reasons.current.set(index, error instanceof Error && error.message ? error.message : "Unknown error")
        })
        .finally(() => {
          if (signal.aborted) return
          inflight.current--
          render()
          pump()
          settle()
        })
    }
    render()
  }, [concurrency, items, run, settle])

  const start = React.useCallback(
    (indices: number[]) => {
      controller.current ??= new AbortController()
      queue.current = indices
      mode.current = "run"
      setPhase("running")
      pump()
    },
    [pump],
  )

  React.useEffect(() => {
    status.current = items.map(() => "queued")
    reasons.current = new Map()
    front.current = 0
    if (autoStart) start(items.map((_, index) => index))
    return () => {
      controller.current?.abort()
      controller.current = null
      queue.current = []
      inflight.current = 0
    }
  }, [items, autoStart, start])

  const halt = (next: "pause" | "stop") => {
    mode.current = next
    setPhase(inflight.current > 0 ? (next === "pause" ? "pausing" : "stopping") : next === "pause" ? "paused" : "stopped")
  }

  const total = items.length
  const done = status.current.filter((s) => s === "done").length
  const failedIndices = status.current.flatMap((s, index) => (s === "failed" ? [index] : []))
  const failed = failedIndices.length
  const left = total - done - failed
  // Retried items keep their "failed" count until they finish, so the edge can't recede; the max() is a backstop.
  front.current = Math.max(front.current, total ? (done + failed) / total : 0)
  const doneShare = total ? Math.min(done / total, front.current) : 0
  const values = { done, failed, left, total, inflight: inflight.current, verb: doneVerb, untouched: untouchedText }
  const busy = phase === "running" || phase === "pausing" || phase === "stopping"
  const groups = groupFailures(failedIndices.map((index) => reasons.current.get(index) ?? ""))
  const summary =
    phase === "pausing" ? pausingText : phase === "stopping" ? stoppingText : phase === "stopped" ? stoppedText : phase === "finished" ? finishedText : ""

  return (
    <div
      data-slot="bulk-runner"
      data-state={phase}
      data-ui-state={mapFieldState({
        pending: busy,
        failed: failed > 0 && (phase === "finished" || phase === "stopped"),
        warning: failed > 0 || left > 0 && phase !== "idle",
        passed: phase === "finished" && failed === 0,
      })}
      className={cn("w-full space-y-3 rounded-lg border bg-card p-3 text-sm", className)}
      {...props}
    >
      <style>{KEYFRAMES}</style>
      <div className="flex flex-wrap items-center gap-2">
        {busy ? (
          <LoaderCircle aria-hidden className="size-4 shrink-0 animate-spin text-muted-foreground" />
        ) : phase === "finished" && failed === 0 ? (
          <CircleCheck aria-hidden className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : null}
        <div className="min-w-0 flex-1 basis-40 space-y-1">
          <p className="font-medium">{title}</p>
          <BlastRadiusChip
            tone={failed > 0 ? "failed" : phase === "finished" ? "passed" : "neutral"}
            label={`${left} of ${total} not yet ${doneVerb}`}
          />
        </div>
        <div className="ml-auto flex gap-2">
          {phase === "idle" && (
            <button type="button" className={action} onClick={() => start(items.map((_, index) => index))}>
              <Play aria-hidden className="size-4" /> {startLabel}
            </button>
          )}
          {phase === "running" && (
            <button type="button" className={action} onClick={() => halt("pause")}>
              <Pause aria-hidden className="size-4" /> {pauseLabel}
            </button>
          )}
          {phase === "paused" && (
            <button type="button" className={action} onClick={() => start(queue.current)}>
              <Play aria-hidden className="size-4" /> {resumeLabel}
            </button>
          )}
          {(phase === "running" || phase === "paused" || phase === "pausing") && (
            <button type="button" className={cn(action, "text-red-700 dark:text-red-400")} onClick={() => halt("stop")}>
              <Square aria-hidden className="size-3.5" /> {stopLabel}
            </button>
          )}
          {(phase === "stopped" || phase === "finished") && failed > 0 && (
            <button type="button" className={action} onClick={() => start(failedIndices)}>
              <RotateCcw aria-hidden className="size-4" /> {fill(retryLabel, values)}
            </button>
          )}
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done + failed}
        aria-valuetext={`${done} ${doneVerb}, ${failed} failed, ${left} remaining of ${total}`}
        className="flex h-2 overflow-hidden rounded-full bg-muted"
      >
        <span className={cn(bar, "bg-emerald-500")} style={{ width: `${doneShare * 100}%` }} />
        <span className={cn(bar, "bg-red-500")} style={{ width: `${(front.current - doneShare) * 100}%` }} />
      </div>

      <dl className="grid grid-cols-3 gap-1.5 tabular-nums">
        {[
          [doneVerb, done, "text-emerald-700 dark:text-emerald-400"],
          ["failed", failed, "text-red-700 dark:text-red-400"],
          ["remaining", left, "text-foreground"],
        ].map(([label, count, tone]) => (
          <div key={label} className="min-w-0 rounded-md bg-muted/60 px-2 py-1.5">
            <dt className="text-xs text-muted-foreground first-letter:uppercase">{label}</dt>
            {/* The progressbar's valuetext carries these for screen readers; the rolling digits are visual. */}
            <dd className={cn("text-base font-semibold", tone)}>
              <NumberFlow value={count as number} willChange />
            </dd>
          </div>
        ))}
      </dl>

      <div aria-live="polite" className="empty:hidden">
        {summary && (
          <ConsequenceSentence state={phase === "stopped" || failed > 0 ? "warning" : "passed"} className={phase === "stopped" ? "font-medium" : undefined}>
            {fill(summary, values)}
          </ConsequenceSentence>
        )}
      </div>

      {failed > 0 && (
        <div className="rounded-md border border-red-500/30 bg-red-500/5">
          <button
            type="button"
            aria-expanded={showFailures}
            onClick={() => setShowFailures((value) => !value)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-red-800 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:text-red-300"
          >
            <CircleAlert aria-hidden className="size-4 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-wrap gap-x-2 gap-y-0.5">
              {groups.map((group) => (
                <span key={group.reason} className="whitespace-nowrap motion-safe:animate-[cui-bulk-runner-in_200ms_ease-out]">
                  <NumberFlow value={group.count} /> × {group.reason}
                </span>
              ))}
            </span>
            <ChevronDown aria-hidden className={cn("size-4 shrink-0 transition-transform", showFailures && "rotate-180")} />
          </button>
          <div className={cn("grid overflow-hidden transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none", showFailures ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
            <ul className="max-h-40 min-h-0 overflow-auto border-t border-red-500/20 px-2.5 py-1.5 text-xs">
              {failedIndices.map((index) => (
                <li key={index} className="flex justify-between gap-3 py-0.5">
                  <span className="truncate">{getLabel(items[index])}</span>
                  <span className="shrink-0 text-muted-foreground">{reasons.current.get(index)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
