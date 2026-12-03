'use client';

import React, { useState } from 'react';
import { AlertTriangle, Copy, Check, ExternalLink } from 'lucide-react';
import { RedBoxAnnotation } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';

interface RiskHighlighterProps {
  imageUrl: string;
  annotations: RedBoxAnnotation[];
}

/**
 * 合同原图红框高亮 + 大白话批注叠加组件
 * 使用服务端 OCR 归一化坐标（0..1000）精确定位，避免 VLM 漂移和 Canvas 长图 OOM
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
    <div className="space-y-3">
      {/* 原图红框叠加视图 */}
      <div className="relative overflow-hidden rounded-xl border border-rose-200 bg-slate-900/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="已脱敏合同原图" className="block w-full h-auto" />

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
              }}
              className={`absolute rounded border-2 text-left transition-all ${
                isSelected
                  ? 'border-rose-600 bg-rose-500/20 ring-2 ring-rose-400/70'
                  : 'border-rose-500/80 bg-rose-500/10 hover:bg-rose-500/20'
              }`}
              aria-label={ann.clauseTitle}
            >
              <span className="absolute -top-3 left-0 inline-flex items-center gap-0.5 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
                坑 {idx + 1}
              </span>
            </button>
          );
        })}
      </div>

      {/* 快捷风险切换胶囊 */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {annotations.map((ann, idx) => (
          <button
            key={ann.id}
            type="button"
            onClick={() => setActiveId(ann.id)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
              ann.id === activeItem?.id
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            坑 {idx + 1} · {ann.clauseTitle.replace(/^.*?：/, '')}
          </button>
        ))}
      </div>

      {/* 当前选中红框的大白话解读 + 住建示范合同 Diff */}
      {activeItem && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 text-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{activeItem.clauseTitle}</span>
            </div>
            <span className="shrink-0 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {activeItem.severity === 'high' ? '高危红旗' : '中危暗坑'}
            </span>
          </div>

          <div className="mt-2 rounded-lg bg-white p-2.5 text-xs text-slate-800 shadow-sm">
            <span className="font-semibold text-rose-600">大白话翻译：</span>
            {activeItem.plainVernacular}
          </div>

          <div className="mt-2.5 grid gap-2 text-xs">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-emerald-950">
              <div className="font-semibold text-emerald-800">住建部示范合同 Diff</div>
              <p className="mt-1 leading-relaxed">{activeItem.standardDiff.modelContractClause}</p>
              <p className="mt-1 font-medium text-rose-700">
                偏离点：{activeItem.standardDiff.deviationSummary}
              </p>
            </div>

            <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-alipay-700">发给房东/中介的修改话术</span>
                <button
                  type="button"
                  onClick={() => handleCopy(activeItem.negotiationScript, activeItem.id)}
                  className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-medium text-alipay-600 shadow-sm"
                >
                  {copiedId === activeItem.id ? (
                    <>
                      <Check className="h-3 w-3" /> 已复制
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> 复制话术
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 leading-relaxed text-slate-700">{activeItem.negotiationScript}</p>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              法条依据：{activeItem.statuteRef.title} {activeItem.statuteRef.article}
            </span>
            <a
              href={activeItem.statuteRef.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 text-alipay-600 underline"
            >
              官方溯源 <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
