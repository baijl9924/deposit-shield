'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Search } from 'lucide-react';
import { ALL_STATUTES, STATUTE_CATEGORIES } from '@/lib/tools/statuteDiff';
import { ALL_REPAIR_ANCHORS } from '@/lib/tools/repairAnchor';
import { StatuteCategory, StatuteItem } from '@/lib/types';

interface StatuteRegistryPanelProps {
  onAskWithStatute: (prompt: string) => void;
  onJumpToTariff: () => void;
}

type RegistrySubTab = 'statutes' | 'repairs';

export function StatuteRegistryPanel({
  onAskWithStatute,
  onJumpToTariff,
}: StatuteRegistryPanelProps) {
  const [subTab, setSubTab] = useState<RegistrySubTab>('statutes');
  const [selectedCategory, setSelectedCategory] = useState<'全部' | StatuteCategory>('全部');
  const [keyword, setKeyword] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(ALL_STATUTES[0]?.id ?? null);

  const filteredStatutes = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return ALL_STATUTES.filter((st) => {
      if (selectedCategory !== '全部' && st.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        st.lawName.toLowerCase().includes(q) ||
        st.article.toLowerCase().includes(q) ||
        st.summary.toLowerCase().includes(q) ||
        st.fullText.toLowerCase().includes(q) ||
        st.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [keyword, selectedCategory]);

  const filteredRepairs = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return ALL_REPAIR_ANCHORS;
    return ALL_REPAIR_ANCHORS.filter(
      (r) =>
        r.category.toLowerCase().includes(q) ||
        r.item.toLowerCase().includes(q) ||
        r.reasonableRange.toLowerCase().includes(q) ||
        r.legalRule.toLowerCase().includes(q)
    );
  }, [keyword]);

  const handleCite = (st: StatuteItem) => {
    onAskWithStatute(
      `房东克扣押金或合同条款存在争议，请结合${st.lawName}${st.article}帮我核对并起草反制话术。`
    );
  };

  return (
    <div className="p-4 sm:p-7">
      {/* 顶部检索与切换条 */}
      <div className="flex flex-col gap-3 border-b border-dashed border-line-strong pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('statutes')}
            className={`ds-pressable min-h-[38px] border px-3.5 text-xs font-bold tracking-wide ${
              subTab === 'statutes'
                ? 'border-ink bg-ink text-card'
                : 'border-line-strong bg-card text-ink-soft'
            }`}
          >
            核验法规原文
            <span className="ml-1.5 font-mono text-[11px]">{ALL_STATUTES.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('repairs')}
            className={`ds-pressable min-h-[38px] border px-3.5 text-xs font-bold tracking-wide ${
              subTab === 'repairs'
                ? 'border-ink bg-ink text-card'
                : 'border-line-strong bg-card text-ink-soft'
            }`}
          >
            维修市价锚定
            <span className="ml-1.5 font-mono text-[11px]">{ALL_REPAIR_ANCHORS.length}</span>
          </button>
        </div>

        <label className="relative block w-full sm:w-72">
          <span className="sr-only">搜索法规条文或维修项目</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜条文、自然损耗、甲醛、资金监管…"
            className="h-9 w-full border border-line-strong bg-card pl-8 pr-3 text-xs text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
          />
        </label>
      </div>

      {/* 子页 1：22 条核验法规原文 */}
      {subTab === 'statutes' && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-1.5 pb-4">
            <button
              type="button"
              onClick={() => setSelectedCategory('全部')}
              className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                selectedCategory === '全部'
                  ? 'border-persimmon bg-persimmon text-white'
                  : 'border-line-strong bg-card text-ink-soft'
              }`}
            >
              全部 <span className="font-mono text-[10px]">{ALL_STATUTES.length}</span>
            </button>
            {STATUTE_CATEGORIES.map((cat) => {
              const count = ALL_STATUTES.filter((s) => s.category === cat).length;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                    active
                      ? 'border-persimmon bg-persimmon text-white'
                      : 'border-line-strong bg-card text-ink-soft'
                  }`}
                >
                  {cat} <span className="font-mono text-[10px]">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="border border-line-strong bg-card">
            <div className="hidden border-b border-line-strong bg-paper-deep px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft md:grid md:grid-cols-[120px_1fr_130px_110px] md:gap-4">
              <span>分类 / 施行</span>
              <span>法规条文与核心底线</span>
              <span>官方溯源</span>
              <span className="text-right">操作</span>
            </div>

            {filteredStatutes.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-ink-soft">
                没找到包含“{keyword}”的法规条文，清空关键词可查看全部 {ALL_STATUTES.length} 条。
              </div>
            ) : (
              <div className="divide-y divide-dotted divide-line-strong">
                {filteredStatutes.map((st) => {
                  const isOpen = expandedId === st.id;
                  return (
                    <div key={st.id} className="px-4 py-3.5">
                      <div className="flex flex-col gap-2 md:grid md:grid-cols-[120px_1fr_130px_110px] md:items-start md:gap-4">
                        <div className="flex items-center gap-2 md:flex-col md:items-start md:gap-1">
                          <span className="inline-block border border-line-strong bg-paper px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">
                            {st.category || '租房法规'}
                          </span>
                          {st.effectiveDate && (
                            <span className="font-mono text-[10px] text-ink-faint">
                              {st.effectiveDate}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : st.id)}
                            aria-expanded={isOpen}
                            className="group text-left"
                          >
                            <div className="font-serif text-[15px] font-bold text-ink group-hover:text-persimmon">
                              {st.lawName}
                              <span className="ml-1.5 font-mono text-xs font-semibold text-seal">
                                {st.article}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                              {st.summary}
                            </p>
                          </button>
                        </div>

                        <div className="flex items-center justify-between md:block">
                          <a
                            href={st.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                          >
                            {st.sourceLabel || '官方原文'}
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : st.id)}
                            className="ds-btn-paper inline-flex h-7 items-center gap-1 px-2 text-[11px] font-medium"
                          >
                            {isOpen ? (
                              <>
                                收起 <ChevronUp className="h-3 w-3" aria-hidden="true" />
                              </>
                            ) : (
                              <>
                                全文 <ChevronDown className="h-3 w-3" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-3 border-t border-dashed border-line-strong bg-paper px-3.5 py-3 text-xs">
                          <div className="font-mono text-[10px] tracking-widest text-ink-faint">
                            条文原文摘录
                          </div>
                          <p className="mt-1.5 font-serif text-[13px] leading-7 text-ink">
                            “{st.fullText}”
                          </p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dotted border-line-strong pt-2.5">
                            <span className="font-mono text-[10px] text-ink-soft">
                              关键词：{st.tags.slice(0, 5).join(' / ')}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCite(st)}
                              className="ds-btn-primary px-3 py-1.5 text-xs font-bold"
                            >
                              引用这条起草维权话术
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <p className="mt-3 font-mono text-[11px] leading-relaxed text-ink-soft">
            溯源说明：以上 {ALL_STATUTES.length} 条均来自国务院令第 812 号《住房租赁条例》公开全文与全国人大「国家法律法规数据库（flk.npc.gov.cn）」，均为可访问的官方公开法规入口。
          </p>
        </div>
      )}

      {/* 子页 2：12 类维修市价锚定表 */}
      {subTab === 'repairs' && (
        <div className="mt-4">
          <div className="border border-line-strong bg-card">
            <div className="hidden border-b border-line-strong bg-paper-deep px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft md:grid md:grid-cols-[110px_1fr_1fr_110px] md:gap-4">
              <span>争议类别</span>
              <span>房东常见漫天要价</span>
              <span>合理参考价与底线</span>
              <span className="text-right">性质</span>
            </div>
            <div className="divide-y divide-dotted divide-line-strong">
              {filteredRepairs.map((item) => (
                <div
                  key={item.category}
                  className="flex flex-col gap-2 px-4 py-3.5 text-xs md:grid md:grid-cols-[110px_1fr_1fr_110px] md:items-start md:gap-4"
                >
                  <div className="font-serif text-sm font-bold text-ink">{item.category}</div>
                  <div>
                    <div className="font-medium text-ink">{item.item}</div>
                    <div className="mt-1 text-seal">{item.landlordClaim}</div>
                  </div>
                  <div>
                    <div className="font-medium text-forest">{item.reasonableRange}</div>
                    <div className="mt-1 font-mono text-[11px] text-ink-soft">
                      依据：{item.legalRule}
                    </div>
                  </div>
                  <div className="md:text-right">
                    <span
                      className={`inline-block border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        item.isNormalWear
                          ? 'border-forest bg-forest-wash text-forest'
                          : 'border-persimmon bg-persimmon-wash text-persimmon-deep'
                      }`}
                    >
                      {item.isNormalWear ? '自然损耗免赔' : '凭票据实折旧'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-dashed border-line-strong bg-card px-4 py-3 text-xs">
            <span className="text-ink-soft">
              同时内置全国 <strong className="font-semibold text-ink">25 城发改委</strong> 居民水电阶梯标准，支持 1 秒测算一年多花多少钱。
            </span>
            <button
              type="button"
              onClick={onJumpToTariff}
              className="ds-btn-paper px-3 py-1.5 text-xs font-semibold"
            >
              去查 25 城水电价
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
