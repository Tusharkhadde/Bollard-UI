import { Plus } from "lucide-react"
import { Reveal } from "./reveal"
import { Section, SectionHeading } from "./section-heading"
import { HOME_FAQS } from "@/lib/home-faq"

export function Faq() {
 return <Section id="faq" labelledBy="faq-heading"><div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16"><SectionHeading id="faq-heading" eyebrow="FAQ" title="Questions, answered."/><Reveal className="min-w-0"><div className="divide-y border-y">{HOME_FAQS.map(({question,answer},i)=><details key={question} className="group"><summary aria-controls={`faq-answer-${i}`} className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-left text-[15px] font-medium tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">{question}<Plus aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none"/></summary><div id={`faq-answer-${i}`} className="faq-answer-grid grid grid-rows-[0fr] opacity-0 -translate-y-1 transition-[grid-template-rows,opacity,transform] duration-250 ease-out group-open:grid-rows-[1fr] group-open:translate-y-0 group-open:opacity-100 motion-reduce:transition-none"><div className="overflow-hidden"><p className="pr-8 pb-5 text-[15px] leading-relaxed text-pretty text-muted-foreground">{answer}</p></div></div></details>)}</div></Reveal></div></Section>
}
