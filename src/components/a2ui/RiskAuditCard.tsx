'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share2, Volume2, VolumeX } from 'lucide-react';
import { AlipayTrustCardData, AuditBundle, RoleplayResult } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';
import { RiskHighlighter } from '../vision/RiskHighlighter';
import { AlipayTrustCard } from './AlipayTrustCard';

type AuditTabKey = 'clauses' | 'landlord' | 'addendum' | 'evidence';

interface RiskAuditCardProps {
  bundle: AuditBundle;
  voiceSummary30s?: string;
  isSpeaking?: boolean;
  isVoiceLoading?: boolean;
  onToggleVoice?: () => void;
  alipayTrustCards?: AlipayTrustCardData[];
  roleplayResult?: RoleplayResult;
  onContinueRoleplay?: (replyText: string) => void;
  onConfirmTrustCard?: (kind: AlipayTrustCardData['kind']) => void;
  onOpenShareCard?: () => void;
}

export function RiskAuditCard({
  bundle,
  voiceSummary30s,
  isSpeaking,
  isVoiceLoading,
  onToggleVoice,
  alipayTrustCards = [],
  roleplayResult,
  onContinueRoleplay,
  onConfirmTrustCard,
  onOpenShareCard,
}: RiskAuditCardProps) {
  const hasEvidenceOrRoleplay = alipayTrustCards.length > 0 || Boolean(roleplayResult);
  const tabs = useMemo<Array<{ key: AuditTabKey; step: string; label: string; hint: string }>>(() => {
    const base: Array<{ key: AuditTabKey; step: string; label: string; hint: string }> = [
      {
        key: 'clauses',
        step: '01',
        label: bundle.imageUrl ? '红框看坑' : '条款排雷',
        hint: `${bundle.annotations.length}处风险`,
      },
      {
        key: 'landlord',
        step: '02',
        label: '水电与房东',
        hint: bundle.utilityTariff?.isOvercharged ? '加价预警' : '背景核查',
      },
      {
        key: 'addendum',
        step: '03',
        label: '补充协议',
        hint: `补${bundle.missingClauses.length}项保护`,
      },
    ];
    if (hasEvidenceOrRoleplay) {
      base.push({ key: 'evidence', step: '04', label: '取证与演练', hint: '回单+陪练' });
    }
    return base;
  }, [
    bundle.imageUrl,
    bundle.annotations.length,
    bundle.missingClauses.length,
    bundle.utilityTariff?.isOvercharged,
    hasEvidenceOrRoleplay,
  ]);

  const [activeTab, setActiveTab] = useState<AuditTabKey>('clauses');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [alipayTip, setAlipayTip] = useState<string | null>(null);
  const [checkedCompliance, setCheckedCompliance] = useState<Record<number, boolean>>({});

  const highCount = bundle.annotations.filter((a) => a.severity === 'high').length;
  const isHighAlert = bundle.enterpriseRisk?.riskLevel === 'high' || highCount >= 2;

  const copyText = async (text: string, key: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const downloadSupplement = () => {
    const blob = new Blob([bundle.supplementAgreement], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '租房合同补充协议.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAlipayAction = async (scheme: string, searchKeyword: string, fallbackHint: string) => {
    const isAlipayUA = typeof navigator !== 'undefined' && /AlipayClient/i.test(navigator.userAgent);
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad/i.test(navigator.userAgent);
    await copyToClipboard(searchKeyword);
    if (isAlipayUA || isMobile) {
      window.location.href = scheme;
    }
    setAlipayTip(`已复制支付宝关键词「${searchKeyword}」：${fallbackHint}`);
    setTimeout(() => setAlipayTip(null), 5500);
  };

  return (
    <article aria-label="租房合同排雷单" className="ds-enter border border-line-strong bg-card">
      {/* 顶栏核查结论（Persimmon Edition 档案批注头，移动端紧凑保首屏直达红框合同） */}
      <div className="px-3.5 py-3 sm:px-5 sm:py-4">
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate font-mono text-[11px] tracking-wider text-ink-soft">
            {bundle.extractedMeta?.city || '租房'} · <span className="sm:hidden">合同排雷</span>
            <span className="hidden sm:inline">签约前合同排雷单</span>
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {voiceSummary30s && onToggleVoice && (
              <button
                type="button"
                onClick={onToggleVoice}
                aria-label={isSpeaking ? '停止语音播报' : '播报 30 秒语音结论'}
                className="ds-btn-paper inline-flex min-h-[26px] items-center gap-1 px-2 py-0.5 text-[11px] font-medium sm:hidden"
              >
                {isVoiceLoading ? (
                  <>
                    <Volume2 className="h-3 w-3 animate-pulse text-persimmon" aria-hidden="true" /> 合成中
                  </>
                ) : isSpeaking ? (
                  <>
                    <VolumeX className="h-3 w-3 text-seal" aria-hidden="true" /> 停止
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3 w-3 text-persimmon" aria-hidden="true" /> 语音
                  </>
                )}
              </button>
            )}
            <span
              className={`shrink-0 border px-1.5 py-0.5 font-mono text-[10px] font-semibold sm:px-2 ${
                isHighAlert
                  ? 'border-seal bg-seal-wash text-seal'
                  : 'border-line-strong bg-paper text-ink'
              }`}
            >
              <span className="sm:hidden">{isHighAlert ? '高风险 · 先改条款' : '建议补签'}</span>
              <span className="hidden sm:inline">
                {isHighAlert ? '高风险 · 建议改条款后再签' : '建议补签补充协议'}
              </span>
            </span>
          </div>
        </div>

        <h2 className="mt-1.5 font-serif text-[17px] font-bold leading-snug text-ink tabular-nums sm:mt-2 sm:text-[21px]">
          发现 <span className="text-seal">{bundle.annotations.length}</span> 处风险条款，缺少{' '}
          <span className="text-persimmon-deep">{bundle.missingClauses.length}</span> 项保护约定
        </h2>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:mt-2">
          {bundle.utilityTariff?.isOvercharged && (
            <span className="font-semibold tabular-nums text-seal">
              水电违规加价，年约多花 ¥
              {bundle.utilityTariff.estimatedYearlyOvercharge.toLocaleString()}
            </span>
          )}
          {bundle.enterpriseRisk && !bundle.enterpriseRisk.isIndividualLandlord && (
            <span className="text-ink-soft">
              出租方：{bundle.enterpriseRisk.companyName}（{bundle.enterpriseRisk.registrationStatus}
              ）
            </span>
          )}
        </div>

        {bundle.enterpriseRisk?.paymentTrapWarning && (
          <div className="mt-2 border-t border-dashed border-line-strong pt-2 text-xs leading-relaxed text-ink sm:mt-3 sm:pt-3">
            <p className="line-clamp-2 sm:line-clamp-none">
              <strong className="font-bold text-seal">资金风险提示：</strong>
              {bundle.enterpriseRisk.paymentTrapWarning}
            </p>
            <div className="mt-1.5 flex flex-nowrap gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 sm:mt-2 sm:flex-wrap sm:gap-2">
              {bundle.enterpriseRisk.recommendZhimaDepositFree && (
                <button
                  type="button"
                  onClick={() =>
                    handleAlipayAction(
                      'alipays://platformapi/startapp?appId=20000067',
                      '芝麻信用免押租房',
                      '打开支付宝首页顶部粘贴直达「芝麻信用免押租房」，优先看支持免押和资金监管的房源。'
                    )
                  }
                  className="ds-btn-paper inline-flex min-h-[30px] shrink-0 items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-persimmon-deep sm:min-h-[32px] sm:px-3 sm:text-xs"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span className="sm:hidden">芝麻免押</span>
                  <span className="hidden sm:inline">直达支付宝芝麻免押房源</span>
                </button>
              )}
              {bundle.utilityTariff?.isOvercharged && (
                <button
                  type="button"
                  onClick={() =>
                    handleAlipayAction(
                      'alipays://platformapi/startapp?appId=20000193',
                      '生活缴费',
                      '打开支付宝「生活缴费」核对当地供电局/水务原始单价。'
                    )
                  }
                  className="ds-btn-paper inline-flex min-h-[30px] shrink-0 items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-forest sm:min-h-[32px] sm:px-3 sm:text-xs"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span className="sm:hidden">生活缴费核价</span>
                  <span className="hidden sm:inline">直达支付宝生活缴费核价</span>
                </button>
              )}
              {onOpenShareCard && (
                <button
                  type="button"
                  onClick={onOpenShareCard}
                  className="ds-btn-paper inline-flex min-h-[30px] shrink-0 items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold text-ink sm:min-h-[32px] sm:px-3 sm:text-xs"
                >
                  <Share2 className="h-3 w-3 text-persimmon" aria-hidden="true" />
                  <span className="sm:hidden">排雷战报</span>
                  <span className="hidden sm:inline">生成排雷战报图</span>
                </button>
              )}
            </div>
          </div>
        )}

        {alipayTip && (
          <p className="mt-2.5 border border-dashed border-line-strong bg-paper px-3 py-2 text-xs text-ink">
            {alipayTip}
          </p>
        )}

        {voiceSummary30s && onToggleVoice && (
          <div className="mt-3 hidden items-center justify-between gap-3 border-t border-dashed border-line-strong pt-3 sm:flex">
            <p className="line-clamp-1 text-xs leading-relaxed text-ink-soft sm:line-clamp-2">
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

      {/* 高对比 4 大核查分区导航 */}
      <div
        role="tablist"
        aria-label="合同核查分区"
        className={`grid grid-cols-2 gap-1.5 border-y-[1.5px] border-ink bg-paper-deep p-2 ${
          tabs.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
        }`}
      >
        {tabs.map((tab) => {
          const selected = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={`ds-pressable flex min-h-[46px] flex-col items-start justify-center border px-2.5 py-1.5 text-left transition-colors ${
                selected
                  ? 'border-ink bg-ink text-card shadow-[2px_2px_0_#1F4E5F]'
                  : 'border-line-strong bg-card text-ink hover:border-persimmon'
              }`}
            >
              <span className="flex w-full items-center justify-between gap-1">
                <span
                  className={`font-mono text-[10px] font-bold ${
                    selected ? 'text-[#9CC3D1]' : 'text-persimmon-deep'
                  }`}
                >
                  {tab.step}
                </span>
                <span
                  className={`truncate font-mono text-[10px] ${
                    selected ? 'text-card/80' : 'text-ink-soft'
                  }`}
                >
                  {tab.hint}
                </span>
              </span>
              <span className="mt-0.5 text-[12.5px] font-bold leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 标签正文区 */}
      <div key={activeTab} className="ds-fade-in px-4 py-4 sm:px-5">
        {activeTab === 'clauses' && (
          <div>
            {bundle.visionNotice && (
              <p className="mb-3 border border-dashed border-line-strong bg-paper px-3 py-2 text-xs text-ink-soft">
                {bundle.visionNotice}
              </p>
            )}
            {bundle.imageUrl ? (
              <RiskHighlighter imageUrl={bundle.imageUrl} annotations={bundle.annotations} />
            ) : (
              <div className="divide-y divide-dotted divide-line-strong">
                {bundle.annotations.map((ann) => (
                  <div key={ann.id} className="py-3.5 text-xs first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif text-[14px] font-bold text-ink">
                        {ann.clauseTitle}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-seal">
                        {ann.severity === 'high' ? '高危' : '留意'}
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-ink-soft">{ann.plainVernacular}</p>
                    <p className="mt-1.5 text-ink">
                      <span className="font-semibold text-forest">示范合同：</span>
                      {ann.standardDiff.modelContractClause}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="truncate text-ink-soft">
                        修改话术：{ann.negotiationScript}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(ann.negotiationScript, ann.id)}
                        className="ds-btn-primary shrink-0 px-2.5 py-1 text-xs font-bold"
                      >
                        {copiedKey === ann.id ? '已复制话术' : '复制话术'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 下一步串联导流条：防止漏看水电背景核查、手写补充协议与取证演练 */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-dotted border-line-strong pt-3 text-[11.5px]">
              <span className="font-mono font-semibold text-ink-soft">看完红框，下一步：</span>
              <button
                type="button"
                onClick={() => setActiveTab('landlord')}
                className="ds-pressable border border-line-strong bg-paper px-2.5 py-1 font-medium text-ink hover:border-persimmon hover:text-persimmon-deep"
              >
                02 查水电与房东背景 →
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('addendum')}
                className="ds-pressable border border-persimmon/60 bg-persimmon-wash px-2.5 py-1 font-semibold text-persimmon-deep"
              >
                03 复制《补充协议》 →
              </button>
              {hasEvidenceOrRoleplay && (
                <button
                  type="button"
                  onClick={() => setActiveTab('evidence')}
                  className="ds-pressable border border-line-strong bg-paper px-2.5 py-1 font-medium text-ink hover:border-persimmon hover:text-persimmon-deep"
                >
                  04 取证与模拟砍价 →
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === 'landlord' && (
          <div className="space-y-5">
            {bundle.utilityTariff && (
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="ds-panel-title text-[15px]">
                    {bundle.utilityTariff.city}居民水电价对照
                  </h3>
                  {bundle.utilityTariff.isOvercharged && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-seal">
                      年约多收 ¥{bundle.utilityTariff.estimatedYearlyOvercharge}
                    </span>
                  )}
                </div>

                <dl className="mt-2.5 divide-y divide-dotted divide-line-strong border-y border-line-strong text-xs">
                  <div className="flex items-baseline justify-between gap-3 py-2.5">
                    <dt className="text-ink-soft">合同约定单价</dt>
                    <dd className="font-mono font-semibold tabular-nums text-seal">
                      电 {bundle.utilityTariff.reportedElectricityRate ?? '-'} 元/度
                      {bundle.utilityTariff.reportedWaterRate
                        ? ` · 水 ${bundle.utilityTariff.reportedWaterRate} 元/吨`
                        : ''}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 py-2.5">
                    <dt className="text-ink-soft">发改委居民标准</dt>
                    <dd className="font-mono font-semibold tabular-nums text-forest">
                      {bundle.utilityTariff.officialRangeLabel}
                    </dd>
                  </div>
                </dl>

                <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                  {bundle.utilityTariff.policyNote}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <a
                    href={bundle.utilityTariff.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                  >
                    {bundle.utilityTariff.sourceTitle}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  {bundle.utilityTariff.suggestAlipayUtilityBill && (
                    <button
                      type="button"
                      onClick={() =>
                        handleAlipayAction(
                          'alipays://platformapi/startapp?appId=20000193',
                          '生活缴费',
                          '打开支付宝 →「生活缴费」→ 绑定户号即可核对供电局原始账单，留好差价截图。'
                        )
                      }
                      className="ds-btn-paper px-2.5 py-1 text-xs font-medium"
                    >
                      去支付宝生活缴费核账
                    </button>
                  )}
                </div>
              </div>
            )}

            {bundle.enterpriseRisk && (
              <div className="border-t border-dashed border-line-strong pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="ds-panel-title text-[15px]">{bundle.enterpriseRisk.companyName}</h3>
                  <span
                    className={`shrink-0 border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      bundle.enterpriseRisk.riskLevel === 'high'
                        ? 'border-seal bg-seal-wash text-seal'
                        : 'border-line-strong bg-paper text-ink-soft'
                    }`}
                  >
                    {bundle.enterpriseRisk.registrationStatus}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                  {bundle.enterpriseRisk.lawsuitSummary.highlight}
                </p>

                {bundle.enterpriseRisk.abnormalRecords.length > 0 && (
                  <ul className="mt-2 space-y-1 border border-dashed border-seal/45 bg-seal-wash p-2.5 text-xs text-ink">
                    {bundle.enterpriseRisk.abnormalRecords.map((rec, i) => (
                      <li key={i}>
                        <span className="font-bold text-seal">异常记录：</span>
                        {rec}
                      </li>
                    ))}
                  </ul>
                )}

                {bundle.enterpriseRisk.complianceChecklist.length > 0 && (
                  <div className="mt-3.5">
                    <div className="text-xs font-bold text-ink">签约前当面核对（可勾选）</div>
                    <div className="mt-1.5 divide-y divide-dotted divide-line-strong border-t border-dotted border-line-strong">
                      {bundle.enterpriseRisk.complianceChecklist.map((item, i) => {
                        const done = Boolean(checkedCompliance[i]);
                        return (
                          <label
                            key={i}
                            className="flex cursor-pointer items-start gap-2.5 py-2.5 text-xs leading-relaxed"
                          >
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() =>
                                setCheckedCompliance((prev) => ({ ...prev, [i]: !prev[i] }))
                              }
                              className="mt-0.5 h-4 w-4 shrink-0 accent-[#1F4E5F]"
                            />
                            <span className={done ? 'text-ink-faint' : 'text-ink'}>
                              {item}
                              {done && (
                                <span className="ml-1.5 font-mono text-[10px] text-forest">
                                  已核对
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-ink-faint">
                  <span>{bundle.enterpriseRisk.dataSource}</span>
                  <span className="tabular-nums">{bundle.enterpriseRisk.verifiedAt}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'addendum' && (
          <div className="space-y-4">
            <div className="divide-y divide-dotted divide-line-strong">
              {bundle.missingClauses.map((m) => (
                <div key={m.id} className="py-2.5 text-xs first:pt-0">
                  <div className="font-serif font-bold text-ink">{m.title}</div>
                  <div className="mt-0.5 leading-relaxed text-ink-soft">{m.whyImportant}</div>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-line-strong pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-serif text-xs font-bold text-ink">
                  可抄在合同末页的《补充协议》
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadSupplement}
                    className="ds-btn-paper inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" /> 保存文本
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(bundle.supplementAgreement, 'supplement')}
                    className="ds-btn-primary inline-flex min-h-[34px] items-center gap-1 px-3 py-1 text-xs font-bold"
                  >
                    {copiedKey === 'supplement' ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已复制补充协议
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" /> 复制补充协议
                      </>
                    )}
                  </button>
                </div>
              </div>
              <pre className="mt-2.5 whitespace-pre-wrap border border-dashed border-line-strong bg-paper p-3 font-sans text-xs leading-relaxed text-ink">
                {bundle.supplementAgreement}
              </pre>
            </div>

            <div className="border-t border-dashed border-line-strong pt-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif font-bold text-ink">入住当天发给房东的留证话术</span>
                <button
                  type="button"
                  onClick={() => copyText(bundle.handoverScriptPack, 'handover')}
                  className="ds-pressable font-medium text-persimmon-deep underline underline-offset-2"
                >
                  {copiedKey === 'handover' ? '已复制留证话术' : '复制留证话术'}
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap border border-dashed border-line-strong bg-paper p-3 leading-relaxed text-ink">
                {bundle.handoverScriptPack}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'evidence' && (
          <div>
            {roleplayResult && (
              <section aria-label="模拟房东谈条款" className="pb-4 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="ds-panel-title text-[14px]">模拟房东演练</h3>
                  <span className="font-mono font-semibold tabular-nums text-ink">
                    本轮得分 {roleplayResult.score}/100
                  </span>
                </div>
                <p className="mt-2 border border-dashed border-line-strong bg-paper p-3 leading-relaxed text-ink">
                  {roleplayResult.landlordReply}
                </p>
                <p className="mt-2 leading-relaxed text-ink-soft">
                  <strong className="font-semibold text-ink">拆招建议：</strong>
                  {roleplayResult.coachTip}
                </p>
                {onContinueRoleplay && (
                  <button
                    type="button"
                    onClick={() =>
                      onContinueRoleplay(
                        `继续陪练下一轮：${roleplayResult.suggestedNextReply || ''}`
                      )
                    }
                    className="ds-btn-primary mt-2.5 min-h-[38px] px-4 py-2 text-xs font-bold"
                  >
                    用推荐回复继续演练
                  </button>
                )}
              </section>
            )}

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
