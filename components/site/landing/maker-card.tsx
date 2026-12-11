function XMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.74l7.73-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25Zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

/** Compact Follow on X control, parked bottom-right of the homepage. */
export function MakerCard() {
  return (
    <a
      href="https://x.com/devtushark"
      target="_blank"
      rel="noreferrer"
      className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 inline-flex h-11 items-center gap-2 rounded-full border bg-card/95 px-4 text-sm font-medium shadow-lg shadow-black/10 backdrop-blur-md hover:bg-accent sm:right-5 sm:bottom-5"
    >
      <XMark className="size-3.5" />
      Follow on X
    </a>
  )
}
