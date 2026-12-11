/**
 * Behavior lock for password-policy-input validation logic.
 * These tests must pass before and after any presentation-layer UI redesign.
 */
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const bundled = await build({
  entryPoints: [path.join(root, "registry/default/password-policy-input/policy.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
})
const policy = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`)

const { NIST_POLICY, sanitizePolicy, auditPasswordPolicy, trySamples } = policy

test("NIST defaults produce zero findings", () => {
  assert.deepEqual(auditPasswordPolicy(NIST_POLICY), [])
  assert.deepEqual(auditPasswordPolicy({}), [])
})

test("sanitizePolicy fills missing fields from NIST defaults", () => {
  const cleaned = sanitizePolicy({ minLength: 4 })
  assert.equal(cleaned.minLength, 4)
  assert.equal(cleaned.maxLength, NIST_POLICY.maxLength)
  assert.equal(cleaned.allowPaste, true)
  assert.equal(cleaned.breachCheck, true)
})

test("sanitizePolicy rejects negative and NaN lengths", () => {
  const cleaned = sanitizePolicy({ minLength: -3, maxLength: Number.NaN, expiryDays: -1 })
  assert.equal(cleaned.minLength, NIST_POLICY.minLength)
  assert.equal(cleaned.maxLength, NIST_POLICY.maxLength)
  assert.equal(cleaned.expiryDays, 0)
})

test("composition rules are SHALL findings with a clear fix", () => {
  const findings = auditPasswordPolicy({ requireUppercase: true, requireDigit: true })
  const composition = findings.find((f) => f.id === "composition")
  assert.ok(composition)
  assert.equal(composition.level, "shall")
  assert.deepEqual(composition.fix, {
    requireUppercase: false,
    requireLowercase: false,
    requireDigit: false,
    requireSymbol: false,
  })
})

test("forced expiry is a SHALL finding", () => {
  const findings = auditPasswordPolicy({ expiryDays: 90 })
  assert.ok(findings.some((f) => f.id === "expiry" && f.level === "shall" && f.fix.expiryDays === 0))
})

test("min length depends on MFA", () => {
  const withoutMfa = auditPasswordPolicy({ minLength: 10, mfaRequired: false })
  assert.ok(withoutMfa.some((f) => f.id === "min-length" && f.fix.minLength === 15))

  const withMfa = auditPasswordPolicy({ minLength: 10, mfaRequired: true })
  assert.equal(withMfa.some((f) => f.id === "min-length"), false)

  const withMfaTooShort = auditPasswordPolicy({ minLength: 6, mfaRequired: true })
  assert.ok(withMfaTooShort.some((f) => f.id === "min-length" && f.fix.minLength === 8))
})

test("blocked paste is SHOULD; missing breach check is SHALL", () => {
  const findings = auditPasswordPolicy({ allowPaste: false, breachCheck: false })
  assert.ok(findings.some((f) => f.id === "paste" && f.level === "should"))
  assert.ok(findings.some((f) => f.id === "breach" && f.level === "shall"))
})

test("security questions and hints are SHALL findings", () => {
  const findings = auditPasswordPolicy({ securityQuestions: true, passwordHints: true })
  assert.ok(findings.some((f) => f.id === "questions" && f.level === "shall"))
  assert.ok(findings.some((f) => f.id === "hints" && f.level === "shall"))
})

test("rate limit 0 or above 100 is SHALL", () => {
  assert.ok(auditPasswordPolicy({ maxFailedAttempts: 0 }).some((f) => f.id === "rate-limit"))
  assert.ok(auditPasswordPolicy({ maxFailedAttempts: 250 }).some((f) => f.id === "rate-limit"))
  assert.equal(auditPasswordPolicy({ maxFailedAttempts: 100 }).some((f) => f.id === "rate-limit"), false)
})

test("max below min is SHALL; max under 64 alone is SHOULD", () => {
  const below = auditPasswordPolicy({ minLength: 20, maxLength: 10 })
  assert.ok(below.some((f) => f.id === "max-below-min" && f.level === "shall"))
  assert.equal(below.some((f) => f.id === "max-length"), false)

  const shortMax = auditPasswordPolicy({ maxLength: 32 })
  assert.ok(shortMax.some((f) => f.id === "max-length" && f.level === "should"))
})

test("trySamples accepts and refuses based on configured rules only", () => {
  const compositionPolicy = sanitizePolicy({
    minLength: 8,
    requireUppercase: true,
    requireDigit: true,
    breachCheck: true,
  })
  const results = trySamples(compositionPolicy, ["Password1!", "short", "mango rickshaw monsoon tea", "UniquePass9"])
  const password1 = results.find((r) => r.password === "Password1!")
  assert.ok(password1)
  // Composition rules accept it, but the breach/common list refuses it when breachCheck is on.
  assert.equal(password1.common, true)
  assert.equal(password1.accepted, false)
  assert.ok(password1.reasons.includes("blocked"))

  const short = results.find((r) => r.password === "short")
  assert.equal(short.accepted, false)
  assert.ok(short.reasons.includes("short"))
  assert.ok(short.reasons.includes("upper"))
  assert.ok(short.reasons.includes("digit"))

  const passphrase = results.find((r) => r.password === "mango rickshaw monsoon tea")
  assert.equal(passphrase.accepted, false)
  assert.ok(passphrase.reasons.includes("upper"))
  assert.ok(passphrase.reasons.includes("digit"))

  const unique = results.find((r) => r.password === "UniquePass9")
  assert.equal(unique.accepted, true)
  assert.equal(unique.common, false)
  assert.deepEqual(unique.reasons, [])
})

test("applying every finding fix clears the audit", () => {
  let policy = sanitizePolicy({
    requireUppercase: true,
    expiryDays: 30,
    minLength: 6,
    maxLength: 20,
    allowPaste: false,
    breachCheck: false,
    securityQuestions: true,
    passwordHints: true,
    maxFailedAttempts: 0,
  })
  let findings = auditPasswordPolicy(policy)
  assert.ok(findings.length > 0)
  for (const finding of findings) {
    policy = sanitizePolicy({ ...policy, ...finding.fix })
    findings = auditPasswordPolicy(policy)
  }
  assert.deepEqual(findings, [])
})

test("component module keeps public validation exports", () => {
  const source = fs.readFileSync(path.join(root, "registry/default/password-policy-input/password-policy-input.tsx"), "utf8")
  assert.match(source, /export \{\s*auditPasswordPolicy,\s*NIST_POLICY,\s*sanitizePolicy,\s*trySamples/s)
  assert.match(source, /export function PasswordPolicyInput/)
  assert.match(source, /export const PASSWORD_POLICY_MESSAGES/)
  assert.match(source, /export interface PasswordPolicyInputProps/)
  assert.match(source, /export type PasswordPolicyMessages/)
})

const uiBundled = await build({
  entryPoints: [path.join(root, "registry/default/password-policy-input/validation-ui.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
})
const validationUi = await import(`data:text/javascript;base64,${Buffer.from(uiBundled.outputFiles[0].text).toString("base64")}`)

test("mapValidationToUiState never reports passed while findings exist", () => {
  const { mapValidationToUiState, nistClearScore, NIST_CHECK_TOTAL } = validationUi
  assert.equal(mapValidationToUiState({ findings: [] }), "passed")
  assert.equal(mapValidationToUiState({ findings: [{ level: "should" }] }), "warning")
  assert.equal(mapValidationToUiState({ findings: [{ level: "shall" }] }), "failed")
  assert.equal(mapValidationToUiState({ findings: [{ level: "shall" }, { level: "should" }], pending: true }), "checking")
  assert.notEqual(mapValidationToUiState({ findings: [{ level: "shall" }] }), "passed")
  assert.notEqual(mapValidationToUiState({ findings: [{ level: "should" }] }), "passed")

  const score = nistClearScore([{ id: "composition" }, { id: "paste" }])
  assert.equal(score.total, NIST_CHECK_TOTAL)
  assert.equal(score.clear, NIST_CHECK_TOTAL - 2)
})
