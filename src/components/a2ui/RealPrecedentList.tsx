'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, ExternalLink, Scale } from 'lucide-react';
import { RealPrecedentCase } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';

interface RealPrecedentListProps {
  precedents: RealPrecedentCase[];
  title?: string;
}

/**
 * 同类真实公开判例 / 政府行政处罚参考卡片（Persimmon Edition 档案样式）
 * 严格展示真实入库编号/公开案号、审理法院或执法机关、核心结果与实用启发。
 */
export function RealPrecedentList({
  precedents,
  title = '同类真实判例与官方执法参考',
}: RealPrecedentListProps) {
  const [openId, setOpenId] = useState<string | null>(precedents[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!precedents || precedents.length === 0) return null;

  const handleCopyCaseNumber = async (id: string, caseNumber: string) => {
    const ok = await copyToClipboard(caseNumber);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  return (
    <section
      aria-label={title}
      className="ds-enter border border-line-strong bg-card px-4 py-4 text-xs sm:px-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="ds-panel-title text-[14.5px]">{title}</h3>
        <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-ink-soft">
          <Scale className="h-3 w-3 text-persimmon" aria-hidden="true" />
          实网核验公开案号 / 政府通报
        </span>
      </div>

      <div className="mt-2.5 divide-y divide-dotted divide-line-strong border-y border-line-strong">
        {precedents.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id} className="py-3">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        item.kind === 'enforcement_fine'
                          ? 'border-seal bg-persimmon-wash text-seal'
                          : 'border-forest bg-forest-wash text-forest'
                      }`}
                    >
                      {item.kind === 'enforcement_fine' ? '政府实罚通报' : '真实法院判例'}
                    </span>
                    <span className="font-mono text-[10.5px] text-ink-soft">{item.cityScope}</span>
                    <span className="font-mono text-[10.5px] text-ink-faint">{item.dateLabel}</span>
                  </div>

                  <div className="mt-1.5 font-serif text-[14px] font-bold leading-snug text-ink">
                    {item.title}
                  </div>
                  <div className="mt-1 font-mono text-[11px] font-medium text-persimmon-deep">
                    {item.caseNumber}
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleCopyCaseNumber(item.id, item.caseNumber)}
                    className="inline-flex items-center gap-0.5 font-mono text-[10.5px] font-medium text-ink-soft hover:text-persimmon-deep"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3 w-3 text-forest" aria-hidden="true" /> 已复制
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" /> 复制案号
                      </>
                    )}
                  </button>
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                  >
                    官方详情 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    aria-label={isOpen ? '收起判例详情' : '展开判例详情'}
                    className="text-ink-soft"
                  >
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="ds-fade-in mt-2.5 space-y-2 border border-dashed border-line-strong bg-paper p-3 leading-relaxed">
                  <div>
                    <span className="font-semibold text-ink">审理/执法机关：</span>
                    <span className="text-ink-soft">{item.authority}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-ink">真实案情：</span>
                    <span className="text-ink-soft">{item.factsSummary}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-ink">裁判/处罚结果：</span>
                    <span className="font-medium text-ink">{item.rulingSummary}</span>
                  </div>
                  <div className="border-t border-dotted border-line-strong pt-2 text-persimmon-deep">
                    <strong className="font-semibold">本案可怎么用：</strong>
                    {item.keyTakeaway}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
