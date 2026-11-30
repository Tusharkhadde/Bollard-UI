"use client"

import * as React from "react"
import Link from "next/link"
import { AgentActionApprove } from "@/registry/default/agent-action-approve/agent-action-approve"
import { HazardGuardBar } from "@/components/hazard-guard-bar"
import { InstallPill } from "./install-pill"
import { Section } from "./section-heading"

export function AgentSpotlight() {
  const [decision, setDecision] = React.useState("")
  const [undo, setUndo] = React.useState(false)
  return <Section id="agent-safety" labelledBy="agent-heading" className="overflow-hidden bg-neutral-950 text-white dark:bg-black">
    <div className="grid items-center gap-10 lg:grid-cols-2">
      <div><p className="font-mono text-xs uppercase tracking-[.18em] text-amber-300">Agent safety · human in the loop</p><h2 id="agent-heading" className="mt-4 max-w-xl text-3xl font-semibold tracking-tight sm:text-5xl">A tool call can wait for a person.</h2><p className="mt-4 max-w-lg text-base leading-relaxed text-white/70">The agent says “deploy the reviewed release.” The human sees the actual production command, risk, and undo path before choosing.</p><div className="mt-6 flex flex-wrap gap-3"><InstallPill name="agent-action-approve" surface="agent-spotlight" className="border-white/20 bg-white/10 text-white" /><Link href="/agent-safety" className="min-h-11 content-center text-sm text-amber-200 underline underline-offset-4">Explore agent safety</Link></div></div>
      <div className="rounded-2xl border border-white/15 bg-white/[.04] p-4 sm:p-6"><div className="mb-3 font-mono text-[11px] text-white/55">TOOL CALL · AWAITING HUMAN REVIEW</div><AgentActionApprove call={{ tool: "Bash", intent: "Deploy the reviewed release", command: "deploy to prod", cwd: "app" }} onDecision={(d) => { setDecision(d.type === "deny" ? "Denied. Production remains unchanged." : "Approved once. The agent may continue."); setUndo(d.type !== "deny") }} /><div className="mt-4"><HazardGuardBar caught={!decision || decision.startsWith("Denied")} message={decision || "Production deployment held until a person reviews it."} /></div>{undo && <button type="button" onClick={() => { setDecision("Approval undone. The agent must ask again."); setUndo(false) }} className="mt-3 min-h-11 rounded-lg border border-white/20 px-4 text-sm hover:bg-white/10">Undo approval</button>}</div>
    </div>
  </Section>
}
