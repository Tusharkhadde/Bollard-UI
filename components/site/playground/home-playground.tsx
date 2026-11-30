"use client"

import * as React from "react"
import { AgentActionApprove } from "@/registry/default/agent-action-approve/agent-action-approve"
import { AmountInput } from "@/registry/default/amount-input/amount-input"
import { EmailInput } from "@/registry/default/email-input/email-input"
import { SqlGuard } from "@/registry/default/sql-guard/sql-guard"
import { SecretPasteGuard } from "@/registry/default/secret-paste-guard/secret-paste-guard"
import { HazardGuardBar } from "@/components/hazard-guard-bar"
import { InstallPill } from "@/components/site/landing/install-pill"
import { track } from "@/lib/track"

const tabs = ["amount-input", "email-input", "sql-guard", "secret-paste-guard", "agent-action-approve"] as const
type Tab = (typeof tabs)[number]
const call = { tool: "Bash", intent: "deploy to prod", command: "deploy to prod", environment: "prod" as const }
const sqlBad = "DELETE FROM customers;"
const fakeKey = ["sk", "_live_", "51H8m4VxQ7nP2cL9dK5sR3wY"].join("")

export function HomePlayground() {
  const [tab, setTab] = React.useState<Tab>(tabs[0])
  const [amount, setAmount] = React.useState<number | null>(240000)
  const [email, setEmail] = React.useState("alex@gmial.con")
  const [sql, setSql] = React.useState(sqlBad)
  const [secret, setSecret] = React.useState("")
  const [caught, setCaught] = React.useState<string[]>([])
  const [message, setMessage] = React.useState("")
  const mark = (id: Tab, text: string) => {
    setMessage(text)
    setCaught((old) => old.includes(id) ? old : [...old, id])
    track("playground_break", { component: id })
  }
  const breakIt = () => {
    if (tab === "amount-input") setAmount(240000)
    if (tab === "email-input") setEmail("alex@gmial.con")
    if (tab === "sql-guard") setSql(sqlBad)
    if (tab === "secret-paste-guard") setSecret(fakeKey)
    if (tab === "agent-action-approve") mark(tab, "Production action held for review.")
  }
  return <div className="overflow-hidden rounded-2xl border bg-card">
    <div className="flex gap-1 overflow-x-auto border-b p-2" role="tablist" aria-label="Guard demos">{tabs.map((id) => <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => { setTab(id); track("playground_tab", { component: id }) }} className={`min-h-11 shrink-0 rounded-lg px-3 font-mono text-xs ${tab === id ? "bg-surface text-foreground" : "text-muted-foreground"}`}>{id}</button>)}</div>
    <div className="grid gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="font-mono text-xs text-muted-foreground">{caught.length} / 5 mistakes caught</span><div className="flex gap-2"><button type="button" onClick={breakIt} className="min-h-11 rounded-lg border px-3 text-sm">Make the mistake</button><InstallPill name={tab} surface="playground" /></div></div>
      <div className="min-h-64 rounded-xl border bg-surface p-4 sm:p-6">
        {tab === "amount-input" && <AmountInput label="Monthly rent" locale="en-IN" currency="INR" typical={24000} value={amount} onValueChange={(v) => { setAmount(v); if (v && v / 24000 >= 10) mark(tab, "Extra zero caught. Check the amount before paying.") }} />}
        {tab === "email-input" && <EmailInput label="Work email" value={email} onValueChange={(v) => { setEmail(v); if (v.includes("gmial") || v.includes(".con")) mark(tab, "Email typo caught. Check the address before continuing.") }} />}
        {tab === "sql-guard" && <SqlGuard label="Production query" env="production" value={sql} onValueChange={setSql} onRun={() => mark(tab, "Unsafe SQL action held for review.")} />}
        {tab === "secret-paste-guard" && <SecretPasteGuard value={secret} onValueChange={setSecret} onDetect={(matches) => { if (matches.length) mark(tab, "Secret detected. Redact it before sharing.") }}><label className="grid gap-2 text-sm">Paste a note<textarea value={secret} onChange={(e) => setSecret(e.target.value)} className="min-h-28 rounded-lg border bg-background p-3" /></label></SecretPasteGuard>}
        {tab === "agent-action-approve" && <AgentActionApprove call={call} onDecision={() => mark(tab, "Production action reviewed.")} />}
      </div>
      <HazardGuardBar caught={!!message} message={message} />
      <div className="flex flex-wrap gap-2" aria-label="Mistake shortcuts">{["amount-input", "email-input", "sql-guard", "secret-paste-guard", "agent-action-approve"].map((id) => <button key={id} type="button" className="min-h-11 rounded-full border px-3 text-xs" onClick={() => { setTab(id as Tab); setTimeout(() => { if (id === "amount-input") { setAmount(240000); mark("amount-input", "Extra zero caught.") } else if (id === "email-input") { setEmail("alex@gmial.con"); mark("email-input", "Email typo caught.") } else if (id === "sql-guard") { setSql(sqlBad); mark("sql-guard", "Unsafe SQL held for review.") } else if (id === "secret-paste-guard") { setSecret(fakeKey); mark("secret-paste-guard", "Secret detected.") } else mark("agent-action-approve", "Production action held for review.") }, 0) }}>{id}</button>)}</div>
    </div>
  </div>
}
