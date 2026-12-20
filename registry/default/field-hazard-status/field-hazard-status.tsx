"use client"

// Bollard UI — field-hazard-status · MIT licence · https://bollard-ui.vercel.app/components/field-hazard-status

import * as React from "react"
import { CircleCheck, CircleDashed, Loader2, ShieldAlert, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

import { type FieldValidationState } from "./validation-state"

export type { FieldValidationState } from "./validation-state"
export { mapFieldState } from "./validation-state"
export {
  BlastRadiusChip,
  ConsequenceBoard,
  ConsequenceSentence,
  IrreversibilityMeter,
  RadiusDiff,
} from "./consequence"

/** Shared input chrome for Bollard security fields. */
export const fieldControlClass =
  "h-9 w-full min-w-0 rounded-lg border bg-transparent px-3 text-base shadow-xs outline-none transition-[color,box-shadow,border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] placeholder:text-muted-foreground hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/45 focus-visible:shadow-[0_0_0_1px_var(--ring),0_4px_14px_-6px_color-mix(in_oklch,var(--ring)_45%,transparent)] disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30 dark:hover:border-foreground/25 data-[state=warning]:border-amber-500/75 dark:data-[state=warning]:border-amber-400/75 data-[state=warning]:shadow-[0_0_0_1px_rgb(245_158_11/0.12)] data-[state=failed]:border-red-500/75 dark:data-[state=failed]:border-red-400/75 data-[state=failed]:shadow-[0_0_0_1px_rgb(239_68_68/0.14)] data-[state=passed]:border-emerald-500/60 dark:data-[state=passed]:border-emerald-400/60 motion-reduce:transition-none"

/** One-tap Fix / Use / Trim control next to a finding. */
export const fieldFixClass =
  "inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-amber-500/45 bg-background/85 px-2.5 text-xs font-medium text-amber-950 shadow-[0_1px_2px_rgb(0_0_0/0.05)] outline-none transition-[transform,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] hover:border-amber-500/70 hover:bg-amber-500/12 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:text-amber-100 motion-reduce:transition-none motion-reduce:transform-none"

const hazardMotionStyle = `
@keyframes bollard-rail-draw { from { transform: scaleY(0); opacity: 0.35; } to { transform: scaleY(1); opacity: 1; } }
@keyframes bollard-notice-enter { from { opacity: 0; transform: translate3d(0, 4px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@keyframes bollard-icon-pop { 0% { opacity: 0.4; transform: scale(0.76); } 65% { opacity: 1; transform: scale(1.08); } 100% { opacity: 1; transform: scale(1); } }
@keyframes bollard-stripe-rise { from { transform: scaleX(0); opacity: 0.4; } to { transform: scaleX(1); opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  [data-correction-rail], [data-hazard-status], [data-field-notice], [data-hazard-icon], [data-hazard-stripe] { animation: none !important; }
}
`

function HazardStripe({ state }: { state: FieldValidationState }) {
  if (state !== "failed" && state !== "warning") return null
  return (
    <span
      aria-hidden
      data-hazard-stripe={state}
      style={{
        transformOrigin: "left center",
        animation: "bollard-stripe-rise 280ms cubic-bezier(0.16, 1, 0.3, 1) both",
      }}
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 h-1 origin-left",
        state === "failed"
          ? "bg-[repeating-linear-gradient(135deg,#111_0_6px,#ef4444_6px_12px)]"
          : "bg-[repeating-linear-gradient(135deg,#111_0_6px,#f59e0b_6px_12px)]",
      )}
    />
  )
}

let hazardStylesInjected = false
function HazardMotionStyles() {
  if (typeof window !== "undefined") hazardStylesInjected = true
  void hazardStylesInjected
  return <style data-bollard-hazard-motion="">{hazardMotionStyle}</style>
}

/** Solid correction rail — the one mark these fields share. Text still carries the meaning. */
function CorrectionRail({ state }: { state: FieldValidationState }) {
  if (state !== "failed" && state !== "warning" && state !== "passed") return null
  return (
    <span
      aria-hidden
      data-correction-rail={state}
      style={{
        transformOrigin: "top center",
        animation: "bollard-rail-draw 220ms cubic-bezier(0.2, 0.9, 0.3, 1) both",
      }}
      className={cn(
        "mt-0.5 w-0.5 shrink-0 self-stretch rounded-full transition-colors duration-200",
        state === "failed" && "bg-red-600 dark:bg-red-400",
        state === "warning" && "bg-amber-500 dark:bg-amber-400",
        state === "passed" && "bg-emerald-600 dark:bg-emerald-400",
      )}
    />
  )
}

/**
 * Compact status card with sparse hazard stripes (warning/failed only).
 * Conveys severity with icon + text, never colour alone.
 */
export function FieldHazardStatus({
  state,
  title,
  detail,
  className,
  summaryRef,
  children,
}: {
  state: FieldValidationState
  title: string
  detail?: string
  className?: string
  /** Focus target after Apply / Fix-all style actions. */
  summaryRef?: boolean
  children?: React.ReactNode
}) {
  const Icon =
    state === "checking" ? Loader2 : state === "passed" ? CircleCheck : state === "warning" ? TriangleAlert : state === "idle" ? CircleDashed : ShieldAlert

  return (
    <div
      data-hazard-status={state}
      data-summary={summaryRef ? "" : undefined}
      tabIndex={summaryRef ? -1 : undefined}
      style={{ animation: "bollard-notice-enter 200ms cubic-bezier(0.16, 1, 0.3, 1) both" }}
      className={cn(
        "relative flex items-stretch gap-3 overflow-hidden rounded-lg bg-muted/40 px-3 py-2.5 pt-3.5 outline-none transition-[background-color,box-shadow,transform] duration-200 focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
        state === "warning" && "bg-amber-500/[0.06] shadow-[0_8px_24px_-16px_rgb(245_158_11/0.55)] dark:bg-amber-400/[0.07]",
        state === "failed" && "bg-red-500/[0.06] shadow-[0_8px_24px_-16px_rgb(239_68_68/0.5)] dark:bg-red-400/[0.07]",
        state === "passed" && "bg-emerald-500/[0.06] dark:bg-emerald-400/[0.07]",
        className,
      )}
    >
      <HazardMotionStyles />
      <HazardStripe state={state} />
      <CorrectionRail key={`rail-${state}`} state={state} />
      <Icon
        key={`icon-${state}`}
        aria-hidden
        data-hazard-icon=""
        style={state === "checking" ? undefined : { animation: "bollard-icon-pop 260ms cubic-bezier(0.34, 1.56, 0.64, 1) both" }}
        className={cn(
          "mt-0.5 size-4 shrink-0 transition-colors duration-200",
          state === "checking" && "animate-spin text-muted-foreground motion-reduce:animate-none",
          state === "passed" && "text-emerald-600 dark:text-emerald-400",
          state === "warning" && "text-amber-600 dark:text-amber-400",
          state === "failed" && "text-red-600 dark:text-red-400",
          state === "idle" && "text-muted-foreground",
        )}
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-sm font-medium tracking-tight",
            state === "passed" && "text-emerald-800 dark:text-emerald-300",
            state === "warning" && "text-amber-950 dark:text-amber-100",
            state === "failed" && "text-red-800 dark:text-red-200",
          )}
        >
          {title}
        </p>
        {detail && <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{detail}</p>}
        {children}
      </div>
    </div>
  )
}

/**
 * Under-field finding row: stripe + icon + message + optional Fix.
 * Prefer short copy; put long explanations in a checklist / popover.
 */
export function FieldNotice({
  state,
  children,
  action,
  icon,
  className,
}: {
  state: Extract<FieldValidationState, "warning" | "failed" | "passed">
  children: React.ReactNode
  action?: React.ReactNode
  icon?: React.ReactNode
  className?: string
}) {
  const DefaultIcon = state === "passed" ? CircleCheck : state === "failed" ? ShieldAlert : TriangleAlert

  return (
    <div
      data-field-notice={state}
      style={{ animation: "bollard-notice-enter 180ms cubic-bezier(0.16, 1, 0.3, 1) both" }}
      className={cn(
        "relative flex items-start gap-2.5 overflow-hidden rounded-md py-1.5 pl-1 text-xs transition-[color,background-color,transform] duration-200 motion-reduce:transition-none",
        state === "failed" && "text-red-800 dark:text-red-200",
        state === "warning" && "text-amber-950 dark:text-amber-100",
        state === "passed" && "text-emerald-800 dark:text-emerald-300",
        className,
      )}
    >
      <HazardMotionStyles />
      <HazardStripe state={state} />
      <CorrectionRail key={`rail-${state}`} state={state} />
      <span
        key={`icon-${state}`}
        aria-hidden
        data-hazard-icon=""
        style={{ animation: "bollard-icon-pop 240ms cubic-bezier(0.34, 1.56, 0.64, 1) both" }}
        className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-3.5"
      >
        {icon ?? <DefaultIcon />}
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">{children}</span>
        {action}
      </div>
    </div>
  )
}

/** @deprecated Prefer FieldHazardStatus — kept as an alias for password-policy migration. */
export const HazardStatusCard = FieldHazardStatus
