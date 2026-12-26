// Bollard UI — patch-apply-review · MIT licence · https://bollard-ui.vercel.app/components/patch-apply-review

export interface PatchFile {
  path: string
  additions?: string
  deletions?: string
}

export type PatchRisk = "ok" | "warn" | "danger"

export interface PatchFinding {
  path: string
  risk: PatchRisk
  reason: string
}

const SECRET = /\b(?:sk_live_[A-Za-z0-9]{8,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|BEGIN (?:RSA |OPENSSH )?PRIVATE KEY)\b/
const PROD = /(^|\/)(prod|production)(\/|$)|(^|\/)\.env(\.|$)/i
const WORKFLOW = /(^|\/)\.github\/workflows\//i
const LOCK = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock)$/i
const INSTALL = /\b(postinstall|preinstall|curl\s+.+\|\s*(sh|bash)|wget\s+.+\|\s*(sh|bash))\b/i

/** Reviews a coding-agent patch before Apply. */
export function reviewPatch(files: PatchFile[] | null | undefined): PatchFinding[] {
  const findings: PatchFinding[] = []
  for (const file of files ?? []) {
    const path = file.path || ""
    const added = file.additions ?? ""
    if (SECRET.test(added)) findings.push({ path, risk: "danger", reason: "Adds a secret-looking value." })
    if (PROD.test(path)) findings.push({ path, risk: "danger", reason: "Touches production or an env file." })
    if (WORKFLOW.test(path)) findings.push({ path, risk: "warn", reason: "Changes a GitHub Actions workflow." })
    if (LOCK.test(path)) findings.push({ path, risk: "warn", reason: "Rewrites a lockfile." })
    if (INSTALL.test(added)) findings.push({ path, risk: "danger", reason: "Adds an install script or a pipe-to-shell." })
  }
  return findings
}

export function patchRisk(findings: PatchFinding[]): PatchRisk {
  if (findings.some((f) => f.risk === "danger")) return "danger"
  if (findings.length) return "warn"
  return "ok"
}
