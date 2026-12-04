# Safe SaaS flow

A compact reference for a settings page that protects a money transfer and a destructive workspace action. It is intentionally local-only: replace the `onSend` and `onDelete` callbacks with your authenticated, server-enforced requests.

## Install

Requires React 19 and Tailwind CSS v4. `@bollard` is in the official shadcn registry index:

```bash
npx shadcn@latest add @bollard/fintech-pack @bollard/danger-zone-pack
```

If the namespace does not resolve, merge this into `components.json` and run the same command:

```json
{
  "registries": {
    "@bollard": "https://bollard-ui.vercel.app/r/{name}.json"
  }
}
```

Copy `safe-transfer-form.tsx` into a client component and adapt its imports to the paths selected by your shadcn configuration.

## Safety boundary

The components improve recognition, confirmation and recovery in the browser. They do not authorize requests, guarantee idempotency or delete data. Keep those controls on the server.
