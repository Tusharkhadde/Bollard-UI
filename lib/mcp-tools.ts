// Tool handlers for the Bollard MCP server. Same catalog, search, and install
// command as the site, so an agent and the docs cannot disagree.
import { readDemo, readProps, registryCatalog, type CatalogEntry } from "./catalog"
import { installCommand } from "./install"
import { search } from "./search"
import { SITE_URL } from "./site"

const MAX_LIMIT = 20

export interface ComponentCard {
  name: string
  title: string
  category: string
  stops: string | null
  summary: string | null
  description: string
  catches: string[]
  limits: string[]
  a11y: string[]
  server: string | null
  dependencies: string[]
  registryDependencies: string[]
  props: { name: string; type: string; required: boolean; description: string | null; default: string | null }[]
  install: string
  docs: string
  related: { name: string; title: string; install: string }[]
  demo: string | null
}

function docsUrl(name: string) {
  return `${SITE_URL}/components/${name}`
}

function hit(item: CatalogEntry) {
  return {
    name: item.name,
    title: item.title,
    category: item.category,
    stops: item.stops ?? null,
    install: installCommand(item.name),
    docs: docsUrl(item.name),
  }
}

function card(item: CatalogEntry, includeDemo: boolean): ComponentCard {
  const props = readProps(item.name)
  const related = registryCatalog
    .filter((other) => other.name !== item.name && other.category === item.category)
    .slice(0, 5)
    .map((other) => ({ name: other.name, title: other.title, install: installCommand(other.name) }))
  return {
    name: item.name,
    title: item.title,
    category: item.category,
    stops: item.stops ?? null,
    summary: item.summary ?? null,
    description: item.description,
    catches: item.catches ?? [],
    limits: item.limits ?? [],
    a11y: item.a11y ?? [],
    server: item.server ?? null,
    dependencies: item.dependencies,
    registryDependencies: item.registryDependencies,
    props: (props?.props ?? []).map((prop) => ({
      name: prop.name,
      type: prop.type,
      required: prop.required,
      description: prop.description ?? null,
      default: prop.default ?? null,
    })),
    install: installCommand(item.name),
    docs: docsUrl(item.name),
    related,
    demo: includeDemo ? readDemo(item.name) : null,
  }
}

function clamp(limit: number | undefined, fallback: number) {
  if (limit == null || !Number.isFinite(limit)) return fallback
  return Math.max(1, Math.min(MAX_LIMIT, Math.floor(limit)))
}

export function searchComponents(query: string, limit?: number) {
  const size = clamp(limit, 8)
  const result = search(registryCatalog, query, Math.min(3, size))
  return {
    query,
    fallback: result.fallback,
    results: result.items.slice(0, size).map(hit),
  }
}

export function getComponent(name: string, includeDemo = false) {
  const item = registryCatalog.find((entry) => entry.name === name)
  if (!item) {
    const suggestions = search(registryCatalog, name, 3)
    return {
      error: "not_found" as const,
      name,
      suggestions: suggestions.items.map(hit),
    }
  }
  return card(item, includeDemo)
}

export function listComponents(category?: string, limit?: number) {
  const size = clamp(limit, 20)
  const categories = [...new Set(registryCatalog.map((item) => item.category))].sort()
  const wanted = category?.trim().toLowerCase()
  const items = wanted ? registryCatalog.filter((item) => item.category.toLowerCase() === wanted) : registryCatalog
  return {
    categories,
    total: items.length,
    components: items.slice(0, size).map(hit),
  }
}
