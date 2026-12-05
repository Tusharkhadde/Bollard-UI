export type TrackEvent =
  | "copy_install"
  | "playground_break"
  | "playground_tab"
  | "showcase_copy"
  | "github_click"
  | "cta_click"
  | "search_open"

export type TrackProps = Record<string, string | number | boolean | undefined>

type AnalyticsWindow = Window & {
  doNotTrack?: string
  bollardAnalytics?: (name: string, data: TrackProps) => void
}

/**
 * Tiny analytics wrapper. No-ops when Do-Not-Track is on or no provider is wired.
 * Wire a provider with `window.bollardAnalytics = (event, props) => …`.
 */
export function track(event: TrackEvent, props: TrackProps = {}) {
  if (typeof window === "undefined") return

  const win = window as AnalyticsWindow
  const dnt = navigator.doNotTrack === "1" || win.doNotTrack === "1"
  if (dnt) return

  const provider = win.bollardAnalytics
  if (typeof provider === "function") provider(event, props)
}
