"use client"

// Bollard UI — save-status · MIT licence · https://bollard-ui.vercel.app/components/save-status

import * as React from "react"
import { CircleAlert, CloudOff, RotateCw } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

export type AutosaveStatus = "idle" | "saving" | "saved" | "offline" | "error"

export interface AutosaveOptions {
  /** Quiet time after the last change before saving, in ms. */
  delay?: number
  /** When set, the unsynced value is kept in localStorage under this key while offline. */
  draftKey?: string
  /** Warn before the tab closes while a change hasn't reached the server. */
  guardUnload?: boolean
}

/** Reads a draft that `useAutosave` kept on this device, e.g. to offer a restore. */
export function readAutosaveDraft<T>(draftKey: string): T | undefined {
  try {
    const raw = localStorage.getItem(draftKey)
    return raw === null ? undefined : (JSON.parse(raw) as T)
  } catch {
    return undefined
  }
}

/** "just now", "3 min ago", "2 h ago", then a date. */
export function formatSavedAgo(from: number, now: number) {
  const seconds = Math.max(0, Math.round((now - from) / 1000))
  if (seconds < 45) return "just now"
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min ago`
  if (seconds < 86_400) return `${Math.round(seconds / 3600)} h ago`
  return new Date(from).toLocaleDateString()
}

/**
 * Debounced autosave that never writes stale data: one save runs at a time,
 * and when it finishes the newest value goes next, so an old request can't
 * land after a newer one. Waits out offline spells, retries on demand and
 * flushes a pending change when the component unmounts.
 */
export function useAutosave<T>(
  value: T,
  save: (value: T) => Promise<void>,
  { delay = 800, draftKey, guardUnload = true }: AutosaveOptions = {}
) {
  const [status, setStatus] = React.useState<AutosaveStatus>("idle")
  const [savedAt, setSavedAt] = React.useState<number>()
  const [error, setError] = React.useState<string>()
  const latest = React.useRef(value)
  const lastSaved = React.useRef(JSON.stringify(value))
  const saveRef = React.useRef(save)
  const inFlight = React.useRef(false)
  const queued = React.useRef(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useEffect(() => {
    latest.current = value
    saveRef.current = save
  })

  const keepDraft = React.useCallback(
    (serialized: string) => {
      let stored = false
      if (draftKey) {
        try {
          localStorage.setItem(draftKey, serialized)
          stored = true
        } catch {
          // Keep the editing flow alive when storage is blocked or full.
        }
      }
      setError(stored || !draftKey ? undefined : "Offline; this device could not keep a local copy.")
      setStatus(stored || !draftKey ? "offline" : "error")
    },
    [draftKey]
  )

  const run = React.useCallback(async (): Promise<void> => {
    clearTimeout(timer.current)
    if (inFlight.current) {
      queued.current = true // picked up with the newest value once this save ends
      return
    }
    const target = latest.current
    const serialized = JSON.stringify(target)
    if (serialized === lastSaved.current) return
    if (!navigator.onLine) return keepDraft(serialized)
    inFlight.current = true
    setStatus("saving")
    try {
      await saveRef.current(target)
      lastSaved.current = serialized
      if (draftKey) {
        try { localStorage.removeItem(draftKey) } catch {
          // The server save succeeded; an old local draft must not turn it into a reported failure.
        }
      }
      setSavedAt(Date.now())
      setError(undefined)
      setStatus("saved")
    } catch (err) {
      queued.current = false // stop and show Retry instead of hammering a failing server
      if (!navigator.onLine) keepDraft(serialized)
      else {
        setError("Couldn't save. Check your connection and try again.")
        setStatus("error")
      }
    } finally {
      inFlight.current = false
    }
    if (queued.current) {
      queued.current = false
      return run()
    }
  }, [draftKey, keepDraft])

  const serialized = JSON.stringify(value)
  React.useEffect(() => {
    if (serialized === lastSaved.current) return clearTimeout(timer.current)
    timer.current = setTimeout(() => void run(), delay)
    return () => clearTimeout(timer.current)
  }, [serialized, delay, run])

  const runRef = React.useRef(run)
  React.useEffect(() => {
    runRef.current = run
    const onOnline = () => void run()
    window.addEventListener("online", onOnline)
    return () => window.removeEventListener("online", onOnline)
  }, [run])

  // Leaving the screen mid-debounce must not drop the last edit.
  React.useEffect(() => () => void runRef.current(), [])

  React.useEffect(() => {
    if (!guardUnload) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (JSON.stringify(latest.current) === lastSaved.current) return
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [guardUnload])

  return { status, savedAt, error, retry: run, flush: run }
}

export interface SaveStatusProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  /** Current state, usually from `useAutosave`. */
  status: AutosaveStatus
  /** When the last successful save finished (ms epoch). */
  savedAt?: number
  /** Error detail shown after `errorLabel`, e.g. "Server returned 503". */
  error?: string
  /** Called by the Retry button. The button is hidden without it. */
  onRetry?: () => void
  /** Text before anything has changed. */
  idleLabel?: string
  /** Text while a save is in flight. */
  savingLabel?: string
  /** Text after a save; the age is appended ("Saved · 2 min ago"). */
  savedLabel?: string
  /** Offline text. Only claim "on this device" when a `draftKey` really keeps a copy. */
  offlineLabel?: string
  /** Text when the save failed. */
  errorLabel?: string
  /** Retry button text. */
  retryLabel?: string
}

const SAVE_KEYFRAMES = `
@keyframes bollard-save-check { from { stroke-dashoffset: 20; } to { stroke-dashoffset: 0; } }
@keyframes bollard-save-slide { from { opacity: 0; transform: translate3d(0, 5px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@keyframes bollard-save-nudge { 0%, 100% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(-3px, 0, 0); } 55% { transform: translate3d(3px, 0, 0); } 80% { transform: translate3d(-1.5px, 0, 0); } }
@keyframes bollard-save-bud { from { opacity: 0; transform: translate3d(-6px, 0, 0) scale(0.92); } to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); } }
@keyframes bollard-save-arc { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: no-preference) {
  [data-save-check] { stroke-dasharray: 20; animation: bollard-save-check 280ms cubic-bezier(.16,1,.3,1) both; }
  [data-save-slide] { animation: bollard-save-slide 180ms cubic-bezier(.16,1,.3,1) both; }
  [data-save-nudge] { animation: bollard-save-nudge 280ms ease-out both; }
  [data-save-bud] { animation: bollard-save-bud 220ms cubic-bezier(.34,1.56,.64,1) both; }
  [data-save-arc] { transform-origin: center; animation: bollard-save-arc 750ms linear infinite; }
}
`

const pillTone: Record<AutosaveStatus, string> = {
  idle: "border-border/60 bg-muted/30 text-muted-foreground",
  saving: "border-border bg-background/80 text-muted-foreground",
  saved: "border-emerald-500/25 bg-emerald-500/[0.06] text-foreground/85 dark:border-emerald-400/25 dark:bg-emerald-400/[0.08]",
  offline: "border-amber-500/30 bg-amber-500/[0.07] text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/[0.09] dark:text-amber-300",
  error: "border-red-500/30 bg-red-500/[0.07] text-red-700 dark:border-red-400/30 dark:bg-red-400/[0.09] dark:text-red-300",
}

function StatusGlyph({ status }: { status: AutosaveStatus }) {
  return (
    <span aria-hidden className="inline-flex size-3.5 shrink-0 items-center justify-center">
      {status === "idle" && (
        <span className="size-1.5 rounded-full bg-muted-foreground/45" />
      )}
      {status === "saving" && (
        <svg viewBox="0 0 14 14" fill="none" className="size-3.5" data-save-arc>
          <circle cx="7" cy="7" r="5" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.6" />
          <path
            d="M7 2a5 5 0 0 1 4.82 3.68"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      )}
      {status === "saved" && (
        <svg
          key="saved-check"
          viewBox="0 0 14 14"
          fill="none"
          className="size-3.5 text-emerald-600 dark:text-emerald-400"
        >
          <path
            data-save-check
            d="M2.75 7.25 5.6 10.1 11.25 4.25"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {status === "offline" && <CloudOff className="size-3.5" strokeWidth={1.75} />}
      {status === "error" && <CircleAlert className="size-3.5" strokeWidth={1.75} />}
    </span>
  )
}

/**
 * An honest autosave indicator. It ages its own "Saved · 2 min ago", pauses
 * ticking while the tab is hidden, tells the truth when offline, and turns
 * failures into a visible Retry instead of a silent spinner, so nobody closes
 * a tab believing work was saved.
 */
export function SaveStatus({
  status,
  savedAt,
  error,
  onRetry,
  idleLabel = "No changes yet",
  savingLabel = "Saving…",
  savedLabel = "Saved",
  offlineLabel = "Offline. Will save when you're back",
  errorLabel = "Not saved",
  retryLabel = "Retry",
  className,
  ...props
}: SaveStatusProps) {
  const [now, setNow] = React.useState<number>()

  React.useEffect(() => {
    setNow(Date.now())
    if (status !== "saved") return
    let id: ReturnType<typeof setInterval> | undefined
    const start = () => {
      if (id !== undefined) return
      id = setInterval(() => setNow(Date.now()), 15_000)
    }
    const stop = () => {
      if (id === undefined) return
      clearInterval(id)
      id = undefined
    }
    const onVisibility = () => {
      if (document.hidden) stop()
      else {
        setNow(Date.now())
        start()
      }
    }
    if (!document.hidden) start()
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      stop()
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [status, savedAt])

  const age = status === "saved" && savedAt && now ? formatSavedAgo(savedAt, now) : undefined
  const text = {
    idle: idleLabel,
    saving: savingLabel,
    saved: age ? `${savedLabel} · ${age}` : savedLabel,
    offline: offlineLabel,
    error: error ? `${errorLabel}: ${error}` : errorLabel,
  }[status]
  // Announce outcomes only: not every "Saving…" and not the ticking age.
  const announcement = status === "saved" ? savedLabel : status === "offline" ? offlineLabel : ""

  const uiState = mapFieldState({
    pending: status === "saving",
    failed: status === "error",
    warning: status === "offline",
    passed: status === "saved",
  })

  return (
    <div
      data-ui-state={uiState}
      data-slot="save-status"
      data-state={status}
      className={cn("inline-flex max-w-full min-w-0 flex-wrap items-center gap-1.5", className)}
      {...props}
    >
      <style href="bollard-save-status" precedence="default">{SAVE_KEYFRAMES}</style>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
      <span className="sr-only" role="alert">
        {status === "error" ? text : ""}
      </span>
      <span
        data-save-nudge={status === "error" ? "" : undefined}
        aria-hidden={status === "error" || undefined}
        title={status === "saved" && savedAt && now ? new Date(savedAt).toLocaleString() : undefined}
        className={cn(
          "inline-flex min-h-7 max-w-full min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-tight tabular-nums transition-[background-color,border-color,color] duration-200 motion-reduce:transition-none",
          pillTone[status]
        )}
      >
        <StatusGlyph status={status} />
        <span key={status} data-save-slide className="min-w-0 break-words">
          {status === "saved" && age ? (
            <>
              <span>{savedLabel}</span>
              <span className="text-muted-foreground font-normal"> · {age}</span>
            </>
          ) : (
            text
          )}
        </span>
      </span>
      {status === "error" && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          data-save-bud
          className="group/retry inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-foreground px-2.5 text-xs font-medium text-background outline-none transition-[transform,opacity,background-color] duration-150 hover:opacity-90 active:scale-[0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none"
        >
          <RotateCw
            aria-hidden
            className="size-3 transition-transform duration-300 group-hover/retry:rotate-180 motion-reduce:transition-none"
          />
          {retryLabel}
        </button>
      )}
    </div>
  )
}
