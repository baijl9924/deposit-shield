# 押金盾 Motion Audit & Improvement Plans

- **Baseline commit**: `a8b1790`
- **Stack**: Next.js 14 (App Router) + React 18 + Tailwind CSS 3 + native CSS transitions (removing heavy `antd` / `@ant-design/x` runtime wrappers for zero-runtime-CSS 120Hz budget)
- **Motion personality**: Crisp, grounded, civic-tool restraint — tactile press feedback and quiet spatial transitions; zero decorative float/bounce or per-section `fade-in-up`.
- **Frequency map**:
  - High (tens/100+ times): composer typing/send, tier tab switching, contract red-box selection, checklist toggling, copy CTA presses.
  - Occasional: bottom sheet / case archive modal (`ResumeModal`), auto-redactor sheet (`AutoRedactor`), expandable ticket & roleplay panels, voice readout toggle.
  - Rare: initial verdict stamp reveal when an audit or counter-strategy lands.

## Plans Overview

| # | Plan | Severity | Category | Status |
| --- | --- | --- | --- | --- |
| 001 | [Motion tokens and asymmetric tactile press physics](001-motion-tokens-and-press-physics.md) | HIGH | Easing & duration / Cohesion & tokens / Physicality | DONE |
| 002 | [Eliminate `transition: all` and box-shadow repaints](002-eliminate-transition-all-and-shadow-repaints.md) | HIGH | Performance | DONE |
| 003 | [Fix per-frame React re-render and synchronous JPEG encode during AutoRedactor drag](003-fix-autoredactor-per-frame-canvas-jank.md) | HIGH | Performance | DONE |
| 004 | [Interruptible drawer/modal and panel state transitions](004-interruptible-sheet-and-panel-transitions.md) | MEDIUM | Interruptibility / Physicality & origin / Missed opportunities | DONE |
| 005 | [Preserve opacity feedback under `prefers-reduced-motion` and stop streaming scroll hijacking](005-accessible-reduced-motion-and-smart-scroll.md) | HIGH | Accessibility / Interruptibility | DONE |

## Recommended Execution Order

1. `001` — Establishes shared `--ease-out`, `--ease-in-out`, `--ease-drawer` tokens and touch-safe `:hover` + `:active` scale utilities in `src/app/globals.css`. (Prerequisite for `002` and `004`.)
2. `002` — Removes `transition-all` and shadow-repainting `transition` shorthands across `RiskHighlighter.tsx`, `CounterStrategyCard.tsx`, and workspace controls.
3. `003` — Fixes the 120Hz frame-budget breaker in `AutoRedactor.tsx` (removes per-frame `setState` + `canvas.toDataURL()` during pointer drag).
4. `004` — Replaces jarring teleportation in `ResumeModal.tsx` and action panel switches with GPU-composited interruptible CSS transitions.
5. `005` — Replaces blanket `0.01ms !important` reduced-motion rule with opacity-preserving fallbacks and makes chat scroll follow user intent instead of hijacking scroll.
