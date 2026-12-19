"use client"

import * as React from "react"
import { AnimatePresence, m, useReducedMotion } from "motion/react"

import { glideSpring, uiSpring } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { AmountInput } from "@/registry/default/amount-input/amount-input"
import { ChangeReadout } from "@/registry/default/change-readout/change-readout"
import { ChargeSummary } from "@/registry/default/charge-summary/charge-summary"
import { ChecksumInput } from "@/registry/default/checksum-input/checksum-input"
import { EmailInput } from "@/registry/default/email-input/email-input"
import { FieldHazardStatus, IrreversibilityMeter } from "@/registry/default/field-hazard-status/field-hazard-status"
import { SafeSubmit } from "@/registry/default/safe-submit/safe-submit"
import { UrlInput } from "@/registry/default/url-input/url-input"

export type VisualState = "default" | "hover" | "active" | "loading" | "error" | "disabled"

const STATES: { id: VisualState; label: string; hint: string }[] = [
  { id: "default", label: "Default", hint: "Resting instrument state before interaction." },
  { id: "hover", label: "Hover", hint: "Pointer proximity lifts border contrast and surface lighting." },
  { id: "active", label: "Active", hint: "Tactile focus ring and pressed detent feedback." },
  { id: "loading", label: "Loading", hint: "Pending check with GPU shimmer and spinner." },
  { id: "error", label: "Error", hint: "High-stakes mistake caught with correction rail and fix." },
  { id: "disabled", label: "Disabled", hint: "Non-interactive muted state preserving readable labels." },
]

function StateCard({
  title,
  category,
  state,
  children,
}: {
  title: string
  category: string
  state: VisualState
  children: React.ReactNode
}) {
  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`)
  }
  return (
    <div
      onPointerMove={handleMove}
      data-lab-card={state}
      className={cn(
        "bollard-spotlight bollard-border-glow flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-5 transition-[border-color,box-shadow,transform,opacity] duration-200 ease-[cubic-bezier(0.2,0.9,0.3,1)] motion-reduce:transition-none",
        state === "hover" && "border-foreground/30 shadow-[var(--shadow-md)] -translate-y-0.5",
        state === "active" && "border-ring ring-[3px] ring-ring/25 shadow-[var(--shadow-sm)]",
        state === "loading" && "border-border",
        state === "error" && "border-red-500/45 shadow-[0_8px_24px_-16px_rgb(239_68_68/0.35)]",
        state === "disabled" && "opacity-75",
      )}
    >
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-medium tracking-tight">{title}</h3>
          <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">{category}</p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide transition-colors duration-150",
            state === "error" && "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
            state === "loading" && "border-brand/40 bg-brand/10 text-brand",
            state === "active" && "border-ring/50 bg-ring/10 text-foreground",
            state === "hover" && "border-foreground/25 bg-accent text-foreground",
            state === "disabled" && "border-border bg-muted text-muted-foreground",
            state === "default" && "border-border bg-surface text-muted-foreground",
          )}
        >
          {state}
        </span>
      </div>
      <div className="relative z-10 pt-1">{children}</div>
    </div>
  )
}

function ShimmerLines() {
  return (
    <div aria-hidden className="mt-2 space-y-1.5">
      <div className="bollard-shimmer h-2.5 w-3/4 rounded bg-muted" />
      <div className="bollard-shimmer h-2.5 w-1/2 rounded bg-muted" />
    </div>
  )
}

/** Live interactive state matrix showing core Bollard components across all six UI states. */
export function StateLab() {
  const reduce = useReducedMotion()
  const [state, setState] = React.useState<VisualState>("error")
  const [amount, setAmount] = React.useState<number | null>(240000)
  const [email, setEmail] = React.useState("alex@gmial.con")
  const [url, setUrl] = React.useState("http://example.com?utm_source=email")
  const [iban, setIban] = React.useState("DE89370400440532013001")
  const disabled = state === "disabled"
  const activeMeta = STATES.find((s) => s.id === state)!

  const previewAmount = state === "error" ? 240000 : state === "disabled" ? 24000 : amount
  const previewEmail = state === "error" ? "alex@gmial.con" : state === "default" ? "alex@company.com" : email
  const previewUrl = state === "error" ? "http://paypal.com@evil.example" : state === "default" ? "https://bollard-ui.vercel.app" : url
  const previewIban = state === "error" ? "DE89370400440532013001" : state === "default" ? "DE89370400440532013000" : iban
  const meterVal = state === "error" ? 0.92 : state === "loading" ? 0.54 : state === "active" ? 0.42 : state === "disabled" ? 0.12 : 0.25

  return (
    <section aria-labelledby="state-lab-heading" className="mt-14 border-t pt-12">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <p className="font-mono text-xs font-medium tracking-[0.14em] text-brand uppercase">State lab</p>
          <h2 id="state-lab-heading" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Every interaction state, live.
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">{activeMeta.hint}</p>
        </div>

        <div
          role="tablist"
          aria-label="Component state"
          className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border bg-surface/70 p-1"
        >
          {STATES.map((item) => {
            const selected = state === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setState(item.id)}
                className={cn(
                  "bollard-press relative rounded-lg px-3 py-1.5 text-xs font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  selected ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {selected && (
                  <m.span
                    layoutId={reduce ? undefined : "state-lab-pill"}
                    transition={glideSpring}
                    aria-hidden
                    className="absolute inset-0 rounded-lg bg-background shadow-[var(--shadow-xs)] ring-1 ring-border/70"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={state}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={uiSpring}
          className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          <StateCard title="AmountInput" category="Checkout" state={state}>
            <AmountInput
              label="Monthly rent"
              value={previewAmount}
              onValueChange={setAmount}
              typical={24000}
              disabled={disabled}
            />
            {state === "loading" && <ShimmerLines />}
          </StateCard>

          <StateCard title="EmailInput" category="Sign-up" state={state}>
            <EmailInput
              label="Work email"
              value={previewEmail}
              onValueChange={setEmail}
              disabled={disabled}
            />
            {state === "loading" && <ShimmerLines />}
          </StateCard>

          <StateCard title="UrlInput" category="Forms" state={state}>
            <UrlInput
              label="Webhook destination"
              value={previewUrl}
              onValueChange={setUrl}
              disabled={disabled}
            />
            {state === "loading" && <ShimmerLines />}
          </StateCard>

          <StateCard title="ChecksumInput" category="Checkout" state={state}>
            <ChecksumInput
              kind="iban"
              label="IBAN"
              value={previewIban}
              onValueChange={setIban}
              disabled={disabled}
            />
            {state === "loading" && <ShimmerLines />}
          </StateCard>

          <StateCard title="FieldHazardStatus" category="Shared chrome" state={state}>
            <div className="space-y-3">
              <FieldHazardStatus
                state={
                  state === "error"
                    ? "failed"
                    : state === "loading"
                      ? "checking"
                      : state === "active"
                        ? "warning"
                        : state === "disabled"
                          ? "idle"
                          : "passed"
                }
                title={
                  state === "error"
                    ? "Production environment matched"
                    : state === "loading"
                      ? "Checking blast radius…"
                      : state === "active"
                        ? "Double-check recipient domain"
                        : state === "disabled"
                          ? "Checks paused"
                          : "Looks consistent with usual values"
                }
                detail={
                  state === "error"
                    ? "This action affects 1,420 live rows and cannot be undone."
                    : state === "loading"
                      ? "Comparing against the last saved record."
                      : "Icon, rail, and text convey state together."
                }
              />
              <IrreversibilityMeter value={meterVal} label="Irreversibility" />
            </div>
          </StateCard>

          <StateCard title="SafeSubmit & ChangeReadout" category="Actions" state={state}>
            <div className="space-y-4">
              <ChangeReadout
                from={state === "error" ? 24000 : 1200}
                to={state === "error" ? 240000 : 1500}
                currency="INR"
                goodDirection={state === "error" ? "down" : "up"}
              />
              <SafeSubmit
                disabled={disabled}
                onSubmit={async () => {
                  await new Promise((resolve) => setTimeout(resolve, 650))
                }}
                successLabel="Action confirmed"
              >
                {state === "loading" ? "Verifying…" : state === "error" ? "Review before sending" : "Confirm transfer"}
              </SafeSubmit>
            </div>
          </StateCard>

          <StateCard title="ChargeSummary" category="Checkout" state={state}>
            <ChargeSummary
              now="2026-12-19T00:00:00Z"
              lines={
                state === "error"
                  ? [
                      { label: "Team plan", amount: 2400 },
                      { label: "First-month promo", amount: -1400, recurring: false },
                    ]
                  : [{ label: "Team plan", amount: 2400 }]
              }
              taxes={[{ label: "GST", rate: 18 }]}
            />
          </StateCard>
        </m.div>
      </AnimatePresence>
    </section>
  )
}
