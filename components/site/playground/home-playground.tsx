"use client"

import * as React from "react"
import { AlertTriangle, Bot, KeyRound, Mail, TerminalSquare, Wallet } from "lucide-react"
import { AnimatePresence, m, useReducedMotion } from "motion/react"

import { HazardGuardBar } from "@/components/hazard-guard-bar"
import { InstallPill } from "@/components/site/landing/install-pill"
import { motionDurations, uiSpring } from "@/lib/motion"
import { track } from "@/lib/track"
import { cn } from "@/lib/utils"
import { AgentActionApprove } from "@/registry/default/agent-action-approve/agent-action-approve"
import { AmountInput } from "@/registry/default/amount-input/amount-input"
import { EmailInput } from "@/registry/default/email-input/email-input"
import { SecretPasteGuard } from "@/registry/default/secret-paste-guard/secret-paste-guard"
import { SqlGuard } from "@/registry/default/sql-guard/sql-guard"

const TABS = [
  {
    id: "amount-input",
    label: "Extra zero",
    chip: "Type ₹2,40,000",
    icon: Wallet,
    catchMessage: "Extra zero caught. Check the amount before paying.",
  },
  {
    id: "email-input",
    label: "Email typo",
    chip: "Type gmial.con",
    icon: Mail,
    catchMessage: "Email typo caught. Check the address before continuing.",
  },
  {
    id: "sql-guard",
    label: "Risky SQL",
    chip: "Run DELETE",
    icon: TerminalSquare,
    catchMessage: "Unsafe SQL action held for review.",
  },
  {
    id: "secret-paste-guard",
    label: "Leaked secret",
    chip: "Paste a live key",
    icon: KeyRound,
    catchMessage: "Secret detected. Redact it before sharing.",
  },
  {
    id: "agent-action-approve",
    label: "Agent to prod",
    chip: "Deploy to prod",
    icon: Bot,
    catchMessage: "Production action held for review.",
  },
] as const

type Tab = (typeof TABS)[number]["id"]

const call = { tool: "Bash", intent: "deploy to prod", command: "deploy to prod", environment: "prod" as const }
const sqlBad = "DELETE FROM customers;"
const fakeKey = ["sk", "_live_", "51H8m4VxQ7nP2cL9dK5sR3wY"].join("")

export function HomePlayground() {
  const reduce = useReducedMotion()
  const [tab, setTab] = React.useState<Tab>("amount-input")
  const [amount, setAmount] = React.useState<number | null>(240000)
  const [email, setEmail] = React.useState("alex@gmial.con")
  const [sql, setSql] = React.useState(sqlBad)
  const [secret, setSecret] = React.useState("")
  const [caught, setCaught] = React.useState<string[]>([])
  const [message, setMessage] = React.useState("Extra zero caught. Check the amount before paying.")
  const active = TABS.find((item) => item.id === tab) ?? TABS[0]

  const mark = React.useCallback((id: Tab, text: string) => {
    setMessage(text)
    setCaught((old) => (old.includes(id) ? old : [...old, id]))
    track("playground_break", { component: id })
  }, [])

  const selectTab = (id: Tab) => {
    setTab(id)
    track("playground_tab", { component: id })
  }

  const breakIt = () => {
    if (tab === "amount-input") {
      setAmount(240000)
      mark(tab, active.catchMessage)
    } else if (tab === "email-input") {
      setEmail("alex@gmial.con")
      mark(tab, active.catchMessage)
    } else if (tab === "sql-guard") {
      setSql(sqlBad)
      mark(tab, active.catchMessage)
    } else if (tab === "secret-paste-guard") {
      setSecret(fakeKey)
      mark(tab, active.catchMessage)
    } else {
      mark(tab, active.catchMessage)
    }
  }

  const fillMistake = (id: Tab) => {
    selectTab(id)
    const target = TABS.find((item) => item.id === id)!
    window.setTimeout(() => {
      if (id === "amount-input") setAmount(240000)
      if (id === "email-input") setEmail("alex@gmial.con")
      if (id === "sql-guard") setSql(sqlBad)
      if (id === "secret-paste-guard") setSecret(fakeKey)
      mark(id, target.catchMessage)
    }, 0)
  }

  return (
    <div className="overflow-hidden rounded-[1.25rem] border bg-card shadow-[0_30px_80px_-48px_rgb(0_0_0/0.55)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-surface/50 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg border bg-background text-amber-600 dark:text-amber-300">
            <AlertTriangle className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium tracking-tight">Break room</p>
            <p className="text-xs text-muted-foreground">Real components. Real catches.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <CatchMeter value={caught.length} total={TABS.length} reduce={!!reduce} />
          <InstallPill name={tab} surface="playground" size="sm" />
        </div>
      </div>

      <div className="grid lg:grid-cols-[13.5rem_minmax(0,1fr)]">
        <div
          role="tablist"
          aria-label="Guard demos"
          className="flex gap-1 overflow-x-auto border-b p-2 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0 lg:p-3"
        >
          {TABS.map((item) => {
            const selected = item.id === tab
            const Icon = item.icon
            const done = caught.includes(item.id)
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(item.id)}
                className={cn(
                  "relative flex min-h-11 min-w-[9.5rem] items-center gap-2 rounded-xl px-3 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:min-w-0",
                  selected ? "bg-background text-foreground shadow-xs ring-1 ring-border" : "text-muted-foreground hover:bg-background/70 hover:text-foreground",
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-xs font-medium">{item.label}</span>
                {done && <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />}
              </button>
            )
          })}
        </div>

        <div className="grid gap-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">{active.id}</p>
              <p className="mt-1 text-sm text-muted-foreground">Tap a mistake chip, or type it yourself.</p>
            </div>
            <button
              type="button"
              onClick={breakIt}
              className="inline-flex min-h-11 items-center rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 text-sm font-medium text-amber-950 outline-none transition-colors hover:bg-amber-500/15 focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:text-amber-100"
            >
              Make the mistake
            </button>
          </div>

          <div className="ink-amber bg-dots relative min-h-64 overflow-hidden rounded-xl border bg-surface p-4 sm:p-6">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={tab}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: motionDurations.standard, ease: [0.16, 1, 0.3, 1] }}
                className="mx-auto w-full max-w-md"
              >
                {tab === "amount-input" && (
                  <AmountInput
                    label="Monthly rent"
                    locale="en-IN"
                    currency="INR"
                    typical={24000}
                    value={amount}
                    onValueChange={(v) => {
                      setAmount(v)
                      if (v && v / 24000 >= 10) mark(tab, active.catchMessage)
                    }}
                    className="max-w-none rounded-xl border bg-card p-4 shadow-sm"
                  />
                )}
                {tab === "email-input" && (
                  <EmailInput
                    label="Work email"
                    value={email}
                    onValueChange={(v) => {
                      setEmail(v)
                      if (v.includes("gmial") || v.includes(".con")) mark(tab, active.catchMessage)
                    }}
                    className="max-w-none rounded-xl border bg-card p-4 shadow-sm"
                  />
                )}
                {tab === "sql-guard" && (
                  <div className="rounded-xl border bg-card p-4 shadow-sm">
                    <SqlGuard label="Production query" env="production" value={sql} onValueChange={setSql} onRun={() => mark(tab, active.catchMessage)} />
                  </div>
                )}
                {tab === "secret-paste-guard" && (
                  <div className="rounded-xl border bg-card p-4 shadow-sm">
                    <SecretPasteGuard
                      value={secret}
                      onValueChange={setSecret}
                      onDetect={(matches) => {
                        if (matches.length) mark(tab, active.catchMessage)
                      }}
                    >
                      <label className="grid gap-2 text-sm">
                        Paste a note
                        <textarea
                          value={secret}
                          onChange={(e) => setSecret(e.target.value)}
                          className="min-h-28 rounded-lg border bg-background p-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        />
                      </label>
                    </SecretPasteGuard>
                  </div>
                )}
                {tab === "agent-action-approve" && (
                  <AgentActionApprove call={call} onDecision={() => mark(tab, "Production action reviewed.")} className="bg-card shadow-sm" />
                )}
              </m.div>
            </AnimatePresence>
          </div>

          <HazardGuardBar caught={!!message} message={message} />

          <div className="flex flex-wrap gap-2" aria-label="Mistake shortcuts">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => fillMistake(item.id)}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-3 text-xs outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  caught.includes(item.id)
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                    : "bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {item.chip}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function CatchMeter({ value, total, reduce }: { value: number; total: number; reduce: boolean }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 font-mono text-xs" aria-live="polite">
      <m.span
        key={value}
        initial={reduce ? false : { scale: 0.85, opacity: 0.5 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={reduce ? { duration: motionDurations.fast } : uiSpring}
        className="font-semibold text-foreground"
      >
        {value}/{total}
      </m.span>
      <span className="text-muted-foreground">caught</span>
    </div>
  )
}
