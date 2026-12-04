// Records git commit dates for the files that render sitemap URLs.
// Run from a full clone after content changes: node scripts/stamp-sitemap-dates.mjs
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const out = execFileSync(
  "git",
  ["log", "--name-only", "--pretty=format:%cI", "--", "app", "registry/default", "components/site/landing", "components/site/top-bar.tsx", "components/site/site-shell.tsx", "lib/guides.ts", "lib/use-cases.ts"],
  { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
)

const latest = {}
let current = null
for (const line of out.split("\n")) {
  if (!line.trim()) continue
  if (/^\d{4}-\d{2}-\d{2}T/.test(line)) {
    current = new Date(line).toISOString()
    continue
  }
  if (current && latest[line] === undefined) latest[line] = current
}

const files = {}
const dirs = {}
const bump = (dir, iso) => {
  if (!dirs[dir] || iso > dirs[dir]) dirs[dir] = iso
}

const SHELL = new Set([
  "app/globals.css",
  "components/site/top-bar.tsx",
  "components/site/site-shell.tsx",
])

for (const [file, iso] of Object.entries(latest)) {
  if (file.endsWith("/page.tsx") || file === "lib/guides.ts" || file === "lib/use-cases.ts" || SHELL.has(file)) files[file] = iso
  if (file.startsWith("components/site/landing/")) bump("components/site/landing", iso)
  const component = file.match(/^registry\/default\/([^/]+)\//)
  if (component) bump(`registry/default/${component[1]}`, iso)
}

const target = path.join(root, "lib/sitemap-dates.json")
fs.writeFileSync(target, JSON.stringify({ files, dirs }, null, 2) + "\n")
console.log(`sitemap-dates.json: ${Object.keys(files).length} files, ${Object.keys(dirs).length} directories`)
