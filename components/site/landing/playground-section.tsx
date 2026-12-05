"use client"

import * as React from "react"

import { Deferred } from "./deferred"
import { Reveal } from "./reveal"
import { Section, SectionHeading } from "./section-heading"

const BreakIt = React.lazy(() =>
  import("@/components/site/playground/home-playground").then((mod) => ({ default: mod.HomePlayground })),
)

/** Same footprint as the loaded playground, so nothing below moves when it mounts. */
function Placeholder() {
  return (
    <div aria-hidden className="overflow-hidden rounded-[1.25rem] border bg-card">
      <div className="flex h-14 items-center justify-between border-b bg-surface/50 px-5">
        <div className="h-8 w-40 rounded-lg bg-muted" />
        <div className="h-8 w-28 rounded-full bg-muted" />
      </div>
      <div className="grid gap-3 p-4 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:p-0">
        <div className="flex gap-2 overflow-hidden lg:flex-col lg:border-r lg:p-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-11 min-w-[9.5rem] shrink-0 rounded-xl bg-surface lg:min-w-0" />
          ))}
        </div>
        <div className="grid gap-4 p-4 sm:p-6">
          <div className="h-10 w-48 rounded-lg bg-muted" />
          <div className="h-[16.5rem] rounded-xl border bg-surface sm:h-[15.5rem]" />
          <div className="h-11 rounded-md bg-muted/70" />
          <div className="flex gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-11 w-28 rounded-full border bg-background" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Section 3: "Try to break it", the interactive playground, loaded as it nears the viewport. */
export function PlaygroundSection() {
  return (
    <Section id="playground" labelledBy="playground-heading" className="bg-surface/40">
      <Reveal>
        <SectionHeading id="playground-heading" eyebrow="Playground" title="Try to break it.">
          Five real guards. Make the classic mistake on purpose — or tap a chip — and watch the hazard bar catch it before anything ships.
        </SectionHeading>
      </Reveal>
      <Deferred margin="500px 0px" className="mt-10" fallback={<Placeholder />}>
        <BreakIt />
      </Deferred>
    </Section>
  )
}
