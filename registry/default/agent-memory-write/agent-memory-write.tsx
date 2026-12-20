"use client"

// Bollard UI — agent-memory-write · MIT licence · https://bollard-ui.vercel.app/components/agent-memory-write

import * as React from "react"
import { Brain, ShieldAlert } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"
import { ConsequenceSentence } from "@/registry/default/field-hazard-status/field-hazard-status"

import { reviewMemoryWrite, type MemoryReview } from "./review-memory"

export { reviewMemoryWrite, type MemoryReview, type MemoryRisk } from "./review-memory"

export const AGENT_MEMORY_MESSAGES = {
  title: "The agent wants to remember this",
  clean: "This memory line looks ordinary.",
  hold: "A stored line can steer every later chat. Keep it only if you meant it.",
  keep: "Keep memory",
  drop: "Don't remember",
  kept: "Memory kept.",
  dropped: "Memory discarded.",
}

type Messages = typeof AGENT_MEMORY_MESSAGES

export interface AgentMemoryWriteProps extends Omit<React.ComponentProps<"div">, "children"> {
  text: string
  previousGoal?: string
  onKeep?: (text: string) => void | Promise<void>
  onDrop?: () => void | Promise<void>
  messages?: Partial<Messages>
}

/** Holds an agent memory write when it stores a secret, a standing payment, or a new goal. */
export function AgentMemoryWrite({ text, previousGoal, onKeep, onDrop, messages, className, ...props }: AgentMemoryWriteProps) {
  const copy = { ...AGENT_MEMORY_MESSAGES, ...messages }
  const reduce = useReducedMotion()
  const review: MemoryReview = React.useMemo(() => reviewMemoryWrite(text, previousGoal), [text, previousGoal])
  const caught = review.risk !== "ok"
  const [done, setDone] = React.useState<string | null>(null)

  return (
    <div data-slot="agent-memory-write" className={cn("w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm", className)} {...props}>
      <motion.div
        aria-hidden
        initial={false}
        animate={{ scaleY: caught ? 1 : 0.15 }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 28 }}
        className="h-1.5 origin-top bg-[repeating-linear-gradient(135deg,#111_0_7px,#f59e0b_7px_14px)]"
      />
      <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Brain className="size-3.5" aria-hidden />
              Agent memory
            </p>
            <h3 className="mt-1 text-sm font-semibold">{caught ? copy.title : copy.clean}</h3>
          </div>
          <span className={cn("inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11px] font-medium", review.risk === "ok" ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : review.risk === "warn" ? "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100" : "border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200")}>
            {review.risk === "ok" ? "Ordinary" : review.risk === "warn" ? "Check" : "Hold"}
          </span>
        </div>
        <ConsequenceSentence>{caught ? copy.hold : copy.clean}</ConsequenceSentence>
        <motion.blockquote
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn("rounded-lg border p-3 font-mono text-sm leading-relaxed", caught && "border-amber-500/40 bg-amber-500/8")}
        >
          {text}
        </motion.blockquote>
        {review.reasons.length ? (
          <ul className="grid gap-1 text-sm">
            {review.reasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
                {reason}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void onDrop?.()
              setDone(copy.dropped)
            }}
            className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {copy.drop}
          </button>
          <button
            type="button"
            onClick={() => {
              void onKeep?.(text)
              setDone(copy.kept)
            }}
            className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {copy.keep}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{done ?? (caught ? copy.hold : copy.clean)}</p>
        {done ? <p className="text-xs text-muted-foreground">{done}</p> : null}
      </div>
    </div>
  )
}
