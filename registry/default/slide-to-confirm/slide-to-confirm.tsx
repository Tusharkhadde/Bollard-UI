"use client"

// Bollard UI — slide-to-confirm · MIT licence · https://bollard-ui.vercel.app/components/slide-to-confirm

import * as React from "react"
import { ArrowRight, Check, LoaderCircle } from "lucide-react"

import { cn } from "@/lib/utils"
import { BlastRadiusChip, mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

const KEYFRAMES =
  "@keyframes cui-slide-to-confirm-sheen{0%{background-position:100% 0}61%{background-position:0 0}100%{background-position:0 0}}" +
  "@keyframes cui-slide-to-confirm-shake{0%,100%{transform:none}25%{transform:translateX(-5px)}50%{transform:translateX(5px)}75%{transform:translateX(-3px)}}"

const variants = {
  default: { thumb: "bg-primary text-primary-foreground", fill: "bg-primary/15" },
  destructive: { thumb: "bg-destructive text-white dark:bg-destructive/60", fill: "bg-destructive/15" },
  outline: { thumb: "border bg-background text-foreground dark:border-input dark:bg-input", fill: "bg-foreground/10" },
} as const

// The thumb sits 3px inside the bordered track on every side.
const sizes = { default: "h-12 [--thumb:2.5rem]", sm: "h-10 [--thumb:2rem]" } as const

type Phase = "idle" | "pending" | "confirmed"

const prefersReduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

function shake(el: HTMLElement | null) {
  if (!el || prefersReduced()) return
  el.removeAttribute("data-shake")
  void el.offsetWidth
  el.setAttribute("data-shake", "")
}

export interface SlideToConfirmProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Runs once the thumb reaches the end. Return a promise to show a pending state; a rejection slides it back. */
  onConfirm: () => void | Promise<void>
  /** Text shown in the track, and the slider's accessible name. Names what the slide sends. */
  label?: string
  /** Text shown while an async `onConfirm` is running. */
  pendingLabel?: string
  /** Text shown once confirmed. */
  confirmedLabel?: string
  /** How far (0 to 1) the thumb must travel before it counts. */
  threshold?: number
  /** Milliseconds before resetting after confirm. 0 keeps it confirmed. */
  resetAfter?: number
  /** Visual style. */
  variant?: keyof typeof variants
  /** Size of the track. */
  size?: keyof typeof sizes
  /** Disables the slider. */
  disabled?: boolean
}

/**
 * A slide control for payments, sends and other deliberate actions: a tap, a
 * stray swipe or a pocket press can't fire it, because the thumb has to travel
 * the whole track. Drag with mouse or touch, or focus the thumb and use the
 * arrow keys (End jumps to the end, Escape lets go). The thumb has no momentum,
 * so a flick stops where the finger stops. An early release eases back, a tap
 * nudges the thumb to show which way to slide, and a failed send slides back
 * with a shake. The label is the blast radius of a full slide. Reduced motion
 * drops the ease, nudge, sheen and shake.
 */
export function SlideToConfirm({
  onConfirm,
  label = "Slide to send this",
  pendingLabel = "Working…",
  confirmedLabel = "Done",
  threshold = 0.9,
  resetAfter = 0,
  variant = "default",
  size = "default",
  disabled,
  className,
  ...props
}: SlideToConfirmProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const trackRef = React.useRef<HTMLDivElement>(null)
  const thumbRef = React.useRef<HTMLDivElement>(null)
  const xRef = React.useRef(0)
  const maxRef = React.useRef(0)
  const anim = React.useRef(0)
  const drag = React.useRef<{ id: number; startX: number; origin: number } | null>(null)
  const [x, setX] = React.useState(0)
  const [max, setMax] = React.useState(0)
  const [thumb, setThumb] = React.useState(0)
  const [dragging, setDragging] = React.useState(false)
  const [phase, setPhase] = React.useState<Phase>("idle")

  const writeX = (value: number) => {
    const next = Math.max(0, Math.min(maxRef.current, value))
    xRef.current = next
    setX(next)
  }

  React.useLayoutEffect(() => {
    const track = trackRef.current
    const knob = thumbRef.current
    if (!track || !knob) return
    const measure = () => {
      const width = knob.offsetWidth
      const nextMax = Math.max(0, track.clientWidth - width - 6)
      setThumb(width)
      setMax(nextMax)
      maxRef.current = nextMax
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    return () => observer.disconnect()
  }, [size])

  React.useEffect(() => () => cancelAnimationFrame(anim.current), [])

  const slideTo = React.useCallback((target: number) => {
    cancelAnimationFrame(anim.current)
    const dest = Math.max(0, Math.min(maxRef.current, target))
    if (prefersReduced()) {
      xRef.current = dest
      setX(dest)
      return
    }
    const from = xRef.current
    const started = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 450)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = from + (dest - from) * eased
      xRef.current = next
      setX(next)
      if (t < 1) anim.current = requestAnimationFrame(tick)
    }
    anim.current = requestAnimationFrame(tick)
  }, [])

  const finish = async (position: number) => {
    if (maxRef.current <= 0 || position < maxRef.current * threshold) return slideTo(0)
    slideTo(maxRef.current)
    setPhase("pending")
    try {
      await onConfirm()
      setPhase("confirmed")
    } catch {
      // The caller reports the error; the thumb slides back with a shake so the user can try again.
      setPhase("idle")
      slideTo(0)
      shake(rootRef.current)
    }
  }

  React.useEffect(() => {
    if (phase !== "confirmed" || resetAfter <= 0) return
    const timer = setTimeout(() => {
      setPhase("idle")
      slideTo(0)
    }, resetAfter)
    return () => clearTimeout(timer)
  }, [phase, resetAfter, slideTo])

  const locked = disabled || phase !== "idle"
  const text = phase === "pending" ? pendingLabel : phase === "confirmed" ? confirmedLabel : label
  const Icon = phase === "pending" ? LoaderCircle : phase === "confirmed" ? Check : ArrowRight
  const percent = max > 0 ? Math.round((x / max) * 100) : 0
  const uiState = mapFieldState({
    pending: phase === "pending" || dragging,
    warning: phase === "idle" && x > 0,
    passed: phase === "confirmed",
    failed: variant === "destructive" && phase === "idle" && percent >= Math.round(threshold * 100),
  })

  const letGo = () => {
    drag.current = null
    setDragging(false)
    slideTo(0)
  }

  /** A tap (no drag) nudges the thumb along the track and back: "this way". */
  const nudge = () => {
    if (locked || prefersReduced() || xRef.current > 2) return
    cancelAnimationFrame(anim.current)
    const peak = Math.min(36, maxRef.current * 0.2)
    const started = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 600)
      const next = peak * Math.sin(t * Math.PI)
      xRef.current = next
      setX(next)
      if (t < 1) anim.current = requestAnimationFrame(tick)
      else {
        xRef.current = 0
        setX(0)
      }
    }
    anim.current = requestAnimationFrame(tick)
  }

  return (
    <div
      ref={rootRef}
      data-slot="slide-to-confirm"
      data-state={phase}
      data-ui-state={uiState}
      onAnimationEnd={(event) => {
        if (event.animationName === "cui-slide-to-confirm-shake") event.currentTarget.removeAttribute("data-shake")
      }}
      className={cn("grid w-full max-w-xs gap-1.5 motion-safe:data-[shake]:animate-[cui-slide-to-confirm-shake_350ms_ease-out]", disabled && "opacity-50", className)}
      {...props}
    >
      <style>{KEYFRAMES}</style>
      <BlastRadiusChip tone={variant === "destructive" ? "failed" : phase === "confirmed" ? "passed" : "warning"} label={text} />
      <div
        ref={trackRef}
        className={cn(
          "relative touch-pan-y select-none overflow-hidden rounded-full border bg-muted dark:bg-input/30",
          sizes[size],
        )}
      >
      <div aria-hidden className={cn("absolute inset-y-0 left-0 rounded-full", variants[variant].fill)} style={{ width: x + thumb + 6 }} />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 grid place-items-center truncate pr-3 pl-[calc(var(--thumb)+10px)] text-sm font-medium text-muted-foreground"
        style={{ opacity: phase === "idle" && max > 0 ? Math.max(0, 1 - (x / max) * 1.4) : 1 }}
      >
        {phase === "idle" && !disabled && !dragging ? (
          <span className="bg-[linear-gradient(100deg,var(--muted-foreground)_40%,var(--foreground)_50%,var(--muted-foreground)_60%)] bg-size-[250%_100%] bg-clip-text text-transparent motion-safe:animate-[cui-slide-to-confirm-sheen_3.6s_ease-in-out_infinite]">
            {text}
          </span>
        ) : (
          text
        )}
      </span>
      <span aria-live="polite" className="sr-only">
        {phase === "idle" ? "" : text}
      </span>
      <div
        ref={thumbRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={phase === "idle" ? `${percent}%` : text}
        aria-disabled={locked || undefined}
        onPointerDown={(event) => {
          if (locked || event.button !== 0) return
          cancelAnimationFrame(anim.current)
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, startX: event.clientX, origin: xRef.current }
          setDragging(true)
        }}
        onPointerMove={(event) => {
          const current = drag.current
          if (!current || current.id !== event.pointerId) return
          writeX(current.origin + (event.clientX - current.startX))
        }}
        onPointerUp={(event) => {
          const current = drag.current
          if (!current || current.id !== event.pointerId) return
          drag.current = null
          setDragging(false)
          const moved = Math.abs(xRef.current - current.origin)
          if (moved < 4) nudge()
          else void finish(xRef.current)
        }}
        onPointerCancel={letGo}
        onKeyDown={(event) => {
          if (locked) return
          const step = maxRef.current / 10
          const end = maxRef.current * threshold
          const at = xRef.current
          // A held arrow key stops just short of the end; sending takes one more deliberate press.
          const forward = () =>
            at + step < end ? slideTo(at + step) : event.repeat ? slideTo(Math.max(at, end - 1)) : void finish(maxRef.current)
          const back = () => slideTo(Math.max(0, at - step))
          const keys: Record<string, () => void> = {
            ArrowRight: forward,
            ArrowUp: forward,
            ArrowLeft: back,
            ArrowDown: back,
            Home: () => slideTo(0),
            End: () => void finish(maxRef.current),
            Escape: letGo,
          }
          const action = keys[event.key]
          if (!action) return
          event.preventDefault()
          action()
        }}
        className={cn(
          "absolute top-[3px] left-[3px] grid size-(--thumb) touch-none place-items-center rounded-full shadow-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-safe:active:scale-[0.94]",
          variants[variant].thumb,
          locked ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        )}
        style={{ transform: `translateX(${x}px)` }}
      >
        <Icon aria-hidden className={cn("size-4.5", phase === "pending" && "animate-spin")} />
      </div>
      </div>
    </div>
  )
}
