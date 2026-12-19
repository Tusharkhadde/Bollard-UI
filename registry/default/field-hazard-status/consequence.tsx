"use client"

// Bollard UI — field-hazard-status · MIT licence · https://bollard-ui.vercel.app/components/field-hazard-status

import * as React from "react"

import { cn } from "@/lib/utils"

import type { FieldValidationState } from "./validation-state"

/** Who / what / how far an action reaches — the blast radius chip. */
export function BlastRadiusChip({
  label,
  tone = "warning",
  className,
}: {
  label: string
  tone?: "warning" | "failed" | "neutral" | "passed"
  className?: string
}) {
  return (
    <span
      data-blast-radius={tone}
      className={cn(
        "inline-flex max-w-full items-center truncate rounded-md border px-2 py-0.5 text-[11px] font-medium transition-[transform,background-color,border-color,color] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none",
        tone === "warning" && "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100",
        tone === "failed" && "border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200",
        tone === "passed" && "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
        tone === "neutral" && "border-border bg-muted/50 text-muted-foreground",
        className,
      )}
    >
      {label}
    </span>
  )
}

/** One plain sentence naming the consequence (not “invalid”). */
export function ConsequenceSentence({
  children,
  state = "warning",
  className,
}: {
  children: React.ReactNode
  state?: Extract<FieldValidationState, "warning" | "failed" | "passed">
  className?: string
}) {
  return (
    <p
      data-consequence={state}
      className={cn(
        "text-xs leading-snug",
        state === "failed" && "text-red-800 dark:text-red-200",
        state === "warning" && "text-amber-950 dark:text-amber-100",
        state === "passed" && "text-emerald-800 dark:text-emerald-300",
        className,
      )}
    >
      {children}
    </p>
  )
}

/** Side-by-side before / after or typed / usual comparison. */
export function RadiusDiff({
  leftLabel,
  rightLabel,
  left,
  right,
  className,
}: {
  leftLabel: string
  rightLabel: string
  left: React.ReactNode
  right: React.ReactNode
  className?: string
}) {
  return (
    <div data-radius-diff="" className={cn("grid gap-2 sm:grid-cols-2", className)}>
      <div className="min-w-0 rounded-md border border-transparent bg-muted/40 px-2.5 py-2 transition-[border-color,background-color,transform] duration-150 ease-out hover:border-border hover:bg-muted/65 motion-reduce:transition-none">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{leftLabel}</p>
        <div className="mt-1 text-xs text-foreground [overflow-wrap:anywhere]">{left}</div>
      </div>
      <div className="min-w-0 rounded-md border border-transparent bg-muted/40 px-2.5 py-2 transition-[border-color,background-color,transform] duration-150 ease-out hover:border-border hover:bg-muted/65 motion-reduce:transition-none">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{rightLabel}</p>
        <div className="mt-1 text-xs text-foreground [overflow-wrap:anywhere]">{right}</div>
      </div>
    </div>
  )
}

/** 0–1 how hard it is to undo. Text still names the risk. */
export function IrreversibilityMeter({
  value,
  label,
  className,
}: {
  value: number
  label: string
  className?: string
}) {
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <div data-irreversibility={clamped.toFixed(2)} className={cn("space-y-1", className)}>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono tabular-nums text-foreground">{Math.round(clamped * 100)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped * 100)} aria-label={label}>
        <div
          className={cn(
            "h-full w-full origin-left rounded-full transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
            clamped < 0.34 && "bg-emerald-500",
            clamped >= 0.34 && clamped < 0.67 && "bg-amber-500",
            clamped >= 0.67 && "bg-red-500",
          )}
          style={{ transform: `scaleX(${clamped})` }}
        />
      </div>
    </div>
  )
}

/** Two-column “gets in / stays out” style board used by consequence-first components. */
export function ConsequenceBoard({
  leftTitle,
  rightTitle,
  left,
  right,
  className,
  "aria-label": ariaLabel,
}: {
  leftTitle: string
  rightTitle: string
  left: React.ReactNode
  right: React.ReactNode
  className?: string
  "aria-label"?: string
}) {
  return (
    <div role="group" aria-label={ariaLabel} data-consequence-board="" className={cn("grid gap-3 sm:grid-cols-2", className)}>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{leftTitle}</p>
        <div className="mt-1.5 space-y-2">{left}</div>
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{rightTitle}</p>
        <div className="mt-1.5 space-y-2">{right}</div>
      </div>
    </div>
  )
}
