'use client';

import React, { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  CalendarPlus,
  Check,
  Copy,
  ExternalLink,
  Share2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AlipayTrustCardData, CounterBundle, RoleplayResult } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';
import { getClientFingerprint } from '@/lib/clientIdentity';
import { downloadFollowupIcs } from '@/lib/session/followupCalendar';
import { saveSnapshotLocal } from '@/lib/session/resumeSnapshot';
import { AlipayTrustCard } from './AlipayTrustCard';

type CounterTabKey = 'scripts' | 'breakdown' | 'ticket' | 'roleplay';
type TierKey = 'gentle' | 'legal' | 'ultimatum';

interface CounterStrategyCardProps {
  bundle: CounterBundle;
  onSaveSnapshot: () => void;
  voiceSummary30s?: string;
  isSpeaking?: boolean;
  isVoiceLoading?: boolean;
  onToggleVoice?: () => void;
  alipayTrustCards?: AlipayTrustCardData[];
  onConfirmTrustCard?: (kind: AlipayTrustCardData['kind']) => void;
  onScriptCopied?: () => void;
  onAmountsChange?: (deposit: number, claimed: number) => void;
  onOpenShareCard?: (deposit: number, claimed: number) => void;
}

const DEADLINE_OPTIONS = ['今天 18:00', '今晚 20:00', '明天 12:00'] as const;

const COUNTER_TABS: Array<{ key: CounterTabKey; step: string; label: string; hint: string }> = [
  { key: 'scripts', step: '01', label: '发给房东', hint: '3 档话术' },
  { key: 'breakdown', step: '02', label: '市价与法条', hint: '免赔依据' },
  { key: 'ticket', step: '03', label: '12345 工单', hint: '直接提交' },
  { key: 'roleplay', step: '04', label: '模拟对线', hint: '先练一轮' },
];

const TIER_TABS: Array<{ key: TierKey; label: string }> = [
  { key: 'gentle', label: '温和试探' },
  { key: 'legal', label: '法条施压' },
  { key: 'ultimatum', label: '终极通牒' },
];

export function CounterStrategyCard({
  bundle,
  onSaveSnapshot,
  voiceSummary30s,
  isSpeaking,
  isVoiceLoading,
  onToggleVoice,
  alipayTrustCards = [],
  onConfirmTrustCard,
  onScriptCopied,
  onAmountsChange,
  onOpenShareCard,
}: CounterStrategyCardProps) {
  const baseDeposit = bundle.extractedMeta?.depositAmount || bundle.suggestedSnapshot.deposit || 3000;
  const baseClaimed =
    bundle.extractedMeta?.claimedDeduction || bundle.suggestedSnapshot.claimed_deduction || 2200;

  const [activeTab, setActiveTab] = useState<CounterTabKey>('scripts');
  const [activeTier, setActiveTier] = useState<TierKey>('gentle');
  const [editingAmounts, setEditingAmounts] = useState(false);

  const [deposit, setDeposit] = useState<number>(baseDeposit);
  const [claimed, setClaimed] = useState<number>(baseClaimed);
  const [deadline, setDeadline] = useState<string>('今晚 20:00');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [receiptNo, setReceiptNo] = useState<string>(bundle.suggestedSnapshot.complaint_receipt_no || '');
  const [complaintStatus, setComplaintStatus] = useState<'draft' | 'submitted' | 'mediating' | 'resolved'>(
    bundle.suggestedSnapshot.complaint_status || 'draft'
  );
  const [receiptSaved, setReceiptSaved] = useState(false);
  const [roleplayInput, setRoleplayInput] = useState('');
  const [roleplayLog, setRoleplayLog] = useState<
    Array<{ role: 'user' | 'landlord'; text: string; eval?: RoleplayResult }>
  >([]);
  const [roleplayLoading, setRoleplayLoading] = useState(false);

  const safeDeposit = Math.max(100, deposit);
  const safeClaimed = Math.max(0, Math.min(claimed, safeDeposit));
  const claimRatio = Math.min(1, safeClaimed / safeDeposit);
  const allNormalWear = bundle.marketRepairAnchors.every((a) => a.isNormalWear);

  const updateDeposit = (nextVal: number) => {
    const cleanDep = Math.max(100, nextVal);
    setDeposit(cleanDep);
    const clampedClaim = Math.max(0, Math.min(claimed, cleanDep));
    onAmountsChange?.(cleanDep, clampedClaim);
  };

  const updateClaimed = (nextVal: number) => {
    const cleanClaim = Math.max(0, Math.min(safeDeposit, nextVal));
    setClaimed(cleanClaim);
    onAmountsChange?.(safeDeposit, cleanClaim);
  };

  const liveTiers = useMemo(() => {
    const syncText = (raw: string) => {
      let out = raw;
      if (safeClaimed !== baseClaimed) {
        out = out.replaceAll(String(baseClaimed), String(safeClaimed));
      }
      if (safeDeposit !== baseDeposit) {
        out = out.replaceAll(String(baseDeposit), String(safeDeposit));
      }
      out = out.replace(/(今天\s*18:00|今天\s*20:00|今晚\s*20:00|明天\s*12:00)/g, deadline);
      return out;
    };
    return bundle.tiers.map((t) => ({ ...t, message: syncText(t.message) }));
  }, [bundle.tiers, baseClaimed, baseDeposit, safeClaimed, safeDeposit, deadline]);

  const liveTicketDraft = useMemo(() => {
    let out = bundle.ticket.ticketDraft;
    if (safeClaimed !== baseClaimed) out = out.replaceAll(String(baseClaimed), String(safeClaimed));
    if (safeDeposit !== baseDeposit) out = out.replaceAll(String(baseDeposit), String(safeDeposit));
    return out;
  }, [bundle.ticket.ticketDraft, baseClaimed, baseDeposit, safeClaimed, safeDeposit]);

  const liveFullPackage = useMemo(() => {
    let out = bundle.ticket.fullPackageText;
    if (safeClaimed !== baseClaimed) out = out.replaceAll(String(baseClaimed), String(safeClaimed));
    if (safeDeposit !== baseDeposit) out = out.replaceAll(String(baseDeposit), String(safeDeposit));
    return out;
  }, [bundle.ticket.fullPackageText, baseClaimed, baseDeposit, safeClaimed, safeDeposit]);

  const currentTier = liveTiers.find((t) => t.level === activeTier) || liveTiers[0];

  const copyText = async (text: string, key: string, markChecklist = false) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      if (markChecklist) onScriptCopied?.();
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const sendRoleplay = async (customText?: string) => {
    const text = (customText ?? roleplayInput).trim();
    if (!text || roleplayLoading) return;
    const round = roleplayLog.filter((item) => item.role === 'user').length + 1;
    const historyPayload = roleplayLog.slice(-6).map((item) => ({
      role: item.role,
      text: item.text,
    }));
    setRoleplayLog((prev) => [...prev, { role: 'user', text }]);
    setRoleplayInput('');
    setRoleplayLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Device-Fingerprint': getClientFingerprint(),
        },
        body: JSON.stringify({
          mode: 'roleplay',
          query: text,
          roleplayRound: round,
          roleplayContext: {
            city: bundle.extractedMeta?.city || bundle.suggestedSnapshot.city,
            depositAmount: safeDeposit,
            claimedDeduction: safeClaimed,
            extractedItems: bundle.extractedItems,
            history: historyPayload,
          },
        }),
      });
      const json = (await res.json()) as RoleplayResult & { ok?: boolean };
      setRoleplayLog((prev) => [
        ...prev,
        {
          role: 'landlord',
          text: json.landlordReply,
          eval: json,
        },
      ]);
    } catch {
      setRoleplayLog((prev) => [
        ...prev,
        {
          role: 'landlord',
          text: '网络波动没发出去，请点一下再试一次。',
        },
      ]);
    } finally {
      setRoleplayLoading(false);
    }
  };

  return (
    <article aria-label="退租押金定损裁定单" className="ds-enter border border-line-strong bg-card">
      {/* 顶栏金额与定论（Persimmon Edition 档案定损头） */}
      <div className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="truncate font-mono text-[11px] text-ink-soft">
            {bundle.extractedMeta?.city || '退租'} · {bundle.extractedItems.join(' / ')}
          </span>
          <span
            className={`shrink-0 border px-2 py-0.5 font-mono text-[10px] font-semibold ${
              allNormalWear
                ? 'border-forest bg-forest-wash text-forest'
                : 'border-seal bg-seal-wash text-seal'
            }`}
          >
            {allNormalWear ? '自然损耗依法免赔' : '缺乏原始票据依据'}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-xs font-semibold text-ink">应主张全额退还押金</span>
          <span className="font-serif text-[30px] font-black leading-none tabular-nums text-seal">
            ¥{safeDeposit.toLocaleString()}
          </span>
          <span className="whitespace-nowrap font-mono text-xs font-medium tabular-nums text-ink/80">
            驳回无依据扣款 ¥{safeClaimed.toLocaleString()}
          </span>
        </div>

        {/* 4px 平直双色比例尺（GPU scaleX） */}
        <div className="mt-2.5">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="tabular-nums text-ink/80">
              争议扣款 ¥{safeClaimed.toLocaleString()}（无原始发票报价）
            </span>
            <span className="tabular-nums font-medium text-forest">自然损耗合理扣减 ¥0（凭票据实）</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full bg-paper-deep">
            <div
              className="h-full w-full origin-left bg-seal"
              style={{
                transform: `scaleX(${claimRatio})`,
                transition: 'transform 200ms var(--ease-out)',
              }}
            />
          </div>
        </div>

        {/* 轻量操作条：微调金额 / 语音播报 / 存案件夹 / 日历 / 战报（桌面单行不折行） */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <button
            type="button"
            onClick={() => setEditingAmounts((v) => !v)}
            aria-expanded={editingAmounts}
            className="ds-btn-paper inline-flex min-h-[32px] items-center gap-1 px-2 py-1 font-medium"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" />
            <span>{editingAmounts ? '收起调整' : `调金额 · ${deadline}`}</span>
          </button>

          {voiceSummary30s && onToggleVoice && (
            <button
              type="button"
              onClick={onToggleVoice}
              aria-label={isSpeaking ? '停止语音播报' : '播报 30 秒语音结论'}
              className="ds-btn-paper inline-flex min-h-[32px] items-center gap-1 px-2 py-1 font-medium"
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
                  <Volume2 className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" /> 30秒语音
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onSaveSnapshot}
            className="ds-btn-paper inline-flex min-h-[32px] items-center gap-1 px-2 py-1 font-medium text-ink"
          >
            <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
            存案件夹
          </button>

          <button
            type="button"
            onClick={() => {
              downloadFollowupIcs({
                caseId: bundle.suggestedSnapshot.case_id,
                city: bundle.extractedMeta?.city || bundle.suggestedSnapshot.city,
                deposit: safeDeposit,
                claimed: safeClaimed,
                hasUtilityOvercharge: Boolean(bundle.utilityTariff?.isOvercharged),
              });
              setCopiedKey('ics');
              setTimeout(() => setCopiedKey(null), 2000);
            }}
            className="ds-btn-paper inline-flex min-h-[32px] items-center gap-1 px-2 py-1 font-medium text-ink"
          >
            {copiedKey === 'ics' ? (
              <>
                <Check className="h-3.5 w-3.5 text-forest" aria-hidden="true" /> 已存日历
              </>
            ) : (
              <>
                <CalendarPlus className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" /> 24h提醒
              </>
            )}
          </button>

          {onOpenShareCard && (
            <button
              type="button"
              onClick={() => onOpenShareCard(safeDeposit, safeClaimed)}
              className="ds-btn-paper inline-flex min-h-[32px] items-center gap-1 px-2 py-1 font-semibold text-persimmon-deep"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              分享战报
            </button>
          )}
        </div>

        {/* 实时金额与截止时间微调区（0ms 同步三档话术与顶栏统计） */}
        {editingAmounts && (
          <div className="ds-fade-in mt-3 space-y-3 border border-dashed border-line-strong bg-paper p-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium text-ink-soft">合同押金（元）</span>
                <input
                  type="number"
                  min={100}
                  max={500000}
                  step={100}
                  value={deposit}
                  onChange={(e) => updateDeposit(Number(e.target.value) || 0)}
                  className="mt-1 w-full border border-line-strong bg-card px-2.5 py-1.5 font-mono font-semibold tabular-nums text-ink outline-none focus:border-persimmon"
                />
              </label>
              <div>
                <span className="font-medium text-ink-soft">房东要扣（元）</span>
                <div className="mt-1 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateClaimed(claimed - 200)}
                    aria-label="扣款减少 200 元"
                    className="ds-btn-paper flex h-[34px] w-8 shrink-0 items-center justify-center font-mono font-bold"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={safeDeposit}
                    step={50}
                    aria-label="房东要扣金额"
                    value={claimed}
                    onChange={(e) => updateClaimed(Number(e.target.value) || 0)}
                    className="w-full min-w-0 border border-line-strong bg-card px-2 py-1.5 text-center font-mono font-semibold tabular-nums text-seal outline-none focus:border-persimmon"
                  />
                  <button
                    type="button"
                    onClick={() => updateClaimed(claimed + 200)}
                    aria-label="扣款增加 200 元"
                    className="ds-btn-paper flex h-[34px] w-8 shrink-0 items-center justify-center font-mono font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-ink-soft">退款期限：</span>
              {DEADLINE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDeadline(opt)}
                  className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                    deadline === opt
                      ? 'border-ink bg-ink text-card'
                      : 'border-line-strong bg-card text-ink-soft'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <p className="font-mono text-[11px] text-ink-soft">
              改动后，下方三档话术、12345 投诉正文、模拟对线与上方统计数字同步更新。
            </p>
          </div>
        )}
      </div>

      {/* 高对比 4 大功能区导航（解决主 Tab 隐身问题，明确压过下方 3 档子切换） */}
      <div
        role="tablist"
        aria-label="退租维权工作区"
        className="grid grid-cols-2 gap-1.5 border-y-[1.5px] border-ink bg-paper-deep p-2 sm:grid-cols-4"
      >
        {COUNTER_TABS.map((tab) => {
          const selected = tab.key === activeTab;
          const badgeText =
            tab.key === 'breakdown'
              ? `${bundle.statutes.length}条原文`
              : tab.hint;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={`ds-pressable flex min-h-[48px] flex-col items-start justify-center border px-2.5 py-1.5 text-left transition-colors ${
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
                  {badgeText}
                </span>
              </span>
              <span className="mt-0.5 text-[12.5px] font-bold leading-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 标签主体 */}
      <div key={activeTab} className="ds-fade-in px-4 py-4 sm:px-5">
        {/* Tab 1: 发给房东的三档话术 */}
        {activeTab === 'scripts' && (
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 font-mono text-[11px] font-semibold text-ink-soft">
                话术力度：
              </span>
              {TIER_TABS.map((tier) => {
                const selected = activeTier === tier.key;
                return (
                  <button
                    key={tier.key}
                    type="button"
                    onClick={() => setActiveTier(tier.key)}
                    className={`ds-pressable min-h-[32px] flex-1 border px-2.5 text-xs transition-colors sm:flex-none ${
                      selected
                        ? 'border-persimmon bg-persimmon-wash font-bold text-persimmon-deep'
                        : 'border-line-strong bg-paper/80 font-medium text-ink-soft hover:text-ink'
                    }`}
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 font-mono text-[11px] text-ink-soft">{currentTier.goal}</div>
            <p className="mt-2 whitespace-pre-wrap border border-dashed border-line-strong bg-paper p-3.5 text-[14px] leading-relaxed text-ink">
              {currentTier.message}
            </p>

            <div className="mt-3.5 flex gap-2.5">
              <button
                type="button"
                onClick={() => copyText(currentTier.message, `tier-${currentTier.level}`, true)}
                className="ds-btn-primary inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 px-3 text-sm font-bold"
              >
                {copiedKey === `tier-${currentTier.level}` ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" /> 已复制，去发给房东
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" /> 复制发给房东
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('roleplay');
                  if (roleplayLog.length === 0) {
                    sendRoleplay(currentTier.message);
                  }
                }}
                className="ds-btn-paper inline-flex min-h-[42px] items-center justify-center px-3.5 text-xs font-semibold"
              >
                先模拟对线
              </button>
            </div>

            {/* 下一步串联导流条：确保用户不会漏用市价法条、12345 工单与模拟对线 */}
            <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-dotted border-line-strong pt-3 text-[11.5px]">
              <span className="font-mono font-semibold text-ink-soft">房东还不退？下一步：</span>
              <button
                type="button"
                onClick={() => setActiveTab('breakdown')}
                className="ds-pressable border border-line-strong bg-paper px-2.5 py-1 font-medium text-ink hover:border-persimmon hover:text-persimmon-deep"
              >
                02 查市价与法条 →
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ticket')}
                className="ds-pressable border border-persimmon/60 bg-persimmon-wash px-2.5 py-1 font-semibold text-persimmon-deep"
              >
                03 去提 12345 工单 →
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('roleplay')}
                className="ds-pressable border border-line-strong bg-paper px-2.5 py-1 font-medium text-ink hover:border-persimmon hover:text-persimmon-deep"
              >
                04 模拟房东演练 →
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: 市价明细与法条原文 */}
        {activeTab === 'breakdown' && (
          <div className="space-y-5">
            <div>
              <h3 className="ds-panel-title text-[15px]">维修市价与免赔对照</h3>
              <div className="mt-2.5 divide-y divide-dotted divide-line-strong border-y border-line-strong text-xs">
                {bundle.marketRepairAnchors.map((anchor, i) => (
                  <div key={i} className="py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif text-[14px] font-bold text-ink">{anchor.item}</span>
                      {anchor.isNormalWear && (
                        <span className="shrink-0 border border-forest bg-forest-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-forest">
                          自然损耗免赔
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-ink-soft">
                      房东常见要价：<span className="text-seal">{anchor.landlordClaim}</span>
                    </div>
                    <div className="mt-1 text-ink">
                      合理参考：<span className="font-medium text-forest">{anchor.reasonableRange}</span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-ink-soft">
                      依据：{anchor.legalRule}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {bundle.utilityTariff?.isOvercharged && (
              <div className="border-t border-dashed border-line-strong pt-4 text-xs">
                <div className="flex items-baseline justify-between font-semibold">
                  <span className="font-serif text-sm font-bold text-ink">
                    {bundle.utilityTariff.city}水电违规加价
                  </span>
                  <span className="font-mono tabular-nums text-seal">
                    年多收 ¥{bundle.utilityTariff.estimatedYearlyOvercharge}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-ink-soft">
                  当地居民标准为 {bundle.utilityTariff.officialRangeLabel}，可同步通过 12315 举报价格违法。
                </p>
              </div>
            )}

            <div className="border-t border-dashed border-line-strong pt-4">
              <h3 className="ds-panel-title text-[15px]">房东常见说法拆解</h3>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-soft">
                {bundle.landlordTricks.map((trick, i) => (
                  <li key={i}>• {trick}</li>
                ))}
              </ul>
            </div>

            <div className="border-t border-dashed border-line-strong pt-4">
              <h3 className="ds-panel-title text-[15px]">本案命中法规原文</h3>
              <div className="mt-2.5 divide-y divide-dotted divide-line-strong border-y border-line-strong text-xs">
                {bundle.statutes.map((st) => (
                  <div key={st.id} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif font-bold text-ink">
                        {st.lawName}{' '}
                        <span className="font-mono text-[11px] text-seal">{st.article}</span>
                      </span>
                      <a
                        href={st.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                      >
                        原文 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                    <p className="mt-1 leading-relaxed text-ink-soft">{st.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: 12345 / 12315 投诉正文 + 支付宝回单指引 + 小额诉讼表 */}
        {activeTab === 'ticket' && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-ink-soft">
              <strong className="font-semibold text-ink">投诉渠道：</strong>
              {bundle.ticket.channelReason}
            </p>

            <button
              type="button"
              onClick={() => copyText(liveFullPackage, 'full-pkg')}
              className="ds-btn-primary inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 px-3 text-sm font-bold"
            >
              {copiedKey === 'full-pkg' ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" /> 已复制全套维权材料
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" /> 复制全套材料（工单 + 回单步骤 + 起诉表）
                </>
              )}
            </button>

            <div className="border-t border-dashed border-line-strong pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif text-xs font-bold text-ink">
                  12345 / 12315 投诉正文
                </span>
                <button
                  type="button"
                  onClick={() => copyText(liveTicketDraft, 'ticket')}
                  className="ds-btn-paper px-2.5 py-1 text-xs font-medium"
                >
                  {copiedKey === 'ticket' ? '已复制投诉正文' : '复制投诉正文'}
                </button>
              </div>
              <pre className="mt-2 whitespace-pre-wrap border border-dashed border-line-strong bg-paper p-3 font-sans text-xs leading-relaxed text-ink">
                {liveTicketDraft}
              </pre>
            </div>

            {/* 12345 / 12315 受理编号回写与进度追踪闭环 */}
            <div className="border-t border-dashed border-line-strong pt-3.5 text-xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-serif font-bold text-ink">
                  12345 / 12315 受理编号回写与办结追踪
                </span>
                <span className="font-mono text-[10.5px] text-ink-soft">自动同步本机案件夹</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'draft', label: '待提交' },
                    { key: 'submitted', label: '已提交工单' },
                    { key: 'mediating', label: '住建/市监核查中' },
                    { key: 'resolved', label: '已追回押金' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setComplaintStatus(st.key)}
                    className={`ds-pressable border px-2.5 py-1 text-[11px] font-medium ${
                      complaintStatus === st.key
                        ? 'border-ink bg-ink text-card font-bold'
                        : 'border-line-strong bg-paper text-ink-soft'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={receiptNo}
                  onChange={(e) => setReceiptNo(e.target.value)}
                  placeholder="粘贴 12345 / 12315 受理单号（如 HZ12345-2026...）"
                  className="min-h-[36px] flex-1 border border-line-strong bg-paper px-2.5 font-mono text-xs text-ink outline-none focus:border-persimmon focus:bg-card"
                />
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    const stamp = `${now.getMonth() + 1}月${now.getDate()}日 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                    const statusLabel =
                      complaintStatus === 'resolved'
                        ? '已追回押金'
                        : complaintStatus === 'mediating'
                        ? '住建/市监核查中'
                        : complaintStatus === 'submitted'
                        ? '已提交 12345/12315 工单'
                        : '已登记工单草稿';
                    saveSnapshotLocal({
                      ...bundle.suggestedSnapshot,
                      deposit: safeDeposit,
                      claimed_deduction: safeClaimed,
                      complaint_receipt_no: receiptNo.trim() || undefined,
                      complaint_status: complaintStatus,
                      timeline: [
                        {
                          date: `工单回写 · ${stamp}`,
                          action: `${statusLabel}${receiptNo.trim() ? `（受理号：${receiptNo.trim()}）` : ''}`,
                        },
                        ...(bundle.suggestedSnapshot.timeline || []),
                      ],
                      updated_at: now.toISOString(),
                    });
                    setReceiptSaved(true);
                    setTimeout(() => setReceiptSaved(false), 2200);
                  }}
                  className="ds-btn-ink min-h-[36px] shrink-0 px-3 text-xs font-semibold"
                >
                  {receiptSaved ? '✓ 已回写案卷' : '回写至案件夹'}
                </button>
              </div>
            </div>

            {alipayTrustCards.length > 0 ? (
              <div>
                {alipayTrustCards.map((card, i) => (
                  <AlipayTrustCard
                    key={`${card.kind}-${i}`}
                    card={card}
                    onConfirmed={onConfirmTrustCard}
                  />
                ))}
              </div>
            ) : (
              <div className="border-t border-dashed border-line-strong pt-3.5 text-xs">
                <div className="font-serif font-bold text-ink">
                  支付宝 10 秒导出《转账电子回单》
                </div>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-ink-soft">
                  {bundle.ticket.alipayReceiptGuide.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}

            {bundle.ticket.recommendAntChainEvidence && (
              <div className="flex items-center justify-between gap-3 border-t border-dashed border-line-strong pt-3.5 text-xs">
                <div className="min-w-0">
                  <div className="font-serif font-bold text-ink">
                    争议超 1500 元，建议给聊天记录做录屏存证
                  </div>
                  <p className="mt-0.5 leading-relaxed text-ink-soft">
                    {bundle.ticket.antChainReason}
                  </p>
                </div>
                <a
                  href="https://antchain.antgroup.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="ds-btn-paper shrink-0 px-2.5 py-1.5 font-medium text-persimmon-deep"
                >
                  去蚂蚁链存证
                </a>
              </div>
            )}

            <div className="border-t border-dashed border-line-strong pt-3.5 text-xs">
              <div className="font-serif font-bold text-ink">
                小额诉讼起诉要素（标的 1 万内诉讼费 50 元，调解/简易减半仅 25 元）
              </div>
              <div className="mt-1.5 space-y-1 text-ink-soft">
                <div>案由：{bundle.ticket.litigationReferenceTable.claimType}</div>
                <div>费用：{bundle.ticket.litigationReferenceTable.feeEstimate}</div>
                <ul className="mt-1 space-y-0.5 text-ink">
                  {bundle.ticket.litigationReferenceTable.coreClaims.map((c, i) => (
                    <li key={i}>• {c.replaceAll(String(baseClaimed), String(safeClaimed))}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: 模拟房东 4 维对线 */}
        {activeTab === 'roleplay' && (
          <div className="space-y-3 text-xs">
            <p className="leading-relaxed text-ink-soft">
              先和模拟房东演练两轮。系统会根据你的回复是否提到举证责任、法条底线、市价参考、12345 或小额诉讼来调整房东态度。
            </p>

            {roleplayLog.length === 0 && (
              <button
                type="button"
                onClick={() => sendRoleplay(currentTier.message)}
                disabled={roleplayLoading}
                className="ds-btn-primary min-h-[40px] w-full px-3 text-sm font-bold disabled:opacity-50"
              >
                用当前话术试一轮
              </button>
            )}

            <div className="divide-y divide-dotted divide-line-strong">
              {roleplayLog.map((entry, idx) => (
                <div key={idx} className="py-3 first:pt-0">
                  <div className="text-[13px] leading-relaxed text-ink">
                    <span className="font-serif font-bold">
                      {entry.role === 'user' ? '我的回复：' : '对方回复：'}
                    </span>
                    {entry.text}
                  </div>
                  {entry.eval && (
                    <div className="mt-2.5 space-y-2 border border-dashed border-line-strong bg-paper p-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px]">
                        <span className="font-bold tabular-nums text-ink">
                          得分 {entry.eval.score}/100
                        </span>
                        <span className={entry.eval.dimensions.burdenShift ? 'text-forest' : 'text-ink-faint'}>
                          {entry.eval.dimensions.burdenShift ? '✓' : '○'} 举证倒置
                        </span>
                        <span className={entry.eval.dimensions.legalCitation ? 'text-forest' : 'text-ink-faint'}>
                          {entry.eval.dimensions.legalCitation ? '✓' : '○'} 法条底线
                        </span>
                        <span className={entry.eval.dimensions.marketAnchor ? 'text-forest' : 'text-ink-faint'}>
                          {entry.eval.dimensions.marketAnchor ? '✓' : '○'} 市价参考
                        </span>
                        <span className={entry.eval.dimensions.ticketLeverage ? 'text-forest' : 'text-ink-faint'}>
                          {entry.eval.dimensions.ticketLeverage ? '✓' : '○'} 工单底牌
                        </span>
                      </div>

                      <p className="leading-relaxed text-ink-soft">
                        <strong className="font-semibold text-ink">拆招建议：</strong>
                        {entry.eval.coachTip}
                      </p>

                      <button
                        type="button"
                        onClick={() => sendRoleplay(entry.eval?.suggestedNextReply)}
                        disabled={roleplayLoading}
                        className="ds-btn-primary min-h-[36px] w-full px-3 font-bold disabled:opacity-50"
                      >
                        用推荐反击句继续下一轮
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                value={roleplayInput}
                onChange={(e) => setRoleplayInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    sendRoleplay();
                  }
                }}
                placeholder="也可以自己写一句回复试试房东反应"
                className="min-h-[40px] flex-1 border border-line-strong bg-paper px-3 text-xs text-ink outline-none focus:border-persimmon focus:bg-card"
              />
              <button
                type="button"
                onClick={() => sendRoleplay()}
                disabled={roleplayLoading || !roleplayInput.trim()}
                className="ds-btn-ink min-h-[40px] px-4 text-xs font-semibold disabled:opacity-40"
              >
                回复
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
