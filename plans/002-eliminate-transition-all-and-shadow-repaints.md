# 002 — Eliminate `transition: all` and box-shadow repaints

- **Status**: DONE
- **Commit**: `a8b1790`
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 3 files (`RiskHighlighter.tsx`, `CounterStrategyCard.tsx`, `AgentWorkspace.tsx`)

## Problem

Multiple interactive elements use `transition-all` or Tailwind's broad `transition` (which animates `box-shadow` and triggers Paint + Composite every frame on 120Hz mobile screens):

```tsx
// src/components/vision/RiskHighlighter.tsx:52 — current
className={`absolute rounded border-2 text-left transition-all ${
  isSelected
    ? 'border-rose-600 bg-rose-500/20 ring-2 ring-rose-400/70'
    : 'border-rose-500/80 bg-rose-500/10 hover:bg-rose-500/20'
}`}
```

```tsx
// src/components/vision/RiskHighlighter.tsx:74 — current
className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
  ann.id === activeItem?.id
    ? 'bg-rose-600 text-white shadow-sm'
    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
}`}
```

```tsx
// src/components/a2ui/CounterStrategyCard.tsx:162, 171, 180 — current
className={`rounded-lg py-1.5 transition ${
  activeTier === 'gentle' ? 'bg-white text-alipay-600 shadow-sm' : 'text-slate-600'
}`}
```

Cause (from `animation-performance`): `transition-all` animates layout (`left`/`top`/`width`/`height`) and paint (`box-shadow` via `ring-2` / `shadow-sm`) properties; Tailwind `transition` includes `box-shadow`, causing full element repaints on every frame.

## Target

Replace every `transition-all` and shadow-animating `transition` with explicit property lists (`transform`, `opacity`, `background-color`, `border-color`, `color`) and a GPU-composited sliding pill or static border highlight without animated `box-shadow`:

```css
/* RiskHighlighter overlay box — target */
transition: transform 180ms var(--ease-out), opacity 180ms var(--ease-out), background-color 150ms ease, border-color 150ms ease;
```

```css
/* Segmented tier tabs — target */
/* Active pill moves via translateX(calc(var(--idx) * 100%)) on a dedicated sibling indicator div (transform-only, 200ms var(--ease-in-out)), with static subtle border instead of animating box-shadow */
```

## Repo conventions to follow

- Token definitions live in `src/app/globals.css` (`--ease-out`, `--ease-in-out`).
- Use explicit Tailwind arbitrary property transitions or dedicated CSS classes in `globals.css`; never write `transition-all` or bare `transition` when `shadow-*` or `ring-*` toggles.

## Steps

1. In `src/components/vision/RiskHighlighter.tsx`, remove `transition-all` and `ring-2` animation; transition only `transform`, `opacity`, `background-color`, and `border-color`.
2. In `src/components/a2ui/CounterStrategyCard.tsx`, replace the 3-tab `shadow-sm` + `transition` buttons with explicit `transition-[color,transform]` buttons over a GPU-composited `transform: translateX(...)` indicator bar (`200ms var(--ease-in-out)`).
3. Grep entire `src/` to verify zero occurrences of `transition-all` remain.

## Boundaries

- Do NOT add `will-change` preemptively unless a 1px shift is observed on device.
- Do NOT animate `box-shadow`, `width`, `height`, `padding`, or `margin`.

## Verification

- **Mechanical**: `Select-String -Path src\**\* -Pattern "transition-all"` returns 0 matches; `npm run typecheck && npm run build` passes.
- **Feel check**:
  - Rapidly click between the 3 counter-strategy tiers ("温和试探 / 法条施压 / 终极通牒"); confirm the indicator glides cleanly on `transform` with zero shadow flicker and stays interruptible mid-flight.
  - Tap between contract red-box annotations; confirm crisp focus shift with zero layout jank.
- **Done when**: Zero `transition-all` or animated `box-shadow` transitions exist in `src/`.
