'use client';

import React, { useState } from 'react';
import {
  Copy,
  Check,
  Scale,
  FileText,
  Receipt,
  Shield,
  MessageSquareWarning,
  Swords,
  ExternalLink,
  BookmarkCheck,
  PackageCheck,
} from 'lucide-react';
import { CounterBundle, RoleplayResult } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';
import { getClientFingerprint } from '@/lib/clientIdentity';

interface CounterStrategyCardProps {
  bundle: CounterBundle;
  onSaveSnapshot: () => void;
}

export function CounterStrategyCard({ bundle, onSaveSnapshot }: CounterStrategyCardProps) {
  const [activeTier, setActiveTier] = useState<'gentle' | 'legal' | 'ultimatum'>('gentle');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showTicket, setShowTicket] = useState(false);
  const [showRoleplay, setShowRoleplay] = useState(false);
  const [roleplayInput, setRoleplayInput] = useState('');
  const [roleplayLog, setRoleplayLog] = useState<
    Array<{ role: 'user' | 'landlord'; text: string; eval?: RoleplayResult }>
  >([]);
  const [roleplayLoading, setRoleplayLoading] = useState(false);

  const currentTier = bundle.tiers.find((t) => t.level === activeTier) || bundle.tiers[0];

  const copyText = async (text: string, key: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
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
            depositAmount:
              bundle.extractedMeta?.depositAmount || bundle.suggestedSnapshot.deposit,
            claimedDeduction:
              bundle.extractedMeta?.claimedDeduction ||
              bundle.suggestedSnapshot.claimed_deduction,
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
    } finally {
      setRoleplayLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* 1. 动态拆解争议项 + 市场维修价锚定 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <MessageSquareWarning className="h-4 w-4 text-rose-600" />
            <span>提灯定损套路拆解 & 市场价锚定</span>
          </div>
          <button
            type="button"
            onClick={onSaveSnapshot}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-alipay-50 px-2.5 py-1 text-[11px] font-medium text-alipay-600"
          >
            <BookmarkCheck className="h-3 w-3" /> 存为恢复码
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {bundle.extractedItems.map((tag, i) => (
            <span
              key={i}
              className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700"
            >
              已锁定争议：{tag}
            </span>
          ))}
        </div>

        <ul className="mt-2 space-y-1 text-xs text-slate-600">
          {bundle.landlordTricks.map((trick, i) => (
            <li key={i}>• {trick}</li>
          ))}
        </ul>

        <div className="mt-3 space-y-2">
          {bundle.marketRepairAnchors.map((anchor, i) => (
            <div key={i} className="rounded-xl bg-slate-50 p-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{anchor.item}</span>
                {anchor.isNormalWear && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    自然损耗免赔
                  </span>
                )}
              </div>
              <div className="mt-1 text-rose-600">房东套路：{anchor.landlordClaim}</div>
              <div className="mt-0.5 font-medium text-emerald-700">
                合理锚定：{anchor.reasonableRange}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">底线：{anchor.legalRule}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. 三档反制话术切换卡 + 4维评分陪练 */}
      <div className="rounded-2xl border border-blue-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <Scale className="h-4 w-4 text-alipay-500" />
          <span>三档实战反制话术（按你被扣项目动态定制）</span>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTier('gentle')}
            className={`rounded-lg py-1.5 transition ${
              activeTier === 'gentle' ? 'bg-white text-alipay-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            温和试探
          </button>
          <button
            type="button"
            onClick={() => setActiveTier('legal')}
            className={`rounded-lg py-1.5 transition ${
              activeTier === 'legal' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            法条施压
          </button>
          <button
            type="button"
            onClick={() => setActiveTier('ultimatum')}
            className={`rounded-lg py-1.5 transition ${
              activeTier === 'ultimatum' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            终极通牒
          </button>
        </div>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-xs font-semibold text-slate-800">{currentTier.label}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">战术目标：{currentTier.goal}</div>
          <p className="mt-2 text-xs leading-relaxed text-slate-800">{currentTier.message}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => copyText(currentTier.message, `tier-${currentTier.level}`)}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-alipay-500 py-2 text-xs font-semibold text-white"
            >
              {copiedKey === `tier-${currentTier.level}` ? (
                <>
                  <Check className="h-3.5 w-3.5" /> 已复制，快去发给房东
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> 复制这档回复
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowRoleplay((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <Swords className="h-3.5 w-3.5 text-amber-600" />
              先演练 2 轮
            </button>
          </div>
        </div>

        {/* 动态 4 维评分实战陪练 */}
        {showRoleplay && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs">
            <div className="font-semibold text-amber-900">模拟强势房东实战陪练（4维实时评分）</div>
            <p className="mt-0.5 text-[11px] text-amber-800">
              系统会根据你的回复是否命中「举证倒置 / 法条底线 / 市场价锚定 / 工单威慑」动态演进房东态度：
            </p>
            {roleplayLog.length === 0 && (
              <button
                type="button"
                onClick={() => sendRoleplay(currentTier.message)}
                className="mt-2 w-full rounded-lg bg-amber-600 py-1.5 font-medium text-white"
              >
                用当前话术试探“模拟强势房东”
              </button>
            )}
            <div className="mt-2 space-y-2">
              {roleplayLog.map((entry, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg p-2.5 ${
                    entry.role === 'user' ? 'bg-blue-100/70 text-slate-800' : 'bg-white text-slate-800 shadow-sm'
                  }`}
                >
                  <div className="font-medium">
                    {entry.role === 'user' ? '我：' : ''}
                    {entry.text}
                  </div>
                  {entry.eval && (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1 text-[10px]">
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 font-bold text-white">
                          得分 {entry.eval.score}/100
                        </span>
                        {entry.eval.aiPowered && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-medium text-indigo-700">
                            Qwen 实景陪练
                          </span>
                        )}
                        <span className={`rounded px-1.5 py-0.5 ${entry.eval.dimensions.burdenShift ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                          {entry.eval.dimensions.burdenShift ? '✓' : '○'} 举证倒置
                        </span>
                        <span className={`rounded px-1.5 py-0.5 ${entry.eval.dimensions.legalCitation ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                          {entry.eval.dimensions.legalCitation ? '✓' : '○'} 法条威慑
                        </span>
                        <span className={`rounded px-1.5 py-0.5 ${entry.eval.dimensions.marketAnchor ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                          {entry.eval.dimensions.marketAnchor ? '✓' : '○'} 市场价锚定
                        </span>
                        <span className={`rounded px-1.5 py-0.5 ${entry.eval.dimensions.ticketLeverage ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                          {entry.eval.dimensions.ticketLeverage ? '✓' : '○'} 工单/诉讼
                        </span>
                      </div>
                      <div className="rounded bg-emerald-50 p-2 text-[11px] text-emerald-900">
                        <strong>教练拆招：</strong>
                        {entry.eval.coachTip}
                      </div>
                      <button
                        type="button"
                        onClick={() => sendRoleplay(entry.eval?.suggestedNextReply)}
                        className="w-full rounded bg-alipay-500 py-1.5 text-[11px] font-medium text-white"
                      >
                        发送教练推荐反击句 →
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              <input
                value={roleplayInput}
                onChange={(e) => setRoleplayInput(e.target.value)}
                placeholder="或输入你自己的回复试试..."
                className="flex-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs outline-none"
              />
              <button
                type="button"
                onClick={() => sendRoleplay()}
                disabled={roleplayLoading}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                发送
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. 一键展开 12345 / 12315 标准化投诉工单 + 全套证据包一键复制 */}
      <div className="rounded-2xl border border-rose-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <FileText className="h-4 w-4 text-rose-600" />
            <span>{bundle.ticket.title}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowTicket((v) => !v)}
            className="shrink-0 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            {showTicket ? '收起工单' : '一键生成 12345 工单'}
          </button>
        </div>

        <p className="mt-1.5 text-xs text-slate-500">{bundle.ticket.channelReason}</p>

        {showTicket && (
          <div className="mt-3 space-y-3">
            <button
              type="button"
              onClick={() => copyText(bundle.ticket.fullPackageText, 'full-pkg')}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white"
            >
              {copiedKey === 'full-pkg' ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" /> 已复制全套维权证据包（可粘贴到备忘录）
                </>
              ) : (
                <>
                  <PackageCheck className="h-4 w-4 text-blue-300" /> 一键复制全套维权材料（工单+回单步骤+起诉表）
                </>
              )}
            </button>

            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">可直接复制提交的投诉正文</span>
                <button
                  type="button"
                  onClick={() => copyText(bundle.ticket.ticketDraft, 'ticket')}
                  className="inline-flex items-center gap-1 rounded bg-alipay-500 px-2 py-0.5 text-[11px] font-medium text-white"
                >
                  {copiedKey === 'ticket' ? '已复制' : '仅复制工单'}
                </button>
              </div>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
                {bundle.ticket.ticketDraft}
              </pre>
            </div>

            <div className="rounded-xl border border-blue-200 bg-alipay-50/70 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-alipay-700">
                <Receipt className="h-4 w-4" />
                <span>支付宝原生铁证：10 秒导出带电子签章《转账电子回单》</span>
              </div>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-700">
                {bundle.ticket.alipayReceiptGuide.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            {bundle.ticket.recommendAntChainEvidence && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
                <div className="text-indigo-950">
                  <div className="inline-flex items-center gap-1 font-semibold">
                    <Shield className="h-3.5 w-3.5 text-indigo-600" />
                    蚂蚁链（鹊凿）司法级存证建议
                  </div>
                  <p className="mt-0.5 text-[11px] text-indigo-800">{bundle.ticket.antChainReason}</p>
                </div>
                <a
                  href="https://antchain.antgroup.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  去固化证据
                </a>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="font-semibold text-slate-900">免费《小额诉讼起诉要素参考表》</div>
              <div className="mt-1 text-slate-600">
                <div>案由：{bundle.ticket.litigationReferenceTable.claimType}</div>
                <div className="mt-1">诉讼费：{bundle.ticket.litigationReferenceTable.feeEstimate}</div>
                <div className="mt-1 font-medium text-slate-800">核心诉讼请求：</div>
                <ul className="mt-0.5 space-y-0.5 pl-3">
                  {bundle.ticket.litigationReferenceTable.coreClaims.map((c, i) => (
                    <li key={i}>• {c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. 官方公开法条溯源 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="text-xs font-semibold text-slate-800">已命中官方公开法规溯源</div>
        <div className="mt-2 space-y-1.5">
          {bundle.statutes.map((st) => (
            <div key={st.id} className="rounded-lg bg-slate-50 p-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  {st.lawName} {st.article}
                </span>
                <a
                  href={st.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-alipay-600 underline"
                >
                  原文 <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">{st.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
