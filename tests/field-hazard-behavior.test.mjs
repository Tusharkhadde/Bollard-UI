/**
 * Behavior lock for shared field-hazard chrome and the four security field helpers.
 * Presentation may change; these exports must keep working.
 */
import assert from "node:assert/strict"
import { build } from "esbuild"
import fs from "node:fs/promises"
import path from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const tmpDir = path.join(root, ".tmp-field-hazard-tests")

async function bundle(rel, extraAlias = {}) {
  await fs.mkdir(tmpDir, { recursive: true })
  const entry = path.join(root, rel)
  const out = path.join(tmpDir, `${path.basename(rel, path.extname(rel))}.mjs`)
  await build({
    entryPoints: [entry],
    outfile: out,
    bundle: true,
    format: "esm",
    platform: "node",
    jsx: "automatic",
    packages: "external",
    alias: {
      "@/lib/utils": path.join(root, "lib/utils.ts"),
      "@/registry/default/field-hazard-status/field-hazard-status": path.join(
        root,
        "registry/default/field-hazard-status/field-hazard-status.tsx",
      ),
      ...extraAlias,
    },
  })
  return import(pathToFileURL(out).href + `?t=${Date.now()}`)
}

test("mapFieldState never invents passed", async () => {
  const { mapFieldState } = await bundle("registry/default/field-hazard-status/validation-state.ts")
  assert.equal(mapFieldState({}), "idle")
  assert.equal(mapFieldState({ warning: true }), "warning")
  assert.equal(mapFieldState({ failed: true, warning: true }), "failed")
  assert.equal(mapFieldState({ pending: true, failed: true }), "checking")
  assert.equal(mapFieldState({ passed: true }), "passed")
  assert.equal(mapFieldState({ warning: true, passed: true }), "warning")
})

test("password helpers keep Caps Lock / layout / space signals", async () => {
  const mod = await bundle("registry/default/password-input/password-input.tsx")
  assert.equal(mod.foreignScript("Пароль"), "Cyrillic")
  assert.equal(mod.foreignScript("secret"), null)
  assert.equal(mod.edgeSpaces("  abc"), "start")
  assert.equal(mod.edgeSpaces("abc  "), "end")
  assert.equal(mod.edgeSpaces("  abc  "), "both")
  assert.equal(mod.edgeSpaces("abc"), null)
})

test("email helpers still suggest domains and complete while typing", async () => {
  const mod = await bundle("registry/default/email-input/email-input.tsx")
  assert.equal(mod.suggestEmailDomain("priya@gmial.com"), "gmail.com")
  assert.deepEqual(mod.completeEmailDomain("rahul@gm").slice(0, 1), ["gmail.com"])
  assert.match(mod.findEmailProblem("a@@b.com").message, /@/)
})

test("amount helpers flag zero slips without changing maths", async () => {
  const mod = await bundle("registry/default/amount-input/amount-input.tsx")
  assert.equal(mod.zerosOff(250000, 25000), 1)
  assert.equal(mod.zerosOff(2500, 25000), -1)
  assert.equal(mod.zerosOff(25000, 25000), 0)
  assert.match(mod.numberToWords(12, "indian"), /twelve/)
})

test("FieldNotice renders hazard chrome for warning state", async () => {
  const { FieldNotice } = await bundle("registry/default/field-hazard-status/field-hazard-status.tsx")
  const html = renderToStaticMarkup(createElement(FieldNotice, { state: "warning" }, "Caps Lock is on."))
  assert.match(html, /data-field-notice="warning"/)
  assert.match(html, /Caps Lock is on/)
})
