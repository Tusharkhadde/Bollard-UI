"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import { CircleCheck, Loader2, ShieldAlert, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

import type { UiValidationState } from "./validation-ui"

/** Status card with sparse hazard stripes only for warning/failed. */
export function HazardStatusCard({
  state,
  title,
  detail,
  className,
  summaryRef,
}: {
  state: UiValidationState
  title: string
  detail?: string
  className?: string
  /** Focus target after Apply NIST / fix-all style actions. */
  summaryRef?: boolean
}) {
  const Icon =
    state === "checking" ? Loader2 : state === "passed" ? CircleCheck : state === "warning" ? TriangleAlert : ShieldAlert

  return (
    <div
      data-hazard-status={state}
      data-summary={summaryRef ? "" : undefined}
      tabIndex={summaryRef ? -1 : undefined}
      className={cn(
        "relative overflow-hidden rounded-lg border bg-card px-3 py-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        state === "failed" && "border-red-500/45",
        state === "warning" && "border-amber-500/45",
        state === "passed" && "border-emerald-500/40",
        className,
      )}
    >
      {(state === "failed" || state === "warning") && (
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-0 left-0 w-1.5",
            state === "failed"
              ? "bg-[repeating-linear-gradient(135deg,#ef4444_0_4px,#171717_4px_8px)]"
              : "bg-[repeating-linear-gradient(135deg,#f59e0b_0_4px,#171717_4px_8px)]",
          )}
        />
      )}
      <div className={cn("flex items-start gap-2", (state === "failed" || state === "warning") && "pl-2")}>
        <Icon
          aria-hidden
          className={cn(
            "mt-0.5 size-4 shrink-0",
            state === "checking" && "animate-spin text-muted-foreground motion-reduce:animate-none",
            state === "passed" && "text-emerald-600 dark:text-emerald-400",
            state === "warning" && "text-amber-700 dark:text-amber-400",
            state === "failed" && "text-red-700 dark:text-red-400",
            state === "idle" && "text-muted-foreground",
          )}
        />
        <div className="min-w-0">
          <p
            className={cn(
              "text-sm font-medium",
              state === "passed" && "text-emerald-800 dark:text-emerald-300",
              state === "warning" && "text-amber-900 dark:text-amber-200",
              state === "failed" && "text-red-800 dark:text-red-300",
            )}
          >
            {title}
          </p>
          {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
        </div>
      </div>
    </div>
  )
}
