import { buttonOutline } from "@/components/site/button-styles"
import { cn } from "@/lib/utils"

import { HeroDemoSlot } from "./hero-demo-slot"
import { InstallPill } from "./install-pill"
import { MagneticCta } from "./magnetic-cta"
import { MistakeUnderline } from "./mistake-underline"
import { container } from "./section-heading"

/**
 * The homepage hero. The copy is server-rendered and visible on first paint (no entrance
 * animation hides it); the right-hand demo hydrates after paint with reserved height.
 * On mobile the live card sits above the fold, directly under the headline.
 */
export function HomeHero({ total }: { total: number }) {
  return (
    <section aria-labelledby="hero-heading" className="relative isolate overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-aurora absolute inset-0" />
        <div className="landing-grid absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-background" />
      </div>
      <div className={cn(container, "pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24")}>
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] xl:gap-16">
          <div className="flex min-w-0 flex-col items-start">
            <p className="inline-flex items-center gap-2 rounded-full border bg-background/70 py-1 pr-3 pl-1.5 text-xs text-muted-foreground backdrop-blur">
              <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-brand uppercase">MIT</span>
              {total} open-source React components
            </p>
            <h1
              id="hero-heading"
              className="landing-ink mt-5 max-w-[15ch] text-[2.5rem] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-6xl lg:text-[3.75rem] xl:text-[4.25rem]"
            >
              Catch the{" "}
              <span className="relative inline-block whitespace-nowrap">
                mistake
                <MistakeUnderline />
              </span>{" "}
              before your users make it.
            </h1>
            <p className="mt-5 hidden max-w-[34rem] text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg lg:block">
              341 open-source MIT shadcn guards catch the extra zero, email typo, or risky agent action while there&apos;s still time to fix it.
            </p>
            <div className="mt-7 hidden w-full flex-wrap items-center gap-3 lg:flex">
              <MagneticCta className={cn(buttonOutline, "h-11 bg-background/70 px-5 backdrop-blur")} />
            </div>
            <InstallPill name="amount-input" surface="hero" className="mt-5 hidden lg:inline-flex" />
            <p className="mt-2 hidden text-xs text-muted-foreground lg:block">Requires React 19 and Tailwind CSS v4.</p>
          </div>

          <HeroDemoSlot className="min-w-0" />

          <div className="flex w-full flex-col items-start gap-3 lg:hidden">
            <p className="max-w-[34rem] text-base leading-relaxed text-pretty text-muted-foreground">
              341 open-source MIT shadcn guards catch the extra zero, email typo, or risky agent action while there&apos;s still time to fix it.
            </p>
            <MagneticCta className={cn(buttonOutline, "h-11 bg-background/70 px-5 backdrop-blur")} />
            <InstallPill name="amount-input" surface="hero" />
            <p className="text-xs text-muted-foreground">Requires React 19 and Tailwind CSS v4.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
