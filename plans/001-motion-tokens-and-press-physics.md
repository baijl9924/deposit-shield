# 001 — Introduce shared motion tokens and tactile press physics

- **Status**: DONE
- **Commit**: `a8b1790`
- **Severity**: HIGH
- **Category**: Easing & duration / Cohesion & tokens / Physicality & origin
- **Estimated scope**: 2 files (`src/app/globals.css`, interactive button components)

## Problem

The codebase defines zero easing or duration custom properties in `src/app/globals.css:1-24`. Every button uses bare Tailwind `transition-colors` (defaulting to weak `cubic-bezier(0.4, 0, 0.2, 1)` at `150ms`) with no tactile press feedback (`scale(0.97)` on `:active`), and ungated `:hover` styles fire sticky hover flashes on mobile touch taps:

```tsx
// src/components/a2ui/AlipayTrustCard.tsx:79 — current
className="min-h-[40px] rounded-xl bg-[#1e3a8a] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1e40af]"
```

```tsx
// src/components/agent/AgentWorkspace.tsx:651 — current
className="min-h-[36px] rounded-full border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a] transition-colors hover:border-[#1e3a8a] hover:bg-[#eff6ff] hover:text-[#1e3a8a]"
```

## Target

Define shared Emil Kowalski easing tokens in `src/app/globals.css` and apply explicit composite-only press physics (`transform` + `opacity` + `background-color`) with hover effects gated behind `@media (hover: hover) and (pointer: fine)`:

```css
/* src/app/globals.css — target */
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --dur-press: 150ms;
  --dur-ui: 200ms;
  --dur-sheet: 320ms;
}

.ds-pressable {
  transition: transform var(--dur-press) var(--ease-out),
              background-color 150ms ease,
              border-color 150ms ease,
              color 150ms ease,
              opacity 150ms ease;
}

.ds-pressable:active:not(:disabled) {
  transform: scale(0.97);
}
```

Hover color/border shifts use media-gated rules so mobile touch devices never stick in hover state:

```css
@media (hover: hover) and (pointer: fine) {
  .ds-hover-surface:hover {
    background-color: #ebf0f3;
  }
}
```

## Repo conventions to follow

- Global CSS tokens and utility primitives live in `src/app/globals.css` (Tailwind `@layer components` or root CSS variables).
- Keep all UI durations strictly under `300ms` (`150ms` for button press, `200ms` for popovers/tabs; drawers/modals capped at `320ms`).

## Steps

1. Add `--ease-out`, `--ease-in-out`, `--ease-drawer`, and `--dur-*` tokens to `:root` in `src/app/globals.css`.
2. Add `.ds-pressable` and `@media (hover: hover) and (pointer: fine)` hover classes in `src/app/globals.css`.
3. Apply `.ds-pressable` to primary buttons, copy buttons, quick-scenario rows, and clarification chips across `AgentWorkspace.tsx`, `RiskAuditCard.tsx`, `CounterStrategyCard.tsx`, `AlipayTrustCard.tsx`, and `ResumeModal.tsx`.

## Boundaries

- Do NOT animate `width`, `height`, `padding`, `margin`, or `box-shadow`.
- Do NOT use `scale(0)` or `ease-in` anywhere.
- Do NOT add new animation npm dependencies.

## Verification

- **Mechanical**: `npm run typecheck && npm run build` exits 0 with zero CSS warnings.
- **Feel check**:
  - Press and hold any primary action CTA or copy button; confirm subtle `scale(0.97)` compression in `150ms` with crisp spring-like release on `var(--ease-out)`.
  - In Chrome DevTools mobile emulation (touch device), tap a quick chip and confirm no sticky hover color lingers after release.
- **Done when**: Every clickable control shares tokens from `globals.css`, responds with tactile press scale, and passes mechanical build.
