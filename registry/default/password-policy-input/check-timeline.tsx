"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import { cn } from "@/lib/utils"

import type { PolicyFinding } from "./policy"

/** Compact timeline of open findings from the existing audit (presentation only). */
export function CheckTimeline({
  findings,
  labels,
  className,
}: {
  findings: ReadonlyArray<PolicyFinding>
  labels: Record<string, string>
  className?: string
}) {
  if (findings.length === 0) {
    return <p className={cn("text-xs text-muted-foreground", className)}>All audited NIST checks are clear.</p>
  }

  return (
    <ol className={cn("relative grid gap-3 border-l border-border pl-4", className)} aria-label="Open NIST findings">
      {findings.map((finding, index) => (
        <li key={finding.id} className="relative">
          <span
            aria-hidden
            className={cn(
              "absolute top-1 -left-[1.28rem] size-2.5 rounded-full border-2 border-background",
              finding.level === "shall" ? "bg-red-600" : "bg-amber-500",
            )}
          />
          <p className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
            {index + 1}. {finding.level} · §{finding.section}
          </p>
          <p className="mt-0.5 text-xs text-foreground">{labels[finding.id] ?? finding.id}</p>
        </li>
      ))}
    </ol>
  )
}
