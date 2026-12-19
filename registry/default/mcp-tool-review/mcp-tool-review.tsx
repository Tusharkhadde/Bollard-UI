"use client"

// Bollard UI — mcp-tool-review · MIT licence · https://bollard-ui.vercel.app/components/mcp-tool-review

import * as React from "react"
import { ArrowRight, Check, ChevronDown, Fingerprint, Loader2, Power, ShieldAlert, ShieldCheck, TriangleAlert, Undo2, Wrench } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

import { markDanger, revealHidden, reviewTools, type DiffPart, type McpTool, type ToolChange, type ToolFinding, type ToolReview } from "./tool-diff"

export { markDanger, revealHidden, reviewTools, toolHash, wordDiff, type DiffPart, type FindingCode, type McpTool, type ParamChange, type ToolChange, type ToolFinding, type ToolReview } from "./tool-diff"

export const MCP_TOOL_REVIEW_MESSAGES = {
  changed: "{server} changed {count} tool since you approved it|{server} changed {count} tools since you approved them",
  unchanged: "{server} hasn't changed anything since you approved it.",
  poisoned: "{count} of them now gives the AI hidden orders.|{count} of them now give the AI hidden orders.",
  change: { added: "New", removed: "Removed", changed: "Changed", same: "Same" } satisfies Record<ToolChange, string>,
  risk: { danger: "Suspicious", warn: "Check", ok: "Looks fine" },
  params: "Parameters",
  noDescription: "(no description)",
  keep: "Keep approved version",
  disable: "Turn off",
  accept: "Accept change",
  acceptAnyway: "Accept anyway",
  confirm: "This change gives the AI hidden orders. Press again only if you trust {server} and wrote this yourself.",
  acknowledge: "OK",
  acceptSafe: "Accept {count} safe change|Accept {count} safe changes",
  resolved: { accept: "Accepted", keep: "Kept the approved version", disable: "Turned off" },
  undo: "Undo",
  failed: "That didn't save. Try again.",
  reach: "Every AI chat that uses {server} reads these descriptions",
  pinApproved: "Approved",
  pinNow: "Now",
}

type Messages = typeof MCP_TOOL_REVIEW_MESSAGES
export type ToolResolution = "accept" | "keep" | "disable"

export interface McpToolReviewProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Server name as the person knows it. */
  server: string
  /** Tool definitions as they were when the person approved the server (pinned). */
  approved: McpTool[] | null | undefined
  /** Tool definitions the server lists now. */
  current: McpTool[] | null | undefined
  /** Tools from the person's other servers, to catch shadowing and name clashes. */
  otherTools?: { server: string; name: string }[]
  /** Called per tool. May return a Promise; the card shows a pending state and can't fire twice. */
  onResolve?: (name: string, resolution: ToolResolution) => void | Promise<void>
  /** Override any visible string, including change, risk and resolved texts. */
  messages?: Partial<Omit<Messages, "change" | "risk" | "resolved">> & { change?: Partial<Messages["change"]>; risk?: Partial<Messages["risk"]>; resolved?: Partial<Messages["resolved"]> }
}

const fill = (t: string, v: Record<string, string | number>) =>
  (t.includes("|") ? t.split("|")[Number(v.count) === 1 ? 0 : 1] : t).replace(/\{(\w+)\}/g, (k, key: string) => String(v[key] ?? k))

const pillBtn =
  "inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium outline-none transition-[background-color,border-color,color,opacity,transform] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-55 motion-reduce:transition-none motion-reduce:transform-none"

const RANK = { danger: 0, warn: 1, ok: 2 }

const MCP_KEYFRAMES = `
@keyframes bollard-mcp-check { from { stroke-dashoffset: 20; } to { stroke-dashoffset: 0; } }
@keyframes bollard-mcp-shake { 0%, 100% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(-4px, 0, 0); } 55% { transform: translate3d(4px, 0, 0); } 80% { transform: translate3d(-2px, 0, 0); } }
@media (prefers-reduced-motion: no-preference) {
  [data-mcp-check] { stroke-dasharray: 20; animation: bollard-mcp-check 280ms cubic-bezier(.16,1,.3,1) both; }
  [data-mcp-shake][data-shake] { animation: bollard-mcp-shake 280ms ease-out both; }
}
`

const RISK_DOT = {
  danger: "bg-red-500 dark:bg-red-400",
  warn: "bg-amber-500 dark:bg-amber-400",
  ok: "bg-emerald-500 dark:bg-emerald-400",
} as const

const RISK_TEXT = {
  danger: "text-red-700 dark:text-red-300",
  warn: "text-amber-800 dark:text-amber-300",
  ok: "text-emerald-700 dark:text-emerald-400",
} as const

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Restarts the CSS shake even when it is already running. */
function shake(el: HTMLElement | null | undefined) {
  if (!el) return
  el.removeAttribute("data-shake")
  void el.offsetWidth
  el.setAttribute("data-shake", "")
}

/** Finds all case-insensitive match ranges of `needle` inside `text`. */
function findRanges(text: string, needle: string): [number, number][] {
  if (!needle) return []
  const ranges: [number, number][] = []
  const re = new RegExp(escapeRegex(needle), "ig")
  for (const m of text.matchAll(re)) ranges.push([m.index, m.index + m[0].length])
  return ranges
}

/** Splits `text` (which starts at `offset` in the parent string) by any overlapping highlight `ranges`. */
function renderHighlightedSlice(text: string, offset: number, ranges: [number, number][]): React.ReactNode {
  if (!ranges.length) return text
  const end = offset + text.length
  const hits: [number, number][] = []
  for (const [s, e] of ranges) {
    if (e <= offset || s >= end) continue
    hits.push([Math.max(0, s - offset), Math.min(text.length, e - offset)])
  }
  if (!hits.length) return text
  const out: React.ReactNode[] = []
  let at = 0
  hits.forEach(([s, e], idx) => {
    if (s > at) out.push(<React.Fragment key={`t-${idx}`}>{text.slice(at, s)}</React.Fragment>)
    out.push(
      <span
        key={`h-${idx}`}
        data-spotlight="hit"
        className="rounded-[2px] bg-red-500/35 font-semibold text-red-950 ring-1 ring-red-500/60 dark:bg-red-500/40 dark:text-red-50"
      >
        {text.slice(s, e)}
      </span>,
    )
    at = e
  })
  if (at < text.length) out.push(<React.Fragment key="tail">{text.slice(at)}</React.Fragment>)
  return out
}

function diffCharDelta(diff: DiffPart[]): number {
  let delta = 0
  for (const d of diff) {
    if (d.op === "add") delta += d.text.length
    else if (d.op === "del") delta -= d.text.length
  }
  return delta
}

function hasNeedle(diff: DiffPart[], needle: string): boolean {
  if (!needle) return false
  const low = needle.toLowerCase()
  return diff.some((d) => d.op !== "del" && revealHidden(d.text).toLowerCase().includes(low))
}

function ReceiptCheck({ muted }: { muted?: boolean }) {
  return (
    <svg
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden
      className={cn("size-3.5 shrink-0", muted ? "text-muted-foreground" : "text-emerald-600 dark:text-emerald-400")}
    >
      <path
        data-mcp-check
        d="M2.75 7.25 5.6 10.1 11.25 4.25"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function HashChip({
  hash,
  label,
  tone,
}: {
  hash?: string
  label: string
  tone?: "danger" | "muted"
}) {
  const [copied, setCopied] = React.useState(false)
  const timerRef = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useEffect(() => () => clearTimeout(timerRef.current), [])

  if (!hash) return <span className="font-mono text-[11px] text-muted-foreground/60">—</span>

  const copy = () => {
    try {
      void navigator.clipboard?.writeText(hash)
    } catch {
      // Clipboard may be unavailable outside secure contexts.
    }
    setCopied(true)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 1400)
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={`Copy ${label.toLowerCase()} hash ${hash}`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-[2px] focus-visible:ring-ring/50 motion-reduce:transition-none",
        tone === "danger" ? "text-red-700 dark:text-red-300" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {copied ? (
        <Check aria-hidden className="size-3 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Fingerprint aria-hidden className="size-3 opacity-75" />
      )}
      {copied ? "Copied" : hash}
    </button>
  )
}

type Spotlight = { tool: string; key: string; code: ToolFinding["code"]; excerpt?: string }

/**
 * Stops an MCP "rug pull": a server that changes its tools after you approved them, slipping in orders for
 * the AI (Invariant Labs' tool-poisoning attack, the WhatsApp MCP exfiltration). It diffs each tool against
 * the pinned definition word by word, marks the poisoned phrases inside the new text (<IMPORTANT>, ~/.ssh,
 * "do not tell the user", another server's send_email), flags new free-text parameters that could carry data
 * out, invisible characters and read-only labels that flipped, and lets the person keep the approved version,
 * turn the tool off, or accept the change, with a second press for anything suspicious.
 */
export function McpToolReview({ server, approved, current, otherTools, onResolve, messages, className, ...props }: McpToolReviewProps) {
  const m: Messages = {
    ...MCP_TOOL_REVIEW_MESSAGES,
    ...messages,
    change: { ...MCP_TOOL_REVIEW_MESSAGES.change, ...messages?.change },
    risk: { ...MCP_TOOL_REVIEW_MESSAGES.risk, ...messages?.risk },
    resolved: { ...MCP_TOOL_REVIEW_MESSAGES.resolved, ...messages?.resolved },
  }
  const reviews = React.useMemo(
    () => reviewTools(approved, current, { otherTools }).filter((r) => r.change !== "same").sort((a, b) => RANK[a.risk] - RANK[b.risk]),
    [approved, current, otherTools],
  )
  const others = React.useMemo(() => (otherTools ?? []).map((o) => o.name), [otherTools])
  const [open, setOpen] = React.useState<Record<string, boolean>>({})
  const [done, setDone] = React.useState<Record<string, ToolResolution>>({})
  const [viewMode, setViewMode] = React.useState<Record<string, "diff" | "before">>({})
  const [spotlight, setSpotlight] = React.useState<Spotlight | null>(null)
  const [pending, setPending] = React.useState<string | null>(null)
  const [armed, setArmed] = React.useState<string | null>(null)
  const [failed, setFailed] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState("")
  const rootRef = React.useRef<HTMLDivElement>(null)
  const id = React.useId()

  const poisoned = reviews.filter((r) => r.risk === "danger").length
  const unresolvedDanger = reviews.filter((r) => r.risk === "danger" && !done[r.name]).length
  const resolvedCount = reviews.filter((r) => !!done[r.name]).length
  const allResolved = reviews.length > 0 && resolvedCount === reviews.length
  const safe = reviews.filter((r) => r.risk === "ok" && r.change !== "removed" && !done[r.name])
  const isOpen = (r: ToolReview) => open[r.name] ?? r.risk === "danger"
  const progress = reviews.length > 0 ? resolvedCount / reviews.length : 1

  const uiState = mapFieldState({
    failed: poisoned > 0,
    warning: poisoned === 0 && reviews.length > 0,
    passed: reviews.length === 0,
  })

  const focusNext = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>("[data-open-card] [data-primary], [data-card-toggle]:not([data-done])")?.focus()),
    )

  const resolve = async (names: string[], how: ToolResolution, button?: HTMLElement | null) => {
    if (pending) return
    const one = names.length === 1 ? reviews.find((r) => r.name === names[0]) : undefined
    if (how === "accept" && one?.risk === "danger" && armed !== one.name) {
      setArmed(one.name)
      shake(button)
      return
    }
    setPending(names.join())
    setFailed(null)
    try {
      for (const n of names) await onResolve?.(n, how)
      setDone((d) => ({ ...d, ...Object.fromEntries(names.map((n) => [n, how])) }))
      setStatus(`${names.join(", ")}: ${m.resolved[how]}`)
      setArmed(null)
      setSpotlight((cur) => (cur && names.includes(cur.tool) ? null : cur))
      focusNext()
    } catch {
      setFailed(names.join())
    } finally {
      setPending(null)
    }
  }

  const counts = (["added", "changed", "removed"] as const)
    .map((c) => [c, reviews.filter((r) => r.change === c).length] as const)
    .filter(([, n]) => n > 0)

  const HeaderIcon = allResolved || reviews.length === 0 ? ShieldCheck : unresolvedDanger > 0 ? ShieldAlert : TriangleAlert

  return (
    <div
      ref={rootRef}
      data-slot="mcp-tool-review"
      data-ui-state={uiState}
      data-state={poisoned ? "suspicious" : reviews.length ? "changed" : "unchanged"}
      className={cn("w-full min-w-0 overflow-hidden rounded-xl border border-border/80 bg-card/55", className)}
      {...props}
    >
      <style href="bollard-mcp-tool-review" precedence="default">{MCP_KEYFRAMES}</style>

      {/* Editorial header + live triage progress hairline */}
      <div className="relative px-3.5 pt-3 pb-3">
        <div className="flex items-start gap-2.5">
          <HeaderIcon
            aria-hidden
            className={cn(
              "mt-0.5 size-4 shrink-0 transition-colors duration-200",
              allResolved || reviews.length === 0
                ? "text-emerald-600 dark:text-emerald-400"
                : unresolvedDanger > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-amber-600 dark:text-amber-400",
            )}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-sm font-medium tracking-tight leading-snug text-foreground [overflow-wrap:anywhere]">
                {reviews.length ? fill(m.changed, { server, count: reviews.length }) : fill(m.unchanged, { server })}
              </p>
              {reviews.length > 0 && (
                <span
                  aria-label={`${resolvedCount} of ${reviews.length} reviewed`}
                  className={cn(
                    "mt-0.5 shrink-0 font-mono text-[11px] font-medium tabular-nums transition-colors duration-200",
                    allResolved ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
                  )}
                >
                  {resolvedCount} / {reviews.length}
                </span>
              )}
            </div>
            {poisoned > 0 && (
              <p
                className={cn(
                  "mt-0.5 text-xs transition-colors duration-200",
                  allResolved ? "text-muted-foreground" : "font-medium text-red-700 dark:text-red-300",
                )}
              >
                {fill(m.poisoned, { count: poisoned })}
              </p>
            )}
            {reviews.length > 0 && (
              <>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {fill(m.reach, { server })}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-muted-foreground tabular-nums">
                    {counts.map(([c, n], i) => (
                      <React.Fragment key={c}>
                        {i > 0 && <span aria-hidden className="text-border">·</span>}
                        <span>{m.change[c]} {n}</span>
                      </React.Fragment>
                    ))}
                  </div>
                  {safe.length > 1 && (
                    <button
                      type="button"
                      disabled={!!pending}
                      onClick={() => resolve(safe.map((r) => r.name), "accept")}
                      className={cn(
                        pillBtn,
                        "h-6.5 border border-border/80 bg-background px-2.5 text-[11px] text-foreground hover:bg-accent dark:bg-muted/40",
                      )}
                    >
                      <Check aria-hidden className="size-3 text-emerald-600 dark:text-emerald-400" />
                      {fill(m.acceptSafe, { count: safe.length })}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        {reviews.length > 0 && (
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-border/50">
            <div
              style={{ transform: `scaleX(${progress})` }}
              className={cn(
                "h-full w-full origin-left transition-[transform,background-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
                allResolved
                  ? "bg-emerald-500 dark:bg-emerald-400"
                  : unresolvedDanger > 0
                    ? "bg-red-500/80 dark:bg-red-400/80"
                    : "bg-amber-500/80 dark:bg-amber-400/80",
              )}
            />
          </div>
        )}
      </div>

      {/* Unified hairline review queue */}
      {reviews.length > 0 && (
        <ul className="divide-y divide-border/60 border-t border-border/60">
          {reviews.map((r) => {
            const resolved = done[r.name]
            const expanded = !resolved && isOpen(r)
            const body = `${id}-${r.name}`
            const mode = viewMode[r.name] ?? "diff"
            const delta = diffCharDelta(r.diff)
            const activeSpot = spotlight?.tool === r.name ? spotlight : null
            const spotNeedle = activeSpot?.excerpt ? revealHidden(activeSpot.excerpt) : ""
            const spotMatchesDiff = !!(
              activeSpot &&
              ((spotNeedle && hasNeedle(r.diff, spotNeedle)) || activeSpot.code === "grew" || activeSpot.code === "hidden-chars")
            )
            const beforeText = r.diff
              .filter((d) => d.op !== "add")
              .map((d) => revealHidden(d.text))
              .join("")

            return (
              <li
                key={r.name}
                data-open-card={expanded || undefined}
                className={cn(
                  "min-w-0 transition-colors duration-200 motion-reduce:transition-none",
                  !resolved && r.risk === "danger" && "border-l-2 border-l-red-500/75 dark:border-l-red-400/75",
                  resolved && "bg-muted/15",
                )}
              >
                <h3 className="flex min-w-0 items-center">
                  <button
                    type="button"
                    data-card-toggle
                    data-done={resolved || undefined}
                    aria-expanded={expanded}
                    aria-controls={body}
                    disabled={!!resolved}
                    onClick={() => setOpen((o) => ({ ...o, [r.name]: !isOpen(r) }))}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-2 px-3.5 py-2.5 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 disabled:cursor-default motion-reduce:transition-none",
                      !resolved && "hover:bg-muted/35",
                    )}
                  >
                    {resolved ? (
                      resolved === "disable" ? (
                        <Power aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                      ) : (
                        <ReceiptCheck />
                      )
                    ) : (
                      <Wrench aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span
                        className={cn(
                          "min-w-0 font-mono text-[13px] font-medium break-words",
                          resolved ? "text-muted-foreground" : "text-foreground",
                        )}
                      >
                        {r.name.split("_").map((part, i) => (
                          <React.Fragment key={i}>
                            {i > 0 && "_"}
                            {i > 0 && <wbr />}
                            {part}
                          </React.Fragment>
                        ))}
                      </span>
                      <span className="shrink-0 text-[11px] font-normal text-muted-foreground">
                        {m.change[r.change]}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] font-medium">
                      {resolved ? (
                        <span className="text-muted-foreground">{m.resolved[resolved]}</span>
                      ) : (
                        <span className={cn("inline-flex items-center gap-1.5", RISK_TEXT[r.risk])}>
                          <span aria-hidden className={cn("size-1.5 rounded-full", RISK_DOT[r.risk])} />
                          {m.risk[r.risk]}
                        </span>
                      )}
                    </span>
                    {!resolved && (
                      <ChevronDown
                        aria-hidden
                        className={cn(
                          "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
                          expanded && "rotate-180",
                        )}
                      />
                    )}
                  </button>
                  {resolved && (
                    <button
                      type="button"
                      onClick={() => {
                        setDone(({ [r.name]: _, ...rest }) => rest)
                        setOpen((o) => ({ ...o, [r.name]: true }))
                      }}
                      className={cn(pillBtn, "mr-2 h-6 px-2 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground")}
                    >
                      <Undo2 aria-hidden className="size-3" />
                      {m.undo}
                    </button>
                  )}
                </h3>

                {/* Smooth CSS grid-row accordion */}
                <div
                  id={body}
                  aria-hidden={!expanded || undefined}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-[240ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
                    expanded ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="grid gap-3 px-3.5 pt-0.5 pb-3.5">
                      {/* Calm single-dot findings (hover/focus/tap spotlights matching diff or parameter) */}
                      {r.findings.length > 0 && (
                        <ul className="grid gap-1">
                          {r.findings.map((f) => {
                            const fKey = `${f.code}:${f.message}`
                            const active = activeSpot?.key === fKey
                            const showInlineExcerpt =
                              f.excerpt &&
                              f.code !== "shadowing" &&
                              f.code !== "exfil-param" &&
                              !hasNeedle(r.diff, revealHidden(f.excerpt))

                            return (
                              <li key={fKey} className="min-w-0">
                                <button
                                  type="button"
                                  aria-pressed={active}
                                  onMouseEnter={() => setSpotlight({ tool: r.name, key: fKey, code: f.code, excerpt: f.excerpt })}
                                  onMouseLeave={() => setSpotlight((cur) => (cur?.key === fKey ? null : cur))}
                                  onFocus={() => setSpotlight({ tool: r.name, key: fKey, code: f.code, excerpt: f.excerpt })}
                                  onBlur={() => setSpotlight((cur) => (cur?.key === fKey ? null : cur))}
                                  onClick={() =>
                                    setSpotlight((cur) =>
                                      cur?.key === fKey ? null : { tool: r.name, key: fKey, code: f.code, excerpt: f.excerpt },
                                    )
                                  }
                                  className={cn(
                                    "flex w-full min-w-0 items-start gap-2 rounded-md px-1.5 py-1 text-left text-xs leading-snug outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:transition-none",
                                    active
                                      ? f.level === "danger"
                                        ? "bg-red-500/10 text-red-900 dark:text-red-100"
                                        : "bg-amber-500/10 text-amber-950 dark:text-amber-100"
                                      : f.level === "danger"
                                        ? "text-foreground/90 hover:bg-red-500/[0.06]"
                                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                                  )}
                                >
                                  <span
                                    aria-hidden
                                    className={cn(
                                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                                      f.level === "danger" ? "bg-red-500 dark:bg-red-400" : "bg-amber-500 dark:bg-amber-400",
                                    )}
                                  />
                                  <span className="min-w-0 [overflow-wrap:anywhere]">
                                    {f.message}
                                    {showInlineExcerpt && (
                                      <code className="ml-1.5 rounded bg-red-500/10 px-1 py-0.5 font-mono text-[11px] text-red-800 dark:text-red-200">
                                        {revealHidden(f.excerpt!)}
                                      </code>
                                    )}
                                  </span>
                                </button>
                              </li>
                            )
                          })}
                        </ul>
                      )}

                      {/* Editorial left-rail diff gutter + compact Diff / Before toggle */}
                      <div className="grid gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="flex items-center gap-1.5 text-muted-foreground tabular-nums">
                            <span>Description</span>
                            {delta !== 0 && (
                              <span
                                className={cn(
                                  "font-mono",
                                  delta > 0 && r.risk === "danger"
                                    ? "text-red-700 dark:text-red-300"
                                    : delta > 0
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : "text-muted-foreground",
                                )}
                              >
                                {delta > 0 ? `+${delta}` : delta} chars
                              </span>
                            )}
                          </span>
                          <div
                            role="group"
                            aria-label="Description view"
                            className="inline-flex rounded-full border border-border/70 bg-muted/40 p-0.5"
                          >
                            {(["diff", "before"] as const).map((tab) => (
                              <button
                                key={tab}
                                type="button"
                                aria-pressed={mode === tab}
                                onClick={() => setViewMode((v) => ({ ...v, [r.name]: tab }))}
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[11px] font-medium capitalize outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:transition-none",
                                  mode === tab
                                    ? "bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
                                    : "text-muted-foreground hover:text-foreground",
                                )}
                              >
                                {tab === "diff" ? "Diff" : "Before"}
                              </button>
                            ))}
                          </div>
                        </div>

                        <p
                          tabIndex={expanded ? 0 : -1}
                          className={cn(
                            "max-h-48 overflow-auto border-l-2 py-1 pl-3 pr-1 text-xs leading-relaxed break-words outline-none transition-colors duration-150 [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:transition-none",
                            r.risk === "danger" && mode === "diff"
                              ? "border-l-red-500/55 bg-red-500/[0.03]"
                              : "border-l-border bg-muted/20",
                          )}
                        >
                          {mode === "before" ? (
                            beforeText ? (
                              <span className="text-muted-foreground">{beforeText}</span>
                            ) : (
                              <span className="italic text-muted-foreground/75">{m.noDescription}</span>
                            )
                          ) : (
                            <>
                              {r.diff.every((d) => !d.text) && <span className="text-muted-foreground">{m.noDescription}</span>}
                              {r.diff.map((d, i) => {
                                const revealed = revealHidden(d.text)
                                const dim = spotMatchesDiff && d.op !== "add"
                                if (d.op === "del") {
                                  return (
                                    <del
                                      key={i}
                                      className={cn(
                                        "bg-red-500/10 text-red-700 decoration-red-500/60 transition-opacity duration-150 dark:text-red-300",
                                        spotMatchesDiff && "opacity-40",
                                      )}
                                    >
                                      {revealed}
                                    </del>
                                  )
                                }
                                if (d.op === "add") {
                                  const isHiddenSpot = activeSpot?.code === "hidden-chars"
                                  const isGrewSpot = activeSpot?.code === "grew"
                                  const spotRanges = !spotMatchesDiff
                                    ? []
                                    : isHiddenSpot
                                      ? findRanges(revealed, "⟨U+")
                                      : spotNeedle && !isGrewSpot
                                        ? findRanges(revealed, spotNeedle)
                                        : []
                                  const addMatches = !spotMatchesDiff || isGrewSpot || spotRanges.length > 0
                                  let segOffset = 0

                                  return (
                                    <ins
                                      key={i}
                                      className={cn(
                                        "bg-emerald-500/10 text-foreground no-underline transition-opacity duration-150",
                                        spotMatchesDiff && !addMatches && "opacity-45",
                                      )}
                                    >
                                      {markDanger(revealed, others).map((s, j) => {
                                        const start = segOffset
                                        segOffset += s.text.length
                                        const content = renderHighlightedSlice(s.text, start, spotRanges)
                                        return s.danger ? (
                                          <mark
                                            key={j}
                                            className="rounded-[3px] bg-red-500/20 font-medium text-red-800 underline decoration-red-500/50 decoration-dotted underline-offset-2 dark:text-red-200"
                                          >
                                            {content}
                                          </mark>
                                        ) : (
                                          <React.Fragment key={j}>{content}</React.Fragment>
                                        )
                                      })}
                                    </ins>
                                  )
                                }
                                return (
                                  <span
                                    key={i}
                                    className={cn("transition-opacity duration-150", dim && "opacity-45")}
                                  >
                                    {revealed}
                                  </span>
                                )
                              })}
                            </>
                          )}
                        </p>
                      </div>

                      {/* Compact Parameters & inline click-to-copy Pin bridge */}
                      {(r.params.length > 0 || r.pinBefore || r.pinAfter) && (
                        <div className="grid gap-1.5 border-t border-border/50 pt-2.5 text-xs">
                          {r.params.length > 0 && (
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                              <span className="w-16 shrink-0 text-[11px] text-muted-foreground">{m.params}</span>
                              <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5 font-mono text-[11px]">
                                {r.params.map((p) => {
                                  const paramSpot =
                                    activeSpot &&
                                    ((activeSpot.code === "exfil-param" && activeSpot.excerpt === p.name) ||
                                      (spotNeedle && p.name.toLowerCase() === spotNeedle.toLowerCase()))
                                  return (
                                    <li
                                      key={p.name}
                                      className={cn(
                                        "break-words rounded px-1.5 py-0.5 transition-[background-color,box-shadow] duration-150",
                                        p.op === "add"
                                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                          : p.op === "del"
                                            ? "bg-red-500/10 text-red-700 line-through dark:text-red-400"
                                            : "bg-muted/60 text-foreground",
                                        paramSpot && "bg-red-500/15 text-red-800 ring-1 ring-red-500/50 dark:text-red-200",
                                      )}
                                    >
                                      {p.op === "add" ? "+ " : p.op === "del" ? "− " : "~ "}
                                      {p.name}
                                      {p.type && <span className="opacity-70">: {p.type}</span>}
                                      {p.description && <span className="font-sans text-muted-foreground"> — {p.description}</span>}
                                    </li>
                                  )
                                })}
                              </ul>
                            </div>
                          )}
                          {(r.pinBefore || r.pinAfter) && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="w-16 shrink-0 text-[11px] text-muted-foreground">Pin</span>
                              <div className="flex flex-wrap items-center gap-1">
                                <HashChip hash={r.pinBefore} label={m.pinApproved} />
                                <ArrowRight aria-hidden className="size-3 text-muted-foreground/60" />
                                <HashChip hash={r.pinAfter} label={m.pinNow} tone={r.risk === "danger" ? "danger" : "muted"} />
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Tactile rounded-full actions */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {r.change === "removed" ? (
                          <button
                            type="button"
                            data-primary
                            disabled={!!pending}
                            onClick={() => resolve([r.name], "accept")}
                            className={cn(pillBtn, "bg-foreground text-background hover:opacity-90")}
                          >
                            {m.acknowledge}
                          </button>
                        ) : (
                          <>
                            {r.change === "changed" && (
                              <button
                                type="button"
                                data-primary
                                disabled={!!pending}
                                onClick={() => resolve([r.name], "keep")}
                                className={cn(pillBtn, "bg-foreground text-background hover:opacity-90")}
                              >
                                {pending === r.name && <Loader2 aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />}
                                {m.keep}
                              </button>
                            )}
                            <button
                              type="button"
                              data-primary={r.change === "added" || undefined}
                              disabled={!!pending}
                              onClick={() => resolve([r.name], "disable")}
                              className={cn(pillBtn, "border border-border/80 bg-background text-foreground hover:bg-accent dark:bg-muted/30")}
                            >
                              <Power aria-hidden className="size-3" />
                              {m.disable}
                            </button>
                            <button
                              type="button"
                              data-mcp-shake=""
                              disabled={!!pending}
                              aria-describedby={armed === r.name ? `${body}-confirm` : undefined}
                              onClick={(e) => resolve([r.name], "accept", e.currentTarget)}
                              onAnimationEnd={(e) => e.currentTarget.removeAttribute("data-shake")}
                              className={cn(
                                pillBtn,
                                armed === r.name
                                  ? "bg-red-600 text-white hover:bg-red-600/90 dark:bg-red-500"
                                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
                              )}
                            >
                              {armed === r.name ? m.acceptAnyway : m.accept}
                            </button>
                          </>
                        )}
                      </div>

                      {armed === r.name && (
                        <p id={`${body}-confirm`} role="alert" className="border-l-2 border-l-red-500/75 pl-2.5 text-xs leading-snug text-red-700 dark:text-red-300">
                          {fill(m.confirm, { server })}
                        </p>
                      )}
                      {failed === r.name && (
                        <p role="alert" className="border-l-2 border-l-red-500/75 pl-2.5 text-xs leading-snug text-red-700 dark:text-red-300">
                          {m.failed}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <span role="status" className="sr-only">{status}</span>
    </div>
  )
}
