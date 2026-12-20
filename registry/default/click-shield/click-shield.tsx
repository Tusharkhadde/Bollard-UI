"use client"

// Bollard UI — click-shield · MIT licence · https://bollard-ui.vercel.app/components/click-shield

import * as React from "react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

const REASON_LABEL: Record<ShieldReason, string> = {
  appeared: "Just appeared under the pointer",
  moved: "Moved under the pointer",
  changed: "Label just changed",
  returned: "Tab just came back",
  focused: "Focus was moved here",
}

/** Why the shield went up: the target just mounted, shifted, relabelled, the tab came back, or focus was moved onto it by code. */
export type ShieldReason = "appeared" | "moved" | "changed" | "returned" | "focused"

export interface ClickShieldOptions {
  /** How long clicks are ignored after a change, in ms. Chrome's dialog guard uses 500. */
  duration?: number
  /** Turn the shield off entirely. */
  enabled?: boolean
  /** Called for every click the shield swallowed, with the reason it was up. */
  onBlockedClick?: (reason: ShieldReason) => void
}

/** Pixels an element may drift (subpixel layout, zoom) before it counts as moved. */
const MOVE_TOLERANCE = 2
/** A focus that follows a Tab, arrow key or pointer press within this many ms was the user's own. */
const USER_FOCUS_WINDOW = 400

const NAV_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"])

const SHIELD_KEYFRAMES = `
@keyframes bollard-shield-drain { from { transform: scaleX(1); } to { transform: scaleX(0); } }
@keyframes bollard-shield-nudge { 0%, 100% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(-2px, 0, 0); } 60% { transform: translate3d(2px, 0, 0); } }
@keyframes bollard-shield-pill { from { opacity: 0; transform: translate3d(-50%, 3px, 0); } to { opacity: 1; transform: translate3d(-50%, 0, 0); } }
@media (prefers-reduced-motion: no-preference) {
  [data-shield-bar] { animation-name: bollard-shield-drain; animation-timing-function: linear; animation-fill-mode: forwards; }
  [data-shield-nudge] { animation: bollard-shield-nudge 200ms ease-out both; }
  [data-shield-pill] { animation: bollard-shield-pill 160ms cubic-bezier(.16,1,.3,1) both; }
}
`

/**
 * Ignores pointer clicks on `ref` for `duration` ms after it appears, moves
 * (not counting scrolls), changes its label, or the tab becomes visible again.
 * A press that *started* inside the window is ignored even if released after it.
 *
 * Keyboard users aim with focus, not a cursor, so moves and relabels never block
 * them. Their one trap is a dialog that steals focus onto a button while they are
 * mid-keystroke, so Enter/Space are only shielded right after code (not the user)
 * moved focus there, and a held Enter's auto-repeat never activates.
 */
export function useClickShield(
  ref: React.RefObject<HTMLElement | null>,
  { duration = 500, enabled = true, onBlockedClick }: ClickShieldOptions = {},
) {
  const [reason, setReason] = React.useState<ShieldReason | null>(null)
  const until = React.useRef(0)
  const reasonRef = React.useRef<ShieldReason>("appeared")
  const pressShielded = React.useRef(false)
  const focus = React.useRef({ at: -Infinity, byUser: true })
  const userInputAt = React.useRef(-Infinity)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  const raise = React.useCallback(
    (next: ShieldReason) => {
      until.current = performance.now() + duration
      reasonRef.current = next
      setReason(next)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setReason(null), duration)
    },
    [duration],
  )

  React.useEffect(() => {
    const el = ref.current
    if (!enabled || !el) return
    raise("appeared")

    let scrolledAt = -Infinity
    let last = el.getBoundingClientRect()
    let frame = requestAnimationFrame(function tick() {
      const rect = el.getBoundingClientRect()
      const moved = Math.abs(rect.left - last.left) > MOVE_TOLERANCE || Math.abs(rect.top - last.top) > MOVE_TOLERANCE
      if (moved && performance.now() - scrolledAt > 100) raise("moved")
      last = rect
      frame = requestAnimationFrame(tick)
    })

    let label = el.textContent
    const observer = new MutationObserver(() => {
      if (el.textContent === label) return
      label = el.textContent
      raise("changed")
    })
    observer.observe(el, { subtree: true, childList: true, characterData: true })

    const onScroll = () => (scrolledAt = performance.now())
    const onVisible = () => document.visibilityState === "visible" && raise("returned")
    const onUserInput = (event: Event) => {
      if (event.type === "pointerdown" || NAV_KEYS.has((event as KeyboardEvent).key)) userInputAt.current = performance.now()
    }
    document.addEventListener("scroll", onScroll, { capture: true, passive: true })
    document.addEventListener("visibilitychange", onVisible)
    document.addEventListener("keydown", onUserInput, true)
    document.addEventListener("pointerdown", onUserInput, true)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      clearTimeout(timer.current)
      document.removeEventListener("scroll", onScroll, true)
      document.removeEventListener("visibilitychange", onVisible)
      document.removeEventListener("keydown", onUserInput, true)
      document.removeEventListener("pointerdown", onUserInput, true)
    }
  }, [ref, enabled, raise])

  const handlers = {
    onPointerDownCapture: () => {
      pressShielded.current = enabled && performance.now() < until.current
    },
    onFocusCapture: () => {
      const now = performance.now()
      const byUser = now - userInputAt.current < USER_FOCUS_WINDOW
      focus.current = { at: now, byUser }
      if (enabled && !byUser) raise("focused")
    },
    onKeyDownCapture: (event: React.KeyboardEvent) => {
      if (enabled && event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault()
    },
    onClickCapture: (event: React.MouseEvent) => {
      if (!enabled) return
      const now = performance.now()
      const keyboard = event.detail === 0
      const blocked = keyboard
        ? !focus.current.byUser && now - focus.current.at < duration
        : pressShielded.current || now < until.current
      pressShielded.current = false
      if (!blocked) return
      event.preventDefault()
      event.stopPropagation()
      onBlockedClick?.(keyboard ? "focused" : reasonRef.current)
    },
  }

  return { shielded: reason !== null, reason, handlers }
}

export interface ClickShieldProps extends ClickShieldOptions, React.ComponentProps<"span"> {}

/**
 * Wrap a button (or a group of them) so a click meant for something else can't
 * land on it: when a banner loads above it, a popup opens under the cursor or
 * its label flips from "Save" to "Delete", clicks are ignored for ~500ms with a
 * zero-shift ghost overlay and draining amber hairline. See `useClickShield` for
 * how keyboard users are treated.
 */
export function ClickShield({ duration = 500, enabled, onBlockedClick, className, children, ref: forwarded, ...props }: ClickShieldProps) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [nudge, setNudge] = React.useState(0)
  React.useImperativeHandle(forwarded, () => ref.current as HTMLSpanElement)

  const handleBlocked = React.useCallback(
    (r: ShieldReason) => {
      setNudge((n) => n + 1)
      onBlockedClick?.(r)
    },
    [onBlockedClick],
  )

  const { shielded, reason, handlers } = useClickShield(ref, { duration, enabled, onBlockedClick: handleBlocked })

  return (
    <span
      ref={ref}
      key={nudge || undefined}
      data-slot="click-shield"
      data-ui-state={mapFieldState({ warning: shielded, passed: enabled !== false && !shielded })}
      data-shielded={shielded || undefined}
      data-reason={reason ?? undefined}
      data-shield-nudge={nudge > 0 ? "" : undefined}
      className={cn(
        "relative inline-flex [&>*:not([data-shield-chrome])]:transition-[opacity,filter] [&>*:not([data-shield-chrome])]:duration-200 motion-reduce:[&>*:not([data-shield-chrome])]:transition-none",
        shielded && "[&>*:not([data-shield-chrome])]:opacity-65 [&>*:not([data-shield-chrome])]:saturate-50 [&>*:not([data-shield-chrome])]:duration-0",
        className,
      )}
      {...props}
      {...handlers}
    >
      <style href="bollard-click-shield" precedence="default">{SHIELD_KEYFRAMES}</style>
      {children}
      {shielded && reason && (
        <>
          <span
            aria-hidden
            data-shield-chrome=""
            className="pointer-events-none absolute inset-x-1 bottom-0 z-10 h-[2px] overflow-hidden rounded-full bg-amber-500/20"
          >
            <span
              key={reason}
              data-shield-bar=""
              style={{ animationDuration: `${duration}ms` }}
              className="block h-full w-full origin-left bg-amber-500 dark:bg-amber-400"
            />
          </span>
          <span
            aria-hidden
            data-shield-chrome=""
            data-shield-pill=""
            className="pointer-events-none absolute -top-7 left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-500/35 bg-popover/95 px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-amber-800 shadow-[0_2px_8px_rgb(0_0_0/0.12)] backdrop-blur-xs dark:border-amber-400/35 dark:text-amber-300"
          >
            {REASON_LABEL[reason]}
          </span>
        </>
      )}
    </span>
  )
}
