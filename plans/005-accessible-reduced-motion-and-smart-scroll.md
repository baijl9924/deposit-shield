# 005 — Preserve opacity feedback under `prefers-reduced-motion` and stop streaming scroll hijacking

- **Status**: DONE
- **Commit**: `a8b1790`
- **Severity**: HIGH
- **Category**: Accessibility / Interruptibility
- **Estimated scope**: 2 files (`src/app/globals.css`, `src/components/agent/AgentWorkspace.tsx`)

## Problem

1. `src/app/globals.css:17-23` nukes EVERY transition and animation to `0.01ms !important`, removing even helpful opacity/color comprehension feedback for reduced-motion users:

```css
/* src/app/globals.css:17-23 — current */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

2. `src/components/agent/AgentWorkspace.tsx:107-109` unconditionally forces `scrollIntoView({ behavior: 'smooth' })` on every `messages` update during streaming, stealing scrollbar control whenever the user scrolls up to inspect earlier steps or contract highlights:

```tsx
// src/components/agent/AgentWorkspace.tsx:107-109 — current
useEffect(() => {
  bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
}, [messages]);
```

## Target

1. In `src/app/globals.css`, under `@media (prefers-reduced-motion: reduce)`: drop positional transforms (`transform: none !important` on entrance/press/sheet slides) while retaining gentle `150ms ease` opacity and color transitions so state changes remain legible.
2. In `src/components/agent/AgentWorkspace.tsx`:
   - Attach a passive `scroll` listener on the message scroll container (`<main>`) tracking `isNearBottomRef` (within `120px` of bottom).
   - Scroll to bottom ONLY when the user actively sends a message (`shouldFollowRef.current = true`), and stop forcing scroll if the user manually scrolls up.
   - Respect `window.matchMedia('(prefers-reduced-motion: reduce)').matches` when deciding between `'auto'` and `'smooth'` scroll behavior.

## Repo conventions to follow

- Follow `vercel-react-best-practices` `client-passive-event-listeners` (`{ passive: true }`) and `rerender-use-ref-transient-values` (store scroll tracking in `useRef`, never `useState`).

## Steps

1. Replace the blanket `0.01ms !important` media query in `src/app/globals.css` with targeted movement removal + gentle opacity transitions.
2. Replace unconditional `scrollIntoView` in `AgentWorkspace.tsx` with passive scroll tracking via `useRef` + explicit follow-on-submit behavior.

## Boundaries

- Do NOT store scroll coordinates in React `useState`.
- Do NOT auto-scroll away from the top of a newly rendered action card if it is taller than the mobile viewport — scroll the new assistant message top into view cleanly so the user sees the Verdict Ledger first instead of jumping past it to the bottom footer!

## Verification

- **Mechanical**: `npm run typecheck && npm run build` passes.
- **Feel check**:
  - Trigger a full contract audit on 390×844 viewport; confirm the viewport lands cleanly at the top of the Verdict Ledger rather than jumping 4 screens down to the bottom.
  - Scroll up mid-stream and confirm the page does NOT yank you back down.
  - Enable `prefers-reduced-motion: reduce` in DevTools Rendering panel; confirm sheets/panels still crossfade gently via opacity with zero translation/scale movement.
- **Done when**: Both reduced-motion semantics and non-hijacking smart scroll are verified in Playwright and manual checks.
