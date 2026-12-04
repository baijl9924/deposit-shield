'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { AlipayTrustCardData } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';

interface AlipayTrustCardProps {
  card: AlipayTrustCardData;
  onConfirmed?: (kind: AlipayTrustCardData['kind']) => void;
}

/**
 * 支付宝官方免费取证与文书模板确认块（Persimmon Edition 档案纸面风）
 */
export const AlipayTrustCard: React.FC<AlipayTrustCardProps> = ({ card, onConfirmed }) => {
  const [status, setStatus] = useState<'pending' | 'confirmed' | 'cancelled'>('pending');
  const [copied, setCopied] = useState(false);

  const isReceipt = card.kind === 'alipay_receipt_guide';

  const handleConfirm = () => {
    setStatus('confirmed');
    onConfirmed?.(card.kind);
  };

  const handleCopyTemplate = async () => {
    if (!card.templateContent) return;
    const ok = await copyToClipboard(card.templateContent);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section
      aria-label={card.title}
      className="border-t border-dashed border-line-strong py-4 text-ink"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-[15px] font-bold text-ink">{card.title}</h3>
        <span className="border border-forest bg-forest-wash px-2 py-0.5 font-mono text-[10px] font-semibold text-forest">
          免费 · 零扣费
        </span>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{card.summary}</p>

      {isReceipt && card.steps && (
        <ol className="mt-2.5 space-y-1.5 border border-dashed border-line-strong bg-paper p-3 text-xs leading-relaxed text-ink">
          {card.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}

      {!isReceipt && card.templateContent && (
        <div className="mt-2.5 border border-dashed border-line-strong bg-paper p-3">
          <div className="font-serif text-xs font-bold text-ink">
            {card.templateTitle || '免费维权文书模板'}
          </div>
          <pre className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink-soft">
            {card.templateContent}
          </pre>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        {status === 'pending' && (
          <>
            <button
              type="button"
              onClick={handleConfirm}
              className="ds-btn-primary min-h-[38px] px-4 py-2 text-xs font-bold"
            >
              {card.confirmLabel}
            </button>
            <button
              type="button"
              onClick={() => setStatus('cancelled')}
              className="ds-btn-paper min-h-[38px] px-3.5 py-2 text-xs font-medium text-ink-soft"
            >
              {card.cancelLabel}
            </button>
          </>
        )}

        {status === 'confirmed' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 border border-forest bg-forest-wash px-3 py-2 text-xs text-ink">
            <span className="inline-flex items-center gap-1.5 font-medium text-forest">
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              {isReceipt
                ? '已加入取证清单。按上面 3 步在支付宝导出官方回单 PDF 即可。'
                : '已核对确认，可直接复制留底。'}
            </span>
            {!isReceipt && card.templateContent && (
              <button
                type="button"
                onClick={handleCopyTemplate}
                className="ds-btn-primary inline-flex min-h-[32px] items-center gap-1 px-2.5 py-1 text-xs font-bold"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已复制文书
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" /> 复制文书
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {status === 'cancelled' && (
          <div className="flex items-center gap-2 text-xs text-ink-faint">
            <span>已跳过这项。</span>
            <button
              type="button"
              onClick={() => setStatus('pending')}
              className="font-medium text-persimmon-deep underline underline-offset-2"
            >
              重新展开
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
