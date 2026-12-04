'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Search, X } from 'lucide-react';
import { ALL_REPAIR_ANCHORS } from '@/lib/tools/repairAnchor';
import { LAW_CORPUS_META } from '@/lib/rag/corpusMeta';
import { PRECEDENT_CATEGORIES, REAL_PRECEDENT_CASES } from '@/data/realPrecedents';
import { StatuteCategory, StatuteItem } from '@/lib/types';

interface LawMetaSummary {
  lawId: string;
  lawName: string;
  shortName: string;
  cityScope: string;
  level: string;
  effectiveDate: string;
  count: number;
  totalInSource: number;
  sourceUrl: string;
}

interface StatutesApiResponse {
  ok: boolean;
  usedBm25: boolean;
  query: string;
  totalMatched: number;
  items: StatuteItem[];
  meta: {
    generatedAt: string;
    sourceRepo: string;
    totalLaws: number;
    totalArticles: number;
    laws: LawMetaSummary[];
  };
}

interface StatuteRegistryPanelProps {
  onAskWithStatute: (prompt: string) => void;
  onJumpToTariff: () => void;
}

type RegistrySubTab = 'statutes' | 'precedents' | 'laws' | 'repairs';

const PAGE_SIZE = 25;

export function StatuteRegistryPanel({
  onAskWithStatute,
  onJumpToTariff,
}: StatuteRegistryPanelProps) {
  const [subTab, setSubTab] = useState<RegistrySubTab>('statutes');
  const [selectedCategory, setSelectedCategory] = useState<'全部' | StatuteCategory>('全部');
  const [selectedPrecedentCat, setSelectedPrecedentCat] = useState<string>('全部');
  const [selectedCityScope, setSelectedCityScope] = useState<string>('全部');
  const [selectedLawId, setSelectedLawId] = useState<string>('');
  const [keyword, setKeyword] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [items, setItems] = useState<StatuteItem[]>([]);
  const [laws, setLaws] = useState<LawMetaSummary[]>([]);
  const [totalMatched, setTotalMatched] = useState<number>(LAW_CORPUS_META.totalArticles);
  const [totalArticles, setTotalArticles] = useState<number>(LAW_CORPUS_META.totalArticles);
  const [totalLaws, setTotalLaws] = useState<number>(LAW_CORPUS_META.totalLaws);
  const [usedBm25, setUsedBm25] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(keyword.trim()), 200);
    return () => clearTimeout(timer);
  }, [keyword]);

  const fetchStatutes = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams();
        if (debouncedQuery) params.set('q', debouncedQuery);
        if (selectedCategory !== '全部') params.set('category', selectedCategory);
        if (selectedCityScope !== '全部') params.set('cityScope', selectedCityScope);
        if (selectedLawId) params.set('lawId', selectedLawId);
        params.set('limit', String(PAGE_SIZE));
        params.set('offset', String(offset));

        const res = await fetch(`/api/statutes?${params.toString()}`);
        if (!res.ok) return;
        const json = (await res.json()) as StatutesApiResponse;
        if (!json.ok) return;

        setTotalMatched(json.totalMatched);
        setUsedBm25(json.usedBm25);
        setTotalArticles(json.meta.totalArticles);
        setTotalLaws(json.meta.totalLaws);
        setLaws(json.meta.laws);

        if (append) {
          setItems((prev) => [...prev, ...json.items]);
        } else {
          setItems(json.items);
          setExpandedId(json.items[0]?.id ?? null);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedQuery, selectedCategory, selectedCityScope, selectedLawId]
  );

  useEffect(() => {
    fetchStatutes(0, false);
  }, [fetchStatutes]);

  const activeLawObj = laws.find((l) => l.lawId === selectedLawId);

  const filteredRepairs = React.useMemo(() => {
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

  const filteredPrecedents = React.useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return REAL_PRECEDENT_CASES.filter((p) => {
      if (selectedPrecedentCat !== '全部' && p.category !== selectedPrecedentCat) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.caseNumber.toLowerCase().includes(q) ||
        p.authority.toLowerCase().includes(q) ||
        p.factsSummary.toLowerCase().includes(q) ||
        p.rulingSummary.toLowerCase().includes(q) ||
        p.cityScope.toLowerCase().includes(q)
      );
    });
  }, [keyword, selectedPrecedentCat]);

  const handleCite = (st: StatuteItem) => {
    onAskWithStatute(
      `请结合${st.lawName}${st.article}帮我分析这个租房纠纷并起草可直接发给房东的话术：`
    );
  };

  return (
    <div className="p-4 sm:p-7">
      {/* 顶部三切换 + 实时中文 BM25 检索框 */}
      <div className="flex flex-col gap-3 border-b border-dashed border-line-strong pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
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
            <span className="ml-1.5 font-mono text-[11px]">{totalArticles}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('precedents')}
            className={`ds-pressable min-h-[38px] border px-3.5 text-xs font-bold tracking-wide ${
              subTab === 'precedents'
                ? 'border-ink bg-ink text-card'
                : 'border-line-strong bg-card text-ink-soft'
            }`}
          >
            真实判例与罚单
            <span className="ml-1.5 font-mono text-[11px]">{REAL_PRECEDENT_CASES.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('laws')}
            className={`ds-pressable min-h-[38px] border px-3.5 text-xs font-bold tracking-wide ${
              subTab === 'laws'
                ? 'border-ink bg-ink text-card'
                : 'border-line-strong bg-card text-ink-soft'
            }`}
          >
            收录法典目录
            <span className="ml-1.5 font-mono text-[11px]">{totalLaws}</span>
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

        <label className="relative block w-full sm:w-80">
          <span className="sr-only">BM25 检索 511 条法规原文</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              if (subTab === 'laws') setSubTab('statutes');
            }}
            placeholder="BM25 搜场景：卖房赶人、装空调拆除、北京押金…"
            className="h-9 w-full border border-line-strong bg-card pl-8 pr-3 text-xs text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
          />
        </label>
      </div>

      {/* 子页 1：511 条官方核验法规原文（服务端 BM25 实时检索） */}
      {subTab === 'statutes' && (
        <div className="ds-fade-in mt-4">
          {/* 专题分类 + 地区筛选 */}
          <div className="space-y-2.5 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('全部')}
                className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                  selectedCategory === '全部'
                    ? 'border-persimmon bg-persimmon text-white'
                    : 'border-line-strong bg-card text-ink-soft'
                }`}
              >
                全部分类
              </button>
              {LAW_CORPUS_META.categories.map((cat) => {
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
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-mono text-ink-faint">适用地域：</span>
              {(['全部', ...LAW_CORPUS_META.localCities] as const).map((scope) => {
                const active = selectedCityScope === scope;
                return (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => {
                      setSelectedCityScope(scope);
                      setSelectedLawId('');
                    }}
                    className={`ds-pressable border px-2 py-0.5 font-mono ${
                      active
                        ? 'border-ink bg-ink text-card font-semibold'
                        : 'border-line-strong bg-paper text-ink-soft'
                    }`}
                  >
                    {scope}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-ink-soft">
                  {usedBm25
                    ? `中文 BM25 全文检索命中 ${totalMatched} 条（按相关性排序）`
                    : `共匹配 ${totalMatched} 条现行有效条文`}
                </span>
                {activeLawObj && (
                  <span className="inline-flex items-center gap-1 border border-persimmon bg-persimmon-wash px-2 py-0.5 text-[11px] font-semibold text-persimmon-deep">
                    限定法典：{activeLawObj.shortName}
                    <button
                      type="button"
                      aria-label="清除法典筛选"
                      onClick={() => setSelectedLawId('')}
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                )}
              </div>
              {!debouncedQuery && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {['卖房赶人', '装修拆除', '北京押金', '深圳电费罚款', '断水断电换锁'].map(
                    (sampleQ) => (
                      <button
                        key={sampleQ}
                        type="button"
                        onClick={() => setKeyword(sampleQ)}
                        className="font-mono text-persimmon-deep underline underline-offset-2"
                      >
                        试搜“{sampleQ}”
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="border border-line-strong bg-card">
            <div className="hidden border-b border-line-strong bg-paper-deep px-4 py-2.5 font-mono text-[10px] tracking-[0.12em] text-ink-soft md:grid md:grid-cols-[130px_1fr_135px_90px] md:gap-4">
              <span>地域 / 分类</span>
              <span>法规条文与核心摘要</span>
              <span>官方溯源</span>
              <span className="text-right">操作</span>
            </div>

            {loading ? (
              <div className="px-4 py-10 text-center font-mono text-xs text-ink-soft">
                正在 511 条法典中执行 BM25 检索…
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-ink-soft">
                没找到匹配“{debouncedQuery}”的条文，可清空关键词或切换“全部”地域查看全部 {totalArticles} 条。
              </div>
            ) : (
              <div className="divide-y divide-dotted divide-line-strong">
                {items.map((st) => {
                  const isOpen = expandedId === st.id;
                  return (
                    <div key={st.id} className="px-4 py-3.5">
                      <div className="flex flex-col gap-2 md:grid md:grid-cols-[130px_1fr_135px_90px] md:items-start md:gap-4">
                        <div className="flex flex-wrap items-center gap-1.5 md:flex-col md:items-start md:gap-1">
                          <span
                            className={`inline-block border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              st.cityScope && st.cityScope !== '全国'
                                ? 'border-persimmon bg-persimmon-wash text-persimmon-deep'
                                : 'border-line-strong bg-paper text-ink'
                            }`}
                          >
                            {st.cityScope || '全国'} · {st.category || '租房法规'}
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

                          {st.matchedTerms && st.matchedTerms.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1 font-mono text-[10px]">
                              <span className="text-ink-faint">BM25 命中词：</span>
                              {st.matchedTerms.map((term) => (
                                <span
                                  key={term}
                                  className="border border-forest/40 bg-forest-wash px-1.5 py-0.5 text-forest"
                                >
                                  {term}
                                </span>
                              ))}
                              {typeof st.bm25Score === 'number' && (
                                <span className="text-ink-faint">score {st.bm25Score}</span>
                              )}
                            </div>
                          )}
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
                                原文 <ChevronDown className="h-3 w-3" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-3 border-t border-dashed border-line-strong bg-paper px-3.5 py-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-ink-faint">
                            <span>官方条文原文摘录 {st.chapter ? `· ${st.chapter}` : ''}</span>
                            <span>ID: {st.id}</span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap font-serif text-[13px] leading-7 text-ink">
                            {st.fullText}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dotted border-line-strong pt-2.5">
                            <span className="font-mono text-[10px] text-ink-soft">
                              关键词：{(st.tags || []).slice(0, 6).join(' / ') || '现行有效法条'}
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

          {items.length < totalMatched && (
            <div className="mt-4 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => fetchStatutes(items.length, true)}
                className="ds-btn-paper min-h-[38px] px-5 text-xs font-semibold disabled:opacity-50"
              >
                {loadingMore
                  ? '正在加载…'
                  : `加载更多条文（已显示 ${items.length} / ${totalMatched} 条）`}
              </button>
            </div>
          )}

          <p className="mt-4 font-mono text-[11px] leading-relaxed text-ink-soft">
            开源法典溯源：全部 {totalLaws} 部法典（{totalArticles} 条原文）均经脚本自动切分自开源仓库 {LAW_CORPUS_META.sourceAttribution}，依据《著作权法》第 5 条属公有领域法律文本；AI 回答任何租房问题均实时通过 BM25 检索引入真实条文原文。
          </p>
        </div>
      )}

      {/* 子页 2：12 起真实公开判例与政府执法罚单 */}
      {subTab === 'precedents' && (
        <div className="ds-fade-in mt-4">
          <div className="flex flex-wrap items-center gap-1.5 pb-4">
            <button
              type="button"
              onClick={() => setSelectedPrecedentCat('全部')}
              className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                selectedPrecedentCat === '全部'
                  ? 'border-persimmon bg-persimmon text-white'
                  : 'border-line-strong bg-card text-ink-soft'
              }`}
            >
              全部类型 ({REAL_PRECEDENT_CASES.length})
            </button>
            {PRECEDENT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedPrecedentCat(cat)}
                className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                  selectedPrecedentCat === cat
                    ? 'border-persimmon bg-persimmon text-white'
                    : 'border-line-strong bg-card text-ink-soft'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="divide-y divide-dotted divide-line-strong border border-line-strong bg-card">
            {filteredPrecedents.map((item) => (
              <div key={item.id} className="p-4 text-xs sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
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
                      <span className="border border-line-strong bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-soft">
                        {item.category}
                      </span>
                      <span className="font-mono text-[11px] text-ink-soft">{item.cityScope}</span>
                      <span className="font-mono text-[11px] text-ink-faint">{item.dateLabel}</span>
                    </div>
                    <h3 className="mt-2 font-serif text-[15px] font-bold leading-snug text-ink">
                      {item.title}
                    </h3>
                    <div className="mt-1 font-mono text-[11px] font-semibold text-persimmon-deep">
                      {item.caseNumber} · {item.authority}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                    >
                      {item.sourceLabel} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onAskWithStatute(
                          `我遇到了类似「${item.title.split('（')[0]}」的情况（参考 ${item.caseNumber}），请帮我分析怎么维护自己的权益并起草沟通话术：`
                        )
                      }
                      className="ds-btn-paper px-2.5 py-1 text-[11px] font-semibold text-persimmon-deep"
                    >
                      套用问 AI
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border border-dashed border-line-strong bg-paper p-3 leading-relaxed">
                  <div>
                    <strong className="font-semibold text-ink">真实案情：</strong>
                    <span className="text-ink-soft">{item.factsSummary}</span>
                  </div>
                  <div>
                    <strong className="font-semibold text-ink">裁判/处罚结果：</strong>
                    <span className="text-ink">{item.rulingSummary}</span>
                  </div>
                  <div className="pt-1 text-persimmon-deep">
                    <strong className="font-semibold">租客维权启发：</strong>
                    {item.keyTakeaway}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 font-mono text-[11px] leading-relaxed text-ink-soft">
            真实性承诺：全部 {REAL_PRECEDENT_CASES.length} 起案例均源自最高人民法院「人民法院案例库」公开入库编号、各地公开裁判文书及深圳/广州政府官网行政处罚通报，零虚构案号，仅作同类纠纷维权参考。
          </p>
        </div>
      )}

      {/* 子页 3：18 部收录法典全目录 */}
      {subTab === 'laws' && (
        <div className="mt-4">
          <div className="border border-line-strong bg-card">
            <div className="hidden border-b border-line-strong bg-paper-deep px-4 py-2.5 font-mono text-[10px] tracking-[0.12em] text-ink-soft md:grid md:grid-cols-[90px_1fr_110px_110px_110px] md:gap-4">
              <span>适用地域</span>
              <span>法律法规全称</span>
              <span>效力层级</span>
              <span>施行日期</span>
              <span className="text-right">收录条文</span>
            </div>
            <div className="divide-y divide-dotted divide-line-strong">
              {laws.map((law) => (
                <div
                  key={law.lawId}
                  className="flex flex-col gap-2 px-4 py-3 text-xs md:grid md:grid-cols-[90px_1fr_110px_110px_110px] md:items-center md:gap-4"
                >
                  <div>
                    <span
                      className={`inline-block border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        law.cityScope !== '全国'
                          ? 'border-persimmon bg-persimmon-wash text-persimmon-deep'
                          : 'border-line-strong bg-paper text-ink'
                      }`}
                    >
                      {law.cityScope}
                    </span>
                  </div>
                  <div className="font-serif text-[14px] font-bold text-ink">{law.lawName}</div>
                  <div className="font-mono text-[11px] text-ink-soft">{law.level}</div>
                  <div className="font-mono text-[11px] text-ink-soft">{law.effectiveDate}</div>
                  <div className="flex items-center justify-between md:justify-end gap-2">
                    <span className="font-mono font-semibold tabular-nums text-ink">
                      {law.count} 条
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLawId(law.lawId);
                        setSelectedCategory('全部');
                        setSelectedCityScope('全部');
                        setKeyword('');
                        setSubTab('statutes');
                      }}
                      className="ds-btn-paper px-2 py-1 text-[11px] font-medium text-persimmon-deep"
                    >
                      翻看条文
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 子页 3：12 类维修市价锚定表 */}
      {subTab === 'repairs' && (
        <div className="mt-4">
          <div className="border border-line-strong bg-card">
            <div className="hidden border-b border-line-strong bg-paper-deep px-4 py-2.5 font-mono text-[10px] tracking-[0.12em] text-ink-soft md:grid md:grid-cols-[110px_1fr_1fr_110px] md:gap-4">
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
              实测深圳水电加价核查
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
