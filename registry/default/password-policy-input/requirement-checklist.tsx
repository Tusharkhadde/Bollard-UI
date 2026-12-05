"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import { Check, Circle } from "lucide-react"

import { cn } from "@/lib/utils"

import type { FindingId } from "./policy"

const LABELS: Record<FindingId, string> = {
  composition: "No composition rules",
  expiry: "No forced rotation",
  "min-length": "Minimum length meets NIST",
  "max-length": "Maximum length at least 64",
  "max-below-min": "Maximum is above minimum",
  paste: "Paste allowed",
  breach: "Breach / common-password check on",
  questions: "No security questions",
  hints: "No password hints",
  "rate-limit": "Failed-attempt limit set",
}

export function RequirementChecklist({
  items,
  className,
}: {
  items: ReadonlyArray<{ id: FindingId; met: boolean; level?: "shall" | "should" }>
  className?: string
}) {
  return (
    <ul className={cn("grid gap-1.5", className)} aria-label="NIST check list">
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-2 text-xs">
          {item.met ? (
            <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Circle
              aria-hidden
              className={cn(
                "mt-0.5 size-3.5 shrink-0",
                item.level === "shall" ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400",
              )}
            />
          )}
          <span className={cn("min-w-0", item.met ? "text-muted-foreground" : "text-foreground")}>
            {LABELS[item.id]}
            <span className="sr-only">{item.met ? " Met" : " Not met"}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
