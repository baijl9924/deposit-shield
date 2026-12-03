'use client';

import React, { useState } from 'react';
import { CheckCircle2, Copy, FileCheck2, ReceiptText, ShieldCheck } from 'lucide-react';
import { AlipayTrustCardData } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';

interface AlipayTrustCardProps {
  card: AlipayTrustCardData;
}

export const AlipayTrustCard: React.FC<AlipayTrustCardProps> = ({ card }) => {
  const [status, setStatus] = useState<'pending' | 'confirmed' | 'cancelled'>('pending');
  const [copied, setCopied] = useState(false);

  const handleConfirm = () => {
    setStatus('confirmed');
  };

  const handleCopyTemplate = async () => {
    if (!card.templateContent) return;
    const ok = await copyToClipboard(card.templateContent);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const isReceipt = card.kind === 'alipay_receipt_guide';

  return (
    <section
      aria-label={card.title}
      className="rounded-2xl border border-[#bfdbfe] bg-[#eff6ff] p-4 text-[#0f172a] shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#1e3a8a] ring-1 ring-[#bfdbfe]">
          {isReceipt ? (
            <ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {card.badge}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#b45309]">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          永久免费 · 零自动扣款
        </span>
      </div>

      <h3 className="mt-2.5 text-[15px] font-extrabold text-[#1e3a8a]">{card.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-[#334155]">{card.summary}</p>

      {isReceipt && card.steps && (
        <ol className="mt-3 space-y-1.5 rounded-xl bg-white/90 p-3 text-xs leading-relaxed text-[#1e293b]">
          {card.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}

      {!isReceipt && card.templateContent && (
        <div className="mt-3 rounded-xl border border-[#cbd5e1] bg-white p-3">
          <div className="text-xs font-bold text-[#1e3a8a]">
            {card.templateTitle || '公益免费维权文书模板'}
          </div>
          <pre className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#334155]">
            {card.templateContent}
          </pre>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {status === 'pending' && (
          <>
            <button
              type="button"
              onClick={handleConfirm}
              className="min-h-[40px] rounded-xl bg-[#1e3a8a] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1e40af] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3a8a]"
            >
              {card.confirmLabel}
            </button>
            <button
              type="button"
              onClick={() => setStatus('cancelled')}
              className="min-h-[40px] rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#f8fafc]"
            >
              {card.cancelLabel}
            </button>
          </>
        )}

        {status === 'confirmed' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-[#ecfdf5] px-3 py-2 text-xs font-semibold text-[#047857]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {isReceipt
                ? '已由您本人确认加入本案取证清单（请在支付宝 App 按上述步骤导出官方免费回单 PDF）。'
                : '已由您本人核对确认，可一键复制公益文书模板留存。'}
            </span>
            {!isReceipt && card.templateContent && (
              <button
                type="button"
                onClick={handleCopyTemplate}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#047857] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#065f46]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {copied ? '已复制' : '复制文书'}
              </button>
            )}
          </div>
        )}

        {status === 'cancelled' && (
          <div className="text-xs text-[#64748b]">已跳过此项确认，未执行任何外部操作。</div>
        )}
      </div>
    </section>
  );
};
