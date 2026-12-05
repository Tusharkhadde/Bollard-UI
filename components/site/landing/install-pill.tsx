"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"
import { AnimatePresence, m, useReducedMotion } from "motion/react"

import { track } from "@/lib/track"
import { cn } from "@/lib/utils"
import { installCommand } from "@/lib/install"

/** The short registry command for one item. Namespace setup lives in "How it works" and /docs. */
export const shortInstall = installCommand

/**
 * A compact, copyable install command. The whole pill is the button, so it is one
 * tab stop with one obvious action; the text shown is exactly what is copied.
 */
export function InstallPill({
  name,
  surface,
  className,
  size = "md",
  compactCommand = false,
  tabIndex,
}: {
  name: string
  surface: string
  className?: string
  size?: "sm" | "md"
  compactCommand?: boolean
  tabIndex?: number
}) {
  const reduce = useReducedMotion()
  const [state, setState] = React.useState<"idle" | "copied" | "failed">("idle")
  const command = shortInstall(name)

  React.useEffect(() => {
    if (state === "idle") return
    const timer = window.setTimeout(() => setState("idle"), 1800)
    return () => window.clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setState("copied")
      track("copy_install", { component: name, surface })
      if (surface === "showcase") track("showcase_copy", { component: name })
    } catch {
      setState("failed")
    }
  }

  return (
    <button
      type="button"
      tabIndex={tabIndex}
      onClick={copy}
      aria-label={`Copy install command: ${command}`}
      title={command}
      data-install-pill
      className={cn(
        "group/pill relative inline-flex max-w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-full border bg-background/80 font-mono text-muted-foreground shadow-xs backdrop-blur outline-none transition-[border-color,background-color,color,box-shadow] hover:border-amber-500/40 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-card/70 before:pointer-events-none before:absolute before:-inset-px before:rounded-full before:bg-[linear-gradient(110deg,transparent_35%,rgb(251_191_36/.55)_50%,transparent_65%)] before:bg-[length:220%_100%] before:opacity-0 before:content-[''] hover:before:animate-[beam_2.8s_ease-in-out_infinite] motion-reduce:hover:before:animate-none",
        size === "md" ? "h-10 gap-2 pr-1.5 pl-3.5 text-[12px] min-[400px]:gap-2.5 min-[400px]:pl-4 min-[400px]:text-[13px]" : "h-8 pr-1 pl-3 text-xs",
        className,
      )}
    >
      <span aria-hidden className="select-none text-brand">$</span>
      <span className={cn("min-w-0 flex-1 truncate", compactCommand ? "whitespace-nowrap text-[10px]" : "")}>
        {compactCommand ? <>add <span className="font-medium text-foreground">@bollard/{name}</span></> : <>npx shadcn@latest add <span className="font-medium text-foreground">@bollard/{name}</span></>}
      </span>
      <span
        aria-hidden
        className={cn(
          "grid flex-none place-items-center rounded-full border bg-surface text-muted-foreground transition-colors group-hover/pill:text-foreground",
          size === "md" ? "size-7" : "size-6",
          state === "copied" && "border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
<m.span
            key={state === "copied" ? "check" : "copy"}
            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.16 }}
            className="grid place-items-center"
          >
            {state === "copied" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
</m.span>
        </AnimatePresence>
      </span>
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? "Copied to clipboard" : state === "failed" ? "Copy failed. Select the command and copy it manually." : ""}
      </span>
      {state === "copied" && <span role="status" className="absolute -top-9 right-0 rounded-md border bg-card px-2.5 py-1 font-sans text-xs text-foreground shadow-sm">Copied</span>}
    </button>
  )
}
