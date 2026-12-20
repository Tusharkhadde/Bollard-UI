"use client"

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react"
import { uiSpring } from "@/lib/motion"

export function HazardGuardBar({ caught, message }: { caught: boolean; message: string }) {
  const reduce = useReducedMotion()
  return (
    <LazyMotion features={domAnimation}>
      <m.div
        data-hazard-guard-bar
        aria-live="polite"
        aria-atomic="true"
        initial={false}
        animate={{ opacity: caught ? 1 : 0, y: caught ? 0 : -8 }}
        transition={reduce ? { duration: 0.15 } : uiSpring}
        className="flex h-10 items-center gap-2 overflow-hidden rounded-full border border-emerald-500/35 bg-emerald-500/[0.08] px-3.5 text-xs font-medium text-emerald-800 backdrop-blur dark:border-emerald-400/30 dark:bg-emerald-950/75 dark:text-emerald-200"
      >
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-emerald-500 dark:bg-emerald-400" />
        <span className="truncate min-w-0">{caught ? message : ""}</span>
      </m.div>
    </LazyMotion>
  )
}
