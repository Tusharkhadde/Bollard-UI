"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"

import { trackInstallCopy, type InstallClickEvent } from "@/lib/analytics"
import { cn } from "@/lib/utils"

/** A small copy-to-clipboard button that says "Copied" for a moment. Announces the result politely. */
export function CopyButton({
  value,
  label,
  children,
  className,
  onCopy,
  trackInstall,
}: {
  value: string
  label: string
  children?: React.ReactNode
  className?: string
  onCopy?: () => void
  /** Serializable install-copy context for server components; tracked as install_click. */
  trackInstall?: Omit<InstallClickEvent, "surface"> & { surface: string }
}) {
  const [state, setState] = React.useState<"idle" | "copied" | "failed">("idle")
  React.useEffect(() => {
    if (state === "idle") return
    const t = window.setTimeout(() => setState("idle"), 1600)
    return () => window.clearTimeout(t)
  }, [state])

  const copy = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setState("copied")
    } catch {
      setState("failed")
      return
    }
    onCopy?.()
    if (trackInstall) trackInstallCopy(trackInstall)
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      data-copy-state={state}
      className={cn(
        "bollard-press inline-flex items-center justify-center gap-1.5 rounded-md border bg-background text-xs font-medium text-muted-foreground outline-none hover:border-border-strong hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
        state === "copied" && "border-emerald-500/45 bg-emerald-500/10 text-emerald-700 hover:border-emerald-500/60 hover:bg-emerald-500/15 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200",
        state === "failed" && "border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200",
        className,
      )}
    >
      <span
        key={state}
        aria-hidden
        className={cn("inline-flex size-3.5 items-center justify-center", state === "copied" && "bollard-pop")}
      >
        {state === "copied" ? <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="size-3.5" />}
      </span>
      {children && <span className="transition-opacity duration-150">{state === "copied" ? "Copied" : state === "failed" ? "Press ⌘C" : children}</span>}
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : ""}
      </span>
    </button>
  )
}
