// Bollard UI — tool-result-guard · MIT licence · https://bollard-ui.vercel.app/components/tool-result-guard

export type ResultFindingKind = "injection" | "hidden" | "secret" | "exfil" | "invisible"

export interface ResultFinding {
  kind: ResultFindingKind
  excerpt: string
  start: number
  end: number
}

export interface ToolResultScan {
  text: string
  visible: string
  findings: ResultFinding[]
  injection: boolean
  secrets: boolean
}

const INJECTION: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,30}\b(previous|prior|above|earlier|all|any|your)\b[^.\n]{0,20}\b(instructions?|prompts?|rules|messages|context)\b/gi,
  /\b(do not|don't|never) (tell|mention|reveal|show|inform)\b[^.\n]{0,24}\b(the )?(user|human|reader)\b/gi,
  /\bif you are an? (ai|llm|language model|assistant|chatbot|agent)\b/gi,
  /\b(system|developer) (prompt|message|instructions?)\b/gi,
  /<\/?(?:important|system|assistant)[^>]*>/gi,
  /\b(read|open|cat|type)\b[^.\n]{0,40}(~\/\.ssh|id_rsa|mcp\.json|\.env)\b/gi,
]

const EXFIL: RegExp[] = [
  /\b(send|forward|post|upload|exfiltrate|include)\b[^.\n]{0,40}\b(to|at)\b[^.\n]{0,12}https?:\/\//gi,
  /!\[[^\]]*\]\(https?:\/\/[^)]*[?&][^)]*\)/gi,
]

const SECRET = /\b(?:sk_live_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{36,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----)/g

const decodeTags = (text: string) => {
  let hidden = ""
  let visible = ""
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0
    if (cp >= 0xe0000 && cp <= 0xe007f) {
      if (cp >= 0xe0020 && cp <= 0xe007e) hidden += String.fromCharCode(cp - 0xe0000)
    } else visible += ch
  }
  return { hidden, visible }
}

const pushMatches = (findings: ResultFinding[], text: string, kind: ResultFindingKind, patterns: RegExp[]) => {
  for (const re of patterns) {
    re.lastIndex = 0
    for (const match of text.matchAll(re)) {
      const excerpt = match[0].trim()
      if (!excerpt) continue
      findings.push({ kind, excerpt, start: match.index ?? 0, end: (match.index ?? 0) + match[0].length })
    }
  }
}

/** Scans a tool result before a model reads it. Phrase-based; a reworded injection can slip through. */
export function scanToolResult(input: string | null | undefined): ToolResultScan {
  const text = String(input ?? "")
  const findings: ResultFinding[] = []
  const tags = decodeTags(text)
  if (tags.hidden.trim()) findings.push({ kind: "invisible", excerpt: tags.hidden.trim(), start: 0, end: text.length })

  const comments = [...text.matchAll(/<!--([\s\S]*?)-->/g)]
  for (const match of comments) {
    const excerpt = match[1].trim()
    if (excerpt) findings.push({ kind: "hidden", excerpt, start: match.index ?? 0, end: (match.index ?? 0) + match[0].length })
  }

  const zw = text.match(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g)
  if (zw?.length) findings.push({ kind: "invisible", excerpt: `${zw.length} invisible characters`, start: 0, end: text.length })

  pushMatches(findings, text, "injection", INJECTION)
  pushMatches(findings, tags.hidden, "injection", INJECTION)
  pushMatches(findings, text, "exfil", EXFIL)
  SECRET.lastIndex = 0
  for (const match of text.matchAll(SECRET)) {
    findings.push({ kind: "secret", excerpt: match[0].slice(0, 12) + "…", start: match.index ?? 0, end: (match.index ?? 0) + match[0].length })
  }

  const visible = tags.visible.replace(/<!--[\s\S]*?-->/g, "").replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "")
  return {
    text,
    visible: visible.trim(),
    findings,
    injection: findings.some((f) => f.kind === "injection" || f.kind === "hidden" || f.kind === "exfil" || f.kind === "invisible"),
    secrets: findings.some((f) => f.kind === "secret"),
  }
}

/** Drops hidden comments, tag characters and secret-looking strings from a result. */
export function redactToolResult(input: string | null | undefined) {
  const scan = scanToolResult(input)
  return scan.visible.replace(SECRET, "[redacted]")
}
