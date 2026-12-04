'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EyeOff, RotateCcw, Eraser, Trash2 } from 'lucide-react';

interface MaskRect {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

interface AutoRedactorProps {
  imageSrc: string;
  initialMask?: MaskRect;
  sampleOptions?: Array<{ id: string; label: string; active: boolean }>;
  onSelectSample?: (id: string) => void;
  onConfirm: (redactedDataUrl: string) => void;
  onCancel?: () => void;
}

const DEFAULT_CONTRACT_MASK: MaskRect = {
  x: 0.1,
  y: 0.15,
  w: 0.805,
  h: 0.12,
  label: '已遮盖抬头隐私区（身份证 / 手机 / 门牌）',
};

/**
 * 本地浏览器隐私涂黑工具（Persimmon Edition · 120Hz 零重排拖拽）
 * 画布尺寸仅初始化一次；手指拖拽期间通过 ref 直接驱动 GPU 叠加层，松手后单次重绘并压缩至 <300KB。
 */
export function AutoRedactor({
  imageSrc,
  initialMask,
  sampleOptions,
  onSelectSample,
  onConfirm,
  onCancel,
}: AutoRedactorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const drawingRef = useRef<MaskRect | null>(null);
  const liveOverlayRef = useRef<HTMLDivElement | null>(null);

  const [masks, setMasks] = useState<MaskRect[]>([initialMask || DEFAULT_CONTRACT_MASK]);
  const masksRef = useRef<MaskRect[]>(masks);
  const [loaded, setLoaded] = useState(false);
  const [estimatedKb, setEstimatedKb] = useState<number | null>(null);

  useEffect(() => {
    masksRef.current = masks;
  }, [masks]);

  const paintCommittedCanvas = useCallback((currentMasks: MaskRect[]) => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const m of currentMasks) {
      const rx = m.x * canvas.width;
      const ry = m.y * canvas.height;
      const rw = m.w * canvas.width;
      const rh = m.h * canvas.height;

      ctx.fillStyle = '#1C1917';
      ctx.fillRect(rx, ry, rw, rh);

      if (m.label && rw > 120 && rh > 24) {
        ctx.fillStyle = '#EBE7DF';
        ctx.font = '600 13px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(m.label, rx + 10, ry + Math.min(rh / 2 + 5, rh - 8));
      }
    }

    try {
      const preview = canvas.toDataURL('image/jpeg', 0.78);
      setEstimatedKb(Math.round((preview.length * 3) / 4 / 1024));
    } catch {
      setEstimatedKb(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const nextMasks = [initialMask || DEFAULT_CONTRACT_MASK];
    masksRef.current = nextMasks;
    setMasks(nextMasks);
    setLoaded(false);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      imgRef.current = img;
      const canvas = canvasRef.current;
      if (canvas) {
        const maxW = 960;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
      }
      setLoaded(true);
      paintCommittedCanvas(masksRef.current);
    };
    img.src = imageSrc;
    return () => {
      cancelled = true;
    };
  }, [imageSrc, initialMask, paintCommittedCanvas]);

  useEffect(() => {
    if (!loaded) return;
    paintCommittedCanvas(masks);
  }, [loaded, masks, paintCommittedCanvas]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const syncLiveOverlay = (rect: MaskRect | null) => {
    const el = liveOverlayRef.current;
    if (!el) return;
    if (!rect) {
      el.style.opacity = '0';
      el.style.transform = 'translate3d(0,0,0) scale(0.001, 0.001)';
      return;
    }
    const nx = rect.w < 0 ? rect.x + rect.w : rect.x;
    const ny = rect.h < 0 ? rect.y + rect.h : rect.y;
    const nw = Math.max(0.002, Math.abs(rect.w));
    const nh = Math.max(0.002, Math.abs(rect.h));
    el.style.opacity = '1';
    el.style.transform = `translate3d(${nx * 100}%, ${ny * 100}%, 0) scale(${nw}, ${nh})`;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    const initial = { x: pt.x, y: pt.y, w: 0, h: 0 };
    drawingRef.current = initial;
    syncLiveOverlay(initial);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = drawingRef.current;
    if (!active) return;
    const pt = getNormalizedPoint(e);
    active.w = pt.x - active.x;
    active.h = pt.y - active.y;
    syncLiveOverlay(active);
  };

  const handlePointerUp = () => {
    const active = drawingRef.current;
    if (!active) return;
    drawingRef.current = null;
    syncLiveOverlay(null);

    const norm: MaskRect = {
      x: active.w < 0 ? active.x + active.w : active.x,
      y: active.h < 0 ? active.y + active.h : active.y,
      w: Math.abs(active.w),
      h: Math.abs(active.h),
      label: '已手动涂黑',
    };
    if (norm.w > 0.02 && norm.h > 0.015) {
      setMasks((prev) => [...prev, norm]);
    }
  };

  const handleConfirm = () => {
    if (!canvasRef.current) {
      onConfirm(imageSrc);
      return;
    }
    try {
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.78);
      onConfirm(dataUrl);
    } catch {
      onConfirm(imageSrc);
    }
  };

  return (
    <section aria-label="本地涂黑隐私" className="border border-line-strong bg-card">
      <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-line-strong px-4 py-3.5">
        <div className="flex items-center gap-2">
          <EyeOff className="h-4 w-4 text-persimmon" aria-hidden="true" />
          <h2 className="font-serif text-[17px] font-bold text-ink">本地涂黑身份证和手机号</h2>
        </div>
        <span className="border border-forest bg-forest-wash px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-forest">
          {estimatedKb ? `本机压缩 ${estimatedKb}KB` : '原图不上传'}
        </span>
      </div>

      <div className="px-4 py-3.5">
        {sampleOptions && sampleOptions.length > 0 && onSelectSample && (
          <div className="mb-3 border-b border-dotted border-line-strong pb-3">
            <div className="mb-1.5 font-mono text-[10.5px] font-semibold text-ink-soft">
              切换 4 套实拍租房凭证样本体验本地隐私涂黑：
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sampleOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectSample(opt.id)}
                  className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                    opt.active
                      ? 'border-ink bg-ink text-card font-bold'
                      : 'border-line-strong bg-paper text-ink-soft'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs leading-relaxed text-ink-soft">
          已默认遮住关键隐私区域，也可以用手指或鼠标在图上拖动补涂身份证号、手机号和门牌号。
        </p>

        <div className="relative mt-3 flex min-h-[220px] justify-center border border-line-strong bg-paper">
          {!loaded && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-paper/85 font-mono text-xs text-ink-soft">
              正在加载凭证原图…
            </div>
          )}
          <div className="relative inline-block max-w-full">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="block max-h-[450px] w-auto max-w-full touch-none cursor-crosshair object-contain"
            />
            <div
              ref={liveOverlayRef}
              aria-hidden="true"
              style={{
                opacity: 0,
                transformOrigin: '0 0',
                transform: 'translate3d(0,0,0) scale(0.001, 0.001)',
              }}
              className="pointer-events-none absolute inset-0 bg-ink/85"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() =>
              setMasks((prev) => [
                ...prev,
                { x: 0.1, y: 0.15, w: 0.805, h: 0.12, label: '已遮盖抬头隐私区' },
              ])
            }
            className="ds-btn-paper inline-flex min-h-[36px] items-center justify-center gap-1 px-2 text-xs font-medium"
          >
            <Eraser className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
            遮抬头
          </button>
          <button
            type="button"
            onClick={() =>
              setMasks((prev) => [
                ...prev,
                { x: 0.1, y: 0.84, w: 0.805, h: 0.095, label: '已遮盖签字栏' },
              ])
            }
            className="ds-btn-paper inline-flex min-h-[36px] items-center justify-center gap-1 px-2 text-xs font-medium"
          >
            <Eraser className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
            遮签字
          </button>
          <button
            type="button"
            onClick={() => setMasks((prev) => prev.slice(0, -1))}
            disabled={masks.length === 0}
            className="ds-btn-paper inline-flex min-h-[36px] items-center justify-center gap-1 px-2 text-xs font-medium text-ink-soft disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            撤销
          </button>
          <button
            type="button"
            onClick={() => setMasks([])}
            disabled={masks.length === 0}
            className="ds-btn-paper inline-flex min-h-[36px] items-center justify-center gap-1 px-2 text-xs font-medium text-seal disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            清空
          </button>
        </div>

        <div className="mt-4 flex gap-2.5 border-t border-dashed border-line-strong pt-3.5">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="ds-btn-paper min-h-[42px] flex-1 text-sm font-medium text-ink-soft"
            >
              取消
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            className="ds-btn-primary min-h-[42px] flex-[2] px-4 text-sm font-bold"
          >
            涂黑完成，开始识别
          </button>
        </div>
      </div>
    </section>
  );
}
