"use client"

// Bollard UI — trip-date-chain · MIT licence · https://bollard-ui.vercel.app/components/trip-date-chain

import * as React from "react"
import { BedDouble, Check, Moon, Plane, Undo2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

import { applyFix, checkTrip, instantOf, parseDay, parseLocal, shiftDay, type StayFix, type TripLeg, type TripProblem, type TripStay } from "./chain"

export { applyFix, checkTrip, firstNightAfter, instantOf, lastNightBefore, parseLocal } from "./chain"
export type { ParsedTime, StayFix, TripLeg, TripProblem, TripStay } from "./chain"

/** Every visible string. Placeholders in braces are filled in; "one|other" picks by {count}. */
export const TRIP_DATE_CHAIN_MESSAGES = {
  nightsLabel: "Each column is a night",
  stays: "Stays",
  nights: "{count} night|{count} nights",
  arrivalNight: "{leg} lands at {time} on {date}, but {stay} only starts on {checkIn}, with check-in in the afternoon. Book from {night} to have a bed when you land.",
  noBedOnArrival: "Nothing is booked for when {leg} lands at {time} on {date}.",
  paidBeforeArrival: "{stay} starts on {checkIn}, but {leg} only lands on {date} at {time}: {nights} paid while you're travelling.",
  paidAfterDeparture: "{leg} leaves at {time} on {date}, so the night of {night} is paid but you'll leave for the airport that evening. Keep it only if you want the room until then.",
  paidInAir: "{stay} is booked for {nights} while you're in the air.",
  gap: "No bed for the night of {nights}.|No bed for {count} nights: {nights}.",
  double: "{a} and {b} are both booked for the night of {nights}: paid twice.|{a} and {b} are both booked for {count} nights ({nights}): paid twice.",
  legOrder: "{leg} lands before it takes off in real time. Check the times or time zones.",
  connection: "Only {gap} between {leg} landing and {next} taking off. Check you can make it.",
  connectionImpossible: "{next} takes off before {leg} lands. Check the times or time zones.",
  nightDeparture: "{leg} leaves at {time} on {date}. That's {weekday} night: be at the airport on {weekday} evening.",
  checkIn: "Check in {date}",
  checkOut: "Check out {date}",
  extend: "Extend {stay} to {date}",
  allGood: "One bed for every night from landing to take-off.",
  fixed: "{stay} now runs {from} to {to}.",
  undo: "Undo",
  noBed: "No bed",
  twice: "Paid twice",
  unused: "Paid, not used",
  radiusNoBed: "{count} night with no bed|{count} nights with no bed",
  radiusTwice: "{count} night paid twice|{count} nights paid twice",
  radiusUnused: "{count} night paid, not used|{count} nights paid, not used",
  radiusScope: "{legs} legs · {count} stay|{legs} legs · {count} stays",
  consequence: "{count} night on this trip is wrong: you land without a bed or pay for a room you won't sleep in.|{count} nights on this trip are wrong: you land without a bed or pay for rooms you won't sleep in.",
}

export type TripDateChainMessages = typeof TRIP_DATE_CHAIN_MESSAGES

const fill = (tpl: string, v: Record<string, string | number>) =>
  (tpl.includes("|") ? tpl.split("|")[Number(v.count) === 1 ? 0 : 1] : tpl).replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m))

const pillFixClass =
  "inline-flex h-7 max-w-full shrink-0 items-center rounded-full border border-border/80 bg-background px-2.5 text-left text-xs font-medium text-foreground outline-none transition-[background-color,border-color,transform] duration-150 hover:border-foreground/35 hover:bg-accent active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-muted/35 motion-reduce:transition-none motion-reduce:transform-none"

const COL = 42
const keyOf = (p: TripProblem) => `${p.kind}-${"nights" in p ? p.nights[0] : "legId" in p ? p.legId : ""}`

function tzOffsetLabel(leg: TripLeg): string | null {
  if (!leg.departTz || !leg.arriveTz || leg.departTz === leg.arriveTz) return null
  const d = parseLocal(leg.depart)
  const a = parseLocal(leg.arrive)
  if (!d || !a) return null
  const dDay = parseDay(d.date)
  const aDay = parseDay(a.date)
  if (!dDay || !aDay) return null
  const dLocal = dDay.getTime() + (d.hour * 60 + d.minute) * 60000
  const aLocal = aDay.getTime() + (a.hour * 60 + a.minute) * 60000
  const di = instantOf(d, leg.departTz)
  const ai = instantOf(a, leg.arriveTz)
  if (di == null || ai == null) return null
  const diffMins = Math.round(((aLocal - ai) - (dLocal - di)) / 60000)
  if (diffMins === 0) return null
  const sign = diffMins > 0 ? "+" : "−"
  const abs = Math.abs(diffMins)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return `${sign}${h}h${m ? ` ${m}m` : ""}`
}

export interface TripDateChainProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Flights and trains, with local times as printed. */
  legs: TripLeg[]
  /** Controlled stays. */
  value?: TripStay[]
  /** Initial stays when uncontrolled. */
  defaultValue?: TripStay[]
  /** Called with the stays after a fix or undo. */
  onValueChange?: (stays: TripStay[]) => void
  /** Times before this hour belong to the previous night (landing 00:50 needs the room from the night before). Default 6. */
  earlyHours?: number
  /** With zones on both ends, a gap shorter than this between landing and the next take-off is flagged. Default 60. */
  minConnectionMinutes?: number
  /** 12- or 24-hour clock follows the locale. */
  locale?: string
  /** Override any visible string. */
  messages?: Partial<TripDateChainMessages>
}

/**
 * Stops the hotel booked for the wrong night. Each stay is a bar on a night-by-night strip under the flights,
 * so landing at 00:50 with the room from that date, nights paid before a +1 arrival, gap nights, double-booked
 * nights and a room kept past a 00:35 departure show up as columns with no bed, two beds or a bed unused.
 * One tap slides the stay's bar to the right dates, with Undo, and a small-hours departure is read back as
 * the evening before ("be at the airport on Saturday evening").
 */
export function TripDateChain({
  legs,
  value: valueProp,
  defaultValue = [],
  onValueChange,
  earlyHours = 6,
  minConnectionMinutes = 60,
  locale,
  messages,
  className,
  ...props
}: TripDateChainProps) {
  const t = { ...TRIP_DATE_CHAIN_MESSAGES, ...messages }
  const [inner, setInner] = React.useState<TripStay[]>(defaultValue)
  const stays = (valueProp ?? inner).slice(0, 50)
  const [undo, setUndo] = React.useState<TripStay[] | null>(null)
  const [hoveredNights, setHoveredNights] = React.useState<string[]>([])
  const [status, setStatus] = React.useState("")
  const rootRef = React.useRef<HTMLDivElement>(null)
  const stripRef = React.useRef<HTMLDivElement>(null)
  const problems = checkTrip(legs, stays, earlyHours, minConnectionMinutes)
  const safeLegs = (legs ?? []).filter((l) => parseLocal(l?.depart) && parseLocal(l?.arrive))

  const day = (key: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => {
    const d = parseDay(key)
    return d ? new Intl.DateTimeFormat(locale, o).format(d) : key
  }
  const time = (raw: string) => {
    const p = parseLocal(raw)
    return p ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(Date.UTC(2000, 0, 1, p.hour, p.minute)) : raw
  }
  const legOf = (id: string) => safeLegs.find((l) => l.id === id)
  const stayOf = (id?: string) => stays.find((s) => s.id === id)
  const nightList = (n: string[]) => (n.length > 2 ? `${day(n[0], { day: "numeric", month: "short" })}–${day(n.at(-1)!, { day: "numeric", month: "short" })}` : n.map((x) => day(x)).join(", "))

  const commit = (next: TripStay[]) => {
    if (valueProp === undefined) setInner(next)
    onValueChange?.(next)
  }
  const runFix = (f: StayFix) => {
    const next = applyFix(stays, f)
    setUndo(stays)
    setHoveredNights([])
    commit(next)
    const s = next.find((x) => x.id === f.stayId)
    if (s) setStatus(fill(t.fixed, { stay: s.name, from: day(s.checkIn), to: day(s.checkOut) }))
    const left = checkTrip(legs, next, earlyHours, minConnectionMinutes).find((p) => "fix" in p && p.fix)
    requestAnimationFrame(() => ((left && rootRef.current?.querySelector<HTMLElement>(`[data-fix="${keyOf(left)}"]`)) || rootRef.current?.querySelector<HTMLElement>("[data-undo]"))?.focus())
  }
  const fixLabel = (p: TripProblem, f: StayFix) => {
    const s = stayOf(f.stayId)
    if (p.kind === "gap" && f.checkOut) return fill(t.extend, { stay: s?.name ?? "", date: day(f.checkOut, { weekday: "short", day: "numeric" }) })
    return f.checkIn ? fill(t.checkIn, { date: day(f.checkIn, { weekday: "short", day: "numeric" }) }) : fill(t.checkOut, { date: day(f.checkOut!, { weekday: "short", day: "numeric" }) })
  }
  const text = (p: TripProblem) => {
    const leg = "legId" in p ? legOf(p.legId) : undefined
    const L = leg?.label ?? ""
    switch (p.kind) {
      case "arrivalNight": {
        const s = stayOf(p.stayId)
        return s ? fill(t.arrivalNight, { leg: L, time: time(leg!.arrive), date: day(leg!.arrive.slice(0, 10)), stay: s.name, checkIn: day(s.checkIn), night: day(p.nights[0]) }) : fill(t.noBedOnArrival, { leg: L, time: leg ? time(leg.arrive) : "", date: leg ? day(leg.arrive.slice(0, 10)) : "" })
      }
      case "paidBeforeArrival": {
        const s = stayOf(p.stayId)
        return fill(t.paidBeforeArrival, { stay: s?.name ?? "", checkIn: day(s?.checkIn ?? ""), leg: L, date: day(leg!.arrive.slice(0, 10)), time: time(leg!.arrive), nights: fill(t.nights, { count: p.nights.length }) })
      }
      case "paidAfterDeparture":
        return fill(t.paidAfterDeparture, { leg: L, time: time(leg!.depart), date: day(leg!.depart.slice(0, 10)), night: nightList(p.nights) })
      case "paidInAir":
        return fill(t.paidInAir, { stay: stayOf(p.stayId)?.name ?? "", nights: nightList(p.nights) })
      case "gap":
        return fill(t.gap, { count: p.nights.length, nights: nightList(p.nights) })
      case "double":
        return fill(t.double, { count: p.nights.length, a: stayOf(p.stayIds[0])?.name ?? "", b: stayOf(p.stayIds[1])?.name ?? "", nights: nightList(p.nights) })
      case "legOrder":
        return fill(t.legOrder, { leg: L })
      case "connection": {
        const next = legOf(p.nextId)?.label ?? ""
        return p.minutes <= 0 ? fill(t.connectionImpossible, { leg: L, next }) : fill(t.connection, { leg: L, next, gap: `${Math.floor(p.minutes / 60) ? `${Math.floor(p.minutes / 60)}h ` : ""}${p.minutes % 60}m` })
      }
      case "nightDeparture":
        return fill(t.nightDeparture, { leg: L, time: time(leg!.depart), date: day(leg!.depart.slice(0, 10)), weekday: day(p.evening, { weekday: "long" }) })
    }
  }

  // Columns are nights (noon to noon), so a 00:35 take-off sits inside the evening before.
  const keys = [
    ...stays.flatMap((s) => [s.checkIn, shiftDay(s.checkOut, -1)]),
    ...safeLegs.flatMap((l) => [l.depart, l.arrive].map((raw) => shiftDay(raw.slice(0, 10), parseLocal(raw)!.hour < 12 ? -1 : 0))),
  ].filter((k) => parseDay(k)).sort()
  const start = keys[0]
  const count = start ? Math.min(45, Math.max(1, Math.round((parseDay(keys.at(-1)!)!.getTime() - parseDay(start)!.getTime()) / 864e5) + 1)) : 0
  const cols = Array.from({ length: count }, (_, i) => shiftDay(start, i))
  const xOf = (raw: string) => {
    const p = parseLocal(raw)
    if (!p || !start) return 0
    return Math.round((parseDay(p.date)!.getTime() - parseDay(start)!.getTime()) / 864e5) + (p.hour + p.minute / 60 - 12) / 24
  }
  const pct = (x: number) => `${(Math.min(count, Math.max(0, x)) / Math.max(1, count)) * 100}%`
  const state = new Map<string, "gap" | "double" | "unused">()
  problems.forEach((p) => {
    const kind = p.kind === "gap" || p.kind === "arrivalNight" ? "gap" : p.kind === "double" ? "double" : p.kind.startsWith("paid") ? "unused" : null
    if (kind && "nights" in p) p.nights.forEach((n) => state.set(n, kind))
  })
  const warnings = problems.filter((p) => p.kind !== "nightDeparture")
  const nightNotes = problems.filter((p) => p.kind === "nightDeparture")
  const tally = { gap: 0, double: 0, unused: 0 }
  state.forEach((v) => tally[v]++)
  const hardCount = tally.gap + tally.double
  const uiState = mapFieldState({
    failed: hardCount > 0,
    warning: hardCount === 0 && tally.unused > 0,
    passed: warnings.length === 0 && stays.length > 0,
  })

  // Keep the first problem night in view on narrow screens.
  const firstBad = cols.findIndex((c) => state.has(c))
  React.useEffect(() => {
    const el = stripRef.current
    if (!el || firstBad < 0 || el.scrollWidth <= el.clientWidth) return
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    el.scrollTo({ left: Math.max(0, firstBad * COL - COL), behavior: reduce ? "auto" : "smooth" })
  }, [firstBad])

  return (
    <div
      ref={rootRef}
      data-slot="trip-date-chain"
      data-ui-state={uiState}
      className={cn("w-full min-w-0 max-w-md overflow-hidden rounded-xl border border-border/80 bg-card/55 text-sm text-card-foreground", className)}
      {...props}
    >
      {/* Compact summary header */}
      <div data-slot="trip-date-chain-radius" className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <span className="text-xs font-medium tracking-tight text-foreground tabular-nums">
          {fill(t.radiusScope, { legs: safeLegs.length, count: stays.length })}
        </span>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium tabular-nums">
          {tally.gap > 0 && (
            <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-300">
              <span aria-hidden className="size-1.5 rounded-full bg-red-500" />
              {fill(t.radiusNoBed, { count: tally.gap })}
            </span>
          )}
          {tally.double > 0 && (
            <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-300">
              <span aria-hidden className="size-1.5 rounded-full bg-red-500" />
              {fill(t.radiusTwice, { count: tally.double })}
            </span>
          )}
          {tally.unused > 0 && (
            <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
              <span aria-hidden className="size-1.5 rounded-full bg-amber-500" />
              {fill(t.radiusUnused, { count: tally.unused })}
            </span>
          )}
          {warnings.length === 0 && stays.length > 0 && (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <Check aria-hidden className="size-3" />
              {t.allGood}
            </span>
          )}
        </div>
      </div>

      {/* Hairline Flight Arc Rail */}
      {count > 0 && (
        <div className="border-t border-border/60 px-3 py-3">
          <div ref={stripRef} aria-hidden className="-mx-1 overflow-x-auto px-1 pb-1">
            <div className="relative" style={{ minWidth: count * COL }}>
              {/* Subtle vertical night highlight columns */}
              <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                {cols.map((c) => {
                  const st = state.get(c)
                  const active = hoveredNights.includes(c)
                  return (
                    <div
                      key={c}
                      className={cn(
                        "rounded-md transition-colors duration-200 motion-reduce:transition-none",
                        active && (st === "unused" ? "bg-amber-500/12 ring-1 ring-inset ring-amber-500/45" : "bg-red-500/12 ring-1 ring-inset ring-red-500/45"),
                        !active && st === "gap" && "bg-red-500/[0.04]",
                        !active && st === "double" && "bg-red-500/[0.04]",
                        !active && st === "unused" && "bg-amber-500/[0.04]",
                      )}
                    />
                  )
                })}
              </div>

              {/* Day labels */}
              <div className="relative grid pb-1.5" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                {cols.map((c, i) => {
                  const st = state.get(c)
                  return (
                    <div key={c} className="text-center text-[10px] leading-tight">
                      <div className={cn(st === "gap" || st === "double" ? "text-red-700 dark:text-red-300" : st === "unused" ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>
                        {day(c, { weekday: "short" })}
                      </div>
                      <div className={cn("tabular-nums font-medium", i === 0 || c.endsWith("-01") ? "text-foreground" : st ? "text-foreground" : "text-muted-foreground/80")}>
                        {i === 0 || c.endsWith("-01") ? day(c, { day: "numeric", month: "short" }) : Number(c.slice(8))}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Flight arcs */}
              <div className="relative h-9">
                {safeLegs.map((l) => {
                  const a = xOf(l.depart)
                  const b = Math.max(xOf(l.arrive), a + 0.35)
                  const mins = legMinutes(l)
                  const tzDelta = tzOffsetLabel(l)
                  return (
                    <React.Fragment key={l.id}>
                      <div
                        title={`${l.label} · ${time(l.depart)}–${time(l.arrive)}`}
                        className="absolute top-0 flex items-center gap-1 whitespace-nowrap text-[10px] text-sky-700 tabular-nums dark:text-sky-300"
                        style={a > count - 2.6 ? { right: 0 } : { left: pct(a) }}
                      >
                        <Plane className="size-2.5 shrink-0" />
                        <span>{time(l.depart)}–{time(l.arrive)}</span>
                        {tzDelta && <span className="text-[9px] text-muted-foreground">{tzDelta}</span>}
                        {!tzDelta && mins != null && mins > 0 && (
                          <span className="text-[9px] text-muted-foreground">{Math.floor(mins / 60)}h{mins % 60 ? ` ${mins % 60}m` : ""}</span>
                        )}
                      </div>
                      {/* Hairline arc span */}
                      <div
                        style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` }}
                        className="absolute bottom-1.5 h-2 rounded-t-full border-x border-t border-sky-500/65 dark:border-sky-400/65"
                      />
                    </React.Fragment>
                  )
                })}
              </div>

              {/* Tonal stay bars */}
              <div className="relative space-y-1 py-1">
                {stays.map((s) => {
                  const a = Math.round(((parseDay(s.checkIn)?.getTime() ?? 0) - (parseDay(start)?.getTime() ?? 0)) / 864e5)
                  const b = Math.round(((parseDay(s.checkOut)?.getTime() ?? 0) - (parseDay(start)?.getTime() ?? 0)) / 864e5)
                  return (
                    <div key={s.id} className="relative h-6">
                      {b > a && (
                        <div
                          title={`${s.name}: ${day(s.checkIn)} → ${day(s.checkOut)}`}
                          style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)} - 2px)` }}
                          className="absolute inset-y-0 flex items-center gap-1 overflow-hidden rounded-md border border-foreground/15 bg-foreground/[0.08] px-1.5 text-[11px] font-medium text-foreground transition-[left,width,background-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] dark:border-foreground/20 dark:bg-foreground/[0.12] motion-reduce:transition-none"
                        >
                          <BedDouble className="size-3 shrink-0 opacity-70" />
                          <span className="truncate">{s.name}</span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Night fault indicator strip */}
              <div className="relative mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                {cols.map((c) => {
                  const st = state.get(c)
                  return (
                    <div
                      key={c}
                      className={cn(
                        "h-1.5 rounded-full transition-colors duration-200 motion-reduce:transition-none",
                        st === "gap" || st === "double"
                          ? "bg-red-500/85 dark:bg-red-400/85"
                          : st === "unused"
                            ? "bg-amber-500/85 dark:bg-amber-400/85"
                            : "bg-border/40",
                      )}
                    />
                  )
                })}
              </div>
            </div>
          </div>

          {/* Quiet inline legend */}
          <div aria-hidden className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span>{t.nightsLabel}</span>
            {[...state.values()].some((v) => v !== "unused") && (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-red-500" />
                {t.noBed} / {t.twice.toLowerCase()}
              </span>
            )}
            {[...state.values()].includes("unused") && (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-amber-500" />
                {t.unused}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Unified hairline stays ledger */}
      {stays.length > 0 && (
        <div className="border-t border-border/60">
          <ul className="divide-y divide-border/50">
            {stays.map((s) => {
              const n = Math.round(((parseDay(s.checkOut)?.getTime() ?? 0) - (parseDay(s.checkIn)?.getTime() ?? 0)) / 864e5)
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3.5 py-2 text-xs">
                  <span className="min-w-0 font-medium text-foreground">{s.name}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {day(s.checkIn)} → {day(s.checkOut)} <span className="whitespace-nowrap opacity-75">· {fill(t.nights, { count: Math.max(0, n) })}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {/* Calm dot-led fix ledger */}
      {(warnings.length > 0 || nightNotes.length > 0 || undo) && (
        <div className="divide-y divide-border/50 border-t border-border/60">
          {warnings.map((p) => {
            const k = keyOf(p)
            const nights = "nights" in p ? p.nights : []
            const hard = p.kind === "gap" || p.kind === "double" || p.kind === "arrivalNight" || p.kind === "legOrder" || (p.kind === "connection" && p.minutes <= 0)
            return (
              <div
                key={k}
                onMouseEnter={() => setHoveredNights(nights)}
                onMouseLeave={() => setHoveredNights([])}
                onFocus={() => setHoveredNights(nights)}
                onBlur={() => setHoveredNights([])}
                className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs transition-colors duration-150 hover:bg-muted/25 motion-reduce:transition-none"
              >
                <span className="flex min-w-0 flex-1 basis-48 items-start gap-2 leading-snug">
                  <span
                    aria-hidden
                    className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", hard ? "bg-red-500 dark:bg-red-400" : "bg-amber-500 dark:bg-amber-400")}
                  />
                  <span className="min-w-0 break-words text-foreground/90">{text(p)}</span>
                </span>
                {"fix" in p && p.fix && (
                  <button type="button" data-fix={k} onClick={() => runFix(p.fix!)} className={pillFixClass}>
                    {fixLabel(p, p.fix)}
                  </button>
                )}
              </div>
            )
          })}

          {(nightNotes.length > 0 || undo) && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/20 px-3.5 py-2 text-xs text-muted-foreground">
              <div className="min-w-0 flex-1 space-y-1">
                {nightNotes.map((p) => (
                  <div key={keyOf(p)} className="flex items-start gap-2">
                    <Moon aria-hidden className="mt-0.5 size-3.5 shrink-0 opacity-75" />
                    <span className="min-w-0 break-words">{text(p)}</span>
                  </div>
                ))}
              </div>
              {undo && (
                <button
                  type="button"
                  data-undo
                  onClick={() => {
                    commit(undo)
                    setUndo(null)
                    setHoveredNights([])
                    setStatus("")
                  }}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <Undo2 aria-hidden className="size-3" />
                  {t.undo}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <span role="status" className="sr-only">{status}</span>
    </div>
  )
}

/** Real duration of a leg in minutes when both zones are known, else null. Handy for "17h 35m" labels. */
export function legMinutes(leg: TripLeg): number | null {
  const d = parseLocal(leg.depart)
  const a = parseLocal(leg.arrive)
  if (!d || !a) return null
  const di = instantOf(d, leg.departTz)
  const ai = instantOf(a, leg.arriveTz)
  return di != null && ai != null ? Math.round((ai - di) / 60000) : null
}
