import dates from "./sitemap-dates.json"

type Stamp = { files: Record<string, string>; dirs: Record<string, string> }

const data = dates as Stamp

/** Latest UTC timestamp among the given file or directory keys, or undefined. */
export function latestIso(keys: string[]) {
  let best: string | undefined
  for (const key of keys) {
    const iso = data.files[key] ?? data.dirs[key]
    if (iso && (!best || iso > best)) best = iso
  }
  return best
}

export function latestDate(keys: string[], fallback: Date) {
  const iso = latestIso(keys)
  if (!iso) return fallback
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? fallback : date
}
