import type { Metadata } from "next"

import { RichGuideArticle } from "@/components/site/rich-guide"

const title = "Using Bollard UI with React Hook Form, TanStack Form & Zod"
const description =
  "Copy-paste TypeScript recipes for wiring EmailInput, AmountInput, and SafeSubmit into React Hook Form or TanStack Form with Zod validation."

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/guides/react-hook-form-tanstack-zod" },
  openGraph: {
    title: `${title} | Bollard UI`,
    description,
    url: "/guides/react-hook-form-tanstack-zod",
    type: "article",
  },
  twitter: { title: `${title} | Bollard UI`, description, card: "summary_large_image" },
}

const sections = [
  {
    title: "Keep one source of truth for form state",
    paragraphs: [
      "Zod checks whether a value matches your schema. React Hook Form and TanStack Form manage field state, validation timing, and submission. Bollard UI sits directly inside those forms as the visible field or submit control to catch human slips — like a misspelled email domain, an extra zero on a payment, or a double-clicked submit button.",
      "Do not keep a separate useState mirror beside your form library. Pass the controlled value and change handler straight from Controller (React Hook Form) or form.Field (TanStack Form) so every one-tap fix writes directly back into your form state.",
    ],
  },
  {
    title: "React Hook Form + Zod recipe",
    paragraphs: [
      "Use zodResolver for schema checks (required fields, numeric bounds, and formats) and wrap controlled Bollard fields with Controller. When a user taps “Use gmail.com” or fixes an extra zero, field.onChange updates React Hook Form immediately and clears stale errors.",
    ],
    code: {
      filename: "TransferFormRHF.tsx",
      source: `"use client"

import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"

import { AmountInput } from "@/components/ui/amount-input"
import { EmailInput } from "@/components/ui/email-input"
import { SafeSubmit } from "@/components/ui/safe-submit"

const transferSchema = z.object({
  receiptEmail: z.string().email("Enter a valid email address."),
  amount: z.number({ message: "Enter an amount." }).positive("Amount must be greater than 0."),
})

type TransferValues = z.infer<typeof transferSchema>

export function TransferFormRHF() {
  const { control, getValues, trigger } = useForm<TransferValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: { receiptEmail: "", amount: 24000 },
  })

  async function submitTransfer({ idempotencyKey }: { idempotencyKey: string }) {
    const valid = await trigger()
    if (!valid) throw new Error("Fix the highlighted fields before sending.")

    const response = await fetch("/api/transfers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(getValues()),
    })
    if (!response.ok) throw new Error("Transfer could not be completed.")
  }

  return (
    <form className="grid max-w-sm gap-4" onSubmit={(e) => e.preventDefault()}>
      <Controller
        name="receiptEmail"
        control={control}
        render={({ field, fieldState }) => (
          <EmailInput
            label="Receipt email"
            value={field.value}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            aria-invalid={fieldState.invalid || undefined}
          />
        )}
      />

      <Controller
        name="amount"
        control={control}
        render={({ field, fieldState }) => (
          <AmountInput
            label="Monthly rent"
            locale="en-IN"
            currency="INR"
            typical={24000}
            value={field.value}
            onValueChange={(next) => field.onChange(next ?? 0)}
            onBlur={field.onBlur}
            aria-invalid={fieldState.invalid || undefined}
          />
        )}
      />

      <SafeSubmit onSubmit={submitTransfer} pendingLabel="Sending…" successLabel="Transfer sent">
        Send transfer
      </SafeSubmit>
    </form>
  )
}`,
    },
  },
  {
    title: "TanStack Form + Zod recipe",
    paragraphs: [
      "TanStack Form integrates cleanly with Standard Schema validators like Zod. Render EmailInput and AmountInput inside form.Field and wire field.state.value to value and field.handleChange to onValueChange.",
      "Pair the form with SafeSubmit so rapid clicks or Enter-key spam collapse into one request carrying a single Idempotency-Key header.",
    ],
    code: {
      filename: "TransferFormTanStack.tsx",
      source: `"use client"

import { useForm } from "@tanstack/react-form"
import { z } from "zod"

import { AmountInput } from "@/components/ui/amount-input"
import { EmailInput } from "@/components/ui/email-input"
import { SafeSubmit } from "@/components/ui/safe-submit"

const transferSchema = z.object({
  receiptEmail: z.string().email("Enter a valid email address."),
  amount: z.number().positive("Amount must be greater than 0."),
})

export function TransferFormTanStack() {
  const form = useForm({
    defaultValues: { receiptEmail: "", amount: 24000 },
    validators: { onSubmit: transferSchema },
  })

  async function submitTransfer({ idempotencyKey }: { idempotencyKey: string }) {
    await form.validate("submit")
    if (!form.state.isValid) throw new Error("Fix the highlighted fields before sending.")

    const response = await fetch("/api/transfers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(form.state.values),
    })
    if (!response.ok) throw new Error("Transfer could not be completed.")
  }

  return (
    <form className="grid max-w-sm gap-4" onSubmit={(e) => e.preventDefault()}>
      <form.Field name="receiptEmail">
        {(field) => (
          <EmailInput
            label="Receipt email"
            value={field.state.value}
            onValueChange={field.handleChange}
            onBlur={field.handleBlur}
            aria-invalid={field.state.meta.errors.length > 0 || undefined}
          />
        )}
      </form.Field>

      <form.Field name="amount">
        {(field) => (
          <AmountInput
            label="Monthly rent"
            locale="en-IN"
            currency="INR"
            typical={24000}
            value={field.state.value}
            onValueChange={(next) => field.handleChange(next ?? 0)}
            onBlur={field.handleBlur}
            aria-invalid={field.state.meta.errors.length > 0 || undefined}
          />
        )}
      </form.Field>

      <SafeSubmit onSubmit={submitTransfer} pendingLabel="Sending…" successLabel="Transfer sent">
        Send transfer
      </SafeSubmit>
    </form>
  )
}`,
    },
  },
  {
    title: "Enforce the same schema and idempotency on the server",
    paragraphs: [
      "Client guardrails only stop honest human mistakes in the browser. Re-parse every request body with the same Zod schema in your route handler or server action, verify authentication and permissions, and persist the Idempotency-Key so retries after a dropped connection cannot execute the mutation twice.",
    ],
    code: {
      filename: "app/api/transfers/route.ts",
      source: `import { NextResponse } from "next/server"
import { z } from "zod"

const transferSchema = z.object({
  receiptEmail: z.string().email(),
  amount: z.number().positive(),
})

export async function POST(request: Request) {
  const idempotencyKey = request.headers.get("Idempotency-Key")
  if (!idempotencyKey) {
    return NextResponse.json({ error: "Missing Idempotency-Key header" }, { status: 400 })
  }

  const parsed = transferSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid transfer details" }, { status: 422 })
  }

  // Deduplicate by (userId, idempotencyKey) in your database before charging.
  return NextResponse.json({ ok: true, idempotencyKey })
}`,
    },
  },
]

export default function FormRecipesGuidePage() {
  return (
    <RichGuideArticle
      title={title}
      lead="Keep the form library and Zod schema you already use. Drop Bollard UI controls in as the visible fields and submit guard so human mistakes get caught before validation even runs."
      sections={sections}
      components={[
        { name: "email-input", label: "Email Input" },
        { name: "amount-input", label: "Amount Input" },
        { name: "safe-submit", label: "Safe Submit" },
        { name: "use-bollard-field", label: "useBollardField" },
      ]}
    />
  )
}
