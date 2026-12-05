"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import * as React from "react"
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react"
import { HazardGuardBar } from "@/components/hazard-guard-bar"
import { InstallPill } from "./install-pill"
import { Reveal } from "./reveal"
import { Section, SectionHeading } from "./section-heading"

const items = [
  ["type-to-confirm", "Type the exact target", "Destructive actions", "border-rose-400/40", "demo-project"],
  ["undo-toast", "Undo before it is final", "Recovery paths", "border-cyan-400/40", "Remove demo item"],
  ["duplicate-payment-guard", "Catch a repeated charge", "Payments", "border-amber-400/50", "Pay ₹24,000"],
  ["ifsc-input", "Check the bank code", "India", "border-emerald-400/40", "HDFCO012345"],
  ["aadhaar-input", "Keep identity input clear", "India", "border-violet-400/40", "0123"],
  ["ai-paste-guard", "Review pasted model output", "Agent safety", "border-blue-400/40", "Review prompt"],
  ["reply-all-guard", "Check the audience", "Messaging", "border-pink-400/40", "Reply all"],
  ["amount-input", "Read the amount back", "Payments", "border-orange-400/40", "₹2,40,000"],
  ["email-input", "Catch a domain typo", "Sign-up", "border-sky-400/40", "alex@gmial.con"],
  ["secret-paste-guard", "Keep secrets out of prompts", "Agent safety", "border-red-400/40", "Paste a token"],
  ["sql-guard", "Stop a risky query", "Dev tools", "border-lime-400/40", "Run query"],
  ["date-sanity-input", "Check the date", "Scheduling", "border-indigo-400/40", "Pick a date"],
  ["phone-input", "Check the phone number", "Sign-up", "border-teal-400/40", "+91 09876…"],
  ["upi-id-input", "Check the UPI handle", "India", "border-fuchsia-400/40", "name@okaxsi"],
  ["pincode-input", "Check the PIN code", "India", "border-yellow-400/40", "5600O1"],
  ["password-input", "Catch a pasted space", "Sign-in", "border-purple-400/40", " password "],
] as const

const LazyLiveDemo = dynamic(() => import("./showcase-live-demo").then((mod) => mod.ShowcaseLiveDemo), {
  ssr: false,
  loading: () => <div className="h-full w-full rounded-lg border bg-surface" aria-hidden="true" />,
})

const hoverAccents: Record<string, string> = Object.fromEntries(
  items.map(([name, , , tint]) => [name, tint.replace("/40", "/80").replace("/50", "/90")]),
)

export function ShowcaseRail() {
  const rail = React.useRef<HTMLDivElement>(null)
  const resumeTimer = React.useRef<number | undefined>(undefined)
  const [interactionPaused, setInteractionPaused] = React.useState(false)
  const [activeDemos, setActiveDemos] = React.useState<Set<string>>(() => new Set())
  const paused = interactionPaused || activeDemos.size > 0

  const pause = React.useCallback(() => {
    window.clearTimeout(resumeTimer.current)
    setInteractionPaused(true)
  }, [])
  const resumeLater = React.useCallback(() => {
    window.clearTimeout(resumeTimer.current)
    resumeTimer.current = window.setTimeout(() => setInteractionPaused(false), 2000)
  }, [])
  React.useEffect(() => () => window.clearTimeout(resumeTimer.current), [])

  const setDemoActive = React.useCallback((id: string, active: boolean) => {
    setActiveDemos((current) => {
      const next = new Set(current)
      if (active) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  const scroll = (direction: number) => rail.current?.scrollBy({
    left: direction * 320,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  })

  const cardSet = () => (
    <div className="showcase-set flex shrink-0 gap-3 pr-3">
      {items.map(([name, label, group, tint, preview]) => (
        <ShowcaseCard
          key={name}
          name={name}
          label={label}
          group={group}
          tint={tint}
          preview={preview}
          duplicate={false}
          onActivity={setDemoActive}
        />
      ))}
    </div>
  )

  return (
    <Section id="showcase" labelledBy="showcase-heading" className="bg-surface/30">
      <Reveal>
        <SectionHeading id="showcase-heading" eyebrow="The library" title="More guards that look this good.">
          Horizontally scrollable live components — each one is real, copyable, and screenshot-ready.
        </SectionHeading>
      </Reveal>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" aria-label="Previous showcase cards" onClick={() => scroll(-1)} className="grid size-11 place-items-center rounded-full border bg-card"><ChevronLeft /></button>
        <button type="button" aria-label="Next showcase cards" onClick={() => scroll(1)} className="grid size-11 place-items-center rounded-full border bg-card"><ChevronRight /></button>
      </div>
      <div
        ref={rail}
        className="showcase-scroll mt-3 overflow-x-auto overflow-y-hidden pb-2"
        aria-label="Guard component showcase"
        onPointerEnter={pause}
        onPointerLeave={resumeLater}
        onPointerDown={pause}
        onPointerUp={resumeLater}
        onTouchStart={pause}
        onTouchEnd={resumeLater}
        onFocusCapture={pause}
        onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) resumeLater() }}
      >
        <div className={`showcase-track flex w-max items-stretch ${paused ? "showcase-track--paused" : ""}`}>
          {cardSet()}
          <div aria-hidden="true" inert className="showcase-set flex shrink-0 gap-3 pr-3">{cardSetContents(true)}</div>
        </div>
      </div>
    </Section>
  )
}

function cardSetContents(duplicate: boolean) {
  return items.map(([name, label, group, tint, preview]) => (
    <ShowcaseCard key={name} name={name} label={label} group={group} tint={tint} preview={preview} duplicate={duplicate} onActivity={() => undefined} />
  ))
}

function ShowcaseCard({
  name, label, group, tint, preview, duplicate, onActivity,
}: {
  name: string
  label: string
  group: string
  tint: string
  preview: string
  duplicate: boolean
  onActivity: (name: string, active: boolean) => void
}) {
  const ref = React.useRef<HTMLElement>(null)
  const [near, setNear] = React.useState(false)
  const [caughtMessage, setCaughtMessage] = React.useState("")
  const markCaught = React.useCallback((message: string) => {
    setCaughtMessage(message)
    onActivity(name, true)
  }, [name, onActivity])

  React.useEffect(() => {
    if (duplicate) return
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true)
        observer.disconnect()
      }
    }, { root: null, rootMargin: "160px" })
    observer.observe(node)
    return () => observer.disconnect()
  }, [duplicate])

  const inertProps = duplicate ? { tabIndex: -1 as const } : {}
  return (
    <article
      ref={ref}
      data-component={name}
      aria-hidden={duplicate || undefined}
      onPointerEnter={(event) => { if (!duplicate && event.pointerType === "mouse") setNear(true) }}
      onFocusCapture={() => { if (!duplicate) onActivity(name, true) }}
      onBlurCapture={(event) => { if (!duplicate && !event.currentTarget.contains(event.relatedTarget as Node | null) && !caughtMessage) onActivity(name, false) }}
      className={`group flex h-[30rem] w-[min(82vw,18rem)] shrink-0 snap-start flex-col rounded-2xl border ${tint} ${hoverAccents[name] ?? ""} bg-card p-5 transition-[transform,border-color] duration-250 hover:-translate-y-1`}
    >
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{group}</p>
      <h3 className="mt-3 text-lg font-semibold">{label}</h3>
      <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Try it</p>
      <div className="mt-1 grid h-48 shrink-0 place-items-center">
        {!near || duplicate ? <Preview name={name} text={preview} /> : <LazyLiveDemo name={name} onCatch={markCaught} onActivity={(active) => onActivity(name, active)} />}
      </div>
      <div className="mt-2 h-12 shrink-0"><HazardGuardBar caught={!!caughtMessage} message={caughtMessage} /></div>
      <div className="mt-auto grid gap-1 pt-2">
        <Link {...inertProps} href={`/components/${name}`} className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap text-sm underline underline-offset-4">Explore component <ArrowUpRight className="size-3.5" /></Link>
        <InstallPill tabIndex={duplicate ? -1 : undefined} name={name} surface="showcase" size="sm" compactCommand className="w-full" />
      </div>
    </article>
  )
}

function Preview({ name, text }: { name: string; text: string }) {
  return <div className="grid w-full gap-3 rounded-lg border bg-background/70 p-3" aria-hidden="true">
    <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">{name}</span>
    <div className="flex h-9 items-center rounded-md border bg-card px-3 font-mono text-xs text-foreground/75">{text}</div>
    <span className="h-2 w-2/3 rounded-full bg-muted" />
  </div>
}
