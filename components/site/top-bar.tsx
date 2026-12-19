"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, Search, Star } from "lucide-react"
import { m, useReducedMotion, useScroll, useSpring } from "motion/react"
import * as React from "react"

import { glideSpring } from "@/lib/motion"
import { REPO_URL } from "@/lib/site"
import { cn } from "@/lib/utils"
import { track } from "@/lib/track"
import { EnvironmentBadge } from "@/registry/default/environment-badge/environment-badge"
import { GithubIcon } from "./github-icon"
import { Logo } from "./logo"
import { useSite } from "./site-shell"
import { AccentMenu, ThemeButton } from "./theme"

const navLink =
  "relative rounded-md px-2.5 py-1.5 text-[13px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"

/**
 * Sticky site header: logo, primary nav, ⌘K search, GitHub and the theme switch.
 * Blurred translucent background with a hairline bottom border. Below lg the
 * menu button opens the drawer (the docs sidebar).
 */
export function TopBar({ env, githubBadge }: { env?: string; githubBadge?: React.ReactNode }) {
  const [condensed, setCondensed] = React.useState(false)
  const [progressReady, setProgressReady] = React.useState(false)
  React.useEffect(() => setProgressReady(true), [])
  React.useEffect(() => {
    const update = () => setCondensed(window.scrollY > 24)
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 320, damping: 36, restDelta: 0.001 })
  const [hoveredNav, setHoveredNav] = React.useState<string | null>(null)
  const { openSearch, openDrawer } = useSite()
  const pathname = usePathname()
  const nav = [
    { href: "/components", label: "Components", active: pathname.startsWith("/components") },
    { href: "/docs", label: "Docs", active: pathname === "/docs" },
    { href: "/playground", label: "Playground", active: pathname === "/playground" },
    { href: "/#flows", label: "Flows", active: false },
    { href: "/agent-safety", label: "Agent safety", badge: "HITL", active: pathname === "/agent-safety" },
  ]
  return (
    <header className={cn("sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65 transition-[background-color,box-shadow] duration-250", condensed && "bg-background/95 shadow-[var(--shadow-sm)]")}>
      <div className={cn("mx-auto flex max-w-[90rem] items-center gap-2 px-4 transition-[height] duration-250 ease-[cubic-bezier(0.2,0.9,0.3,1)] sm:px-6", condensed ? "h-12" : "h-14")}>
        <button
          type="button"
          onClick={openDrawer}
          aria-label="Open navigation"
          data-drawer-trigger
          className="bollard-press -ml-1.5 grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 xl:hidden"
        >
          <Menu className="size-4" aria-hidden />
        </button>
        <Logo />
        {env && <EnvironmentBadge env={env} variant="badge" className="ml-1 hidden sm:inline-flex" />}
        <nav
          aria-label="Main"
          onPointerLeave={() => setHoveredNav(null)}
          className="ml-4 hidden items-center gap-0.5 xl:flex"
        >
          {nav.map((item) => {
            const highlighted = hoveredNav === item.href || (hoveredNav === null && item.active)
            return (
              <Link
                key={item.href}
                href={item.href}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHoveredNav(item.href)}
                onFocus={() => setHoveredNav(item.href)}
                onBlur={() => setHoveredNav(null)}
                aria-current={item.active ? "page" : undefined}
                className={cn(navLink, "bollard-press", item.active && "text-foreground")}
              >
                {highlighted && (
                  <m.span
                    layoutId={reduce ? undefined : "topbar-nav-indicator"}
                    transition={glideSpring}
                    aria-hidden
                    className="absolute inset-0 -z-10 rounded-md bg-accent/80"
                  />
                )}
                {item.active && (
                  <m.span
                    layoutId={reduce ? undefined : "topbar-nav-rail"}
                    transition={glideSpring}
                    aria-hidden
                    className="absolute inset-x-2.5 -bottom-[11px] h-[2px] rounded-full bg-brand"
                  />
                )}
                {item.label}
                {item.badge && <span className="ml-1.5 rounded-full border border-brand/30 bg-brand/10 px-1.5 py-0.5 font-mono text-[9px] tracking-wide text-brand">{item.badge}</span>}
              </Link>
            )
          })}
          {(
            <a href={REPO_URL} onClick={() => track("github_click", { surface: "nav" })} className={cn(navLink, "bollard-press")}>
              <Star className="mr-1 inline size-3.5 transition-transform duration-150 group-hover:scale-110" aria-hidden />Star on GitHub
            </a>
          )}
          {githubBadge}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => { track("search_open", { surface: "nav" }); openSearch() }}
            data-search-trigger
            aria-label="Search components"
            aria-keyshortcuts="Meta+K Control+K"
            className="bollard-press flex h-8 items-center gap-2 rounded-md border bg-surface px-2 text-[13px] text-muted-foreground outline-none hover:border-border-strong hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:w-56 sm:px-2.5 lg:w-64"
          >
            <Search className="size-3.5 shrink-0" aria-hidden />
            <span className="hidden flex-1 text-left sm:inline">Search components…</span>
            <kbd className="pointer-events-none hidden h-5 items-center rounded border bg-background px-1.5 font-mono text-[10px] font-medium sm:pointer-fine:inline-flex">
              ⌘K
            </kbd>
          </button>
          {(
            <a
              href={REPO_URL}
              aria-label="Bollard UI on GitHub"
              className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 md:hidden"
            >
              <GithubIcon className="size-4" />
            </a>
          )}
          <ThemeButton />
          <AccentMenu />
        </div>
      </div>
      {progressReady && !reduce && (
        <m.div
          aria-hidden
          data-scroll-progress=""
          style={{ scaleX: progress, transformOrigin: "0% 50%" }}
          className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-[2px] bg-gradient-to-r from-brand/70 via-brand to-brand/90 opacity-85"
        />
      )}
    </header>
  )
}
