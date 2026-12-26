"use client"

import * as React from "react"

import {
  BlastRadiusChip,
  ConsequenceBoard,
  ConsequenceSentence,
  FieldHazardStatus,
  FieldNotice,
  IrreversibilityMeter,
  RadiusDiff,
  fieldControlClass,
  fieldFixClass,
  mapFieldState,
} from "@/registry/default/field-hazard-status/field-hazard-status"

const states = ["idle", "checking", "passed", "warning", "failed"] as const

export function Demo() {
  const [value, setValue] = React.useState("alex@gmial.con")
  const warning = /gmial\.con$/i.test(value)
  const uiState = mapFieldState({ warning, passed: value.includes("@") && !warning })

  return (
    <div className="grid w-full max-w-lg gap-5">
      <div className="grid gap-2">
        {states.map((state) => (
          <FieldHazardStatus
            key={state}
            state={state}
            title={
              state === "idle"
                ? "Waiting for a value"
                : state === "checking"
                  ? "Checking the address"
                  : state === "passed"
                    ? "Address looks reachable"
                    : state === "warning"
                      ? "This domain is one letter off"
                      : "This address cannot receive mail"
            }
            detail={state === "idle" ? "Idle is not a pass." : undefined}
          />
        ))}
      </div>

      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Work email</span>
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          data-state={uiState === "idle" ? undefined : uiState}
          className={fieldControlClass}
        />
        {warning && (
          <FieldNotice
            state="warning"
            action={
              <button type="button" className={fieldFixClass} onClick={() => setValue("alex@gmail.com")}>
                Use gmail.com
              </button>
            }
          >
            gmial.con is one letter off gmail.com.
          </FieldNotice>
        )}
      </label>

      <div className="flex flex-wrap gap-1.5">
        <BlastRadiusChip tone="neutral" label="People · this inbox" />
        <BlastRadiusChip tone="warning" label="Mail · receipts" />
        <BlastRadiusChip tone="passed" label="Fix · one tap" />
      </div>

      <ConsequenceSentence state="warning">A mistyped domain means the receipt never arrives.</ConsequenceSentence>

      <RadiusDiff leftLabel="Typed" rightLabel="Usual" left="gmial.con" right="gmail.com" />

      <IrreversibilityMeter value={0.35} label="Easy to fix before send" />

      <ConsequenceBoard
        aria-label="Gets in and stays out"
        leftTitle="Gets in"
        rightTitle="Stays out"
        left={<code className="font-mono text-xs">alex@gmail.com</code>}
        right={<code className="font-mono text-xs">alex@gmial.con</code>}
      />
    </div>
  )
}
