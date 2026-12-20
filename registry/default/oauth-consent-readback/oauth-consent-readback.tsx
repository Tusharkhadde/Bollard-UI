"use client"

// Bollard UI — oauth-consent-readback · MIT licence · https://bollard-ui.vercel.app/components/oauth-consent-readback

import * as React from "react"
import { ArrowUpRight, ShieldAlert } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"
import { ConsequenceSentence } from "@/registry/default/field-hazard-status/field-hazard-status"

import { reviewConsent, type ConsentRequest, type ConsentScope } from "./review-consent"

export { isLocalRedirect, redirectHost, reviewConsent, type ConsentRequest, type ConsentReview, type ConsentScope } from "./review-consent"

export const OAUTH_CONSENT_MESSAGES = {
  title: "Review what this app can do",
  account: "Signed in as",
  returns: "After Allow, the code goes to",
  local: "This returns to an app on this computer. Approve only if you just started that app.",
  expanded: "This asks for more access than you granted before.",
  client: "This is a different client from the one you approved earlier.",
  allow: "Allow selected",
  deny: "Deny",
  allowed: "Allowed the selected scopes.",
  denied: "Denied. Nothing was shared.",
}

type Messages = typeof OAUTH_CONSENT_MESSAGES

export interface OauthConsentReadbackProps extends Omit<React.ComponentProps<"div">, "children" | "onChange">, ConsentRequest {
  onAllow?: (scopes: string[]) => void | Promise<void>
  onDeny?: () => void | Promise<void>
  messages?: Partial<Messages>
}

/** Consent card that names the account, the app, every scope, and the redirect host. */
export function OauthConsentReadback({
  appName,
  account,
  redirectUri,
  scopes,
  previouslyGranted,
  clientId,
  previousClientId,
  onAllow,
  onDeny,
  messages,
  className,
  ...props
}: OauthConsentReadbackProps) {
  const copy = { ...OAUTH_CONSENT_MESSAGES, ...messages }
  const reduce = useReducedMotion()
  const review = React.useMemo(
    () => reviewConsent({ appName, account, redirectUri, scopes, previouslyGranted, clientId, previousClientId }),
    [appName, account, redirectUri, scopes, previouslyGranted, clientId, previousClientId],
  )
  const [picked, setPicked] = React.useState(() => new Set(scopes.filter((s) => s.required || s.risk !== "high").map((s) => s.id)))
  const [done, setDone] = React.useState<string | null>(null)
  const caught = review.expanded || review.clientChanged || review.risky.length > 0 || review.localRedirect

  const toggle = (scope: ConsentScope) => {
    if (scope.required) return
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(scope.id)) next.delete(scope.id)
      else next.add(scope.id)
      return next
    })
  }

  return (
    <div data-slot="oauth-consent-readback" className={cn("w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm", className)} {...props}>
      <motion.div
        aria-hidden
        initial={false}
        animate={{ scaleY: caught ? 1 : 0.2, opacity: caught ? 1 : 0.4 }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 400, damping: 28 }}
        className="h-1.5 origin-top bg-[repeating-linear-gradient(135deg,#111_0_7px,#f59e0b_7px_14px)]"
      />
      <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">{appName}</p>
            <h3 className="mt-1 text-sm font-semibold">{copy.title}</h3>
          </div>
          <span className={cn("inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11px] font-medium", caught ? "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100" : "border-border bg-muted/50 text-muted-foreground")}>
            {picked.size} of {scopes.length} scopes
          </span>
        </div>
        <p className="text-sm">
          {copy.account} <span className="font-medium">{account}</span>
        </p>
        <ConsequenceSentence>
          {copy.returns} <span className="font-mono text-foreground">{review.host}</span>
        </ConsequenceSentence>
        {review.localRedirect ? <p className="text-sm text-amber-800 dark:text-amber-300">{copy.local}</p> : null}
        {review.expanded ? <p className="text-sm text-amber-800 dark:text-amber-300">{copy.expanded}</p> : null}
        {review.clientChanged ? <p className="flex gap-2 text-sm text-amber-800 dark:text-amber-300"><ShieldAlert className="mt-0.5 size-3.5" aria-hidden />{copy.client}</p> : null}
        <ul className="grid gap-1.5">
          {scopes.map((scope, i) => {
            const on = picked.has(scope.id)
            return (
              <motion.li
                key={scope.id}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduce ? 0 : i * 0.04 }}
              >
                <label className={cn("flex cursor-pointer items-start gap-2 rounded-lg border p-2.5", on ? "bg-muted/40" : "opacity-70")}>
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={on}
                    disabled={scope.required}
                    onChange={() => toggle(scope)}
                  />
                  <span>
                    <span className="text-sm font-medium">{scope.label}</span>
                    {scope.required ? <span className="ml-2 text-[11px] text-muted-foreground">Required</span> : null}
                    {scope.description ? <span className="mt-0.5 block text-xs text-muted-foreground">{scope.description}</span> : null}
                  </span>
                </label>
              </motion.li>
            )
          })}
        </ul>
        <p className="flex min-w-0 items-start gap-1.5 break-all font-mono text-xs text-muted-foreground">
          <ArrowUpRight className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {redirectUri}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void onAllow?.([...picked])
              setDone(copy.allowed)
            }}
            className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {copy.allow}
          </button>
          <button
            type="button"
            onClick={() => {
              void onDeny?.()
              setDone(copy.denied)
            }}
            className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {copy.deny}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{done ?? copy.title}</p>
        {done ? <p className="text-xs text-muted-foreground">{done}</p> : null}
      </div>
    </div>
  )
}
