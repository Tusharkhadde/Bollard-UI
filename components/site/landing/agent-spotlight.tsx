"use client"

import * as React from "react"
import Link from "next/link"

import { HazardGuardBar } from "@/components/hazard-guard-bar"
import { AgentActionApprove } from "@/registry/default/agent-action-approve/agent-action-approve"

import { InstallPill } from "./install-pill"
import { Section } from "./section-heading"

export function AgentSpotlight() {
  const [decision, setDecision] = React.useState("")
  const [undo, setUndo] = React.useState(false)

  return (
    <Section id="agent-safety" labelledBy="agent-heading" className="relative overflow-hidden bg-neutral-950 text-white dark:bg-black">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(245_158_11/0.18),transparent_55%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] bg-size-[48px_48px] mask-[radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      </div>

      <div className="relative grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-amber-300 uppercase">Agent safety · human in the loop</p>
          <h2 id="agent-heading" className="mt-4 max-w-xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
            A tool call can wait for a person.
          </h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-white/70">
            The agent says “deploy the reviewed release.” The human sees the actual production command, risk, and undo path before choosing.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <InstallPill name="agent-action-approve" surface="agent-spotlight" className="border-white/20 bg-white/10 text-white" />
            <Link href="/agent-safety" className="inline-flex min-h-11 items-center text-sm text-amber-200 underline underline-offset-4">
              Explore agent safety
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 shadow-[0_40px_100px_-40px_rgb(0_0_0/0.9)] backdrop-blur-sm sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] tracking-wide text-white/55 uppercase">Tool call · awaiting human review</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
              <span aria-hidden className="size-1.5 rounded-full bg-amber-400" />
              held
            </span>
          </div>
          <AgentActionApprove
            call={{ tool: "Bash", intent: "Deploy the reviewed release", command: "deploy to prod", cwd: "app" }}
            onDecision={(d) => {
              setDecision(d.type === "deny" ? "Denied. Production remains unchanged." : "Approved once. The agent may continue.")
              setUndo(d.type !== "deny")
            }}
          />
          <div className="mt-4">
            <HazardGuardBar
              caught={!decision || decision.startsWith("Denied") || decision.startsWith("Approval")}
              message={decision || "Production deployment held until a person reviews it."}
            />
          </div>
          {undo && (
            <button
              type="button"
              onClick={() => {
                setDecision("Approval undone. The agent must ask again.")
                setUndo(false)
              }}
              className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm outline-none transition-colors hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-amber-300/40"
            >
              Undo approval
            </button>
          )}
        </div>
      </div>
    </Section>
  )
}
