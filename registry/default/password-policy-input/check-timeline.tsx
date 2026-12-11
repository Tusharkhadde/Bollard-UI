"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import { cn } from "@/lib/utils"

import type { PolicyFinding } from "./policy"

/** Compact list of open findings (presentation only). */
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
    <ul className={cn("grid gap-2", className)} aria-label="Open NIST findings">
      {findings.map((finding) => (
        <li key={finding.id} className="grid gap-0.5 text-xs">
          <span className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
            {finding.level} · §{finding.section}
          </span>
          <span className="text-foreground">{labels[finding.id] ?? finding.id}</span>
        </li>
      ))}
    </ul>
  )
}
