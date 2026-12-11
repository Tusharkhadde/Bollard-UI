"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import * as React from "react"
import { autoUpdate, flip, offset, shift, useDismiss, useFloating, useInteractions, useRole } from "@floating-ui/react"
import { ChevronDown, ListChecks } from "lucide-react"

import { cn } from "@/lib/utils"

import { CheckTimeline } from "./check-timeline"
import type { FindingId, PolicyFinding } from "./policy"
import { RequirementChecklist } from "./requirement-checklist"
import { checklistFromFindings } from "./validation-ui"

/**
 * Lightweight collision-aware checklist panel (no Motion).
 * Opens below the trigger and flips/shifts so it stays clear of the form.
 */
export function FindingsPopover({
  findings,
  findingLabels,
  className,
}: {
  findings: ReadonlyArray<PolicyFinding>
  findingLabels: Record<FindingId, string>
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const items = checklistFromFindings([...findings])

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip({ padding: 12 }), shift({ padding: 12 })],
  })

  const dismiss = useDismiss(context)
  const role = useRole(context, { role: "dialog" })
  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss, role])

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        ref={refs.setReference}
        {...getReferenceProps({ onClick: () => setOpen((value) => !value) })}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ListChecks aria-hidden className="size-3.5" />
        NIST checklist
        <ChevronDown aria-hidden className={cn("size-3.5 text-muted-foreground transition-transform duration-150", open && "rotate-180")} />
      </button>

      {open && (
        <div
          ref={refs.setFloating}
          style={floatingStyles}
          {...getFloatingProps()}
          className="z-50 w-[min(100vw-1.5rem,19rem)] rounded-xl border bg-popover p-3 text-popover-foreground shadow-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 forced-colors:border-[ButtonBorder]"
        >
          <p className="text-xs font-semibold">NIST checks</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Clear slots from the audit — not password strength.</p>
          <RequirementChecklist items={items} className="mt-2.5 max-h-44 overflow-y-auto overscroll-contain pr-1" />
          {findings.length > 0 && (
            <div className="mt-2.5 border-t pt-2.5">
              <CheckTimeline findings={[...findings]} labels={findingLabels} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
