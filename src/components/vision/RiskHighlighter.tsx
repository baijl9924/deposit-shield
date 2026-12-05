'use client';

import React, { useState } from 'react';
import { Copy, Check, ExternalLink } from 'lucide-react';
import { RedBoxAnnotation } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';

interface RiskHighlighterProps {
  imageUrl: string;
  annotations: RedBoxAnnotation[];
}

/**
 * 合同原图朱红红框定位与条款拆解（Persimmon Edition 档案标注风）
 */
export function RiskHighlighter({ imageUrl, annotations }: RiskHighlighterProps) {
  const [activeId, setActiveId] = useState<string>(annotations[0]?.id || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeItem = annotations.find((a) => a.id === activeId) || annotations[0];

  const handleCopy = async (text: string, id: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start lg:gap-4">
      <div>
        {/* 本地脱敏隐私校验条 + 合同纸面原图 + 朱红红框定位 */}
        <div className="mb-1.5 flex items-center justify-between gap-2 border border-forest/35 bg-forest-wash px-2.5 py-1 text-[10.5px] font-medium text-forest">
          <span className="truncate">✓ 本地已脱敏（姓名/身份证/手机不出设备）</span>
          <span className="shrink-0 font-mono text-[10px]">点红框看坑</span>
        </div>
        <div className="relative border border-line-strong bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="已涂黑隐私的租房合同原图" className="block h-auto w-full" />

          {annotations.map((ann, idx) => {
            if (!ann.bbox) return null;
            const isSelected = ann.id === activeItem?.id;
            return (
              <button
                key={ann.id}
                type="button"
                onClick={() => setActiveId(ann.id)}
                style={{
                  left: `${ann.bbox.x / 10}%`,
                  top: `${ann.bbox.y / 10}%`,
                  width: `${ann.bbox.w / 10}%`,
                  height: `${ann.bbox.h / 10}%`,
                  transition:
                    'background-color 140ms ease, border-color 140ms ease, opacity 140ms ease',
                }}
                className={`absolute border-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-seal ${
                  isSelected
                    ? 'z-10 border-seal bg-seal/15'
                    : 'border-seal/70 bg-seal/5 opacity-80'
                }`}
                aria-label={`查看第 ${idx + 1} 处风险：${ann.clauseTitle}`}
                aria-pressed={isSelected}
              >
                <span
                  className={`absolute -top-3.5 left-0 inline-flex items-center px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white ${
                    isSelected ? 'bg-seal' : 'bg-ink/85'
                  }`}
                >
                  第 {idx + 1} 处
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 右栏（桌面并排对照 / 移动紧接下方）：风险条款索引 + 详情与修改话术 */}
      <div className="min-w-0">
        {/* 风险条款索引条（overscroll-x-contain 防止横滑与手机右滑返回冲突） */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto overscroll-x-contain pb-1 lg:mt-0 lg:flex-wrap">
          {annotations.map((ann, idx) => {
            const selected = ann.id === activeItem?.id;
            return (
              <button
                key={ann.id}
                type="button"
                onClick={() => setActiveId(ann.id)}
                className={`ds-pressable shrink-0 border px-2.5 py-1.5 text-xs font-medium ${
                  selected
                    ? 'border-ink bg-ink text-card'
                    : 'border-line-strong bg-card text-ink-soft'
                }`}
              >
                <span className="mr-1 font-mono text-[11px]">{idx + 1}.</span>
                {ann.clauseTitle.replace(/^.*?：/, '')}
              </button>
            );
          })}
        </div>

        {/* 当前选中条款详情（点线分栏，纸面清晰） */}
        {activeItem && (
          <div className="mt-3 border-t border-dashed border-line-strong pt-3.5 text-sm lg:mt-2.5 lg:border lg:border-line-strong lg:bg-paper/45 lg:p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-serif text-[15px] font-bold text-ink">{activeItem.clauseTitle}</h3>
            <span
              className={`shrink-0 border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                activeItem.severity === 'high'
                  ? 'border-seal bg-seal-wash text-seal'
                  : 'border-line-strong bg-paper text-ink-soft'
              }`}
            >
              {activeItem.severity === 'high' ? '高危条款' : '需留意'}
            </span>
          </div>

          <dl className="mt-3 divide-y divide-dotted divide-line-strong text-xs">
            <div className="py-2.5">
              <dt className="font-semibold text-ink">大白话意思</dt>
              <dd className="mt-1 leading-relaxed text-ink-soft">{activeItem.plainVernacular}</dd>
            </div>
            <div className="py-2.5">
              <dt className="font-semibold text-ink">住建部示范合同对照</dt>
              <dd className="mt-1 leading-relaxed text-ink-soft">
                {activeItem.standardDiff.modelContractClause}
              </dd>
              <dd className="mt-1 font-medium text-seal">
                偏差：{activeItem.standardDiff.deviationSummary}
              </dd>
            </div>
            <div className="py-2.5">
              <div className="flex items-center justify-between gap-2">
                <dt className="font-semibold text-ink">发给房东或中介的修改话术</dt>
                <button
                  type="button"
                  onClick={() => handleCopy(activeItem.negotiationScript, activeItem.id)}
                  className="ds-btn-primary inline-flex min-h-[30px] items-center gap-1 px-2.5 py-1 text-xs font-bold"
                >
                  {copiedId === activeItem.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已复制修改话术
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" /> 复制修改话术
                    </>
                  )}
                </button>
              </div>
              <dd className="mt-2 border border-dashed border-line-strong bg-paper p-3 text-[13px] leading-relaxed text-ink">
                {activeItem.negotiationScript}
              </dd>
            </div>
          </dl>

          <div className="mt-1 flex items-center justify-between gap-2 border-t border-dotted border-line-strong pt-2.5 text-xs text-ink-soft">
            <span className="truncate font-mono text-[11px]">
              依据：{activeItem.statuteRef.title} {activeItem.statuteRef.article}
            </span>
            <a
              href={activeItem.statuteRef.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
            >
              法规原文 <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
