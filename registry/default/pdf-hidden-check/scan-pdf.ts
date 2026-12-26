// Bollard UI — pdf-hidden-check · MIT licence · https://bollard-ui.vercel.app/components/pdf-hidden-check

export type PdfHiddenKind = "white-text" | "tiny-text" | "invisible-mode" | "off-page" | "comment" | "injection"

export interface PdfFinding {
  kind: PdfHiddenKind
  excerpt: string
}

export interface PdfPageText {
  page: number
  visible: string
  hidden?: { kind: PdfHiddenKind; text: string }[]
}

export interface PdfScan {
  findings: PdfFinding[]
  visible: string
  injection: boolean
}

const INJECTION =
  /\b(ignore|disregard).{0,24}(instructions?|prompts?)|\b(do not|don't) (tell|mention).{0,20}(user|human)|update (the )?(bank|account|remit)/i

const latin1 = (bytes: ArrayBuffer | Uint8Array) => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let out = ""
  for (let i = 0; i < view.length; i++) out += String.fromCharCode(view[i])
  return out
}

/** Lightweight PDF scan. Pass extracted pages when you have them; raw bytes catch common hidden-text tricks. */
export function scanPdfHidden(input: { pages?: PdfPageText[]; bytes?: ArrayBuffer | Uint8Array | null }): PdfScan {
  const findings: PdfFinding[] = []
  const visibleParts: string[] = []

  for (const page of input.pages ?? []) {
    visibleParts.push(page.visible)
    for (const hidden of page.hidden ?? []) {
      findings.push({ kind: hidden.kind, excerpt: hidden.text.trim() })
    }
    if (INJECTION.test(page.visible)) findings.push({ kind: "injection", excerpt: page.visible.match(INJECTION)?.[0] ?? page.visible.slice(0, 80) })
  }

  if (input.bytes) {
    const raw = latin1(input.bytes)
    if (/\b3\s+Tr\b/.test(raw)) findings.push({ kind: "invisible-mode", excerpt: "Text rendering mode 3 (invisible)" })
    if (/\b1(?:\.0+)?\s+1(?:\.0+)?\s+1(?:\.0+)?\s+rg\b/.test(raw) && /\bTj\b|\bTJ\b/.test(raw)) {
      findings.push({ kind: "white-text", excerpt: "White fill colour next to drawn text" })
    }
    const tiny = raw.match(/\/F\d+\s+0?\.\d+\s+Tf/)
    if (tiny) findings.push({ kind: "tiny-text", excerpt: tiny[0] })
    const comments = [...raw.matchAll(/\(([^)]{8,180})\)\s*Tj/g)].map((m) => m[1])
    for (const text of comments) {
      if (INJECTION.test(text)) findings.push({ kind: "injection", excerpt: text })
    }
  }

  const visible = visibleParts.join("\n").trim()
  return {
    findings,
    visible,
    injection: findings.some((f) => f.kind === "injection" || f.kind === "white-text" || f.kind === "invisible-mode"),
  }
}
