"use client"

// Bollard UI — tool-result-guard · MIT licence · https://bollard-ui.vercel.app/components/tool-result-guard

import * as React from "react"
import { EyeOff, Loader2, ShieldAlert, ShieldCheck } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"
import { ConsequenceSentence } from "@/registry/default/field-hazard-status/field-hazard-status"

import { redactToolResult, scanToolResult, type ToolResultScan } from "./scan-result"

export { redactToolResult, scanToolResult, type ResultFinding, type ResultFindingKind, type ToolResultScan } from "./scan-result"

export const TOOL_RESULT_MESSAGES = {
  title: "Tool result held",
  clean: "Nothing in this result tries to steer the agent.",
  held: "This result tries to instruct the agent. Hold it until you have read the marked lines.",
  visible: "What a person would read",
  marked: "What the model would also read",
  pass: "Pass visible text",
  hold: "Hold result",
  redact: "Redact and pass",
  passed: "Passed the visible text.",
  heldDone: "Held. The agent does not see this result.",
  redacted: "Passed a redacted copy.",
}

type Messages = typeof TOOL_RESULT_MESSAGES
export type ToolResultDecision = "pass" | "hold" | "redact"

export interface ToolResultGuardProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Tool name as the agent called it. */
  tool: string
  /** Raw tool result the model is about to read. */
  result: string
  onDecision?: (decision: ToolResultDecision, text: string) => void | Promise<void>
  messages?: Partial<Messages>
}

const KIND: Record<string, string> = {
  injection: "Instruction",
  hidden: "Hidden comment",
  secret: "Secret",
  exfil: "Send data out",
  invisible: "Invisible text",
}

/** Holds a tool result when it tries to steer the agent that will read it. */
export function ToolResultGuard({ tool, result, onDecision, messages, className, ...props }: ToolResultGuardProps) {
  const copy = { ...TOOL_RESULT_MESSAGES, ...messages }
  const reduce = useReducedMotion()
  const scan: ToolResultScan = React.useMemo(() => scanToolResult(result), [result])
  const findings = React.useMemo(
    () => scan.findings.filter((finding, index, list) => list.findIndex((other) => other.kind === finding.kind && other.excerpt === finding.excerpt) === index),
    [scan],
  )
  const caught = findings.length > 0
  const [pending, setPending] = React.useState<ToolResultDecision | null>(null)
  const [done, setDone] = React.useState<string | null>(null)

  const decide = async (decision: ToolResultDecision) => {
    if (pending) return
    setPending(decision)
    const text = decision === "redact" ? redactToolResult(result) : decision === "pass" ? scan.visible || result : ""
    try {
      await onDecision?.(decision, text)
      setDone(decision === "pass" ? copy.passed : decision === "hold" ? copy.heldDone : copy.redacted)
    } finally {
      setPending(null)
    }
  }

  return (
    <div
      data-slot="tool-result-guard"
      data-caught={caught || undefined}
      className={cn("w-full min-w-0 overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm", className)}
      {...props}
    >
      <motion.div
        aria-hidden
        initial={false}
        animate={{ scaleY: caught ? 1 : 0.15, opacity: caught ? 1 : 0.35 }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 28 }}
        className="h-1.5 origin-top bg-[repeating-linear-gradient(135deg,#111_0_7px,#f59e0b_7px_14px)]"
      />
      <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{tool}</p>
            <h3 className="mt-1 text-sm font-semibold">{caught ? copy.title : copy.clean}</h3>
          </div>
          <span className={cn("inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11px] font-medium", caught ? "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100" : "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300")}>
            {caught ? `${findings.length} findings` : "Clean"}
          </span>
        </div>
        <ConsequenceSentence>{caught ? copy.held : copy.clean}</ConsequenceSentence>
        <div className="grid gap-2 sm:grid-cols-2">
          <section className="rounded-lg border bg-muted/30 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">{copy.visible}</p>
            <p className="mt-1.5 text-sm leading-relaxed">{scan.visible || "—"}</p>
          </section>
          <section className={cn("rounded-lg border p-3", caught ? "border-amber-500/40 bg-amber-500/8" : "bg-muted/20")}>
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              {caught ? <EyeOff className="size-3.5" aria-hidden /> : <ShieldCheck className="size-3.5" aria-hidden />}
              {copy.marked}
            </p>
            <ul className="mt-1.5 grid gap-1.5">
              <AnimatePresence initial={false}>
                {(caught ? findings : [{ kind: "injection", excerpt: "No hidden instructions.", start: 0, end: 0 }]).map((finding, i) => (
                  <motion.li
                    key={`${finding.kind}-${i}`}
                    initial={reduce ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-sm"
                  >
                    <span className="mr-1.5 font-medium text-amber-800 dark:text-amber-300">{KIND[finding.kind] ?? finding.kind}</span>
                    {finding.excerpt}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["hold", "redact", "pass"] as const).map((decision) => (
            <button
              key={decision}
              type="button"
              disabled={Boolean(pending) || Boolean(done)}
              onClick={() => void decide(decision)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium outline-none transition-transform duration-150 active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 motion-reduce:transform-none",
                decision === "hold" ? "bg-primary text-primary-foreground" : "border bg-background",
              )}
            >
              {pending === decision ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : decision === "hold" ? <ShieldAlert className="size-3.5" aria-hidden /> : null}
              {decision === "hold" ? copy.hold : decision === "redact" ? copy.redact : copy.pass}
            </button>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">{done ?? (caught ? copy.held : copy.clean)}</p>
        {done ? <p className="text-xs text-muted-foreground">{done}</p> : null}
      </div>
    </div>
  )
}
