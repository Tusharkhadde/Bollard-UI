"use client"

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react"

import { motionDurations, revealEase } from "@/lib/motion"

/**
 * Animated underline drawn under the hero word "mistake".
 * The word itself stays in the server-rendered headline; this is paint-only.
 */
export function MistakeUnderline() {
  const reduce = useReducedMotion()

  return (
    <LazyMotion features={domAnimation}>
      <m.span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -bottom-[0.12em] h-[0.16em] origin-left rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500/30"
        initial={reduce ? false : { scaleX: 0, opacity: 0.4 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={
          reduce
            ? { duration: motionDurations.fast }
            : { duration: motionDurations.reveal, ease: revealEase, delay: 0.18 }
        }
      />
    </LazyMotion>
  )
}
