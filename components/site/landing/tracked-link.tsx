"use client"

import Link from "next/link"
import type * as React from "react"

import { trackCtaClick } from "@/lib/analytics"
import { track } from "@/lib/track"

/**
 * A Next.js link (or in-page anchor) that records a `cta_click` with a fixed name.
 * In-page anchors (`#playground`) scroll smoothly unless the visitor prefers reduced motion.
 */
export function TrackedLink({
  href,
  cta,
  surface,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  onPointerCancel,
  ref,
}: {
  href: string
  cta: string
  surface: string
  className?: string
  children: React.ReactNode
  onPointerMove?: React.PointerEventHandler<HTMLAnchorElement>
  onPointerLeave?: React.PointerEventHandler<HTMLAnchorElement>
  onPointerCancel?: React.PointerEventHandler<HTMLAnchorElement>
  ref?: React.Ref<HTMLAnchorElement>
}) {
  const onClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    trackCtaClick({ cta, surface })
    track("cta_click", { cta, surface, href })
    if (href.includes("github.com")) track("github_click", { surface, href })
    if (!href.startsWith("#")) return
    const target = document.getElementById(href.slice(1))
    if (!target) return
    event.preventDefault()
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    history.replaceState(null, "", href)
  }

  if (href.startsWith("#")) {
    return (
      <a ref={ref} href={href} onClick={onClick} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onPointerCancel={onPointerCancel} className={className}>
        {children}
      </a>
    )
  }
  return (
      <Link ref={ref} href={href} onClick={onClick} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onPointerCancel={onPointerCancel} className={className}>
      {children}
    </Link>
  )
}
