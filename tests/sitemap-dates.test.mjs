import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dates = JSON.parse(fs.readFileSync(path.join(root, "lib/sitemap-dates.json"), "utf8"))
const sitemap = fs.readFileSync(path.join(root, "app/sitemap.ts"), "utf8")

test("sitemap lastmod comes from per-file git dates, including the landing redesign", () => {
  assert.match(sitemap, /latestIso/)
  assert.match(sitemap, /PAGE_SOURCES/)
  assert.equal(dates.files["app/(site)/page.tsx"].slice(0, 10), "2026-11-30")
  assert.equal(dates.dirs["components/site/landing"].slice(0, 10), "2026-11-30")
  assert.equal(dates.files["app/globals.css"].slice(0, 10), "2026-11-30")
  assert.equal(dates.files["components/site/top-bar.tsx"].slice(0, 10), "2026-11-30")
  assert.match(sitemap, /SHELL_SOURCES/)
  assert.ok(dates.files["app/(site)/(docs)/docs/page.tsx"] > "2026-11-17")
  assert.ok(dates.dirs["registry/default/amount-input"])
  const pageDates = new Set(Object.values(dates.files))
  assert.ok(pageDates.size > 3, "page dates should not all be one fallback day")
})
