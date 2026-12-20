"use client"

// Bollard UI — vendor-bank-change · MIT licence · https://bollard-ui.vercel.app/components/vendor-bank-change

import * as React from "react"
import { ArrowRight, Phone, ShieldAlert } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"
import { ConsequenceSentence } from "@/registry/default/field-hazard-status/field-hazard-status"

import { maskAccount, reviewBankChange, type BankAccount, type BankChangeReview } from "./review-change"

export { maskAccount, reviewBankChange, type BankAccount, type BankChangeInput, type BankChangeReview, type BankChangeRisk } from "./review-change"

export const VENDOR_BANK_MESSAGES = {
  title: "Vendor bank details changed",
  hold: "Future payments stay on hold until someone calls the number already on file.",
  same: "The remittance account matches the one on file.",
  onFile: "On file",
  requested: "Requested",
  callback: "Call the number on file",
  holdPay: "Hold payments",
  approve: "Approve after callback",
  held: "Payments held. Call the vendor on the number you already have.",
  approved: "Change approved after callback.",
}

type Messages = typeof VENDOR_BANK_MESSAGES
export type VendorBankDecision = "hold" | "approve"

export interface VendorBankChangeProps extends Omit<React.ComponentProps<"div">, "children"> {
  vendor: string
  previous: BankAccount
  next: BankAccount
  knownPhone?: string
  requestPhone?: string
  requestFrom?: string
  knownEmail?: string
  onDecision?: (decision: VendorBankDecision) => void | Promise<void>
  messages?: Partial<Messages>
}

function AccountCard({ label, account, changed }: { label: string; account: BankAccount; changed?: boolean }) {
  return (
    <div className={cn("rounded-lg border p-3", changed && "border-amber-500/45 bg-amber-500/8")}>
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{account.bank}</p>
      <p className="font-mono text-sm tracking-wide">{maskAccount(account.account)}</p>
      {account.code ? <p className="mt-1 font-mono text-xs text-muted-foreground">{account.code}</p> : null}
    </div>
  )
}

/** Holds a vendor remittance change until someone verifies it on a number already on file. */
export function VendorBankChange({
  vendor,
  previous,
  next,
  knownPhone,
  requestPhone,
  requestFrom,
  knownEmail,
  onDecision,
  messages,
  className,
  ...props
}: VendorBankChangeProps) {
  const copy = { ...VENDOR_BANK_MESSAGES, ...messages }
  const reduce = useReducedMotion()
  const review: BankChangeReview = React.useMemo(
    () => reviewBankChange({ vendor, previous, next, knownPhone, requestPhone, requestFrom, knownEmail }),
    [vendor, previous, next, knownPhone, requestPhone, requestFrom, knownEmail],
  )
  const [done, setDone] = React.useState<string | null>(null)

  const decide = async (decision: VendorBankDecision) => {
    await onDecision?.(decision)
    setDone(decision === "hold" ? copy.held : copy.approved)
  }

  return (
    <div data-slot="vendor-bank-change" data-risk={review.risk} className={cn("w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm", className)} {...props}>
      <motion.div
        aria-hidden
        initial={false}
        animate={{ scaleX: review.changed ? 1 : 0 }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 380, damping: 30 }}
        className="h-1.5 origin-left bg-[repeating-linear-gradient(135deg,#111_0_7px,#f59e0b_7px_14px)]"
      />
      <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">{vendor}</p>
            <h3 className="mt-1 text-sm font-semibold">{review.changed ? copy.title : copy.same}</h3>
          </div>
          <span className={cn("inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11px] font-medium", review.risk === "ok" ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100")}>
            {review.risk === "ok" ? "Unchanged" : "Hold payments"}
          </span>
        </div>
        <ConsequenceSentence>{review.changed ? copy.hold : copy.same}</ConsequenceSentence>
        <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
          <AccountCard label={copy.onFile} account={previous} />
          <motion.span
            aria-hidden
            animate={reduce || !review.changed ? undefined : { x: [0, 4, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            className="mx-auto text-muted-foreground"
          >
            <ArrowRight className="size-4" />
          </motion.span>
          <AccountCard label={copy.requested} account={next} changed={review.changed} />
        </div>
        {review.reasons.length ? (
          <ul className="grid gap-1 text-sm text-amber-900 dark:text-amber-200">
            {review.reasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {reason}
              </li>
            ))}
          </ul>
        ) : null}
        {knownPhone ? (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <Phone className="size-3.5 shrink-0" aria-hidden />
            <span>{copy.callback}:</span>
            <span className="font-mono">{knownPhone}</span>
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void decide("hold")} className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {copy.holdPay}
          </button>
          <button type="button" onClick={() => void decide("approve")} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {copy.approve}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{done ?? (review.changed ? copy.hold : copy.same)}</p>
        {done ? <p className="text-xs text-muted-foreground">{done}</p> : null}
      </div>
    </div>
  )
}
