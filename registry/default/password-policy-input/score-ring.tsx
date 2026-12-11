"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import { cn } from "@/lib/utils"

import type { UiValidationState } from "./validation-ui"

/** CSS-only ring of clear NIST check slots — not a password-strength meter. */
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
  const ratio = total > 0 ? Math.min(1, Math.max(0, clear / total)) : 0
  const size = 48
  const stroke = 4
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - ratio)

  return (
    <div
      className={cn("relative grid size-12 shrink-0 place-items-center", className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={clear}
      aria-valuetext={`${clear} of ${total} NIST checks clear`}
      aria-label="NIST checks clear"
      data-state={state}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-border" />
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
            "motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300 motion-safe:ease-out",
            state === "failed" && "text-red-600 dark:text-red-400",
            state === "warning" && "text-amber-500 dark:text-amber-400",
            state === "passed" && "text-emerald-600 dark:text-emerald-400",
            (state === "idle" || state === "checking") && "text-muted-foreground",
          )}
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-semibold tabular-nums tracking-tight">
        {clear}/{total}
      </span>
    </div>
  )
}
