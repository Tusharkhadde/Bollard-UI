"use client"

import { VendorBankChange } from "@/registry/default/vendor-bank-change/vendor-bank-change"

export function Demo() {
  return (
    <div className="w-full max-w-lg">
      <VendorBankChange
        vendor="Northwind Supplies"
        previous={{ bank: "HDFC Bank", account: "501002348811", code: "HDFC0001234" }}
        next={{ bank: "Axis Bank", account: "918020047712", code: "UTIB0000456" }}
        knownPhone="+91 22 4001 2200"
        requestPhone="+91 98 1100 4411"
        knownEmail="accounts@northwind.example"
        requestFrom="accounts@northwind.example"
      />
    </div>
  )
}
