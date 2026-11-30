"use client"
import * as React from "react"
import { useReducedMotion } from "motion/react"
import { installCommand } from "@/lib/install"

const command=installCommand("amount-input")
const printed=["✔ Added amount-input.tsx","✔ Copied source into components/ui/amount-input.tsx"]
export function InstallTerminal(){
 const reduce=useReducedMotion();const [count,setCount]=React.useState(0);const [showFiles,setShowFiles]=React.useState(false)
 React.useEffect(()=>{if(reduce){setCount(command.length);setShowFiles(true);return}let i=0;const timer=window.setInterval(()=>{i++;setCount(i);if(i>=command.length){window.clearInterval(timer);setTimeout(()=>setShowFiles(true),250)}},28);return()=>window.clearInterval(timer)},[reduce])
 return <div className="min-h-28 rounded-xl border border-white/10 bg-neutral-950 p-4 font-mono text-xs text-neutral-100" aria-live="polite"><p><span className="text-emerald-300">$ </span>{command.slice(0,count)}<span aria-hidden className="text-amber-300">{count<command.length?"▍":""}</span></p><div className="mt-2 min-h-10 text-white/60">{showFiles&&printed.map(line=><p key={line}>{line}</p>)}</div></div>
}
