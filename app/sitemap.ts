import type { MetadataRoute } from "next"

import { catalog } from "@/lib/catalog"
import { GUIDES } from "@/lib/guides"
import { FLOWS } from "@/lib/kits"
import { ARTICLE_DATE_MODIFIED } from "@/lib/article-metadata"
import { latestIso } from "@/lib/sitemap-dates"
import { SITE_URL } from "@/lib/site"
import { USE_CASES } from "@/lib/use-cases"
import componentDates from "@/lib/component-dates.json"

const FALLBACK_SITE_MODIFIED = new Date(`${ARTICLE_DATE_MODIFIED}T00:00:00Z`)
const DATES = componentDates as Record<string, string>

// Shared chrome the 30 Nov 2026 redesign changed on every URL.
const SHELL_SOURCES = ["app/globals.css", "components/site/top-bar.tsx", "components/site/site-shell.tsx"]

const PAGE_SOURCES: Record<string, string[]> = {
  "/": ["app/(site)/page.tsx", "components/site/landing"],
  "/components": ["app/(site)/components/page.tsx"],
  "/flows": ["app/(site)/flows/page.tsx"],
  "/docs": ["app/(site)/(docs)/docs/page.tsx"],
  "/start-here": ["app/(site)/(docs)/start-here/page.tsx"],
  "/about": ["app/(site)/(docs)/about/page.tsx"],
  "/guides": ["app/(site)/(docs)/guides/page.tsx"],
  "/playground": ["app/(site)/playground/page.tsx"],
  "/agent-safety": ["app/(site)/(docs)/agent-safety/page.tsx"],
  "/india": ["app/(site)/(docs)/india/page.tsx"],
  "/changelog": ["app/(site)/(docs)/changelog/page.tsx"],
  "/quality": ["app/(site)/(docs)/quality/page.tsx"],
  "/security": ["app/(site)/(docs)/security/page.tsx"],
  "/license": ["app/(site)/(docs)/license/page.tsx"],
}

function laterDate(isos: (string | undefined)[]) {
  const iso = isos.filter((value): value is string => !!value).sort().at(-1)
  return iso ? new Date(iso) : FALLBACK_SITE_MODIFIED
}

function contentDate(keys: string[], extra?: string) {
  return laterDate([latestIso([...SHELL_SOURCES, ...keys]), extra])
}

function guideSources(slug: string) {
  const dedicated = `app/(site)/(docs)/guides/${slug}/page.tsx`
  return latestIso([dedicated]) ? [dedicated] : ["app/(site)/(docs)/guides/[slug]/page.tsx", "lib/guides.ts"]
}

// Distinct standalone long-form and comparison guides
const SEO_GUIDES = [
  "react-india-form-validation",
  "react-type-to-confirm-dialog",
  "react-email-typo-detection",
  "react-prevent-duplicate-form-submit",
  "human-in-the-loop-ai-agent-approvals",
  "react-hook-form-tanstack-zod",
  "bollard-ui-vs-zod-validation",
  "bollard-ui-vs-react-hook-form",
  "bollard-ui-vs-confirm-dialogs",
]

export default function sitemap(): MetadataRoute.Sitemap {
  // Static core and documentation pages
  const staticPages = [
    { path: "/", changeFrequency: "weekly" as const, priority: 1.0 },
    { path: "/components", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/flows", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/docs", changeFrequency: "monthly" as const, priority: 0.8 },
    { path: "/start-here", changeFrequency: "monthly" as const, priority: 0.8 },
    { path: "/about", changeFrequency: "monthly" as const, priority: 0.7 },
    { path: "/guides", changeFrequency: "weekly" as const, priority: 0.85 },
    { path: "/playground", changeFrequency: "monthly" as const, priority: 0.7 },
    { path: "/agent-safety", changeFrequency: "weekly" as const, priority: 0.85 },
    { path: "/india", changeFrequency: "monthly" as const, priority: 0.85 },
    { path: "/changelog", changeFrequency: "monthly" as const, priority: 0.5 },
    { path: "/quality", changeFrequency: "monthly" as const, priority: 0.5 },
    { path: "/security", changeFrequency: "monthly" as const, priority: 0.5 },
    { path: "/license", changeFrequency: "monthly" as const, priority: 0.4 },
  ]

  // Flow hubs (excluding 'india' which is served as /india)
  const flowHubs = FLOWS.filter((f) => f.id !== "india").map((flow) => ({
    path: `/flows/${flow.id}`,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }))

  const urls: MetadataRoute.Sitemap = []
  const seenUrls = new Set<string>()

  const addEntry = (entry: MetadataRoute.Sitemap[number]) => {
    if (!seenUrls.has(entry.url)) {
      seenUrls.add(entry.url)
      urls.push(entry)
    }
  }

  // 1. Static pages
  staticPages.forEach((p) => {
    addEntry({
      url: `${SITE_URL}${p.path}`,
      lastModified: contentDate(PAGE_SOURCES[p.path] ?? []),
      changeFrequency: p.changeFrequency,
      priority: p.priority,
    })
  })

  // 2. Flow hubs
  flowHubs.forEach((f) => {
    addEntry({
      url: `${SITE_URL}${f.path}`,
      lastModified: contentDate(["app/(site)/flows/[slug]/page.tsx"]),
      changeFrequency: f.changeFrequency,
      priority: f.priority,
    })
  })

  // 3. Use-case recipe pages
  USE_CASES.forEach((useCase) => {
    addEntry({
      url: `${SITE_URL}/use-cases/${useCase.slug}`,
      lastModified: contentDate(["app/(site)/use-cases/[slug]/page.tsx", "lib/use-cases.ts"]),
      changeFrequency: "monthly",
      priority: 0.8,
    })
  })

  // 4. Topic guides (dynamic registry guides & deep standalone guides)
  GUIDES.forEach((guide) => {
    addEntry({
      url: `${SITE_URL}/guides/${guide.slug}`,
      lastModified: contentDate(guideSources(guide.slug)),
      changeFrequency: "monthly",
      priority: 0.75,
    })
  })

  SEO_GUIDES.forEach((slug) => {
    addEntry({
      url: `${SITE_URL}/guides/${slug}`,
      lastModified: contentDate(guideSources(slug)),
      changeFrequency: "monthly",
      priority: 0.8,
    })
  })

  // 5. Component pages: later of the component source and the page template.
  catalog.forEach((item) => {
    const recorded = DATES[item.name] ? `${DATES[item.name]}T00:00:00.000Z` : undefined
    const itemDate = contentDate([`registry/default/${item.name}`, "app/(site)/components/[name]/page.tsx"], recorded)
    addEntry({
      url: `${SITE_URL}/components/${item.name}`,
      lastModified: itemDate,
      changeFrequency: "monthly",
      priority: item.essential ? 0.8 : 0.65,
    })
  })

  return urls
}
