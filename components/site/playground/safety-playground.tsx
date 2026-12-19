"use client"

import * as React from "react"
import { m, useReducedMotion } from "motion/react"

import { popSpring } from "@/lib/motion"
import { AmountInput } from "@/registry/default/amount-input/amount-input"
import { EmailInput } from "@/registry/default/email-input/email-input"
import { HomoglyphGuard } from "@/registry/default/homoglyph-guard/homoglyph-guard"
import { SafeSubmit } from "@/registry/default/safe-submit/safe-submit"
import { SecretPasteGuard } from "@/registry/default/secret-paste-guard/secret-paste-guard"
import { AccountDeletionReadback } from "@/registry/default/account-deletion-readback/account-deletion-readback"
import { StateLab } from "./state-lab"

const chaos =
  "bollard-press rounded-md border bg-background px-2.5 py-1.5 text-xs font-medium outline-none hover:border-border-strong hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"

const spotlight = (e: React.PointerEvent<HTMLElement>) => {
  if (e.pointerType !== "mouse") return
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`)
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`)
}

export function SafetyPlayground() {
  const reduce = useReducedMotion()
  const [caught, setCaught] = React.useState(0)
  const [amount, setAmount] = React.useState<number | null>(10000)
  const [email, setEmail] = React.useState("priya@example.com")
  const [secret, setSecret] = React.useState("")
  const [handle, setHandle] = React.useState("paypal-team")
  const record = () => setCaught((n) => n + 1)
  const addExtraZero = () => {
    setAmount(100000)
    record()
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="max-w-2xl">
        <p className="font-mono text-xs font-medium tracking-[0.14em] text-brand uppercase">Interactive playground</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Break this form.</h1>
        <p className="mt-3 text-muted-foreground">Use the chaos controls. Each routes a common mistake into the real Bollard component that catches it.</p>
        <output
          aria-live="polite"
          className="mt-5 inline-flex items-center gap-2 rounded-full border bg-surface px-3.5 py-1.5 text-sm font-medium shadow-[var(--shadow-xs)]"
        >
          <span className={caught > 0 ? "size-2 rounded-full bg-brand" : "size-2 rounded-full bg-muted-foreground/40"} aria-hidden />
          <m.span
            key={caught}
            initial={reduce ? false : { scale: 1.25, y: -2 }}
            animate={{ scale: 1, y: 0 }}
            transition={popSpring}
            className="inline-block tabular-nums"
          >
            {caught}
          </m.span>
          {" "}
          <span>mistakes caught</span>
        </output>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        <section
          onPointerMove={spotlight}
          className="bollard-spotlight bollard-border-glow rounded-xl border bg-card p-5 transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-[var(--shadow-md)]"
        >
          <div className="relative z-10 flex items-center justify-between gap-3">
            <h2 className="font-medium">Transfer Money</h2>
            <button
              type="button"
              onClick={addExtraZero}
              onKeyDown={(event) => {
                if (event.key === " " || event.key === "Spacebar") {
                  event.preventDefault()
                  addExtraZero()
                }
              }}
              className={chaos}
            >
              Add extra 0
            </button>
          </div>
          <form className="relative z-10 mt-5 grid gap-3" onSubmit={(event) => event.preventDefault()}>
            <AmountInput label="Amount (₹)" value={amount} onValueChange={(value) => setAmount(value)} typical={10000} />
            <SafeSubmit onSubmit={async () => { record(); await new Promise((resolve) => setTimeout(resolve, 250)) }} successLabel="One request sent">Submit 5 times fast</SafeSubmit>
          </form>
        </section>

        <section
          onPointerMove={spotlight}
          className="bollard-spotlight bollard-border-glow rounded-xl border bg-card p-5 transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-[var(--shadow-md)]"
        >
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-medium">Sign Up</h2>
            <div className="flex flex-wrap gap-1">
              <button type="button" onClick={() => { setEmail("priya@gmial.con"); record() }} className={chaos}>Type gmial.con</button>
              <button type="button" onClick={() => { setSecret("sk-demo-NOT-A-REAL-KEY-1234567890-abcdef"); record() }} className={chaos}>Paste an API key</button>
              <button type="button" onClick={() => { setHandle("pаypal-team"); record() }} className={chaos}>Cyrillic lookalike</button>
            </div>
          </div>
          <div className="relative z-10 mt-5 grid gap-4">
            <EmailInput label="Work email" value={email} onValueChange={setEmail} />
            <HomoglyphGuard label="Team handle" value={handle} onValueChange={setHandle} protectedNames={["paypal"]} />
            <SecretPasteGuard value={secret} onValueChange={setSecret} onDetect={(matches) => { if (matches.length) record() }}>
              <label className="grid gap-1.5 text-sm font-medium">
                Invite note
                <textarea
                  value={secret}
                  onChange={(event) => setSecret(event.target.value)}
                  className="min-h-20 rounded-md border bg-background p-2 text-sm font-normal outline-none transition-[border-color,box-shadow] duration-150 hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
              </label>
            </SecretPasteGuard>
          </div>
        </section>

        <section
          onPointerMove={spotlight}
          className="bollard-spotlight bollard-border-glow rounded-xl border bg-card p-5 transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-[var(--shadow-md)]"
        >
          <div className="relative z-10">
            <h2 className="font-medium">Delete Workspace</h2>
            <p className="mt-1 text-sm text-muted-foreground">The real deletion readback blocks removal until its confirmation is complete.</p>
            <div className="mt-4 scale-[.9] origin-top">
              <AccountDeletionReadback email="owner@example.test" confirmPhrase="DELETE" items={[{ label: "Projects", detail: "12" }]} teams={[{ id: "workspace", name: "Fictional workspace", members: 4, soleOwner: true }]} orphanTeams="delete" graceDays={30} onDelete={() => record()} />
            </div>
          </div>
        </section>
      </div>

      <StateLab />
    </div>
  )
}
