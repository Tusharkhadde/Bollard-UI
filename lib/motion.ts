/** Shared motion tokens. Animate transform + opacity only. */
export const motionDurations = {
  /** Micro-interactions (150ms) */
  fast: 0.15,
  /** Standard UI transitions (250ms) */
  standard: 0.25,
  /** Scroll / section reveals (400ms) */
  reveal: 0.4,
} as const

/** One UI spring for catches, magnetic presses, and badge pops. */
export const uiSpring = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.8,
} as const

/** Ease-out curve for scroll reveals and staged entrances. */
export const revealEase = [0.16, 1, 0.3, 1] as const
