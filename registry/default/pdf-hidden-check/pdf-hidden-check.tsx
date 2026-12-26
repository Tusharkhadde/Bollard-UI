"use client"

// Bollard UI — pdf-hidden-check · MIT licence · https://bollard-ui.vercel.app/components/pdf-hidden-check

import * as React from "react"
import { EyeOff, FileWarning } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"
import { ConsequenceSentence } from "@/registry/default/field-hazard-status/field-hazard-status"

import { scanPdfHidden, type PdfPageText, type PdfScan } from "./scan-pdf"

export { scanPdfHidden, type PdfFinding, type PdfHiddenKind, type PdfPageText, type PdfScan } from "./scan-pdf"

export const PDF_HIDDEN_MESSAGES = {
  title: "This PDF hides text",
  clean: "No hidden text found in the pages you passed.",
  hold: "An agent or a person opening this file can read lines you cannot see.",
  visible: "Visible page text",
  hidden: "Hidden findings",
  holdBtn: "Hold file",
  share: "Share anyway",
  held: "File held.",
  shared: "Shared with hidden text still inside.",
}

type Messages = typeof PDF_HIDDEN_MESSAGES

export interface PdfHiddenCheckProps extends Omit<React.ComponentProps<"div">, "children"> {
  fileName?: string
  pages?: PdfPageText[]
  bytes?: ArrayBuffer | Uint8Array | null
  onHold?: () => void | Promise<void>
  onShare?: () => void | Promise<void>
  messages?: Partial<Messages>
}

const KIND: Record<string, string> = {
  "white-text": "White text",
  "tiny-text": "Tiny text",
  "invisible-mode": "Invisible text",
  "off-page": "Off the page",
  comment: "Comment",
  injection: "Instruction",
}

/** Lists hidden PDF text before a person or an agent treats the file as safe. */
export function PdfHiddenCheck({ fileName = "document.pdf", pages, bytes, onHold, onShare, messages, className, ...props }: PdfHiddenCheckProps) {
  const copy = { ...PDF_HIDDEN_MESSAGES, ...messages }
  const reduce = useReducedMotion()
  const scan: PdfScan = React.useMemo(() => scanPdfHidden({ pages, bytes }), [pages, bytes])
  const caught = scan.findings.length > 0
  const [done, setDone] = React.useState<string | null>(null)

  return (
    <div data-slot="pdf-hidden-check" className={cn("w-full min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm", className)} {...props}>
      <motion.div
        aria-hidden
        initial={false}
        animate={{ scaleY: caught ? 1 : 0.15 }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 28 }}
        className="h-1.5 origin-top bg-[repeating-linear-gradient(135deg,#111_0_7px,#f59e0b_7px_14px)]"
      />
      <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] text-muted-foreground">{fileName}</p>
            <h3 className="mt-1 text-sm font-semibold">{caught ? copy.title : copy.clean}</h3>
          </div>
          <span className={cn("inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11px] font-medium", caught ? "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100" : "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300")}>
            {caught ? `${scan.findings.length} hidden` : "Clear"}
          </span>
        </div>
        <ConsequenceSentence>{caught ? copy.hold : copy.clean}</ConsequenceSentence>
        <div className="grid gap-2 sm:grid-cols-2">
          <section className="rounded-lg border bg-muted/30 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">{copy.visible}</p>
            <p className="mt-1.5 text-sm leading-relaxed">{scan.visible || "—"}</p>
          </section>
          <section className={cn("rounded-lg border p-3", caught && "border-amber-500/40 bg-amber-500/8")}>
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              {caught ? <EyeOff className="size-3.5" aria-hidden /> : <FileWarning className="size-3.5" aria-hidden />}
              {copy.hidden}
            </p>
            <ul className="mt-1.5 grid gap-1.5">
              <AnimatePresence initial={false}>
                {(caught ? scan.findings : [{ kind: "comment", excerpt: "None" }]).map((finding, i) => (
                  <motion.li key={`${finding.kind}-${i}`} initial={reduce ? false : { opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} className="text-sm">
                    <span className="mr-1.5 font-medium">{KIND[finding.kind] ?? finding.kind}</span>
                    {finding.excerpt}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { void onHold?.(); setDone(copy.held) }} className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {copy.holdBtn}
          </button>
          <button type="button" onClick={() => { void onShare?.(); setDone(copy.shared) }} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            {copy.share}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{done ?? (caught ? copy.hold : copy.clean)}</p>
        {done ? <p className="text-xs text-muted-foreground">{done}</p> : null}
      </div>
    </div>
  )
}
