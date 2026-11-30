"use client"

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react"
import { uiSpring } from "@/lib/motion"

export function HazardGuardBar({ caught, message }: { caught: boolean; message: string }) {
  const reduce = useReducedMotion()
  return <LazyMotion features={domAnimation}><m.div data-hazard-guard-bar aria-live="polite" aria-atomic="true" initial={false} animate={{ opacity: caught ? 1 : 0, y: caught ? 0 : 16 }} transition={reduce ? { duration: 0.15 } : uiSpring} className="flex h-12 items-center gap-2 overflow-hidden rounded-md border border-red-500/55 bg-red-50 px-3 text-sm font-medium text-red-900 dark:border-red-400/55 dark:bg-red-950/80 dark:text-red-200">
    <span aria-hidden className="h-4 w-5 flex-none bg-[repeating-linear-gradient(135deg,#ef4444_0_5px,#171717_5px_10px)]" /><span className="line-clamp-2 min-w-0">{caught ? message : ""}</span>
  </m.div></LazyMotion>
}
