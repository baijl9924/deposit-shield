'use client';

import React, { useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { AlipayActionLink, AlipayTrustCardData } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';

interface AlipayTrustCardProps {
  card: AlipayTrustCardData;
  onConfirmed?: (kind: AlipayTrustCardData['kind']) => void;
  onWritebackReceipt?: (payload: {
    receiptNo: string;
    status: 'draft' | 'submitted' | 'mediating' | 'resolved';
  }) => void;
}

const DEFAULT_RECEIPT_ACTIONS: AlipayActionLink[] = [
  {
    label: '打开支付宝「账单」导回单',
    scheme: 'alipays://platformapi/startapp?appId=20000003',
    searchKeyword: '账单 申请电子回单',
    note: '在支付宝 App 内直达账单页；普通浏览器已自动复制搜索关键词。',
  },
  {
    label: '打开支付宝「生活缴费」对水电原单',
    scheme: 'alipays://platformapi/startapp?appId=20000193',
    searchKeyword: '生活缴费',
    note: '绑定租住房屋户号核对供电局/水务官方原始账单。',
  },
  {
    label: '打开支付宝「市民中心」提 12345',
    scheme: 'alipays://platformapi/startapp?appId=2018052360198061',
    searchKeyword: '市民中心 12345',
    note: '直达本地 12345 政务便民投诉通道，粘贴工单正文提交。',
  },
];

/**
 * 支付宝官方免费生态直通与 HITL 人机确认卡（Persimmon Edition 档案纸面风）
 * 支持敏感外跳/文书导出前人工二次核对（金额/对象/零扣费）+ alipays:// 深链唤起 + 浏览器步骤一键复制。
 */
export const AlipayTrustCard: React.FC<AlipayTrustCardProps> = ({
  card,
  onConfirmed,
  onWritebackReceipt,
}) => {
  const [status, setStatus] = useState<'pending' | 'confirmed' | 'cancelled'>('pending');
  const [hitlChecked, setHitlChecked] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [launchFeedback, setLaunchFeedback] = useState<string | null>(null);
  const [receiptNoInput, setReceiptNoInput] = useState('');
  const [receiptStage, setReceiptStage] = useState<'submitted' | 'mediating' | 'resolved'>('submitted');
  const [receiptSaved, setReceiptSaved] = useState(false);

  const isReceipt = card.kind === 'alipay_receipt_guide';
  const actions =
    card.alipayActions && card.alipayActions.length > 0
      ? card.alipayActions
      : isReceipt
      ? DEFAULT_RECEIPT_ACTIONS
      : [
          {
            label: '打开支付宝「市民中心」查住建备案',
            scheme: 'alipays://platformapi/startapp?appId=2018052360198061',
            searchKeyword: '市民中心 住房租赁备案',
            note: '确认房屋与出租机构备案状态，全程免费无扣费。',
          },
        ];

  const handleConfirm = () => {
    if (!hitlChecked) return;
    setStatus('confirmed');
    onConfirmed?.(card.kind);
  };

  const copyText = async (text: string, key: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const handleLaunchAlipay = async (act: AlipayActionLink) => {
    const isAlipayUA = typeof navigator !== 'undefined' && /AlipayClient/i.test(navigator.userAgent);
    await copyToClipboard(act.searchKeyword);
    if (isAlipayUA) {
      window.location.href = act.scheme;
      setLaunchFeedback(`正在唤起支付宝「${act.searchKeyword}」…`);
    } else {
      // 移动端可尝试深链唤起，桌面端同步复制关键词并给出直达路径提示
      const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad/i.test(navigator.userAgent);
      if (isMobile) {
        window.location.href = act.scheme;
      }
      setLaunchFeedback(
        `已自动复制支付宝关键词「${act.searchKeyword}」：打开支付宝首页顶部粘贴直达（${act.note}）`
      );
    }
    setTimeout(() => setLaunchFeedback(null), 6000);
  };

  const allStepsText = [
    `【${card.title}（${card.city || '当地'}）】`,
    card.targetAmountHint ? `核对标的：${card.targetAmountHint}` : '',
    ...(card.steps || []),
    '支付宝直达入口：' + actions.map((a) => `搜「${a.searchKeyword}」`).join(' / '),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <section
      aria-label={card.title}
      className="border-t border-dashed border-line-strong py-4 text-ink"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-[15px] font-bold text-ink">{card.title}</h3>
        <div className="flex items-center gap-1.5">
          {card.targetAmountHint && (
            <span className="border border-line-strong bg-paper px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-ink-soft">
              {card.targetAmountHint}
            </span>
          )}
          <span className="border border-forest bg-forest-wash px-2 py-0.5 font-mono text-[10px] font-semibold text-forest">
            人工确认 · 免费零扣费
          </span>
        </div>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{card.summary}</p>

      {isReceipt && card.steps && (
        <div className="mt-2.5 border border-dashed border-line-strong bg-paper p-3 text-xs leading-relaxed text-ink">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold text-ink-soft">
              可勾选实操步骤（边办边打勾）
            </span>
            <button
              type="button"
              onClick={() => copyText(allStepsText, 'steps')}
              className="ds-btn-paper inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10.5px] font-medium"
            >
              {copiedKey === 'steps' ? (
                <>
                  <Check className="h-3 w-3 text-forest" aria-hidden="true" /> 已复制步骤
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" /> 复制全部步骤
                </>
              )}
            </button>
          </div>
          <ol className="space-y-1.5">
            {card.steps.map((step, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedSteps[i])}
                    onChange={() =>
                      setCheckedSteps((prev) => ({ ...prev, [i]: !prev[i] }))
                    }
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#1F4E5F]"
                  />
                  <span className={checkedSteps[i] ? 'text-ink-faint line-through' : 'text-ink'}>
                    {step}
                  </span>
                </label>
              </li>
            ))}
          </ol>
        </div>
      )}

      {!isReceipt && card.templateContent && (
        <div className="mt-2.5 border border-dashed border-line-strong bg-paper p-3">
          <div className="font-serif text-xs font-bold text-ink">
            {card.templateTitle || '免费维权文书模板'}
          </div>
          <pre className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink-soft">
            {card.templateContent}
          </pre>
        </div>
      )}

      {/* HITL 敏感操作/外跳前人工二次确认区 */}
      {status === 'pending' && (
        <div className="mt-3 space-y-2.5">
          <label className="flex cursor-pointer items-start gap-2 border border-dotted border-line-strong bg-paper/75 px-3 py-2 text-[11.5px] text-ink">
            <input
              type="checkbox"
              checked={hitlChecked}
              onChange={(e) => setHitlChecked(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#2F6B3A]"
            />
            <span>
              <strong className="font-semibold text-forest">
                <ShieldCheck className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                人工确认：
              </strong>
              已核对所在城市（{card.city || '当地'}）{card.targetAmountHint ? `与标的（${card.targetAmountHint}）` : ''}，知悉本步仅用于官方免费取证/跳链，绝不产生任何扣费或账户授权。
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!hitlChecked}
              onClick={handleConfirm}
              className="ds-btn-primary min-h-[38px] px-4 py-2 text-xs font-bold disabled:opacity-45"
            >
              {card.confirmLabel}
            </button>
            <button
              type="button"
              onClick={() => setStatus('cancelled')}
              className="ds-btn-paper min-h-[38px] px-3.5 py-2 text-xs font-medium text-ink-soft"
            >
              {card.cancelLabel}
            </button>
          </div>
        </div>
      )}

      {status === 'confirmed' && (
        <div className="mt-3 space-y-2.5">
          <div className="flex w-full flex-wrap items-center justify-between gap-2 border border-forest bg-forest-wash px-3 py-2 text-xs text-ink">
            <span className="inline-flex items-center gap-1.5 font-medium text-forest">
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              {isReceipt
                ? '已通过人工核对并加入取证清单，点下方直达支付宝官方页面：'
                : '已核对无误，可一键复制文书或直达支付宝核验：'}
            </span>
            {!isReceipt && card.templateContent && (
              <button
                type="button"
                onClick={() => copyText(card.templateContent || '', 'tpl')}
                className="ds-btn-primary inline-flex min-h-[32px] items-center gap-1 px-2.5 py-1 text-xs font-bold"
              >
                {copiedKey === 'tpl' ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已复制文书
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" /> 复制文书
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {actions.map((act, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleLaunchAlipay(act)}
                className="ds-btn-paper inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-persimmon-deep"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{act.label}</span>
              </button>
            ))}
          </div>

          {launchFeedback && (
            <p className="ds-fade-in border border-dashed border-line-strong bg-paper px-3 py-2 text-xs leading-relaxed text-ink">
              {launchFeedback}
            </p>
          )}

          {/* 办理后回流：把支付宝电子回单号 / 12345受理编号写回当前案卷，支持跨日续办追踪 */}
          <div className="border border-dotted border-line-strong bg-paper/75 p-2.5 text-xs">
            <div className="font-mono text-[10.5px] font-semibold text-ink">
              办理完顺手回填编号，自动同步到案件夹并开启续办追踪：
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={receiptNoInput}
                onChange={(e) => {
                  setReceiptNoInput(e.target.value);
                  setReceiptSaved(false);
                }}
                placeholder="如：支付宝回单尾号 / 12345 受理号"
                className="h-8 min-w-[170px] flex-1 border border-line-strong bg-card px-2.5 font-mono text-[11px] text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
              />
              <select
                aria-label="当前办理进度"
                value={receiptStage}
                onChange={(e) =>
                  setReceiptStage(e.target.value as 'submitted' | 'mediating' | 'resolved')
                }
                className="h-8 border border-line-strong bg-card px-2 font-mono text-[11px] text-ink focus:border-persimmon focus:outline-none"
              >
                <option value="submitted">已受理</option>
                <option value="mediating">核查调解中</option>
                <option value="resolved">已退款结案</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const cleanNo = receiptNoInput.trim() || '支付宝/12345已登记';
                  onWritebackReceipt?.({ receiptNo: cleanNo, status: receiptStage });
                  setReceiptSaved(true);
                }}
                className="ds-btn-primary inline-flex h-8 items-center gap-1 px-3 text-[11px] font-bold"
              >
                {receiptSaved ? (
                  <>
                    <Check className="h-3 w-3" aria-hidden="true" /> 已入档
                  </>
                ) : (
                  '回写入档'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {status === 'cancelled' && (
        <div className="mt-3 flex items-center gap-2 text-xs text-ink-faint">
          <span>已跳过这项。</span>
          <button
            type="button"
            onClick={() => setStatus('pending')}
            className="font-medium text-persimmon-deep underline underline-offset-2"
          >
            重新展开
          </button>
        </div>
      )}
    </section>
  );
};
