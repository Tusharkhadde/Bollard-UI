import assert from "node:assert/strict"
import { build } from "esbuild"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const bundled = await build({
  entryPoints: [path.join(root, "lib", "mcp-tools.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
})
const tools = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`)

test("search uses the site ranking and returns the same install command", () => {
  const result = tools.searchComponents("caps lock password", 5)
  assert.equal(result.fallback, false)
  assert.equal(result.results[0].name, "password-input")
  assert.equal(result.results[0].install, "npx shadcn@latest add @bollard/password-input")
  assert.ok(result.results[0].docs.endsWith("/components/password-input"))
})

test("get_component returns props, limits, and no demo unless asked", () => {
  const card = tools.getComponent("password-policy-input")
  assert.equal(card.name, "password-policy-input")
  assert.ok(card.catches.length > 0)
  assert.ok(card.props.some((prop) => prop.name === "onSave"))
  assert.equal(card.demo, null)
  assert.equal(card.install, "npx shadcn@latest add @bollard/password-policy-input")

  const withDemo = tools.getComponent("password-policy-input", true)
  assert.match(withDemo.demo, /PasswordPolicyInput/)
})

test("unknown component names suggest a real one instead of inventing a card", () => {
  const missing = tools.getComponent("not-a-bollard-widget")
  assert.equal(missing.error, "not_found")
  assert.ok(Array.isArray(missing.suggestions))
  assert.ok(missing.suggestions.length > 0)
  assert.equal(missing.suggestions[0].install.startsWith("npx shadcn@latest add @bollard/"), true)
})

test("list_components filters by the same category names as the catalog", () => {
  const listed = tools.listComponents("Validators", 5)
  assert.ok(listed.categories.includes("Validators"))
  assert.ok(listed.components.every((item) => item.category === "Validators"))
  assert.equal(listed.components.length, 5)
  assert.ok(listed.total > 5)
})
