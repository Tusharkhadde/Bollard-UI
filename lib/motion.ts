/** Motion tokens for Bollard UI's machined safety-instrument physics. */
export const motionDurations = {
  instant: 0.09,
  fast: 0.15,
  standard: 0.24,
  reveal: 0.38,
} as const

/** Crisp mechanical detent for controls, tabs, and pills. */
export const uiSpring = {
  type: "spring",
  stiffness: 460,
  damping: 32,
  mass: 0.72,
} as const

/** Slightly softer spring for active/selected indicators gliding across items. */
export const glideSpring = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.8,
} as const

/** Firm spring for drawers, modals, and command palette panels. */
export const panelSpring = {
  type: "spring",
  stiffness: 420,
  damping: 38,
  mass: 0.85,
} as const

/** Playful micro-spring for confirmation checkmarks and catch counters. */
export const popSpring = {
  type: "spring",
  stiffness: 560,
  damping: 22,
  mass: 0.55,
} as const

export const revealEase = [0.16, 1, 0.3, 1] as const
export const detentEase = [0.2, 0.9, 0.3, 1] as const
