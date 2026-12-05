import assert from "node:assert/strict"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const bundled = await build({
  entryPoints: [path.join(root, "lib/implementation-context.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
})
const { buildImplementationContext } = await import(
  `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`
)

test("implementation context gives an agent install, actual targets, dependencies, usage, and server boundary", () => {
  const context = buildImplementationContext({
    name: "amount-input",
    title: "Amount Input",
    targets: ["@ui/amount-input.tsx", "@components/amount-input/amount-words.ts"],
    dependencies: ["lucide-react", "motion"],
    registryDependencies: ["@bollard/amount-in-words"],
    usage: 'import { AmountInput } from "@/components/ui/amount-input"\n<AmountInput label="Amount" />',
    propNames: ["label", "value", "typical", "onValueChange"],
    limitations: ["Client-side warning can be bypassed."],
    serverGuidance: "Validate and authorize the payment on the server.",
  })

  for (const expected of [
    "Implementation context: Amount Input (amount-input)",
    "npx shadcn@latest add @bollard/amount-input",
    "@ui/amount-input.tsx",
    "@components/amount-input/amount-words.ts",
    "lucide-react, motion",
    "@bollard/amount-in-words",
    "AmountInput label=",
    "value, typical",
    "Client-side warning can be bypassed.",
    "Validate and authorize the payment on the server.",
  ]) assert.ok(context.includes(expected), `missing ${expected}`)
})

test("implementation context never includes arbitrary visitor-provided field values", () => {
  const context = buildImplementationContext({ name: "email-input", title: "Email Input", targets: [], dependencies: [], registryDependencies: [], usage: "<EmailInput />", propNames: [] })
  assert.doesNotMatch(context, /api[_-]?key|secret|token/i)
})
