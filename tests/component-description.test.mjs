import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const bundled = await build({
  entryPoints: [path.join(root, "lib/component-description.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  alias: { "@": root },
})
const mod = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`)

const registry = JSON.parse(fs.readFileSync(path.join(root, "registry.json"), "utf8"))

test("component meta descriptions name the mistake, a use case, and the install command", () => {
  const seen = new Set()
  for (const item of registry.items) {
    if (!fs.existsSync(path.join(root, "components", "demos", `${item.name}.tsx`))) continue
    const meta = item.meta ?? {}
    const description = mod.componentMetaDescription({
      name: item.name,
      description: item.description,
      category: item.categories?.[0] ?? "More",
      stops: meta.stops,
      summary: meta.summary,
      catches: meta.catches,
      flows: meta.flows,
    })
    assert.ok(description.length <= 160, `${item.name} is ${description.length} chars: ${description}`)
    assert.match(description, new RegExp(`npx shadcn@latest add @bollard/${item.name}$`))
    assert.match(description, /^Stops /)
    assert.equal(seen.has(description), false, `duplicate description for ${item.name}`)
    seen.add(description)
  }

  const amount = mod.componentMetaDescription({
    name: "amount-input",
    description: "Groups digits",
    category: "Validators",
    stops: "Extra zero on a transfer",
    flows: ["checkout", "india", "forms"],
    catches: ["An extra or missing zero"],
  })
  assert.match(amount, /extra zero on a transfer/)
  assert.match(amount, /checkout and payments/)
  assert.match(amount, /npx shadcn@latest add @bollard\/amount-input/)
})
