'use client';

import React, { useState } from 'react';
import {
  Building2,
  Zap,
  FilePlus2,
  Copy,
  Check,
  ShieldAlert,
  ExternalLink,
  Camera,
  Download,
  AlertOctagon,
} from 'lucide-react';
import { AuditBundle } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';
import { RiskHighlighter } from '../vision/RiskHighlighter';

export function RiskAuditCard({ bundle }: { bundle: AuditBundle }) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [alipayTip, setAlipayTip] = useState<string | null>(null);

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
    a.download = '租房合同缺失条款补充协议.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAlipayAction = (scheme: string, fallbackHint: string) => {
    const isAlipayUA = typeof navigator !== 'undefined' && /AlipayClient/i.test(navigator.userAgent);
    if (isAlipayUA) {
      window.location.href = scheme;
    } else {
      setAlipayTip(fallbackHint);
      setTimeout(() => setAlipayTip(null), 5000);
    }
  };

  return (
    <div className="space-y-3">
      {alipayTip && (
        <div className="rounded-xl border border-blue-200 bg-alipay-50 px-3 py-2 text-xs text-alipay-700 shadow-sm">
          <strong>支付宝端内直达提示：</strong>
          {alipayTip}
        </div>
      )}

      {/* 1. 企业/二房东工商、涉诉与长收短付预警卡 */}
      {bundle.enterpriseRisk && !bundle.enterpriseRisk.isIndividualLandlord && (
        <div
          className={`rounded-2xl border p-3.5 shadow-sm ${
            bundle.enterpriseRisk.riskLevel === 'high'
              ? 'border-rose-300 bg-rose-50/70'
              : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Building2 className="h-4 w-4 text-rose-600" />
              <span className="text-sm">{bundle.enterpriseRisk.companyName}</span>
            </div>
            <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
              {bundle.enterpriseRisk.registrationStatus}
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-700">
            {bundle.enterpriseRisk.lawsuitSummary.highlight}
          </p>

          {bundle.enterpriseRisk.paymentTrapWarning && (
            <div className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-600/10 p-2.5 text-xs font-medium text-rose-900">
              <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{bundle.enterpriseRisk.paymentTrapWarning}</span>
            </div>
          )}

          {bundle.enterpriseRisk.abnormalRecords.length > 0 && (
            <ul className="mt-2 space-y-1 rounded-lg bg-white/80 p-2 text-[11px] text-rose-800">
              {bundle.enterpriseRisk.abnormalRecords.map((rec, i) => (
                <li key={i}>• {rec}</li>
              ))}
            </ul>
          )}

          {bundle.enterpriseRisk.complianceChecklist.length > 0 && (
            <div className="mt-2 rounded-lg bg-white/90 p-2.5 text-[11px] text-slate-700">
              <div className="font-semibold text-slate-900">签约前必须向二房东核验（812号令）：</div>
              <ul className="mt-1 space-y-0.5">
                {bundle.enterpriseRisk.complianceChecklist.map((item, i) => (
                  <li key={i}>✓ {item}</li>
                ))}
              </ul>
            </div>
          )}

          {bundle.enterpriseRisk.recommendZhimaDepositFree && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-alipay-50 px-3 py-2 text-xs">
              <span className="font-medium text-alipay-700">
                二房东高风险？优先切换「芝麻信用免押租房」避坑
              </span>
              <button
                type="button"
                onClick={() =>
                  handleAlipayAction(
                    'alipays://platformapi/startapp?appId=20000067',
                    '请在支付宝首页搜索「芝麻信用免押租房」，优先选择支持免押金与资金监管的合规房源。'
                  )
                }
                className="shrink-0 rounded-lg bg-alipay-500 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                去免押选房
              </button>
            </div>
          )}

          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
            <span>来源：{bundle.enterpriseRisk.dataSource}</span>
            <span>核验时间：{bundle.enterpriseRisk.verifiedAt}</span>
          </div>
        </div>
      )}

      {/* 2. 当地 25 城官方水电双价核查卡 */}
      {bundle.utilityTariff && (
        <div className="rounded-2xl border border-amber-200 bg-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Zap className="h-4 w-4 text-amber-500" />
              <span>{bundle.utilityTariff.city}官方水电双价核查</span>
            </div>
            {bundle.utilityTariff.isOvercharged && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                年约多花 ¥{bundle.utilityTariff.estimatedYearlyOvercharge}
              </span>
            )}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
            <div>
              <div className="text-slate-400">合同约定水电</div>
              <div className="mt-0.5 text-sm font-bold text-rose-600">
                电 {bundle.utilityTariff.reportedElectricityRate ?? '-'} 元/度
                {bundle.utilityTariff.reportedWaterRate
                  ? ` · 水 ${bundle.utilityTariff.reportedWaterRate} 元/吨`
                  : ''}
              </div>
            </div>
            <div>
              <div className="text-slate-400">官方居民参考</div>
              <div className="mt-0.5 text-xs font-semibold text-emerald-700">
                {bundle.utilityTariff.officialRangeLabel}
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {bundle.utilityTariff.policyNote}
          </p>
          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <a
              href={bundle.utilityTariff.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-alipay-600 underline"
            >
              {bundle.utilityTariff.sourceTitle} <ExternalLink className="h-3 w-3" />
            </a>
            {bundle.utilityTariff.suggestAlipayUtilityBill && (
              <button
                type="button"
                onClick={() =>
                  handleAlipayAction(
                    'alipays://platformapi/startapp?appId=20000193',
                    '请打开支付宝 →「生活缴费」→ 绑定户号核对国网/供电局官方原始账单，留存差价证据。'
                  )
                }
                className="rounded-lg bg-alipay-50 px-2.5 py-1 font-medium text-alipay-600"
              >
                支付宝「生活缴费」核对账单
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. 原图红框高亮 + 示范合同 Diff */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <ShieldAlert className="h-4 w-4 text-rose-600" />
          <span>合同红旗排雷与住建示范文本 Diff</span>
        </div>
        {bundle.imageUrl ? (
          <RiskHighlighter imageUrl={bundle.imageUrl} annotations={bundle.annotations} />
        ) : (
          <div className="space-y-2.5">
            {bundle.annotations.map((ann) => (
              <div key={ann.id} className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 text-xs">
                <div className="font-semibold text-rose-700">{ann.clauseTitle}</div>
                <p className="mt-1 text-slate-800">{ann.plainVernacular}</p>
                <p className="mt-1 text-emerald-800">示范文本：{ann.standardDiff.modelContractClause}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. 缺失条款双检 + 一键复制/下载《补充协议》 */}
      <div className="rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <FilePlus2 className="h-4 w-4 text-emerald-600" />
            <span>缺失条款补充协议（永久免费）</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={downloadSupplement}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"
            >
              <Download className="h-3.5 w-3.5" /> 导出文本
            </button>
            <button
              type="button"
              onClick={() => copyText(bundle.supplementAgreement, 'supplement')}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
            >
              {copiedKey === 'supplement' ? (
                <>
                  <Check className="h-3.5 w-3.5" /> 已复制
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> 复制协议
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-2 space-y-1.5">
          {bundle.missingClauses.map((m) => (
            <div key={m.id} className="rounded-lg bg-amber-50/70 px-2.5 py-2 text-xs">
              <div className="font-semibold text-amber-900">{m.title}</div>
              <div className="mt-0.5 text-slate-600">{m.whyImportant}</div>
            </div>
          ))}
        </div>

        <pre className="mt-2.5 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700">
          {bundle.supplementAgreement}
        </pre>

        <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 font-semibold text-alipay-700">
              <Camera className="h-3.5 w-3.5" />
              入住当天 1 分钟防坑留证话术包
            </span>
            <button
              type="button"
              onClick={() => copyText(bundle.handoverScriptPack, 'handover')}
              className="text-[11px] font-medium text-alipay-600 underline"
            >
              {copiedKey === 'handover' ? '已复制' : '复制话术'}
            </button>
          </div>
          <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-700">
            {bundle.handoverScriptPack}
          </p>
        </div>
      </div>
    </div>
  );
}
