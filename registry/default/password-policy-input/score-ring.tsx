"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import { useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"

import type { UiValidationState } from "./validation-ui"

/**
 * Visualizes clear NIST check slots from the existing audit.
 * Not a password-strength meter — label must say checks/rules, never "strength".
 */
export function NistCheckRing({
  clear,
  total,
  state,
  className,
}: {
  clear: number
  total: number
  state: UiValidationState
  className?: string
}) {
  const reduce = useReducedMotion()
  const ratio = total > 0 ? Math.min(1, Math.max(0, clear / total)) : 0
  const size = 56
  const stroke = 5
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - ratio)

  return (
    <div
      className={cn("relative grid size-14 place-items-center", className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={clear}
      aria-valuetext={`${clear} of ${total} NIST checks clear`}
      aria-label="NIST checks clear"
      data-state={state}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-border"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn(
            state === "failed" && "text-red-600 dark:text-red-400",
            state === "warning" && "text-amber-600 dark:text-amber-400",
            state === "passed" && "text-emerald-600 dark:text-emerald-400",
            (state === "idle" || state === "checking") && "text-muted-foreground",
            !reduce && "transition-[stroke-dashoffset] duration-300 ease-out",
          )}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold tabular-nums">
        {clear}/{total}
      </span>
    </div>
  )
}
