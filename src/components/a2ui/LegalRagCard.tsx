'use client';

import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, ExternalLink, Share2, Volume2, VolumeX } from 'lucide-react';
import { AlipayTrustCardData, LegalRagResult } from '@/lib/types';
import { AlipayTrustCard } from './AlipayTrustCard';

interface LegalRagCardProps {
  rag: LegalRagResult;
  voiceSummary30s?: string;
  isSpeaking?: boolean;
  isVoiceLoading?: boolean;
  onToggleVoice?: () => void;
  onDraftMessage?: (prompt: string) => void;
  onOpenShareCard?: () => void;
  alipayTrustCards?: AlipayTrustCardData[];
  onConfirmTrustCard?: (kind: AlipayTrustCardData['kind']) => void;
}

/**
 * 全量 511 条中国住房租赁法典 BM25 RAG 研判卡
 * 透明展示 AI 实际检索并精读的官方条文原文，彻底杜绝幻觉条号。
 */
export function LegalRagCard({
  rag,
  voiceSummary30s,
  isSpeaking,
  isVoiceLoading,
  onToggleVoice,
  onDraftMessage,
  onOpenShareCard,
  alipayTrustCards = [],
  onConfirmTrustCard,
}: LegalRagCardProps) {
  const [expandedId, setExpandedId] = useState<string | null>(rag.statutes[0]?.id ?? null);

  return (
    <article aria-label="全量法典 RAG 检索研判单" className="ds-enter border border-line-strong bg-card">
      <div className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-soft">
            <BookOpen className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" />
            {rag.city ? `${rag.city} · ` : ''}已从 {rag.totalCorpusLaws} 部现行法典（
            {rag.totalCorpusArticles} 条）匹配 {rag.statutes.length} 条原文
          </span>
          <span className="border border-forest bg-forest-wash px-2 py-0.5 font-mono text-[10px] font-semibold text-forest">
            {rag.aiGrounded ? '大模型精读原文研判' : '官方条文精准直译'}
          </span>
        </div>

        <h2 className="mt-2.5 font-serif text-[19px] font-bold leading-snug text-ink">
          法理研判与应对步骤
        </h2>

        <div className="mt-2.5 whitespace-pre-wrap text-[14px] leading-relaxed text-ink">
          {rag.answer}
        </div>

        {voiceSummary30s && onToggleVoice && (
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-line-strong pt-3">
            <p className="line-clamp-2 text-xs leading-relaxed text-ink-soft">
              <strong className="font-semibold text-ink">30 秒语音版：</strong>
              {voiceSummary30s}
            </p>
            <button
              type="button"
              onClick={onToggleVoice}
              aria-label={isSpeaking ? '停止语音播报' : '播报 30 秒语音结论'}
              className="ds-btn-paper inline-flex min-h-[32px] shrink-0 items-center gap-1 px-2.5 py-1 text-xs font-medium"
            >
              {isVoiceLoading ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 animate-pulse text-persimmon" aria-hidden="true" /> 合成中…
                </>
              ) : isSpeaking ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-seal" aria-hidden="true" /> 停止
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" /> 播报
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* 立刻可落地的行动步骤 */}
      {rag.actionChecklist.length > 0 && (
        <div className="border-t border-dashed border-line-strong bg-paper/75 px-4 py-3.5 sm:px-5">
          <div className="ds-panel-title text-sm">现在立刻能做的 {rag.actionChecklist.length} 步</div>
          <ol className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-ink">
            {rag.actionChecklist.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-ink font-mono text-[10px] font-bold text-card">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* 透明展示：AI 本次实际检索并阅读的官方原文 */}
      <div className="border-t border-line-strong px-4 py-4 sm:px-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="ds-panel-title text-[14px]">AI 本次实际查阅的官方条文原文</h3>
          <span className="font-mono text-[10px] text-ink-faint">点击展开完整条文</span>
        </div>

        <div className="mt-2.5 divide-y divide-dotted divide-line-strong border-y border-line-strong">
          {rag.statutes.map((st) => {
            const isOpen = expandedId === st.id;
            return (
              <div key={st.id} className="py-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : st.id)}
                    aria-expanded={isOpen}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {st.cityScope && st.cityScope !== '全国' && (
                        <span className="border border-persimmon bg-persimmon-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-persimmon-deep">
                          {st.cityScope}地方条例
                        </span>
                      )}
                      <span className="font-serif font-bold text-ink">
                        {st.lawName}{' '}
                        <span className="font-mono text-[11px] text-seal">{st.article}</span>
                      </span>
                    </div>
                    {!isOpen && (
                      <p className="mt-1 line-clamp-2 leading-relaxed text-ink-soft">{st.summary}</p>
                    )}
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={st.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                    >
                      溯源 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : st.id)}
                      aria-label={isOpen ? '收起条文原文' : '展开条文原文'}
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
                  <div className="ds-fade-in mt-2 border border-dashed border-line-strong bg-paper p-3">
                    <p className="whitespace-pre-wrap font-serif text-[13px] leading-7 text-ink">
                      {st.fullText}
                    </p>
                    {st.matchedTerms && st.matchedTerms.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[10px] text-ink-faint">
                        <span>核心匹配词：</span>
                        {st.matchedTerms.map((t) => (
                          <span
                            key={t}
                            className="border border-forest/35 bg-forest-wash px-1.5 py-0.5 text-forest"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {(onDraftMessage || onOpenShareCard) && (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {onDraftMessage && (
              <button
                type="button"
                onClick={() =>
                  onDraftMessage(
                    `结合刚才查到的${rag.statutes[0]?.lawName || '法规'}${rag.statutes[0]?.article || ''}，房东现在要扣我押金或逼我搬走，帮我生成三档沟通话术和 12345 投诉正文。`
                  )
                }
                className="ds-btn-primary min-h-[38px] px-4 py-2 text-xs font-bold"
              >
                按这些法条生成发给房东的三档话术与 12345 工单
              </button>
            )}
            {onOpenShareCard && (
              <button
                type="button"
                onClick={onOpenShareCard}
                className="ds-btn-paper inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-persimmon-deep"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                生成分享战报图
              </button>
            )}
          </div>
        )}

        {alipayTrustCards.length > 0 && (
          <div className="mt-4">
            {alipayTrustCards.map((card, i) => (
              <AlipayTrustCard
                key={`${card.kind}-${i}`}
                card={card}
                onConfirmed={onConfirmTrustCard}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
