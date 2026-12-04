# 004 — Interruptible sheet/modal and action panel transitions

- **Status**: DONE
- **Commit**: `a8b1790`
- **Severity**: MEDIUM
- **Category**: Interruptibility / Physicality & origin / Missed opportunities
- **Estimated scope**: 3 files (`ResumeModal.tsx`, `CounterStrategyCard.tsx`, `AgentWorkspace.tsx`)

## Problem

1. `src/components/a2ui/ResumeModal.tsx:33 & 63-64` returns `null` when closed and teleports abruptly when opened, with no backdrop fade or bottom-sheet slide (`translateY(100%)` on mobile, `scale(0.96)` + `opacity` on desktop):

```tsx
// src/components/a2ui/ResumeModal.tsx:33,63-64 — current
if (!open) return null;
...
<div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center">
  <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
```

2. `src/components/a2ui/CounterStrategyCard.tsx:325` and `AgentWorkspace.tsx` render abrupt conditional panels without smooth spatial transitions, and miss a restrained single-moment verdict reveal when an audit or counter-strategy lands.

## Target

1. Keep `ResumeModal` mounted (or transition via CSS `@starting-style` / `data-open` state with `visibility` toggled after transition end) using GPU-only `transform` and `opacity`:
   - Backdrop: `opacity 0 -> 1`, `220ms var(--ease-out)`.
   - Mobile sheet (`<640px`): `transform: translateY(100%) -> translateY(0)`, `320ms var(--ease-drawer)` (`cubic-bezier(0.32, 0.72, 0, 1)`).
   - Desktop modal (`>=640px`): `transform: scale(0.96) translateY(8px) -> scale(1) translateY(0)` + `opacity 0 -> 1`, `220ms var(--ease-out)` (never `scale(0)`).
   - Fully interruptible: closing mid-open smoothly reverses from current transform without restarting.
2. Add a single restrained verdict-card reveal (`opacity: 0; transform: translateY(6px)` -> `opacity: 1; transform: translateY(0)` in `240ms var(--ease-out)`) ONLY when a new result work-card arrives (never per-section `fade-in-up` on landing page).

## Repo conventions to follow

- Tokens `--ease-out` and `--ease-drawer` live in `src/app/globals.css`.
- Modal supports `Escape` key dismissal and backdrop click dismissal.

## Steps

1. Update `ResumeModal.tsx` to animate backdrop opacity and sheet transform cleanly with interruptible CSS transitions (`pointer-events-none` + `invisible` when closed, `aria-hidden={!open}`).
2. Add CSS classes `.ds-sheet-backdrop`, `.ds-sheet-panel`, and `.ds-card-enter` in `src/app/globals.css`.
3. Add `Escape` key handler in `ResumeModal.tsx` for keyboard accessibility.

## Boundaries

- Do NOT use `@keyframes` on toggleable overlays (use CSS transitions so rapid open/close retargets smoothly).
- Do NOT add `fade-in-up` entrances to static hero or landing elements.

## Verification

- **Mechanical**: `npm run typecheck && npm run build` passes.
- **Feel check**:
  - Open and immediately close the case archive drawer 3 times rapidly; confirm smooth mid-flight reversal with zero jump.
  - On 390px viewport, confirm sheet rises smoothly from bottom edge (`translateY(100%) -> 0`) on `--ease-drawer`.
  - On 1280px viewport, confirm dialog opens from `scale(0.96)` + `opacity`, never `scale(0)`.
- **Done when**: Sheet/modal transitions are interruptible, GPU-composited, and verified on both viewports.
