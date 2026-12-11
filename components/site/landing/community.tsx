"use client"
import { GithubIcon } from "@/components/site/github-icon"
import { REPO_URL } from "@/lib/site"
import { track } from "@/lib/track"
import { Reveal } from "./reveal"
import { Section, SectionHeading } from "./section-heading"

export function Community() {
  const glow = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return
    const box=event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty("--glow-x",`${event.clientX-box.left}px`)
    event.currentTarget.style.setProperty("--glow-y",`${event.clientY-box.top}px`)
  }
  return <Section id="community" labelledBy="community-heading">
    <Reveal><SectionHeading id="community-heading" eyebrow="Community" title="Open source, shaped in the open.">Browse the code, open an issue, or star the repo if a guard saved you a mistake.</SectionHeading></Reveal>
    <div className="mt-8">
      <Reveal as="section" delay={0.04} className="min-w-0"><article onPointerMove={glow} className="group relative flex min-h-36 items-center gap-4 overflow-hidden rounded-2xl border bg-[radial-gradient(180px_circle_at_var(--glow-x,50%)_var(--glow-y,50%),rgb(251_191_36/.10),transparent)] bg-card p-5 sm:p-6"><span className="grid size-12 shrink-0 place-items-center rounded-xl border bg-surface text-foreground"><GithubIcon className="size-6"/></span><div className="min-w-0"><h3 className="text-sm font-semibold">Star Bollard UI on GitHub</h3><p className="mt-1 text-xs text-muted-foreground">Source, issues, and contributions.</p><a href={REPO_URL} onClick={()=>track("github_click",{surface:"community"})} className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Star on GitHub</a></div></article></Reveal>
    </div>
  </Section>
}
