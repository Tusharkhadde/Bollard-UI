"use client"

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react"
import { uiSpring } from "@/lib/motion"

export function HazardGuardBar({ caught, message }: { caught: boolean; message: string }) {
  const reduce = useReducedMotion()
  return <LazyMotion features={domAnimation}><m.div aria-live="polite" aria-atomic="true" initial={false} animate={{ opacity: caught ? 1 : 0, y: caught ? 0 : 16 }} transition={reduce ? { duration: 0.15 } : uiSpring} className="overflow-hidden rounded-md border border-amber-400/50 bg-neutral-950 px-3 py-2 text-sm font-medium text-amber-200">
    <span aria-hidden className="mr-2 inline-block h-4 w-5 align-[-3px] bg-[repeating-linear-gradient(135deg,#fbbf24_0_5px,#171717_5px_10px)]" />{message}
  </m.div></LazyMotion>
}
