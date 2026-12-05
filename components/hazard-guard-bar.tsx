"use client"

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react"

import { motionDurations, uiSpring } from "@/lib/motion"
import { cn } from "@/lib/utils"

/**
 * Signature catch feedback: an amber/black hazard stripe rises whenever a demo
 * catches a mistake. Reduced motion fades only (no spring).
 */
export function HazardGuardBar({
  caught,
  message,
  className,
}: {
  caught: boolean
  message: string
  className?: string
}) {
  const reduce = useReducedMotion()

  return (
    <LazyMotion features={domAnimation}>
      <m.div
        data-hazard-guard-bar
        role="status"
        aria-live="polite"
        aria-atomic="true"
        initial={false}
        animate={{
          opacity: caught ? 1 : 0,
          y: reduce ? 0 : caught ? 0 : 14,
        }}
        transition={reduce ? { duration: motionDurations.fast } : uiSpring}
        className={cn(
          "flex h-11 items-center gap-2.5 overflow-hidden rounded-md border border-amber-500/50 bg-amber-50 px-3 text-sm font-medium text-amber-950 shadow-sm dark:border-amber-400/45 dark:bg-amber-950/85 dark:text-amber-100",
          !caught && "pointer-events-none",
          className,
        )}
      >
        <span
          aria-hidden
          className="h-4 w-5 flex-none rounded-[2px] bg-[repeating-linear-gradient(135deg,#f59e0b_0_5px,#171717_5px_10px)]"
        />
        <span className="line-clamp-2 min-w-0">{caught ? message : ""}</span>
      </m.div>
    </LazyMotion>
  )
}
