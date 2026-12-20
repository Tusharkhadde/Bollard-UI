"use client"

// Bollard UI — hold-to-confirm · MIT licence · https://bollard-ui.vercel.app/components/hold-to-confirm

import * as React from "react"
import { Check, LoaderCircle } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

const KEYFRAMES =
  "@keyframes cui-hold-to-confirm-shake{0%,100%{transform:none}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}"

const variants = {
  default: "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 [--fill:var(--primary-foreground)]",
  destructive:
    "bg-destructive text-white shadow-xs hover:bg-destructive/90 dark:bg-destructive/60 dark:hover:bg-destructive/70 [--fill:white]",
  outline:
    "border bg-background text-foreground shadow-xs hover:bg-accent dark:border-input dark:bg-input/30 dark:hover:bg-input/50 [--fill:var(--foreground)]",
} as const

const sizes = { default: "h-9 px-4", sm: "h-8 px-3" } as const

type Phase = "idle" | "holding" | "pending" | "confirmed"

const textOf = (value: React.ReactNode, fallback: string) => (typeof value === "string" ? value : fallback)

const prefersReduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

function shake(el: HTMLElement | null) {
  if (!el || prefersReduced()) return
  el.removeAttribute("data-shake")
  void el.offsetWidth
  el.setAttribute("data-shake", "")
}

export interface HoldToConfirmProps extends Omit<React.ComponentProps<"button">, "onClick"> {
  /** Fires once the button has been held for the full duration. Return a promise to show a pending state. */
  onConfirm: () => void | Promise<void>
  /** How long the user must hold, in milliseconds. */
  duration?: number
  /** Visual intent. `destructive` is for delete and other irreversible actions. */
  variant?: keyof typeof variants
  /** Button size. */
  size?: keyof typeof sizes
  /** Shown briefly when someone clicks instead of holding, and read to screen readers. */
  holdHint?: string
  /** Label while an async `onConfirm` is running. */
  pendingLabel?: React.ReactNode
  /** Label shown for a moment after the action is confirmed. */
  confirmedLabel?: React.ReactNode
  /** Milliseconds before the button resets after confirming. 0 keeps it confirmed. */
  resetAfter?: number
  /**
   * Screen readers and switch access send a plain click and can't hold. Such a click arms the
   * button and a second one within a few seconds confirms, so the safeguard stays without locking anyone out.
   */
  confirmAgainLabel?: React.ReactNode
}

/**
 * A button that only fires after being pressed and held, so a stray click or
 * tap can't trigger a destructive action. Works with mouse, touch, pen and
 * keyboard (hold Space or Enter). Releasing early rewinds the fill, and a
 * plain click shows why nothing ran. The fill runs on a timer and eases back
 * when released, so a nervous user sees the action being called off. Screen
 * reader and switch users, who can only click, run it with two clicks instead.
 * The labels share one grid cell, so the width never jumps. Reduced motion
 * drops the shake and the rewind ease.
 */
export function HoldToConfirm({
  onConfirm,
  duration = 1200,
  variant = "default",
  size = "default",
  holdHint = "Hold to run this",
  pendingLabel = "Working…",
  confirmedLabel = "Done",
  resetAfter = 1600,
  confirmAgainLabel = "Press again to run this",
  disabled,
  className,
  children,
  "aria-describedby": ariaDescribedBy,
  ...props
}: HoldToConfirmProps) {
  const [phase, setPhase] = React.useState<Phase>("idle")
  const [hinting, setHinting] = React.useState(false)
  const [armed, setArmed] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const lastPressAt = React.useRef(-Infinity)
  const progressRef = React.useRef(0)
  const frame = React.useRef(0)
  const pressedAt = React.useRef(0)
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const phaseRef = React.useRef(phase)
  const hintId = React.useId()
  phaseRef.current = phase

  const writeProgress = (next: number) => {
    progressRef.current = next
    setProgress(next)
  }

  const stop = () => cancelAnimationFrame(frame.current)

  const fire = async () => {
    if (phaseRef.current === "pending" || phaseRef.current === "confirmed") return
    stop()
    phaseRef.current = "pending"
    if (typeof navigator !== "undefined") navigator.vibrate?.(15)
    setPhase("pending")
    try {
      await onConfirm()
      phaseRef.current = "confirmed"
      setPhase("confirmed")
    } catch {
      // The caller reports the error; the button just becomes usable again.
      phaseRef.current = "idle"
      setPhase("idle")
      writeProgress(0)
    }
  }

  const begin = () => {
    if (disabled || phaseRef.current === "pending" || phaseRef.current === "confirmed") return
    stop()
    setHinting(false)
    setArmed(false)
    phaseRef.current = "holding"
    setPhase("holding")
    pressedAt.current = performance.now()
    lastPressAt.current = pressedAt.current
    const from = progressRef.current
    const remaining = Math.max(0, (1 - from) * duration)
    const started = performance.now()
    const tick = (now: number) => {
      if (phaseRef.current !== "holding") return
      const t = remaining === 0 ? 1 : Math.min(1, (now - started) / remaining)
      writeProgress(from + (1 - from) * t)
      if (t < 1) frame.current = requestAnimationFrame(tick)
      else void fire()
    }
    frame.current = requestAnimationFrame(tick)
  }

  const release = () => {
    if (phaseRef.current !== "holding") return
    if (progressRef.current >= 1) return
    stop()
    phaseRef.current = "idle"
    setPhase("idle")
    const short = performance.now() - pressedAt.current < 250
    if (short) {
      setHinting(true)
      shake(buttonRef.current)
    }
    if (prefersReduced()) {
      writeProgress(0)
      return
    }
    const from = progressRef.current
    const started = performance.now()
    const rewind = (now: number) => {
      if (phaseRef.current !== "idle") return
      const t = Math.min(1, (now - started) / 280)
      const eased = 1 - Math.pow(1 - t, 3)
      writeProgress(from * (1 - eased))
      if (t < 1) frame.current = requestAnimationFrame(rewind)
    }
    frame.current = requestAnimationFrame(rewind)
  }

  React.useEffect(() => {
    if (!hinting) return
    const timer = setTimeout(() => setHinting(false), 1500)
    return () => clearTimeout(timer)
  }, [hinting])

  React.useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  // A click that no press or held key came before is from assistive tech: arm first, confirm on the second.
  const assistiveClick = () => {
    if (disabled || phaseRef.current !== "idle" || performance.now() - lastPressAt.current < 1000) return
    if (!armed) return setArmed(true)
    setArmed(false)
    void fire()
  }

  React.useEffect(() => {
    if (phase !== "confirmed" || resetAfter <= 0) return
    const timer = setTimeout(() => {
      phaseRef.current = "idle"
      setPhase("idle")
      writeProgress(0)
    }, resetAfter)
    return () => clearTimeout(timer)
  }, [phase, resetAfter])

  React.useEffect(() => () => stop(), [])

  const isHoldKey = (key: string) => key === " " || key === "Enter"
  const shown =
    phase === "pending" ? "pending" : phase === "confirmed" ? "confirmed" : armed ? "armed" : hinting ? "hint" : "idle"
  const uiState = mapFieldState({
    pending: phase === "pending" || phase === "holding",
    warning: hinting || armed,
    passed: phase === "confirmed",
  })
  const radius =
    phase === "confirmed"
      ? textOf(confirmedLabel, "Done")
      : phase === "pending"
        ? textOf(pendingLabel, "Working")
        : armed
          ? textOf(confirmAgainLabel, "Second press runs this")
          : hinting
            ? holdHint
            : phase === "holding"
              ? "Release early and this stays undone"
              : "A full hold runs this. A tap will not."

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <style>{KEYFRAMES}</style>
      <button
        ref={buttonRef}
        type="button"
        data-slot="hold-to-confirm"
        data-state={phase}
        data-ui-state={uiState}
        disabled={disabled}
        aria-busy={phase === "pending" || undefined}
        aria-describedby={[hintId, ariaDescribedBy].filter(Boolean).join(" ")}
        onPointerDown={(event) => event.button === 0 && begin()}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        onClick={assistiveClick}
        onAnimationEnd={(event) => {
          if (event.animationName === "cui-hold-to-confirm-shake") event.currentTarget.removeAttribute("data-shake")
        }}
        onKeyDown={(event) => {
          if (!isHoldKey(event.key)) return
          event.preventDefault()
          lastPressAt.current = performance.now()
          if (!event.repeat) begin()
        }}
        onKeyUp={(event) => {
          if (!isHoldKey(event.key)) return
          lastPressAt.current = performance.now()
          release()
        }}
        onBlur={release}
        className={cn(
          "relative inline-flex shrink-0 touch-none select-none items-center justify-center overflow-hidden whitespace-nowrap rounded-md text-sm font-medium transition-[color,background-color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress motion-safe:data-[shake]:animate-[cui-hold-to-confirm-shake_320ms_ease-out]",
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      >
        <span
          aria-hidden
          className="absolute inset-0 origin-left bg-(--fill) opacity-20"
          style={{ transform: `scaleX(${phase === "idle" || phase === "holding" ? progress : 1})` }}
        />
        <span className="relative grid">
          {(["idle", "hint", "armed", "pending", "confirmed"] as const).map((key) => (
            <span
              key={key}
              aria-hidden={shown !== key || undefined}
              className={cn(
                "col-start-1 row-start-1 inline-flex items-center justify-center gap-2",
                shown !== key && "invisible",
              )}
            >
              {key === "idle" && children}
              {key === "hint" && holdHint}
              {key === "armed" && confirmAgainLabel}
              {key === "pending" && (
                <>
                  <LoaderCircle aria-hidden className="size-4 animate-spin" />
                  {pendingLabel}
                </>
              )}
              {key === "confirmed" && (
                <>
                  <Check aria-hidden className="size-4" />
                  {confirmedLabel}
                </>
              )}
            </span>
          ))}
        </span>
      </button>
      <span className={cn("text-xs", variant === "destructive" || hinting ? "text-red-700 dark:text-red-400" : phase === "confirmed" ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>{radius}</span>
      {/* Outside the button, so the hint describes it instead of joining its name, and the status is announced. */}
      <span id={hintId} className="sr-only">
        {holdHint}
      </span>
      <span role="status" className="sr-only">
        {armed ? confirmAgainLabel : ""}
      </span>
    </span>
  )
}
