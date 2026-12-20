"use client"

// Bollard UI — patch-apply-review · MIT licence · https://bollard-ui.vercel.app/components/patch-apply-review

import * as React from "react"
import { FileCode2, ShieldAlert } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"
import { ConsequenceSentence } from "@/registry/default/field-hazard-status/field-hazard-status"

import { patchRisk, reviewPatch, type PatchFile, type PatchFinding } from "./review-patch"

export { patchRisk, reviewPatch, type PatchFile, type PatchFinding, type PatchRisk } from "./review-patch"

export const PATCH_APPLY_MESSAGES = {
  title: "Review this patch before Apply",
  clean: "No secrets, prod paths or install scripts in this patch.",
  hold: "Apply stays locked until each risky file is acknowledged.",
  apply: "Apply patch",
  deny: "Don't apply",
  applied: "Patch applied.",
  denied: "Patch not applied.",
}

type Messages = typeof PATCH_APPLY_MESSAGES

export interface PatchApplyReviewProps extends Omit<React.ComponentProps<"div">, "children"> {
  files: PatchFile[]
  onApply?: () => void | Promise<void>
  onDeny?: () => void | Promise<void>
  messages?: Partial<Messages>
}

/** Holds a coding-agent patch when it touches secrets, production, workflows or lockfiles. */
export function PatchApplyReview({ files, onApply, onDeny, messages, className, ...props }: PatchApplyReviewProps) {
  const copy = { ...PATCH_APPLY_MESSAGES, ...messages }
  const reduce = useReducedMotion()
  const findings: PatchFinding[] = React.useMemo(() => reviewPatch(files), [files])
  const risk = patchRisk(findings)
  const [acked, setAcked] = React.useState<Set<string>>(new Set())
  const [done, setDone] = React.useState<string | null>(null)
  const locked = findings.some((f) => !acked.has(f.path + f.reason))

  return (
    <div data-slot="patch-apply-review" className={cn("w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm", className)} {...props}>
      <motion.div
        aria-hidden
        initial={false}
        animate={{ scaleX: risk === "ok" ? 0 : 1 }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 380, damping: 30 }}
        className="h-1.5 origin-left bg-[repeating-linear-gradient(135deg,#111_0_7px,#f59e0b_7px_14px)]"
      />
      <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">{files.length} files</p>
            <h3 className="mt-1 text-sm font-semibold">{risk === "ok" ? copy.clean : copy.title}</h3>
          </div>
          <span className={cn("inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11px] font-medium", risk === "ok" ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : risk === "danger" ? "border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200" : "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100")}>
            {risk === "ok" ? "Ready" : `${findings.length} to review`}
          </span>
        </div>
        <ConsequenceSentence>{risk === "ok" ? copy.clean : copy.hold}</ConsequenceSentence>
        <ul className="grid gap-1.5">
          {files.map((file, i) => {
            const hits = findings.filter((f) => f.path === file.path)
            return (
              <motion.li
                key={file.path}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduce ? 0 : i * 0.035 }}
                className={cn("rounded-lg border p-2.5", hits.length ? "border-amber-500/40 bg-amber-500/8" : "bg-muted/20")}
              >
                <p className="flex items-center gap-1.5 font-mono text-xs">
                  <FileCode2 className="size-3.5" aria-hidden />
                  {file.path}
                </p>
                {hits.map((hit) => {
                  const key = hit.path + hit.reason
                  return (
                    <label key={key} className="mt-1.5 flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={acked.has(key)}
                        onChange={() =>
                          setAcked((prev) => {
                            const next = new Set(prev)
                            if (next.has(key)) next.delete(key)
                            else next.add(key)
                            return next
                          })
                        }
                      />
                      <span>
                        <ShieldAlert className="mr-1 inline size-3.5 text-amber-700 dark:text-amber-300" aria-hidden />
                        {hit.reason}
                      </span>
                    </label>
                  )
                })}
              </motion.li>
            )
          })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              void onApply?.()
              setDone(copy.applied)
            }}
            className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
          >
            {copy.apply}
          </button>
          <button type="button" onClick={() => { void onDeny?.(); setDone(copy.denied) }} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {copy.deny}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{done ?? (locked ? copy.hold : copy.clean)}</p>
        {done ? <p className="text-xs text-muted-foreground">{done}</p> : null}
      </div>
    </div>
  )
}
