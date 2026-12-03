'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Flame,
  FileSearch,
  Upload,
  Sparkles,
  History,
  CheckCircle2,
  Loader2,
  Scale,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Info,
  X,
} from 'lucide-react';
import { AuditBundle, CounterBundle, ResumeSnapshot, StreamEvent, ToolTraceStep } from '@/lib/types';
import {
  SAMPLE_CONTRACT_OCR_LINES,
  SAMPLE_CONTRACT_TEXT,
  SAMPLE_DISPUTE_CONTEXT,
} from '@/lib/samples';
import { SUPPORTED_CITIES } from '@/lib/tools/utilityTariff';
import { loadSnapshotLocal, saveSnapshotLocal } from '@/lib/session/resumeSnapshot';
import { getClientFingerprint } from '@/lib/clientIdentity';
import { AutoRedactor } from '@/components/vision/AutoRedactor';
import { RiskAuditCard } from '@/components/a2ui/RiskAuditCard';
import { CounterStrategyCard } from '@/components/a2ui/CounterStrategyCard';
import { ResumeModal } from '@/components/a2ui/ResumeModal';

type ActiveTab = 'deposit_counter' | 'contract_audit';

export default function HomePage() {
  const [tab, setTab] = useState<ActiveTab>('deposit_counter');
  const [city, setCity] = useState('杭州');

  // 退租反杀状态
  const [disputeInput, setDisputeInput] = useState('');
  const [chatPreviewUrl, setChatPreviewUrl] = useState<string | null>(null);
  const [counterResult, setCounterResult] = useState<CounterBundle | null>(null);
  const [confirmDeposit, setConfirmDeposit] = useState('');
  const [confirmDeduction, setConfirmDeduction] = useState('');

  // 签约排雷状态
  const [contractText, setContractText] = useState('');
  const [pendingContractImg, setPendingContractImg] = useState<string | null>(null);
  const [lastAuditImg, setLastAuditImg] = useState<string | undefined>(undefined);
  const [usingSampleContract, setUsingSampleContract] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditBundle | null>(null);
  const [confirmCompany, setConfirmCompany] = useState('');
  const [confirmPowerRate, setConfirmPowerRate] = useState('');
  const [confirmWaterRate, setConfirmWaterRate] = useState('');

  // 真流式执行状态 & 工具微状态条
  const [loading, setLoading] = useState(false);
  const [liveSteps, setLiveSteps] = useState<ToolTraceStep[]>([]);
  const [speaking, setSpeaking] = useState(false);

  // 多日谈判断点续办
  const [snapshot, setSnapshot] = useState<ResumeSnapshot | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);

  useEffect(() => {
    const saved = loadSnapshotLocal();
    if (saved) setSnapshot(saved);
  }, []);

  const toggleVoiceBroadcast = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 1.08;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  /**
   * 消费 /api/chat 真实 NDJSON 流，逐条实时点亮外部工具调用轨迹与耗时
   */
  const consumeNdjsonStream = async (payload: Record<string, unknown>) => {
    setLoading(true);
    setLiveSteps([]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Device-Fingerprint': getClientFingerprint(),
        },
        body: JSON.stringify({ ...payload, stream: true }),
      });

      if (!res.body) {
        const json = await res.json();
        if (json?.data) handleFinalBundle(json.data);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const ev = JSON.parse(trimmed) as StreamEvent;
          if (ev.type === 'step_start') {
            setLiveSteps((prev) => [...prev, ev.step]);
          } else if (ev.type === 'step_done') {
            setLiveSteps((prev) =>
              prev.map((s) => (s.tool === ev.step.tool ? ev.step : s))
            );
          } else if (ev.type === 'result') {
            handleFinalBundle(ev.data);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFinalBundle = (bundle: AuditBundle | CounterBundle) => {
    if (bundle.mode === 'deposit_counter') {
      setCounterResult(bundle);
      setLiveSteps(bundle.traces);
      setSnapshot(bundle.suggestedSnapshot);
      saveSnapshotLocal(bundle.suggestedSnapshot);
      setConfirmDeposit(
        String(bundle.extractedMeta?.depositAmount ?? bundle.suggestedSnapshot.deposit)
      );
      setConfirmDeduction(
        String(
          bundle.extractedMeta?.claimedDeduction ?? bundle.suggestedSnapshot.claimed_deduction
        )
      );
    } else {
      setAuditResult(bundle);
      setLiveSteps(bundle.traces);
      setConfirmCompany(bundle.extractedMeta?.companyName || '');
      setConfirmPowerRate(
        typeof bundle.extractedMeta?.reportedElectricityRate === 'number'
          ? String(bundle.extractedMeta.reportedElectricityRate)
          : ''
      );
      setConfirmWaterRate(
        typeof bundle.extractedMeta?.reportedWaterRate === 'number'
          ? String(bundle.extractedMeta.reportedWaterRate)
          : ''
      );
    }
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'chat' | 'contract'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (target === 'chat') {
        // 严禁硬塞虚构文案：仅加载真实截图预览，让视觉模型或用户补充真实经过
        setChatPreviewUrl(dataUrl);
      } else {
        setUsingSampleContract(false);
        setPendingContractImg(dataUrl);
        setAuditResult(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runCounterAgent = async (opts?: {
    overrideText?: string;
    depositAmount?: number;
    claimedDeduction?: number;
    overrideCity?: string;
  }) => {
    const text = (opts?.overrideText ?? disputeInput).trim();
    const hasUploadedImage = Boolean(chatPreviewUrl?.startsWith('data:image'));
    if ((!text && !hasUploadedImage) || loading) return;
    setCounterResult(null);
    await consumeNdjsonStream({
      mode: 'deposit_counter',
      query: text || '请结合我上传的房东聊天截图分析退租押金克扣争议并生成反制方案',
      city: opts?.overrideCity ?? city,
      depositAmount: opts?.depositAmount,
      claimedDeduction: opts?.claimedDeduction,
      imageUrl: hasUploadedImage ? chatPreviewUrl : undefined,
      resumeContext: snapshot
        ? `此前案件 ${snapshot.case_id}（${snapshot.city}，押金 ${snapshot.deposit} 元，上次策略：${snapshot.last_strategy}）`
        : undefined,
    });
  };

  const runAuditAgent = async (opts?: {
    redactedImgUrl?: string;
    companyName?: string;
    reportedElectricityRate?: number;
    reportedWaterRate?: number;
    overrideCity?: string;
  }) => {
    setPendingContractImg(null);
    setAuditResult(null);
    const effectiveImg = opts?.redactedImgUrl ?? lastAuditImg;
    if (opts?.redactedImgUrl) {
      setLastAuditImg(opts.redactedImgUrl);
    }
    const textPayload =
      contractText.trim() || (usingSampleContract ? SAMPLE_CONTRACT_TEXT : '');

    const activeCity = opts?.overrideCity ?? city;
    await consumeNdjsonStream({
      mode: 'contract_audit',
      query: `帮我审查这份${activeCity}租房合同`,
      contractText: textPayload || '请审查这份租房合同',
      city: activeCity,
      companyName: opts?.companyName,
      reportedElectricityRate: opts?.reportedElectricityRate,
      reportedWaterRate: opts?.reportedWaterRate,
      imageUrl: effectiveImg,
      ocrLines: usingSampleContract ? SAMPLE_CONTRACT_OCR_LINES : undefined,
    });
  };

  const handleRecalcCounter = () => {
    const dep = Number(confirmDeposit);
    const ded = Number(confirmDeduction);
    void runCounterAgent({
      depositAmount: Number.isFinite(dep) && dep > 0 ? dep : undefined,
      claimedDeduction: Number.isFinite(ded) && ded > 0 ? ded : undefined,
      overrideCity: city,
    });
  };

  const handleRecalcAudit = () => {
    const p = parseFloat(confirmPowerRate);
    const w = parseFloat(confirmWaterRate);
    void runAuditAgent({
      redactedImgUrl: lastAuditImg,
      companyName: confirmCompany.trim() || undefined,
      reportedElectricityRate: Number.isFinite(p) && p > 0 ? p : undefined,
      reportedWaterRate: Number.isFinite(w) && w > 0 ? w : undefined,
      overrideCity: city,
    });
  };

  const loadSampleDispute = () => {
    setTab('deposit_counter');
    setCity('杭州');
    setChatPreviewUrl('/samples/sample-chat.svg');
    setDisputeInput(SAMPLE_DISPUTE_CONTEXT);
    void runCounterAgent({ overrideText: SAMPLE_DISPUTE_CONTEXT, overrideCity: '杭州' });
  };

  const loadSampleContract = () => {
    setTab('contract_audit');
    setCity('杭州');
    setUsingSampleContract(true);
    setContractText(SAMPLE_CONTRACT_TEXT);
    setAuditResult(null);
    setPendingContractImg('/samples/sample-contract.svg');
  };

  const handleRestoreSnapshot = (restored: ResumeSnapshot) => {
    setSnapshot(restored);
    saveSnapshotLocal(restored);
    setTab('deposit_counter');
    if (restored.city && restored.city !== '未指定城市') {
      setCity(restored.city);
    }
    setDisputeInput(
      `【已恢复案件 ${restored.case_id}】${restored.key_facts.join('；')}。上一步已执行：${restored.last_strategy}。请继续帮我出下一招！`
    );
  };

  const activeVoiceSummary =
    tab === 'deposit_counter' ? counterResult?.voiceSummary : auditResult?.voiceSummary;

  const canSubmitDispute =
    !loading && (Boolean(disputeInput.trim()) || Boolean(chatPreviewUrl?.startsWith('data:image')));

  return (
    <main className="mx-auto min-h-screen max-w-md bg-[#f4f7fb] pb-16">
      <header className="bg-gradient-to-br from-alipay-500 to-alipay-700 px-4 pb-5 pt-4 text-white shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">押金盾 V5.1</h1>
              <p className="text-[11px] text-blue-100">租房防坑与退租反杀实战 Agent · 零注册即用</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setResumeOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur active:bg-white/25"
          >
            <History className="h-3.5 w-3.5" />
            {snapshot ? '断点续办' : '恢复进度'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/15 p-1">
          <button
            type="button"
            onClick={() => setTab('deposit_counter')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              tab === 'deposit_counter'
                ? 'bg-white text-rose-600 shadow'
                : 'text-blue-50 hover:bg-white/10'
            }`}
          >
            <Flame className="h-4 w-4" />
            退租“提灯定损”反杀
          </button>
          <button
            type="button"
            onClick={() => setTab('contract_audit')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              tab === 'contract_audit'
                ? 'bg-white text-alipay-600 shadow'
                : 'text-blue-50 hover:bg-white/10'
            }`}
          >
            <FileSearch className="h-4 w-4" />
            签约前 3 分钟扫雷
          </button>
        </div>
      </header>

      <div className="space-y-3.5 px-3.5 pt-3.5">
        {/* 25 城选择器 + 评委一键真样本实测条 */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500">城市：</span>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-800 outline-none"
            >
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={tab === 'deposit_counter' ? loadSampleDispute : loadSampleContract}
            className="inline-flex items-center gap-1 rounded-full bg-alipay-50 px-3 py-1 text-xs font-semibold text-alipay-600 active:bg-alipay-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {tab === 'deposit_counter' ? '载入“提灯定损”真样本' : '载入“烂合同”真样本'}
          </button>
        </div>

        {/* 退租反杀输入区 */}
        {tab === 'deposit_counter' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">甩入房东扣款截图或经过</h2>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                <Upload className="h-3.5 w-3.5" />
                上传聊天截图
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, 'chat')}
                />
              </label>
            </div>

            {chatPreviewUrl && (
              <div className="relative mt-2.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setChatPreviewUrl(null)}
                  aria-label="移除截图"
                  className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={chatPreviewUrl} alt="房东聊天截图" className="mx-auto max-h-56 object-contain" />
                {chatPreviewUrl.startsWith('data:image') && !disputeInput.trim() && (
                  <div className="border-t border-slate-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                    已载入截图：若服务端已配 Qwen-VL 将自动识图；若为离线模式，建议在下方补充一句扣款理由与金额。
                  </div>
                )}
              </div>
            )}

            <textarea
              value={disputeInput}
              onChange={(e) => setDisputeInput(e.target.value)}
              rows={3}
              placeholder="支持任意扣款理由：墙面发黄、空调滤网、沙发划痕、马桶盖裂、地板划痕、甲醛超标、提前退租、电费1.5元/度..."
              className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs leading-relaxed outline-none focus:border-alipay-500 focus:bg-white"
            />

            <button
              type="button"
              disabled={!canSubmitDispute}
              onClick={() => runCounterAgent()}
              className="mt-2.5 w-full rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50 active:bg-rose-700"
            >
              {loading ? 'Agent 正在实时调用核查工具…' : '立即生成三档反杀话术 & 12345 工单'}
            </button>
          </section>
        )}

        {/* 签约排雷输入区 */}
        {tab === 'contract_audit' && !pendingContractImg && (
          <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">拍照或粘贴合同条款极速扫雷</h2>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-alipay-500 px-2.5 py-1 text-xs font-semibold text-white">
                <Upload className="h-3.5 w-3.5" />
                拍合同页（自动打码）
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, 'contract')}
                />
              </label>
            </div>

            <textarea
              value={contractText}
              onChange={(e) => {
                setContractText(e.target.value);
                setUsingSampleContract(false);
              }}
              rows={4}
              placeholder="可直接拍照上传，或粘贴房东发来的合同条款（含甲方公司、押二付三、电费/水费单价、维修与违约条款）..."
              className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs leading-relaxed outline-none focus:border-alipay-500 focus:bg-white"
            />

            <button
              type="button"
              disabled={loading || !contractText.trim()}
              onClick={() => runAuditAgent()}
              className="mt-2.5 w-full rounded-xl bg-alipay-500 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50 active:bg-alipay-600"
            >
              {loading ? 'Agent 正在实时并行核查…' : '3 分钟极速排雷 + 生成补充协议'}
            </button>
          </section>
        )}

        {/* 端侧 2 秒隐私脱敏组件 */}
        {tab === 'contract_audit' && pendingContractImg && (
          <AutoRedactor
            imageSrc={pendingContractImg}
            onConfirm={(redactedUrl) => runAuditAgent({ redactedImgUrl: redactedUrl })}
            onCancel={() => setPendingContractImg(null)}
          />
        )}

        {/* 真 NDJSON 流式工具微状态条 */}
        {liveSteps.length > 0 && (
          <div className="rounded-2xl border border-blue-100 bg-white p-3 shadow-sm">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-alipay-700">
              <span>Agent 实时工具调用轨迹</span>
              <span className="rounded bg-alipay-50 px-1.5 py-0.5 font-mono text-[10px]">
                NDJSON Live · MCP 2024-11-05
              </span>
            </div>
            <div className="space-y-1.5">
              {liveSteps.map((step, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  {step.status === 'running' ? (
                    <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-alipay-500" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800">{step.label}</span>
                      {typeof step.durationMs === 'number' && (
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">
                          {step.durationMs}ms
                        </span>
                      )}
                    </div>
                    {step.summary && <div className="text-[11px] text-slate-500">{step.summary}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 阿宝语音 / AI 眼镜端 30 秒口播视角预览条 */}
        {activeVoiceSummary && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-indigo-900">阿宝语音 / AI 眼镜 30 秒口播视角</div>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-indigo-800">{activeVoiceSummary}</p>
            </div>
            <button
              type="button"
              onClick={() => toggleVoiceBroadcast(activeVoiceSummary)}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              {speaking ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" /> 停止
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" /> 试听口播
                </>
              )}
            </button>
          </div>
        )}

        {/* 退租反杀结果卡片 + 关键数值 2 秒人工确认条 */}
        {tab === 'deposit_counter' && counterResult && (
          <div className="space-y-3">
            {counterResult.visionNotice && (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{counterResult.visionNotice}</span>
              </div>
            )}

            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs leading-relaxed text-slate-800">
              <div className="mb-1 flex items-center justify-between gap-2">
                <strong className="text-rose-700">Agent 实战结论：</strong>
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {counterResult.runtimeMode === 'live_ai'
                    ? `千问增强 · ${counterResult.aiModelUsed}`
                    : '确定性规则引擎模式'}
                </span>
              </div>
              {counterResult.summary}
            </div>

            {/* 关键数值 2 秒人工确认条 */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                <span className="inline-flex items-center gap-1">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-alipay-500" />
                  关键数值 2 秒确认（防 OCR/口述偏差）
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRecalcCounter}
                  className="rounded-lg bg-alipay-500 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                >
                  按确认值重算
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <label className="block">
                  <span className="text-[11px] text-slate-500">合同押金（元）</span>
                  <input
                    type="number"
                    value={confirmDeposit}
                    onChange={(e) => setConfirmDeposit(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-800 outline-none focus:border-alipay-500 focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-500">房东主张扣款（元）</span>
                  <input
                    type="number"
                    value={confirmDeduction}
                    onChange={(e) => setConfirmDeduction(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-rose-600 outline-none focus:border-alipay-500 focus:bg-white"
                  />
                </label>
              </div>
            </div>

            <CounterStrategyCard
              bundle={counterResult}
              onSaveSnapshot={() => setResumeOpen(true)}
            />
          </div>
        )}

        {/* 签约排雷结果卡片 + 关键数值 2 秒人工确认条 */}
        {tab === 'contract_audit' && auditResult && (
          <div className="space-y-3">
            {auditResult.visionNotice && (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{auditResult.visionNotice}</span>
              </div>
            )}

            <div className="rounded-2xl border border-blue-200 bg-alipay-50/70 p-3.5 text-xs leading-relaxed text-slate-800">
              <div className="mb-1 flex items-center justify-between gap-2">
                <strong className="text-alipay-700">Agent 排雷结论：</strong>
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {auditResult.runtimeMode === 'live_ai'
                    ? `千问增强 · ${auditResult.aiModelUsed}`
                    : '确定性规则引擎模式'}
                </span>
              </div>
              {auditResult.summary}
            </div>

            {/* 关键数值 2 秒人工确认条 */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                <span className="inline-flex items-center gap-1">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-alipay-500" />
                  关键条款数值 2 秒确认（可微调重算）
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRecalcAudit}
                  className="rounded-lg bg-alipay-500 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                >
                  按确认值重算
                </button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <label className="col-span-3 block">
                  <span className="text-[11px] text-slate-500">甲方公司/二房东（个人房东可留空）</span>
                  <input
                    type="text"
                    value={confirmCompany}
                    onChange={(e) => setConfirmCompany(e.target.value)}
                    placeholder="如：杭州安居优品公寓管理有限公司"
                    className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-800 outline-none focus:border-alipay-500 focus:bg-white"
                  />
                </label>
                <label className="col-span-1 block">
                  <span className="text-[11px] text-slate-500">电费（元/度）</span>
                  <input
                    type="number"
                    step="0.05"
                    value={confirmPowerRate}
                    onChange={(e) => setConfirmPowerRate(e.target.value)}
                    placeholder="如 1.5"
                    className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-rose-600 outline-none focus:border-alipay-500 focus:bg-white"
                  />
                </label>
                <label className="col-span-1 block">
                  <span className="text-[11px] text-slate-500">水费（元/吨）</span>
                  <input
                    type="number"
                    step="0.1"
                    value={confirmWaterRate}
                    onChange={(e) => setConfirmWaterRate(e.target.value)}
                    placeholder="如 8"
                    className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-rose-600 outline-none focus:border-alipay-500 focus:bg-white"
                  />
                </label>
                <div className="col-span-1 flex items-end">
                  <span className="w-full rounded-lg bg-slate-100 px-2 py-1.5 text-center text-[11px] font-medium text-slate-600">
                    城市：{city}
                  </span>
                </div>
              </div>
            </div>

            <RiskAuditCard bundle={auditResult} />
          </div>
        )}

        <footer className="rounded-2xl border border-slate-200 bg-white/80 p-3 text-[11px] leading-relaxed text-slate-500">
          <div className="flex items-center gap-1 font-semibold text-slate-700">
            <Scale className="h-3.5 w-3.5 text-alipay-500" />
            <span>合规与隐私声明</span>
          </div>
          <p className="mt-1">
            1. 合同照片在上传前于浏览器端本地压缩脱敏，明文身份证/手机号/门牌号不离机；
            2. 所引法规均来自国家公开法规库（2025 国务院令第 812 号《住房租赁条例》《民法典》等），仅作生活维权参考，不构成执业律师法律意见；
            3. 合同排雷、补充协议、12345 投诉工单与《起诉要素参考表》永久免费提供。
          </p>
        </footer>
      </div>

      <ResumeModal
        open={resumeOpen}
        currentSnapshot={snapshot}
        onClose={() => setResumeOpen(false)}
        onRestore={handleRestoreSnapshot}
      />
    </main>
  );
}
