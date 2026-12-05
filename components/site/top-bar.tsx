"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, Search, Star } from "lucide-react"
import * as React from "react"

import { REPO_URL } from "@/lib/site"
import { track } from "@/lib/track"
import { cn } from "@/lib/utils"
import { EnvironmentBadge } from "@/registry/default/environment-badge/environment-badge"
import { GithubIcon } from "./github-icon"
import { Logo } from "./logo"
import { useSite } from "./site-shell"
import { AccentMenu, ThemeButton } from "./theme"

const navLink =
  "relative rounded-md px-2.5 py-1.5 text-[13px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"

/**
 * Sticky site header: logo, primary nav, ⌘K search, GitHub and the theme switch.
 * Glass background that condenses on scroll. Star count badge is optional (>= 100).
 */
export function TopBar({ env, githubBadge }: { env?: string; githubBadge?: React.ReactNode }) {
  const [condensed, setCondensed] = React.useState(false)
  React.useEffect(() => {
    const update = () => setCondensed(window.scrollY > 24)
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])
  const { openSearch, openDrawer } = useSite()
  const pathname = usePathname()
  const nav = [
    { href: "/components", label: "Components", active: pathname.startsWith("/components") },
    { href: "/docs", label: "Docs", active: pathname === "/docs" },
    { href: "/#flows", label: "Flows", active: false },
    { href: "/agent-safety", label: "Agent safety", badge: "HITL", active: pathname === "/agent-safety" },
  ]
  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/55 transition-[height,background-color,box-shadow,border-color] duration-250",
        condensed && "border-border bg-background/92 shadow-[0_8px_30px_-18px_rgb(0_0_0/0.45)] supports-[backdrop-filter]:bg-background/80",
      )}
    >
      <div className={cn("mx-auto flex max-w-[90rem] items-center gap-2 px-4 transition-[height] duration-250 sm:px-6", condensed ? "h-12" : "h-14")}>
        <button
          type="button"
          onClick={openDrawer}
          aria-label="Open navigation"
          data-drawer-trigger
          className="-ml-1.5 grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 xl:hidden"
        >
          <Menu className="size-4" aria-hidden />
        </button>
        <Logo />
        {env && <EnvironmentBadge env={env} variant="badge" className="ml-1 hidden sm:inline-flex" />}
        <nav aria-label="Main" className="ml-4 hidden items-center gap-0.5 xl:flex">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={item.active ? "page" : undefined} className={cn(navLink, item.active && "text-foreground")}>
              {item.label}
              {item.badge && (
                <span className="ml-1.5 rounded-full border px-1.5 py-0.5 font-mono text-[9px] tracking-wide text-brand">{item.badge}</span>
              )}
            </Link>
          ))}
          <a href={REPO_URL} onClick={() => track("github_click", { surface: "nav" })} className={navLink}>
            <Star className="mr-1 inline size-3.5" aria-hidden />
            Star on GitHub
          </a>
          {githubBadge}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              track("search_open", { surface: "nav" })
              openSearch()
            }}
            data-search-trigger
            aria-label="Search components"
            aria-keyshortcuts="Meta+K Control+K"
            className="flex h-8 items-center gap-2 rounded-md border bg-surface/80 px-2 text-[13px] text-muted-foreground outline-none transition-colors hover:border-border-strong hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:w-56 sm:px-2.5 lg:w-64"
          >
            <Search className="size-3.5 shrink-0" aria-hidden />
            <span className="hidden flex-1 text-left sm:inline">Search components…</span>
            <kbd className="pointer-events-none hidden h-5 items-center rounded border bg-background px-1.5 font-mono text-[10px] font-medium sm:pointer-fine:inline-flex">
              ⌘K
            </kbd>
          </button>
          <a
            href={REPO_URL}
            aria-label="Bollard UI on GitHub"
            onClick={() => track("github_click", { surface: "nav-mobile" })}
            className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 md:hidden"
          >
            <GithubIcon className="size-4" />
          </a>
          <ThemeButton />
          <AccentMenu />
        </div>
      </div>
    </header>
  )
}
