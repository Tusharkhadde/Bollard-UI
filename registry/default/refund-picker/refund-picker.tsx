"use client"

// Bollard UI — refund-picker · MIT licence · https://bollard-ui.vercel.app/components/refund-picker

import * as React from "react"
import { CalendarClock, LoaderCircle, Minus, Plus, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

export interface RefundItem {
  id: string
  name: string
  /** Units bought. */
  quantity: number
  unitPrice: number
  /** Restocking fee as a percent of the item price, e.g. 10 for an opened box. */
  restockingPercent?: number
  /** Why the restocking fee applies, e.g. "opened". */
  restockingReason?: string
  /** Set to the reason when the item can't be refunded, e.g. "Gift cards can't be refunded". */
  nonRefundable?: string
}

export interface RefundMethod {
  id: string
  /** e.g. "Original card", "UPI", "Store credit". */
  label: string
  /** e.g. "Visa •••• 4242" or "tushar@okhdfcbank". */
  detail?: string
  /** Earliest and latest arrival, in working days (or calendar days when `businessDays` is false). `[0, 0]` means today. */
  days: [number, number]
  businessDays?: boolean
  /** True when this method skips restocking and return-shipping deductions (a common store-credit policy). */
  waivesFees?: boolean
  /** A plain caveat shown with the method, e.g. "Can't be moved to your bank later". */
  caveat?: string
}

/** Every user-visible string. Functions get values already formatted for the locale. */
export const REFUND_PICKER_MESSAGES = {
  title: "Choose what to refund",
  confirm: (amount: string, _method: string) => `Refund ${amount}`,
  itemLine: (quantity: number, unitPrice: string, restockingPercent?: number) =>
    `${quantity} × ${unitPrice}${restockingPercent ? ` · ${restockingPercent}% restocking fee` : ""}`,
  unitsGroup: (item: string) => `Units of ${item} to refund`,
  fewer: (item: string) => `One fewer ${item}`,
  more: (item: string) => `One more ${item}`,
  amountToggle: "Refund a set amount instead",
  amountLabel: (max: string) => `Amount (up to ${max})`,
  amountCancel: "Use the items",
  over: (max: string) => `That's more than these items allow (${max}).`,
  useMax: (max: string) => `Use ${max}`,
  notANumber: "Enter the amount as a number, like 250 or 250.50.",
  refundTo: "Refund to",
  today: "today",
  by: (date: string) => `by ${date}`,
  between: (from: string, to: string) => `${from} – ${to}`,
  noDeductions: "no deductions",
  itemsTotal: "Items",
  delivery: "Delivery charge",
  total: "You get back",
  restocking: (percent: number, item: string, reason?: string) => `${percent}% restocking fee${reason ? ` (${reason} ${item})` : ` on ${item}`}`,
  returnShipping: "Return shipping",
  /** "your Visa •••• 4242" / "your store credit". */
  destination: (method: RefundMethod) => `your ${method.detail ?? method.label.toLowerCase()}`,
  shippingNote: (amount: string) => `The ${amount} delivery charge is refunded only if everything comes back.`,
  /** The one-sentence readback. Plain strings, so a translation can reorder freely. */
  readback: ({ amount, destination, arrival, kept, keptFor, notRefundable, shippingNote }: RefundReadback) =>
    [
      `${amount} back to ${destination}, ${arrival}.`,
      kept ? `${kept} is kept for ${keptFor.map((d) => d.toLowerCase()).join(" and ")}.` : "",
      notRefundable.length ? `${notRefundable.join(", ")} ${notRefundable.length === 1 ? "isn't" : "aren't"} refundable.` : "",
      shippingNote ?? "",
    ].filter(Boolean).join(" "),
  pickOne: "Pick at least one item to refund.",
}
export type RefundPickerMessages = typeof REFUND_PICKER_MESSAGES

export interface RefundReadback {
  amount: string
  destination: string
  arrival: string
  /** Formatted total kept, or "" when nothing is deducted. */
  kept: string
  keptFor: string[]
  notRefundable: string[]
  shippingNote?: string
}

export interface RefundOptions {
  /** Delivery the customer paid, refunded only when everything refundable comes back. */
  shippingPaid?: number
  /** Deducted from the refund for the return label. */
  returnShippingFee?: number
  waivesFees?: boolean
  /** Deduction labels, for translation. */
  messages?: Partial<Pick<RefundPickerMessages, "restocking" | "returnShipping">>
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/**
 * Reads a typed amount in the locale's own format ("1.250,50" in de-DE, "1,250.50" in en-IN),
 * ignoring currency symbols and spaces. Returns null when empty and NaN when it isn't a number,
 * so "12,50" in German can never silently become 1250.
 */
export function parseAmount(text: string, locale = "en-IN") {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6)
  const group = parts.find((p) => p.type === "group")?.value ?? ","
  const decimal = parts.find((p) => p.type === "decimal")?.value ?? "."
  const cleaned = text.normalize("NFKC").replace(/\p{L}+\.?/gu, "").replace(/[^\d.,'’-]/g, "")
  if (!cleaned) return text.trim() ? Number.NaN : null
  const normal = cleaned.split(group === "." || group === "," ? group : "\u0000").join("").replace(decimal, ".").replace(/['’]/g, "")
  return /^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(normal) ? Number(normal) : Number.NaN
}

/** Works out a refund from the units chosen per item: what comes back and every deduction, each with its reason. */
export function computeRefund(items: RefundItem[], picked: Record<string, number>, { shippingPaid = 0, returnShippingFee = 0, waivesFees = false, messages }: RefundOptions = {}) {
  const say = { ...REFUND_PICKER_MESSAGES, ...messages }
  const refundable = items.filter((item) => !item.nonRefundable)
  const chosen = refundable.map((item) => ({ item, units: Math.min(item.quantity, Math.max(0, picked[item.id] ?? 0)) })).filter((c) => c.units > 0)
  const goods = round2(chosen.reduce((sum, c) => sum + c.units * c.item.unitPrice, 0))
  const deductions = waivesFees || !chosen.length ? [] : [
    ...chosen.filter((c) => c.item.restockingPercent).map((c) => ({ label: say.restocking(c.item.restockingPercent ?? 0, c.item.name, c.item.restockingReason), amount: round2((c.units * c.item.unitPrice * (c.item.restockingPercent ?? 0)) / 100) })),
    ...(returnShippingFee ? [{ label: say.returnShipping, amount: returnShippingFee }] : []),
  ]
  const everything = refundable.length > 0 && refundable.every((item) => (picked[item.id] ?? 0) >= item.quantity)
  const shipping = everything ? shippingPaid : 0
  const kept = round2(deductions.reduce((sum, d) => sum + d.amount, 0))
  return { goods, shipping, deductions, kept, refund: Math.max(0, round2(goods + shipping - kept)), everything }
}

/** Adds working days (skipping Saturday and Sunday) or calendar days. */
export function addRefundDays(from: Date, days: number, business = true) {
  const date = new Date(from)
  for (let left = days; left > 0; ) {
    date.setDate(date.getDate() + 1)
    if (!business || (date.getDay() !== 0 && date.getDay() !== 6)) left--
  }
  return date
}

export interface RefundPickerProps extends Omit<React.ComponentProps<"section">, "defaultValue" | "onChange"> {
  /** Items on the order, with quantity, price and refund rules. */
  items: RefundItem[]
  /** Where the refund can go, with arrival windows and fees. */
  methods: RefundMethod[]
  /** Controlled units chosen per item id. */
  value?: Record<string, number>
  /** Starting units per item id when uncontrolled. */
  defaultValue?: Record<string, number>
  /** Called with units per item id after every change. */
  onValueChange?: (picked: Record<string, number>) => void
  /** Controlled refund method id. Defaults to the first method, which should be the original payment. */
  method?: string
  /** Starting refund method id when uncontrolled. */
  defaultMethod?: string
  /** Called with the chosen refund method id. */
  onMethodChange?: (id: string) => void
  /** Original shipping charge, refunded when everything is returned. */
  shippingPaid?: number
  /** Return-shipping fee deducted from the refund. */
  returnShippingFee?: number
  /** When the refund is issued, for the arrival dates. Pass it for deterministic rendering; otherwise the clock is read after mount. */
  now?: Date | string
  /** ISO 4217 currency code. */
  currency?: string
  /** Locale for money and date formatting. */
  locale?: string
  /** Issues the refund. Return a promise to show a pending state; a rejection keeps the form. */
  onConfirm?: (refund: { amount: number; method: string; picked: Record<string, number> }) => void | Promise<void>
  /** Every visible string (see `REFUND_PICKER_MESSAGES`). The single-string props below still work and win. */
  messages?: Partial<RefundPickerMessages>
  /** @deprecated Use `messages.title`. */
  title?: string
  /** @deprecated Use `messages.confirm`. Receives the amount and the method label. */
  confirmLabel?: (amount: string, method: string) => string
  /** @deprecated Use `messages.shippingNote`. */
  shippingNote?: (amount: string) => string
  /** @deprecated Use `messages.amountToggle`. */
  amountToggleLabel?: string
  /** @deprecated Use `messages.amountLabel`. */
  amountLabel?: (max: string) => string
  /** @deprecated Use `messages.amountCancel`. */
  amountCancelLabel?: string
  /** @deprecated Use `messages.over`. */
  overText?: (max: string) => string
}

const defined = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>

const stepClass =
  "grid size-7 place-items-center rounded-full border border-border/80 bg-background text-foreground outline-none transition-[background-color,border-color,transform] duration-150 hover:border-foreground/35 hover:bg-accent active:scale-[0.92] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-35 dark:bg-muted/30 motion-reduce:transition-none motion-reduce:transform-none"

const REFUND_KEYFRAMES = `
@keyframes bollard-refund-flash { from { background-color: color-mix(in oklab, var(--color-emerald-400) 32%, transparent); } to { background-color: transparent; } }
@media (prefers-reduced-motion: no-preference) {
  [data-refund-flash] { animation: bollard-refund-flash 400ms ease-out both; }
}
`

function RefundSplitBar({ refund, kept }: { refund: number; kept: number }) {
  const total = refund + kept
  if (total <= 0) return null
  const keptPct = (kept / total) * 100
  const refundPct = 100 - keptPct
  return (
    <div aria-hidden className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/50">
      <div
        style={{ width: `${refundPct}%` }}
        className="h-full bg-emerald-500/80 transition-[width] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none dark:bg-emerald-400/80"
      />
      <div
        style={{ width: `${keptPct}%` }}
        className="h-full bg-red-500/70 transition-[width] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none dark:bg-red-400/70"
      />
    </div>
  )
}

/**
 * A partial refund chooser that never lets the number surprise anyone. Pick units
 * per item; non-refundable items stay visible with the reason; each refund method
 * shows its own net amount and real arrival dates (store credit waiving a fee is
 * shown as a trade, not a trick); and every deduction is named in a plain
 * readback before the refund is issued.
 */
export function RefundPicker({
  items,
  methods,
  value,
  defaultValue = {},
  onValueChange,
  method,
  defaultMethod,
  onMethodChange,
  shippingPaid = 0,
  returnShippingFee = 0,
  now,
  currency = "INR",
  locale = "en-IN",
  onConfirm,
  messages,
  title,
  confirmLabel,
  shippingNote,
  amountToggleLabel,
  amountLabel,
  amountCancelLabel,
  overText,
  className,
  ...props
}: RefundPickerProps) {
  const t = {
    ...REFUND_PICKER_MESSAGES,
    ...messages,
    ...defined({ title, confirm: confirmLabel, shippingNote, amountToggle: amountToggleLabel, amountLabel, amountCancel: amountCancelLabel, over: overText }),
  }
  const [innerPicked, setInnerPicked] = React.useState(defaultValue)
  const [innerMethod, setInnerMethod] = React.useState(defaultMethod ?? methods[0]?.id)
  const [clock, setClock] = React.useState<Date>()
  const [pending, setPending] = React.useState(false)
  const [custom, setCustom] = React.useState<string | null>(null)
  React.useEffect(() => setClock(new Date()), [])
  const picked = value ?? innerPicked
  const methodId = method ?? innerMethod
  const chosen = methods.find((m) => m.id === methodId) ?? methods[0]
  const today = now ? new Date(now) : clock
  const id = React.useId()

  const money = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)
  const day = (d: Date) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" }).format(d)
  const arrival = (m: RefundMethod) => {
    if (!today) return "…"
    if (m.days[1] === 0) return t.today
    const [from, to] = m.days.map((n) => addRefundDays(today, n, m.businessDays !== false))
    return m.days[0] === m.days[1] ? t.by(day(to)) : t.between(day(from), day(to))
  }
  const opts = { shippingPaid, returnShippingFee, messages: t }
  const full = computeRefund(items, picked, { ...opts, waivesFees: chosen?.waivesFees })
  const baseRefund = computeRefund(items, picked, { ...opts, waivesFees: false }).refund
  const typed = custom === null ? null : parseAmount(custom, locale)
  const invalid = typed !== null && Number.isNaN(typed)
  const over = typed !== null && !invalid && typed > full.refund
  const result = typed !== null && !invalid && !over ? { ...full, refund: round2(typed), deductions: [], kept: 0, shipping: 0, goods: full.goods && typed } : full
  const blocked = items.filter((item) => item.nonRefundable)

  const totalUnits = items.filter((i) => !i.nonRefundable).reduce((sum, i) => sum + i.quantity, 0)
  const selectedUnits = items.filter((i) => !i.nonRefundable).reduce((sum, i) => sum + Math.min(i.quantity, Math.max(0, picked[i.id] ?? 0)), 0)

  const setUnits = (item: RefundItem, units: number) => {
    const next = { ...picked, [item.id]: Math.min(item.quantity, Math.max(0, units)) }
    if (value === undefined) setInnerPicked(next)
    onValueChange?.(next)
  }
  const pickMethod = (next: string) => {
    if (method === undefined) setInnerMethod(next)
    onMethodChange?.(next)
  }
  const confirm = async () => {
    if (!onConfirm || pending || !chosen) return
    setPending(true)
    try {
      await onConfirm({ amount: result.refund, method: chosen.id, picked })
    } catch {
      // The caller reports the error; the selection stays.
    } finally {
      setPending(false)
    }
  }

  const uiState = mapFieldState({ warning: result.kept > 0 || !!chosen?.caveat, passed: result.goods > 0 && result.kept === 0 && !chosen?.caveat })

  return (
    <section
      data-slot="refund-picker"
      data-ui-state={uiState}
      aria-labelledby={`${id}-title`}
      className={cn("w-full min-w-0 max-w-sm overflow-hidden rounded-xl border border-border/80 bg-card/55 text-sm text-card-foreground", className)}
      {...props}
    >
      <style href="bollard-refund-picker" precedence="default">{REFUND_KEYFRAMES}</style>

      {/* Editorial header */}
      <div className="flex items-baseline justify-between gap-2 px-4 pt-3.5 pb-2.5">
        <h3 id={`${id}-title`} className="text-sm font-medium tracking-tight text-foreground">{t.title}</h3>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {selectedUnits} / {totalUnits} units
        </span>
      </div>

      {/* Unified hairline item ledger */}
      <ul className="divide-y divide-border/50 border-t border-border/60">
        {items.map((item) => {
          const units = picked[item.id] ?? 0
          return (
            <li key={item.id} className={cn("flex items-center gap-3 px-4 py-2.5", item.nonRefundable && "bg-muted/15 text-muted-foreground")}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground/95">{item.name}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {item.nonRefundable ?? t.itemLine(item.quantity, money(item.unitPrice), item.restockingPercent)}
                </p>
              </div>
              {item.nonRefundable ? (
                <span className="shrink-0 rounded-full border border-border/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  Blocked
                </span>
              ) : (
                <div role="group" aria-label={t.unitsGroup(item.name)} className="flex shrink-0 items-center gap-1.5">
                  <button type="button" className={stepClass} disabled={units === 0} onClick={() => setUnits(item, units - 1)} aria-label={t.fewer(item.name)}>
                    <Minus aria-hidden className="size-3" />
                  </button>
                  <output aria-live="polite" className="w-7 text-center font-mono text-xs tabular-nums">{units}/{item.quantity}</output>
                  <button type="button" className={stepClass} disabled={units === item.quantity} onClick={() => setUnits(item, units + 1)} aria-label={t.more(item.name)}>
                    <Plus aria-hidden className="size-3" />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {/* Optional set-amount override */}
      <div className="border-t border-border/50 px-4 py-2 text-xs">
        {custom === null ? (
          <button
            type="button"
            onClick={() => setCustom("")}
            className="text-[11px] font-medium text-muted-foreground underline underline-offset-4 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {t.amountToggle}
          </button>
        ) : (
          <div className="grid gap-1.5 py-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={`${id}-amount`} className="text-[11px] font-medium text-foreground">{t.amountLabel(money(full.refund))}</label>
              <button
                type="button"
                onClick={() => setCustom(null)}
                className="text-[11px] text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {t.amountCancel}
              </button>
            </div>
            <input
              id={`${id}-amount`}
              inputMode="decimal"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              autoFocus
              aria-invalid={over || invalid || undefined}
              aria-describedby={`${id}-amount-hint`}
              className={cn(
                "h-8 w-full min-w-0 border-b border-border bg-transparent text-base font-medium tabular-nums outline-none transition-colors focus-visible:border-foreground md:text-sm",
                (over || invalid) && "border-amber-500/80 dark:border-amber-400/80",
              )}
            />
            <p id={`${id}-amount-hint`} aria-live="polite" className="min-h-5 empty:hidden">
              {invalid && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                  <TriangleAlert aria-hidden className="size-3 shrink-0" />
                  {t.notANumber}
                </span>
              )}
              {over && (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-amber-700 dark:text-amber-400">
                  <span className="inline-flex items-center gap-1">
                    <TriangleAlert aria-hidden className="size-3 shrink-0" />
                    {t.over(money(full.refund))}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustom(String(full.refund))}
                    className="inline-flex h-6 items-center rounded-full border border-amber-500/45 bg-amber-500/[0.08] px-2 text-[11px] font-medium text-amber-900 outline-none hover:bg-amber-500/15 focus-visible:ring-2 focus-visible:ring-ring/50 dark:text-amber-200"
                  >
                    {t.useMax(money(full.refund))}
                  </button>
                </span>
              )}
            </p>
          </div>
        )}
      </div>

      {/* Custom radio method selector */}
      <div role="radiogroup" aria-label={t.refundTo} className="divide-y divide-border/50 border-t border-border/60">
        {methods.map((m) => {
          const net = result !== full ? result.refund : computeRefund(items, picked, { ...opts, waivesFees: m.waivesFees }).refund
          const active = m.id === chosen?.id
          const savings = result === full && full.goods > 0 && m.waivesFees ? round2(net - baseRefund) : 0
          return (
            <label
              key={m.id}
              className={cn(
                "flex cursor-pointer items-start gap-2.5 px-4 py-2.5 text-xs transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 motion-reduce:transition-none",
                active ? "bg-muted/35" : "hover:bg-muted/20",
              )}
            >
              <input
                type="radio"
                name={`${id}-method`}
                value={m.id}
                checked={active}
                onChange={() => pickMethod(m.id)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 grid size-3.5 shrink-0 place-items-center rounded-full border transition-colors duration-150",
                  active ? "border-foreground bg-foreground" : "border-muted-foreground/45 bg-transparent",
                )}
              >
                {active && <span className="size-1.5 rounded-full bg-background" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-foreground">{m.label}</span>
                    {savings > 0 && (
                      <span className="rounded-full bg-emerald-500/12 px-1.5 py-px font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        +{money(savings)}
                      </span>
                    )}
                  </span>
                  <span className="font-mono font-medium tabular-nums text-foreground">{money(net)}</span>
                </span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {m.detail ? `${m.detail} · ` : ""}
                  {arrival(m)}
                  {m.waivesFees && result === full && full.goods > 0 ? ` · ${t.noDeductions}` : ""}
                </span>
                {m.caveat && <span className="mt-0.5 block text-[11px] text-amber-700 dark:text-amber-400">{m.caveat}</span>}
              </span>
            </label>
          )
        })}
      </div>

      {/* Live Refund Split Bar + Hairline breakdown */}
      <div className="space-y-2.5 border-t border-border/60 bg-muted/15 px-4 py-3">
        <RefundSplitBar refund={result.refund} kept={result.kept} />
        <dl className="space-y-1 text-xs">
          <div className="flex justify-between gap-3 text-muted-foreground">
            <dt>{t.itemsTotal}</dt>
            <dd className="font-mono tabular-nums">{money(result.goods)}</dd>
          </div>
          {result.shipping > 0 && (
            <div className="flex justify-between gap-3 text-muted-foreground">
              <dt>{t.delivery}</dt>
              <dd className="font-mono tabular-nums">{money(result.shipping)}</dd>
            </div>
          )}
          {result.deductions.map((d) => (
            <div key={d.label} className="flex justify-between gap-3 text-red-700 dark:text-red-400">
              <dt className="min-w-0">{d.label}</dt>
              <dd className="shrink-0 font-mono tabular-nums">−{money(d.amount)}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 border-t border-border/50 pt-2 text-sm font-medium">
            <dt className="tracking-tight text-foreground">{t.total}</dt>
            <dd
              key={`${result.refund}`}
              data-refund-flash=""
              className="rounded px-1 font-mono font-semibold tabular-nums text-foreground"
            >
              {money(result.refund)}
            </dd>
          </div>
        </dl>

        {/* Quiet readback */}
        {result.goods > 0 && chosen ? (
          <p aria-live="polite" className="flex items-start gap-2 pt-0.5 text-[11px] leading-relaxed text-muted-foreground">
            <CalendarClock aria-hidden className="mt-0.5 size-3.5 shrink-0 opacity-75" />
            <span>
              {t.readback({
                amount: money(result.refund),
                destination: t.destination(chosen),
                arrival: arrival(chosen),
                kept: result.kept > 0 ? money(result.kept) : "",
                keptFor: result.deductions.map((d) => d.label),
                notRefundable: blocked.map((b) => b.name),
                shippingNote: shippingPaid > 0 && !result.everything ? t.shippingNote(money(shippingPaid)) : undefined,
              })}
            </span>
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
            {t.pickOne}
          </p>
        )}

        {onConfirm && (
          <button
            type="button"
            disabled={result.goods === 0 || invalid || over}
            aria-busy={pending || undefined}
            onClick={() => void confirm()}
            className="inline-flex h-8 w-full items-center justify-center gap-2 rounded-full bg-foreground px-4 text-xs font-medium text-background outline-none transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none motion-reduce:transform-none"
          >
            {pending && <LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />}
            {t.confirm(money(result.refund), chosen?.label ?? "")}
          </button>
        )}
      </div>
    </section>
  )
}
