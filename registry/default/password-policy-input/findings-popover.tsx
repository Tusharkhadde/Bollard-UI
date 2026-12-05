"use client"

// Bollard UI — password-policy-input · MIT licence · https://bollard-ui.vercel.app/components/password-policy-input

import * as React from "react"
import {
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from "@floating-ui/react"
import { ListChecks } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"

import { CheckTimeline } from "./check-timeline"
import type { FindingId, PolicyFinding } from "./policy"
import { RequirementChecklist } from "./requirement-checklist"
import { checklistFromFindings } from "./validation-ui"

/**
 * Collision-aware popover for the dense NIST checklist.
 * Anchored below the trigger; flips/shifts so it stays clear of the field and in-flow errors.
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
  const reduce = useReducedMotion()
  const [open, setOpen] = React.useState(false)
  const items = checklistFromFindings([...findings])

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    strategy: "fixed",
    whileElementsMounted: autoUpdate,
    middleware: [offset(10), flip({ fallbackAxisSideDirection: "start", padding: 12 }), shift({ padding: 12 })],
  })

  const dismiss = useDismiss(context)
  const role = useRole(context, { role: "dialog" })
  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss, role])

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        ref={refs.setReference}
        {...getReferenceProps({
          onClick: () => setOpen((value) => !value),
        })}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-xs font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ListChecks aria-hidden className="size-3.5" />
        NIST checklist
      </button>

      <FloatingPortal>
        <AnimatePresence>
          {open && (
            <motion.div
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps({
                onKeyDown: (event: React.KeyboardEvent) => {
                  if (event.key === "Escape") setOpen(false)
                },
              })}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 4 }}
              transition={{ duration: 0.18 }}
              className="z-50 w-[min(100vw-1.5rem,20rem)] rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 forced-colors:border-[ButtonBorder]"
            >
              <p className="text-xs font-semibold tracking-tight">NIST checks</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">From the existing audit — not a password-strength score.</p>
              <RequirementChecklist items={items} className="mt-3 max-h-40 overflow-y-auto pr-1" />
              <div className="mt-3 border-t pt-3">
                <CheckTimeline findings={[...findings]} labels={findingLabels} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </FloatingPortal>
    </div>
  )
}
