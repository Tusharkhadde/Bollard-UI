"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

import { HeroDemo } from "./hero-demo"

/**
 * Reserves the hero card height on first paint, then hydrates the interactive
 * demo after paint via requestIdleCallback so LCP isn't blocked by the demos.
 */
export function HeroDemoSlot({ className }: { className?: string }) {
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    const mount = () => {
      if (!cancelled) setReady(true)
    }
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(mount, { timeout: 1800 })
      return () => {
        cancelled = true
        window.cancelIdleCallback(id)
      }
    }
    const timer = window.setTimeout(mount, 200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <div className={cn("min-h-[32.5rem]", className)} data-hero-demo-slot>
      {ready ? (
        <HeroDemo />
      ) : (
        <div
          aria-hidden
          className="rounded-[1.1rem] bg-gradient-to-b from-foreground/[0.07] to-foreground/[0.02] p-1.5 shadow-[0_40px_100px_-40px_rgb(0_0_0/0.35)] ring-1 ring-foreground/[0.06] dark:from-white/[0.09] dark:to-white/[0.02]"
        >
          <div className="h-[31.5rem] overflow-hidden rounded-xl border bg-background">
            <div className="flex h-10 items-center gap-3 border-b px-3">
              <div className="flex shrink-0 gap-1.5">
                <span className="size-2.5 rounded-full bg-foreground/15" />
                <span className="size-2.5 rounded-full bg-foreground/15" />
                <span className="size-2.5 rounded-full bg-foreground/15" />
              </div>
              <div className="mx-auto h-6 w-40 rounded-md bg-muted" />
            </div>
            <div className="ink-amber bg-dots grid h-[27rem] place-items-center bg-surface px-8">
              <div className="h-56 w-full max-w-[22.5rem] rounded-xl border bg-card/80 shadow-sm" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
