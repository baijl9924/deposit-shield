# 003 — Fix per-frame React re-render and synchronous JPEG encode during AutoRedactor drag

- **Status**: DONE
- **Commit**: `a8b1790`
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 1 file (`src/components/vision/AutoRedactor.tsx`)

## Problem

In `src/components/vision/AutoRedactor.tsx:45-108`, dragging a finger to draw a privacy redaction box updates React state on every `pointermove` event (`setDrawing(...)`), which triggers a `useEffect` that resets `canvas.width` / `canvas.height` (reallocating the canvas backing store every frame!), redraws the full image, and synchronously runs `canvas.toDataURL('image/jpeg', 0.78)` on every single pointermove frame:

```tsx
// src/components/vision/AutoRedactor.tsx:82-88 & 104-108 — current
    try {
      const preview = canvas.toDataURL('image/jpeg', 0.78);
      setEstimatedKb(Math.round((preview.length * 3) / 4 / 1024));
    } catch {
      setEstimatedKb(null);
    }
  }, [loaded, masks, drawing]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const pt = getNormalizedPoint(e);
    setDrawing((prev) => (prev ? { ...prev, w: pt.x - prev.x, h: pt.y - prev.y } : null));
  };
```

Cause (from `animation-performance`): React re-render per pointermove frame + synchronous canvas backing-store reallocation + synchronous JPEG compression on main thread blows the 8ms 120Hz frame budget (50–150ms/frame on mid-range mobile WebViews).

## Target

1. Initialize `canvas.width` and `canvas.height` **once** when the image loads.
2. Track the active in-progress drag rectangle in a `useRef<MaskRect | null>(null)` and render the drag overlay via a lightweight DOM preview box (manipulated directly on `previewBoxRef.current.style.transform` using `translate3d` + `scale` or drawn on rAF without calling React `setState` and without calling `toDataURL`).
3. Only commit the finalized mask to React state (`setMasks`) on `pointerUp`, and compute `estimatedKb` once on committed `masks` change (deferred out of drag frames).

```tsx
// target pattern in AutoRedactor.tsx
const drawingRef = useRef<MaskRect | null>(null);
const liveOverlayRef = useRef<HTMLDivElement | null>(null);
// In pointermove: update drawingRef.current and liveOverlayRef.current.style directly — ZERO setState, ZERO toDataURL!
```

## Repo conventions to follow

- Preserve 100% of existing privacy guarantees: `maxW = 960`, JPEG `0.78`, local Canvas only (`<300KB`), preset header/signature mask buttons, undo, clear, confirm.

## Steps

1. Separate canvas dimension initialization (only on `loaded` change) from mask drawing.
2. Replace `const [drawing, setDrawing] = useState<MaskRect | null>(null)` with `drawingRef` + an imperative `liveOverlayRef` overlay div positioned via `transform: translate3d(...)` and updated without React re-renders during `pointermove`.
3. Only update `masks` and recompute `estimatedKb` on `pointerUp` or preset button click.

## Boundaries

- Do NOT remove or weaken local canvas redaction, `<300KB` JPEG compression, or `touch-none` pointer capture.
- Do NOT add external image-editing libraries.

## Verification

- **Mechanical**: `npm run typecheck && npm run build` passes.
- **Feel check**:
  - Open image redactor, drag rapidly across the contract photo; confirm zero React re-renders during drag and smooth 60/120fps rectangle tracking.
  - Release pointer; confirm black privacy mask commits onto the canvas and estimated KB updates accurately.
- **Done when**: Zero `setState` or `toDataURL` calls occur inside `pointermove`.
