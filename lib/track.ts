export type TrackEvent = "copy_install" | "playground_break" | "playground_tab" | "showcase_copy" | "github_click" | "cta_click" | "search_open"
export type TrackProps = Record<string, string | number | boolean | undefined>
export function track(event: TrackEvent, props: TrackProps = {}) {
  if (typeof window === "undefined" || navigator.doNotTrack === "1" || (window as Window & { doNotTrack?: string }).doNotTrack === "1") return
  const provider = (window as Window & { bollardAnalytics?: (name: string, data: TrackProps) => void }).bollardAnalytics
  if (typeof provider === "function") provider(event, props)
}
