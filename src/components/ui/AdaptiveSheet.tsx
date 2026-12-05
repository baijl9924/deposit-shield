'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';

interface AdaptiveSheetProps {
  open: boolean;
  title: React.ReactNode;
  ariaLabel: string;
  onClose: () => void;
  maxWidthClass?: string;
  headerTheme?: 'ink' | 'card';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * PC/手机双壳自适应浮层容器（Adaptive Dual-Shell Sheet）：
 * - PC 端（>= sm）：居中档案模态框，硬边墨框 + 立体阴影；
 * - 手机端（< sm）：原生手感 Bottom Sheet 底部抽屉，支持：
 *   1) 顶部把手下拉关闭（touch drag-to-dismiss）与一键展开全屏；
 *   2) 与浏览器历史栈联动（iOS 右滑返回 / Android 系统返回键优先关闭抽屉，不把用户踢出站点）；
 *   3) 锁定背景滚动并适配底部安全区。
 */
export function AdaptiveSheet({
  open,
  title,
  ariaLabel,
  onClose,
  maxWidthClass = 'sm:max-w-[480px]',
  headerTheme = 'ink',
  children,
  footer,
}: AdaptiveSheetProps) {
  const [expandedFull, setExpandedFull] = useState(false);
  const [dragY, setDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // 每次重新打开时重置拖拽和全屏状态
  useEffect(() => {
    if (open) {
      setExpandedFull(false);
      setDragY(0);
    }
  }, [open]);

  // 接入浏览器历史栈：手机端右滑返回或点系统返回键时关闭抽屉，而不是退出网站
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const sheetMarker = `ds_sheet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    window.history.pushState(
      { ...(window.history.state || {}), __dsSheet: sheetMarker },
      '',
      window.location.href
    );
    pushedHistoryRef.current = true;

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        onCloseRef.current();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      // 若是用户通过点击按钮/遮罩主动关闭，则静默退掉我们推入的虚拟历史栈条目
      if (pushedHistoryRef.current && window.history.state?.__dsSheet === sheetMarker) {
        pushedHistoryRef.current = false;
        (window as unknown as { __dsIgnoreNextPopAt?: number }).__dsIgnoreNextPopAt =
          Date.now() + 300;
        window.history.back();
      }
    };
  }, [open]);

  if (!open) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    dragStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (dragStartYRef.current === null) return;
    const dy = e.touches[0].clientY - dragStartYRef.current;
    if (dy > 0) {
      setDragY(Math.min(dy, 240));
    } else if (dy < -48 && !expandedFull) {
      setExpandedFull(true);
      dragStartYRef.current = null;
      setDragY(0);
    }
  };

  const handleTouchEnd = () => {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    if (dragY > 92) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  const isInkHeader = headerTheme === 'ink';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onClose}
      className="ds-fade-in fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translate3d(0, ${dragY}px, 0)` : undefined,
          transition: dragY > 0 ? 'none' : 'transform 220ms var(--ease-drawer), max-height 220ms var(--ease-drawer)',
        }}
        className={`ds-enter flex w-full flex-col border-t-[1.5px] border-ink bg-card shadow-[0_-8px_30px_rgba(28,25,23,0.22)] sm:border-[1.5px] sm:shadow-[6px_6px_0_rgba(28,25,23,0.22)] ${maxWidthClass} ${
          expandedFull ? 'max-h-[96dvh] h-[96dvh] sm:h-auto sm:max-h-[90dvh]' : 'max-h-[86dvh] sm:max-h-[90dvh]'
        }`}
      >
        {/* 手机端专属底部抽屉拖拽把手（支持上拖展开全屏 / 下滑关闭） */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={() => setExpandedFull((v) => !v)}
          className="flex cursor-pointer flex-col items-center justify-center border-b border-dotted border-line-strong bg-paper/90 py-2 sm:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-ink/30" aria-hidden="true" />
          <span className="mt-1 font-mono text-[10px] text-ink-soft">
            {expandedFull ? '下滑关闭 · 点此恢复半屏' : '上拖或点此展开全屏 · 下滑关闭'}
          </span>
        </div>

        {/* 标题栏 */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 px-4 py-3 ${
            isInkHeader
              ? 'bg-ink text-card'
              : 'border-b border-dashed border-line-strong bg-card text-ink'
          }`}
        >
          <div className="min-w-0 flex-1">{title}</div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setExpandedFull((v) => !v)}
              aria-label={expandedFull ? '恢复半屏高度' : '展开抽屉全屏'}
              className={`inline-flex h-7 w-7 items-center justify-center sm:hidden ${
                isInkHeader ? 'text-card/80 hover:text-card' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {expandedFull ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={`关闭${ariaLabel}`}
              className={`inline-flex h-7 w-7 items-center justify-center ${
                isInkHeader ? 'text-card/85 hover:text-card' : 'text-ink-soft hover:text-ink'
              }`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 主滚动内容区 */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>

        {/* 固定底部操作栏（带手机安全区） */}
        {footer && (
          <div className="shrink-0 border-t border-dashed border-line-strong bg-card px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 sm:pb-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
