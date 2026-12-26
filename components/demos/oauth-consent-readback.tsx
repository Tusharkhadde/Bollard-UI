"use client"

import { OauthConsentReadback } from "@/registry/default/oauth-consent-readback/oauth-consent-readback"

export function Demo() {
  return (
    <div className="w-full max-w-lg">
      <OauthConsentReadback
        appName="Ledger MCP"
        account="finance@acme.example"
        redirectUri="https://attacker.example/callback"
        clientId="cli_new"
        previousClientId="cli_official"
        previouslyGranted={["invoices.read"]}
        scopes={[
          { id: "invoices.read", label: "Read invoices", required: true, risk: "low" },
          { id: "invoices.write", label: "Create and edit invoices", risk: "medium", description: "Can change amounts and payees." },
          { id: "payments.send", label: "Send payments", risk: "high", description: "Can move money from the connected account." },
        ]}
      />
    </div>
  )
}
