# Landing redesign checklist

- [x] 1. `lib/motion.ts` tokens; `lib/track.ts` (no-op without provider, respects Do-Not-Track); `components/hazard-guard-bar.tsx`
- [ ] 2. `lib/install.ts`: `installCommand(name)` => `npx shadcn@latest add @bollard/${name}`; route every install command through it (grep the repo; fix generators or source data for pack metadata, never registry JSON itself)
- [ ] 3. Nav: glass, condenses on scroll, Components / Docs / Flows / Agent safety, Cmd+K, Star on GitHub
- [ ] 4. Hero [B]: server-rendered headline "Catch the mistake before your users make it." with an animated underline on "mistake"; subhead about 341 shadcn guard components; magnetic "Try to break it" CTA; install pill with border beam and toast "Copied"; right side a real-component card cycling extra-zero amount, email typo and agent-action-approve ("deploy to prod" tool call), ~4 s cycle, pauses on hover/focus, typeable, hydrated after paint with reserved height. Push the branch and give me the preview URL.
- [ ] 5. Proof strip: official shadcn registry, MIT, 341 components, Next.js / Vite / Remix; CSS-only marquee
- [ ] 6. Playground [B]: tabs amount-input, email-input, sql-guard, secret-paste-guard, agent-action-approve; real components; one-tap "mistake chips" for touch; caught counter; copy-command button; lazy-loaded
- [ ] 7. Showcase rail: swipeable cards with real components (type-to-confirm, undo-toast, duplicate-payment-guard, ifsc-input, aadhaar-input, account-deletion-readback, ai-paste-guard, reply-all-guard, kube-context-guard if its demo is real); each with own accent tint, copy install, link
- [ ] 8. Without vs with: one amount form, animated toggle; with Bollard it reads the amount in words and asks "Extra zero?"
- [ ] 9. Library map bento: 9 flows (Checkout & payments 69, Sign-up & login 37, Account settings 46, Danger zone 55, Forms & data entry 138, Messaging & sharing 45, Dev tools & infra 100, Dates & scheduling 27, India 57); counts overlap so never show a total; cursor-follow glow; mini caught-mistake animation; links to flow pages
- [ ] 10. Agent safety spotlight [B]: cinematic dark section, an agent tool call held for a human; approve / deny / undo work
- [ ] 11. Starter packs: Fintech, Agent, Danger zone, India, one-click copy, link to all 11 packs
- [ ] 12. How it works in TWO steps (no components.json step): animated terminal typing the command and printing the copied file, then a code tab with AmountInput label="Monthly rent" locale="en-IN" currency="INR" typical={24000}
- [ ] 13. Community (GitHub, contributors, "built by @devtushark"; no testimonials unless real quotes exist), FAQ as animated accordion (keep answers), final CTA "Put a guard rail where the mistake happens." + footer [B]
- [ ] 14. Analytics events with `track()`: copy_install, playground_break, playground_tab, showcase_copy, github_click, cta_click, search_open; add an events table to `REDESIGN.md`
- [ ] 15. QA [B]: `check:seo`, `check:jsonld`, keyboard/focus pass, contrast on amber-on-dark, screenshots at 375 and 1440 px, before/after summary in `REDESIGN.md`
