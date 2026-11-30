"use client"
import * as React from "react"
import { ArrowDown } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { trackCtaClick } from "@/lib/analytics"
import { track } from "@/lib/track"
import { cn } from "@/lib/utils"

export function MagneticCta({className}:{className:string}) {
  const ref=React.useRef<HTMLAnchorElement>(null)
  const reduced=useReducedMotion()
  const move=(e:React.PointerEvent<HTMLAnchorElement>)=>{
    if(reduced||e.pointerType!=="mouse")return
    const r=e.currentTarget.getBoundingClientRect()
    const x=Math.max(-8,Math.min(8,(e.clientX-(r.left+r.width/2))*0.12))
    const y=Math.max(-8,Math.min(8,(e.clientY-(r.top+r.height/2))*0.12))
    e.currentTarget.style.transform=`translate3d(${x}px,${y}px,0)`
  }
  const reset=(e:React.PointerEvent<HTMLAnchorElement>)=>{e.currentTarget.style.transform="translate3d(0,0,0)"}
  return <a ref={ref} href="#playground" onClick={()=>{trackCtaClick({cta:"try_it_live",surface:"hero"});track("cta_click",{cta:"try_it_live",surface:"hero",href:"#playground"})}} onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset} className={cn(className,"transition-transform duration-150 motion-reduce:transform-none")}>Try to break it <ArrowDown aria-hidden /></a>
}
