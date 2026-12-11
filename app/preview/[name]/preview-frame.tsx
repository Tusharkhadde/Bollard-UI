"use client"

import * as React from "react"

import { DemoPreview } from "@/components/site/demo-preview"

/** Renders one demo alone. Add ?theme=dark for dark mode. Used for visual checks. */
export function PreviewFrame({ name }: { name: string }) {
  React.useEffect(() => {
    const dark = new URLSearchParams(window.location.search).get("theme") === "dark"
    document.documentElement.classList.toggle("dark", dark)
  }, [])
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-8 text-foreground">
      <div data-preview={name} className="flex w-full max-w-xl justify-center rounded-2xl border bg-card p-8">
        <DemoPreview name={name} />
      </div>
    </main>
  )
}
