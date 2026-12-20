"use client"

// Bollard UI — event-overlap · MIT licence · https://bollard-ui.vercel.app/components/event-overlap

import * as React from "react"
import { CalendarCheck2, Globe, Undo2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"
import { findConflicts, MIN, ms, nearestFreeSlot, wallTime, type ConflictKind, type DraftEvent, type CalendarEvent, type OverlapOptions } from "./overlap"

export { findConflicts, nearestFreeSlot, wallTime, type CalendarEvent, type Conflict, type ConflictKind, type DraftEvent, type OverlapOptions } from "./overlap"

const clock = (ts: number, timeZone: string | undefined, locale: string, hour12: boolean) =>
  new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12, timeZone }).format(ts).toUpperCase()

const zoneName = (ts: number, timeZone: string) => {
  const names = ["en-US", "en-IN", "en-GB"].map((l) => new Intl.DateTimeFormat(l, { timeZone, timeZoneName: "short" }).formatToParts(ts).find((p) => p.type === "timeZoneName")?.value ?? "")
  return names.find((n) => !/^(GMT|UTC)/.test(n)) ?? names[0]
}
const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m))

const REASONS: Record<ConflictKind, string> = {
  overlap: "Overlaps by {minutes} min",
  travel: "{needed} min to travel {route}; you'd have {minutes}",
  "no-buffer": "{gap}; your buffer is {needed} min",
  "all-day": "You're marked busy all day",
  free: "Shown as free, so it isn't a clash",
}

const DOT_TONE: Record<ConflictKind, string> = {
  overlap: "bg-red-500 dark:bg-red-400",
  "all-day": "bg-red-500 dark:bg-red-400",
  travel: "bg-amber-500 dark:bg-amber-400",
  "no-buffer": "bg-amber-500 dark:bg-amber-400",
  free: "bg-emerald-500 dark:bg-emerald-400",
}

export interface EventOverlapProps extends OverlapOptions, Omit<React.ComponentProps<"div">, "children"> {
  /** The event being created or moved. */
  draft: DraftEvent
  /** Events already on the calendar. */
  events: CalendarEvent[]
  /** Working hours [start, end) in your zone, for the suggested slot. */
  workHours?: [number, number]
  /** Granularity of suggested starts, in minutes. */
  step?: number
  /** "Now", so no slot in the past is offered. Pass it for deterministic previews. */
  now?: Date | number
  /** Move the draft. Called with the suggested slot, and with the old times on Undo. */
  onMove?: (start: Date, end: Date) => void
  /** Reason templates per kind: `{minutes}`, `{needed}`, `{gap}` and `{route}` are filled in. */
  reasons?: Partial<Record<ConflictKind, string>>
  /** Templates: `{count}` and `{time}` are filled in. */
  conflictText?: string
  /** Shown when there are no clashes. */
  clearText?: string
  /** Text for the move-to-free-slot button. */
  moveLabel?: string
  /** Text for the Undo button. */
  undoLabel?: string
  /** Shown when no free slot is found. */
  noSlotText?: string
  /** Text giving another zone's local time. */
  localTimeText?: string
  /** Locale for times and dates. */
  locale?: string
  /** 12-hour clock (2:30 PM). Set false for 14:30. */
  hour12?: boolean
  /** Override any other string. */
  labels?: Partial<typeof EVENT_OVERLAP_LABELS>
}

/** Every other user-visible string. */
export const EVENT_OVERLAP_LABELS = {
  events: (count: number) => (count === 1 ? "1 event" : `${count} events`),
  allDay: "All day",
  nearest: "Nearest free slot",
  gap: (minutes: number) => (minutes ? `Only ${minutes} min break` : "Back-to-back, no break"),
}

/**
 * Stops a calendar event being dropped onto a clash. As you create or move it, it lists what it runs
 * into: overlaps, a back-to-back with no break, too little time to travel from the last place, a
 * busy all-day event like leave, and other-zone events read in their own time too. A hairline rail
 * draws the clash cleanly without obscuring event titles, and the nearest slot that keeps your
 * buffer and travel time is one tap away, with Undo.
 */
export function EventOverlap({
  draft,
  events,
  buffer = 10,
  travelMinutes,
  timeZone,
  workHours = [9, 18],
  step = 15,
  now,
  onMove,
  reasons,
  conflictText = "Clashes with {count}",
  clearText = "No clashes. Your buffer and travel time are kept.",
  moveLabel = "Move to {time}",
  undoLabel = "Undo",
  noSlotText = "No free slot of this length in the next week.",
  localTimeText = "{time} {zone} where it happens",
  locale = "en-GB",
  hour12 = true,
  labels,
  className,
  ...props
}: EventOverlapProps) {
  const [previous, setPrevious] = React.useState<{ start: Date; end: Date }>()
  const [hoveredId, setHoveredId] = React.useState<string | null>(null)
  const [viewerZone, setViewerZone] = React.useState(timeZone)
  const t = { ...EVENT_OVERLAP_LABELS, ...labels }
  React.useEffect(() => setViewerZone(timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone), [timeZone])

  const options = { buffer, travelMinutes, timeZone }
  const conflicts = findConflicts(draft, events, options)
  const clashes = conflicts.filter((c) => c.kind !== "free")
  const s = ms(draft.start)
  const e = ms(draft.end)
  const slot = clashes.length ? nearestFreeSlot(draft, events, { ...options, workHours, step, now: now === undefined ? undefined : ms(now) }) : null
  const near = events.filter((ev) => !ev.allDay && ms(ev.end) > s - 90 * MIN && ms(ev.start) < e + 90 * MIN)
  const timed = near.map((event) => conflicts.find((c) => c.event.id === event.id) ?? { event, kind: undefined, needed: undefined })
  const from = Math.min(s, ...near.map((ev) => ms(ev.start))) - 25 * MIN
  const to = Math.max(e, ...near.map((ev) => ms(ev.end))) + 25 * MIN
  const pos = (a: number, b: number) => ({
    left: `${((Math.max(a, from) - from) / (to - from)) * 100}%`,
    width: `${Math.max(2, ((Math.min(b, to) - Math.max(a, from)) / (to - from)) * 100)}%`,
  })

  // Events that overlap each other get separate lanes so bars never collide.
  const lanes: number[] = []
  const laneOf = new Map<string, number>()
  for (const { event } of [...timed].sort((x, y) => ms(x.event.start) - ms(y.event.start))) {
    let lane = lanes.findIndex((busyUntil) => busyUntil <= ms(event.start))
    if (lane === -1) lane = lanes.length
    lanes[lane] = ms(event.end)
    laneOf.set(event.id, lane)
  }
  const hours: number[] = []
  for (let h = Math.ceil(from / 3_600_000) * 3_600_000; h < to; h += 3_600_000) {
    if (h - from > (to - from) * 0.05 && to - h > (to - from) * 0.05) hours.push(h)
  }
  const range = (a: number, b: number, tz?: string) => `${clock(a, tz, locale, hour12)}–${clock(b, tz, locale, hour12)}`
  const move = () => {
    if (!slot) return
    setPrevious({ start: new Date(s), end: new Date(e) })
    onMove?.(slot.start, slot.end)
  }

  const uiState = mapFieldState({ warning: clashes.length > 0, passed: clashes.length === 0 })
  const laneCount = Math.max(1, lanes.length)
  const railHeight = laneCount * 24 + 34

  return (
    <div
      data-ui-state={uiState}
      data-slot="event-overlap"
      data-state={clashes.length ? "conflict" : "clear"}
      className={cn("w-full max-w-md overflow-hidden rounded-xl border border-border/80 bg-card/55 text-xs text-card-foreground", className)}
      {...props}
    >
      {/* Clean summary header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <span aria-live="polite" className="inline-flex items-center gap-2 font-medium tracking-tight">
          {clashes.length ? (
            <>
              <span aria-hidden className="size-1.5 rounded-full bg-red-500 dark:bg-red-400" />
              <span className="text-foreground">{fill(conflictText, { count: t.events(clashes.length) })}</span>
            </>
          ) : (
            <>
              <CalendarCheck2 aria-hidden className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400">{clearText}</span>
            </>
          )}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{range(s, e, timeZone)}</span>
      </div>

      {/* Hairline Conflict Rail (dedicated draft lane prevents zebra stripes from ever obscuring titles) */}
      <div aria-hidden className="overflow-x-auto border-t border-border/60 px-3 pt-2.5 pb-2">
        <div className="min-w-[320px]">
          <div className="relative h-4 text-[10px] font-medium tabular-nums text-muted-foreground">
            {hours.map((h) => (
              <span key={h} className="absolute -translate-x-1/2" style={{ left: pos(h, h).left }}>
                {new Intl.DateTimeFormat(locale, { hour: "numeric", hour12, timeZone }).format(h).replace(/\s/g, "").toUpperCase()}
              </span>
            ))}
          </div>
          <div className="relative mt-1 overflow-hidden rounded-lg bg-muted/20" style={{ height: railHeight }}>
            {/* Subtle vertical hour hairlines */}
            {hours.map((h) => (
              <div key={h} className="absolute inset-y-0 border-l border-dashed border-foreground/[0.08]" style={{ left: pos(h, h).left }} />
            ))}
            {/* Translucent proposed window band behind lanes */}
            <div
              style={pos(s, e)}
              className={cn(
                "pointer-events-none absolute inset-y-0 border-x transition-[left,width,background-color,border-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
                clashes.length ? "border-red-500/50 bg-red-500/[0.08]" : "border-emerald-500/50 bg-emerald-500/[0.08]",
              )}
            />
            {/* Existing events in upper lanes */}
            {timed.map(({ event, kind, needed }) => {
              const active = hoveredId === event.id
              const dim = hoveredId !== null && !active
              return (
                <React.Fragment key={event.id}>
                  <div
                    title={`${event.title} · ${range(ms(event.start), ms(event.end), timeZone)}`}
                    className={cn(
                      "absolute flex items-center truncate rounded-md px-1.5 text-[10px] font-medium transition-opacity duration-150 motion-reduce:transition-none",
                      event.busy === false
                        ? "border border-dashed border-border bg-background/70 text-muted-foreground"
                        : "border border-foreground/10 bg-muted/90 text-foreground/90",
                      active && "ring-1 ring-foreground/45",
                      dim && "opacity-35",
                    )}
                    style={{ ...pos(ms(event.start), ms(event.end)), top: (laneOf.get(event.id) ?? 0) * 24 + 4, height: 20 }}
                  >
                    <span className="truncate">{event.title}</span>
                  </div>
                  {needed && kind !== "overlap" && kind !== "free" && (
                    <div
                      className={cn(
                        "pointer-events-none absolute bottom-1.5 h-5 rounded-md border border-dashed border-amber-500/65 bg-amber-500/[0.1] transition-opacity duration-150",
                        dim && "opacity-30",
                      )}
                      style={ms(event.end) <= s ? pos(ms(event.end), ms(event.end) + needed * MIN) : pos(ms(event.start) - needed * MIN, ms(event.start))}
                    />
                  )}
                </React.Fragment>
              )
            })}
            {/* Dedicated bottom lane for the proposed draft pill */}
            <div
              style={{ ...pos(s, e), bottom: 6, height: 20 }}
              className={cn(
                "absolute flex items-center justify-center truncate rounded-md border px-1.5 text-[10px] font-medium transition-[left,width,background-color,border-color,color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none",
                clashes.length
                  ? "border-red-500/80 bg-red-500/18 text-red-700 dark:text-red-200"
                  : "border-emerald-500/80 bg-emerald-500/18 text-emerald-700 dark:text-emerald-200",
              )}
            >
              Proposed
            </div>
          </div>
        </div>
      </div>

      {/* Foreign timezone context note */}
      {draft.timeZone && viewerZone && draft.timeZone !== viewerZone && (
        <p className="flex items-center gap-1.5 border-t border-border/50 px-3.5 py-2 text-[11px] text-muted-foreground">
          <Globe aria-hidden className="size-3 shrink-0" />
          {fill(localTimeText, { time: range(s, e, draft.timeZone), zone: zoneName(s, draft.timeZone) })}
        </p>
      )}

      {/* Dot-led conflict list (hover/focus spotlights event lane on rail) */}
      {conflicts.length > 0 && (
        <ul className="divide-y divide-border/50 border-t border-border/60">
          {conflicts.map(({ event, kind, minutes, needed, route }) => {
            const other = event.timeZone && viewerZone && event.timeZone !== viewerZone ? event.timeZone : undefined
            return (
              <li
                key={event.id}
                onMouseEnter={() => setHoveredId(event.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={cn(
                  "flex items-start gap-2.5 px-3.5 py-2.5 transition-colors duration-150 hover:bg-muted/25 motion-reduce:transition-none",
                  kind === "free" && "text-muted-foreground",
                )}
              >
                <span aria-hidden className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", DOT_TONE[kind])} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className={cn("truncate font-medium", kind === "free" ? "text-muted-foreground" : "text-foreground")}>{event.title}</span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {event.allDay ? t.allDay : range(ms(event.start), ms(event.end), timeZone)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {fill(reasons?.[kind] ?? REASONS[kind], { minutes, needed: needed ?? 0, route: route?.join(" → ") ?? "", gap: t.gap(minutes) })}
                    {other && !event.allDay && (
                      <span className="ml-1.5 inline-flex items-center gap-1 opacity-80">
                        · {range(ms(event.start), ms(event.end), other)} {zoneName(ms(event.start), other)}
                      </span>
                    )}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Footer action pill (Move / Undo) */}
      {(clashes.length > 0 || previous) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/15 px-3.5 py-2.5">
          {clashes.length > 0 ? (
            slot ? (
              <>
                <span className="text-[11px] text-muted-foreground">
                  {t.nearest}
                  {wallTime(slot.start.getTime(), timeZone).date !== wallTime(s, timeZone).date && (
                    <span className="ml-1">
                      · {new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone }).format(slot.start)}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={move}
                  className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-3 text-xs font-medium text-background outline-none transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:transform-none"
                >
                  {fill(moveLabel, { time: range(slot.start.getTime(), slot.end.getTime(), timeZone) })}
                </button>
              </>
            ) : (
              <p className="text-[11px] text-muted-foreground">{noSlotText}</p>
            )
          ) : (
            <span className="text-[11px] text-muted-foreground">Moved to open slot</span>
          )}
          {previous && clashes.length === 0 && (
            <button
              type="button"
              onClick={() => (onMove?.(previous.start, previous.end), setPrevious(undefined))}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground outline-none transition-[background-color,transform] duration-150 hover:bg-accent active:scale-[0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:transform-none"
            >
              <Undo2 aria-hidden className="size-3" />
              {undoLabel}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
