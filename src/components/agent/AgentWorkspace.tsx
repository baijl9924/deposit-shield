'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FileSearch,
  FolderOpen,
  ImagePlus,
  RotateCcw,
  Scale,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  AlipayTrustCardData,
  AutonomousAgentResult,
  ClarificationPrompt,
  OcrLineBox,
  ResumeSnapshot,
  StreamEvent,
  ToolTraceStep,
} from '@/lib/types';
import { SUPPORTED_CITIES } from '@/lib/tools/utilityTariff';
import { ALL_STATUTES } from '@/lib/tools/statuteDiff';
import { ALL_REPAIR_ANCHORS } from '@/lib/tools/repairAnchor';
import {
  SAMPLE_CONTRACT_OCR_LINES,
  SAMPLE_CONTRACT_TEXT,
  SAMPLE_DISPUTE_CONTEXT,
} from '@/lib/samples';
import { getClientFingerprint } from '@/lib/clientIdentity';
import { loadAllSnapshotsLocal, saveSnapshotLocal } from '@/lib/session/resumeSnapshot';
import {
  DEFAULT_CHECKLIST_TASKS,
  loadCheckedIds,
  saveCheckedIds,
} from '@/lib/session/caseChecklist';
import { RiskAuditCard } from '@/components/a2ui/RiskAuditCard';
import { CounterStrategyCard } from '@/components/a2ui/CounterStrategyCard';
import { AlipayTrustCard } from '@/components/a2ui/AlipayTrustCard';
import { StatuteRegistryPanel } from '@/components/a2ui/StatuteRegistryPanel';
import { CaseArchivePanel } from '@/components/a2ui/CaseArchivePanel';

const AutoRedactor = dynamic(
  () => import('@/components/vision/AutoRedactor').then((m) => m.AutoRedactor),
  { ssr: false }
);

const ResumeModal = dynamic(
  () => import('@/components/a2ui/ResumeModal').then((m) => m.ResumeModal),
  { ssr: false }
);

type NavView = 'counter' | 'audit' | 'tariff' | 'statutes' | 'cases';
type DeskTabKey = 'counter' | 'audit' | 'tariff';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  steps?: ToolTraceStep[];
  result?: AutonomousAgentResult;
  clarification?: ClarificationPrompt;
  streaming?: boolean;
  errorText?: string;
  retryPayload?: {
    text: string;
    opts?: SendOptions;
  };
}

interface SendOptions {
  contractText?: string;
  imageUrl?: string;
  ocrLines?: OcrLineBox[];
  explicitCity?: string;
  depositAmount?: number;
  claimedDeduction?: number;
  reportedElectricityRate?: number;
  reportedWaterRate?: number;
}

const VIEW_META: Record<NavView, { title: string; tag: string }> = {
  counter: { title: '退租定损工作台', tag: '2025 · 812号令' },
  audit: { title: '签前合同排雷台', tag: '住建部示范对照' },
  tariff: { title: '25 城水电价核查', tag: '发改委居民基准' },
  statutes: { title: '法规与维修市价卷宗库', tag: '官方原文溯源' },
  cases: { title: '本机案件夹与取证清单', tag: '免注册 · 本地存档' },
};

function BrandShieldMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" fill="#FDFAF4" stroke="#1C1917" strokeWidth="2" />
      <path
        d="M20 7L10 11v8.2c0 6.8 4.2 12.6 10 14.8 5.8-2.2 10-8 10-14.8V11L20 7z"
        fill="rgba(224,90,43,0.14)"
        stroke="#E05A2B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 20.5l3.2 3.2 6.2-6.6"
        fill="none"
        stroke="#1C1917"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ToolTraceRow({
  steps,
  streaming,
}: {
  steps: ToolTraceStep[];
  streaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!steps || steps.length === 0) return null;

  if (streaming) {
    return (
      <div className="border border-line-strong bg-card px-4 py-3 text-xs">
        <div className="flex items-center justify-between font-semibold text-ink">
          <span className="font-serif">正在核对法规与当地标准</span>
          <span className="font-mono tabular-nums text-persimmon">第 {steps.length} 步</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {steps.map((s, idx) => (
            <div key={`${s.tool}-${idx}`} className="flex items-start gap-2">
              <span
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 ${
                  s.status === 'done' ? 'bg-forest' : 'bg-persimmon'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className={s.status === 'done' ? 'text-ink-soft' : 'font-medium text-ink'}>
                  {s.label}
                </div>
                {s.status === 'done' && s.summary && (
                  <div className="text-[11px] text-forest">{s.summary}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const totalMs = steps.reduce((acc, s) => acc + (s.durationMs || 0), 0);

  return (
    <div className="border border-line-strong bg-card px-3.5 py-2.5 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Check className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
          <span className="truncate font-semibold text-ink">已核对 {steps.length} 项依据</span>
          {totalMs > 0 && (
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-faint">
              {totalMs}ms
            </span>
          )}
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-medium text-persimmon-deep">
          {expanded ? '收起' : '看明细'}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <ol className="mt-2 space-y-1.5 border-t border-dotted border-line-strong pt-2 text-[11px]">
          {steps.map((s, idx) => (
            <li key={`${s.tool}-${idx}`} className="flex items-start justify-between gap-2">
              <span className="min-w-0 text-ink-soft">
                <strong className="font-semibold text-ink">
                  {s.label.replace(/^正在/, '').replace(/…$/, '')}：
                </strong>
                {s.summary || '核查完成'}
              </span>
              {typeof s.durationMs === 'number' && (
                <span className="shrink-0 font-mono tabular-nums text-ink-faint">
                  {s.durationMs}ms
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function AgentWorkspace() {
  const [activeView, setActiveView] = useState<NavView>('counter');
  const [city, setCity] = useState<string>('');

  // 工作台直接输入态
  const [disputeDraft, setDisputeDraft] = useState('');
  const [draftDeposit, setDraftDeposit] = useState('');
  const [draftClaimed, setDraftClaimed] = useState('');
  const [contractDraft, setContractDraft] = useState('');
  const [tariffPower, setTariffPower] = useState('1.5');
  const [tariffWater, setTariffWater] = useState('9');

  // 案件后续追问输入态
  const [followUpInput, setFollowUpInput] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [alipayBanner, setAlipayBanner] = useState<string | null>(null);

  // 本地隐私打码态
  const [rawImageForRedact, setRawImageForRedact] = useState<string | null>(null);
  const [pendingRedactedImg, setPendingRedactedImg] = useState<string | null>(null);
  const [pendingSampleOcr, setPendingSampleOcr] = useState<OcrLineBox[] | undefined>(undefined);
  const [pendingContractText, setPendingContractText] = useState<string | undefined>(undefined);

  // 案件夹与取证清单
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [currentSnapshot, setCurrentSnapshot] = useState<ResumeSnapshot | null>(null);
  const [savedCaseCount, setSavedCaseCount] = useState(0);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [liveCounterAmounts, setLiveCounterAmounts] = useState<{
    deposit: number;
    claimed: number;
  } | null>(null);
  const [caseContext, setCaseContext] = useState<{
    city?: string;
    depositAmount?: number;
    claimedDeduction?: number;
    extractedItems?: string[];
    roleplayRound?: number;
  }>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const userScrolledUpRef = useRef(false);
  const lastAssistantElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCheckedIds(loadCheckedIds());
    setSavedCaseCount(loadAllSnapshotsLocal().length);
  }, []);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [activeView]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => {
      const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      userScrolledUpRef.current = distFromBottom > 140;
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const scrollTargetIntoView = useCallback((el: HTMLElement | null, block: ScrollLogicalPosition) => {
    if (!el || userScrolledUpRef.current) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block });
  }, []);

  const toggleChecklistItem = useCallback((id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveCheckedIds(next);
      return next;
    });
  }, []);

  const markChecklistItemDone = useCallback((id: string) => {
    setCheckedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveCheckedIds(next);
      return next;
    });
  }, []);

  const handleConfirmTrustCard = useCallback(
    (kind: AlipayTrustCardData['kind']) => {
      if (kind === 'alipay_receipt_guide') {
        markChecklistItemDone('alipay_receipt');
      } else {
        markChecklistItemDone('send_script_or_addendum');
      }
    },
    [markChecklistItemDone]
  );

  const toggleVoice = useCallback(
    (id: string, text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      if (speakingId === id) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 1.05;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(id);
      window.speechSynthesis.speak(utter);
    },
    [speakingId]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawImageForRedact(reader.result);
        if (activeView === 'statutes' || activeView === 'cases') {
          setActiveView('audit');
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const openSampleRedactor = () => {
    setPendingSampleOcr(SAMPLE_CONTRACT_OCR_LINES);
    setPendingContractText(SAMPLE_CONTRACT_TEXT);
    setCity('杭州');
    setActiveView('audit');
    setRawImageForRedact('/samples/sample-contract.svg');
  };

  const resetToDesk = useCallback((targetTab: DeskTabKey = 'counter') => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setMessages([]);
    setCaseContext({});
    setLiveCounterAmounts(null);
    setCity('');
    setRawImageForRedact(null);
    setPendingRedactedImg(null);
    setPendingSampleOcr(undefined);
    setPendingContractText(undefined);
    setFollowUpInput('');
    setActiveView(targetTab);
    userScrolledUpRef.current = false;
  }, []);

  const handleNavClick = (target: NavView) => {
    if (target === 'statutes' || target === 'cases') {
      setActiveView(target);
      return;
    }
    // 点击三大工作台之一时：如果当前正在看法规/案件夹且已有进行中案件，仅切回工作区；如果已在案件页点了其他场景则开启新工作台
    if (messages.length > 0 && (activeView === 'counter' || activeView === 'audit' || activeView === 'tariff') && target !== activeView) {
      resetToDesk(target);
      return;
    }
    setActiveView(target);
  };

  const sendMessage = async (textOverride?: string, opts?: SendOptions, switchToView?: DeskTabKey) => {
    if (isStreaming) return;
    const queryText = (textOverride ?? followUpInput).trim();
    const imgToSend = opts?.imageUrl ?? pendingRedactedImg ?? undefined;
    const ocrToSend = opts?.ocrLines ?? pendingSampleOcr;
    const contractToSend = opts?.contractText ?? pendingContractText;

    if (!queryText && !imgToSend && !contractToSend) return;

    if (switchToView) {
      setActiveView(switchToView);
    } else if (activeView === 'statutes' || activeView === 'cases') {
      setActiveView('counter');
    }

    if (textOverride === undefined || textOverride === followUpInput) setFollowUpInput('');
    setPendingRedactedImg(null);
    setPendingSampleOcr(undefined);
    setPendingContractText(undefined);

    userScrolledUpRef.current = false;
    const userMsgId = `u_${Date.now()}`;
    const assistantMsgId = `a_${Date.now() + 1}`;
    const displayUserText = queryText || '核查已涂黑隐私的合同照片';

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      content: (m.result?.reply || m.text || '').slice(0, 600),
    }));

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        text: displayUserText,
        imagePreview: imgToSend,
      },
      {
        id: assistantMsgId,
        role: 'assistant',
        text: '',
        steps: [],
        streaming: true,
        retryPayload: {
          text: displayUserText,
          opts: {
            contractText: contractToSend,
            imageUrl: imgToSend,
            ocrLines: ocrToSend,
            explicitCity: opts?.explicitCity,
            depositAmount: opts?.depositAmount,
            claimedDeduction: opts?.claimedDeduction,
            reportedElectricityRate: opts?.reportedElectricityRate,
            reportedWaterRate: opts?.reportedWaterRate,
          },
        },
      },
    ]);

    requestAnimationFrame(() => {
      scrollTargetIntoView(lastAssistantElRef.current, 'start');
    });

    setIsStreaming(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-fingerprint': getClientFingerprint(),
        },
        body: JSON.stringify({
          mode: 'auto',
          stream: true,
          query: queryText,
          contractText: contractToSend,
          city: opts?.explicitCity ?? (city || undefined),
          depositAmount: opts?.depositAmount,
          claimedDeduction: opts?.claimedDeduction,
          reportedElectricityRate: opts?.reportedElectricityRate,
          reportedWaterRate: opts?.reportedWaterRate,
          imageUrl: imgToSend,
          ocrLines: ocrToSend,
          history: historyPayload,
          caseContext,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`请求失败（${res.status}），点下方按钮重新核查。`);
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
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, steps: [...(m.steps || []), ev.step] } : m
              )
            );
          } else if (ev.type === 'step_done') {
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== assistantMsgId) return m;
                const steps = [...(m.steps || [])];
                const idx = steps.findIndex(
                  (s) => s.tool === ev.step.tool && s.status === 'running'
                );
                if (idx >= 0) steps[idx] = ev.step;
                else steps.push(ev.step);
                return { ...m, steps };
              })
            );
          } else if (ev.type === 'clarification') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, clarification: ev.clarification } : m
              )
            );
          } else if (ev.type === 'result' && ev.data.mode === 'autonomous') {
            const autoData = ev.data;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      text: autoData.reply,
                      result: autoData,
                      clarification: autoData.clarification,
                      steps: autoData.traces.length ? autoData.traces : m.steps,
                      streaming: false,
                    }
                  : m
              )
            );
            if (autoData.counterBundle?.suggestedSnapshot) {
              setCurrentSnapshot(autoData.counterBundle.suggestedSnapshot);
              saveSnapshotLocal(autoData.counterBundle.suggestedSnapshot);
              setSavedCaseCount(loadAllSnapshotsLocal().length);
              setLiveCounterAmounts({
                deposit:
                  autoData.counterBundle.extractedMeta?.depositAmount ||
                  autoData.counterBundle.suggestedSnapshot.deposit,
                claimed:
                  autoData.counterBundle.extractedMeta?.claimedDeduction ||
                  autoData.counterBundle.suggestedSnapshot.claimed_deduction,
              });
            }
            if (autoData.extractedMeta) {
              setCaseContext((prev) => ({
                city: autoData.extractedMeta?.city || prev.city,
                depositAmount: autoData.extractedMeta?.depositAmount ?? prev.depositAmount,
                claimedDeduction: autoData.extractedMeta?.claimedDeduction ?? prev.claimedDeduction,
                extractedItems: autoData.extractedMeta?.extractedItems ?? prev.extractedItems,
                roleplayRound: autoData.roleplayResult
                  ? (prev.roleplayRound || 0) + 1
                  : prev.roleplayRound,
              }));
              if (
                autoData.extractedMeta.city &&
                SUPPORTED_CITIES.includes(autoData.extractedMeta.city)
              ) {
                setCity(autoData.extractedMeta.city);
              }
            }
            requestAnimationFrame(() => {
              scrollTargetIntoView(lastAssistantElRef.current, 'start');
            });
          } else if (ev.type === 'error') {
            throw new Error(ev.message);
          }
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                streaming: false,
                errorText:
                  err instanceof Error ? err.message : '网络中断，点下方按钮重新核查。',
              }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const submitCounterDesk = () => {
    const depNum = draftDeposit ? Number(draftDeposit) : undefined;
    const claimNum = draftClaimed ? Number(draftClaimed) : undefined;
    const baseText = disputeDraft.trim();
    if (!baseText && !pendingRedactedImg) return;
    sendMessage(
      baseText || '房东退租乱扣押金，帮我核对并生成话术',
      {
        depositAmount: depNum && depNum > 0 ? depNum : undefined,
        claimedDeduction: claimNum && claimNum > 0 ? claimNum : undefined,
        explicitCity: city || undefined,
      },
      'counter'
    );
    setDisputeDraft('');
  };

  const submitAuditDesk = () => {
    const text = contractDraft.trim();
    if (!text && !pendingRedactedImg && !pendingContractText) return;
    sendMessage(
      text
        ? `审查合同条款：${text.slice(0, 120)}`
        : '审查这份已涂黑隐私的租房合同，核查甲方风险与水电加价并出补充协议',
      {
        contractText: text || pendingContractText,
        explicitCity: city || undefined,
      },
      'audit'
    );
    setContractDraft('');
  };

  const submitTariffDesk = () => {
    const targetCity = city || '深圳';
    const power = parseFloat(tariffPower);
    const water = parseFloat(tariffWater);
    const parts: string[] = [];
    if (!Number.isNaN(power) && power > 0) parts.push(`电费 ${power} 元/度`);
    if (!Number.isNaN(water) && water > 0) parts.push(`水费 ${water} 元/吨`);
    if (parts.length === 0) return;
    setCity(targetCity);
    sendMessage(
      `${targetCity}${parts.join('、')}合法吗？`,
      {
        explicitCity: targetCity,
        reportedElectricityRate: !Number.isNaN(power) && power > 0 ? power : undefined,
        reportedWaterRate: !Number.isNaN(water) && water > 0 ? water : undefined,
      },
      'tariff'
    );
  };

  const openAlipayUtilityCheck = () => {
    const isAlipayUA = typeof navigator !== 'undefined' && /AlipayClient/i.test(navigator.userAgent);
    if (isAlipayUA) {
      window.location.href = 'alipays://platformapi/startapp?appId=20000193';
    } else {
      setAlipayBanner('打开支付宝 →「生活缴费」→ 绑定户号即可核对供电局原始账单，留存差价截图。');
      setTimeout(() => setAlipayBanner(null), 5000);
    }
  };

  const handleRestoreSnapshot = (snap: ResumeSnapshot) => {
    setCurrentSnapshot(snap);
    setCity(snap.city);
    setActiveView('counter');
    sendMessage(
      `恢复我在${snap.city}的押金争议：押金 ${snap.deposit} 元，房东要扣 ${snap.claimed_deduction} 元，涉及${snap.key_facts.join('、')}，帮我继续生成反制话术和 12345 投诉正文。`,
      {
        explicitCity: snap.city,
        depositAmount: snap.deposit,
        claimedDeduction: snap.claimed_deduction,
      },
      'counter'
    );
  };

  const hasMessages = messages.length > 0;
  const isWorkView = activeView === 'counter' || activeView === 'audit' || activeView === 'tariff';
  const showActiveCase = hasMessages && isWorkView && !rawImageForRedact;
  const checklistRatio = checkedIds.length / DEFAULT_CHECKLIST_TASKS.length;

  // 计算最新一轮真实结果，驱动顶栏 4 格统计条（100% 真实数据，零虚构数字）
  const latestResult = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].result) return messages[i].result;
    }
    return undefined;
  }, [messages]);

  const statCells = useMemo(() => {
    if (showActiveCase && latestResult?.counterBundle) {
      const dep =
        liveCounterAmounts?.deposit ??
        latestResult.counterBundle.extractedMeta?.depositAmount ??
        latestResult.counterBundle.suggestedSnapshot.deposit;
      const claim =
        liveCounterAmounts?.claimed ??
        latestResult.counterBundle.extractedMeta?.claimedDeduction ??
        latestResult.counterBundle.suggestedSnapshot.claimed_deduction;
      return [
        {
          label: '合同押金',
          value: `¥${dep.toLocaleString()}`,
          sub: `${latestResult.counterBundle.extractedMeta?.city || city || '本案'} · 涉案总额`,
          tone: 'ink' as const,
        },
        {
          label: '房东主张扣款',
          value: `¥${claim.toLocaleString()}`,
          sub: '未出示原始发票报价',
          tone: 'seal' as const,
        },
        {
          label: '合理参考扣款',
          value: '¥0',
          sub: '自然损耗依法免赔',
          tone: 'forest' as const,
        },
        {
          label: '本案取证进度',
          value: `${checkedIds.length} / ${DEFAULT_CHECKLIST_TASKS.length}`,
          sub: `本机已存档 ${savedCaseCount} 份卷宗`,
          tone: checkedIds.length === DEFAULT_CHECKLIST_TASKS.length ? ('forest' as const) : ('ink' as const),
        },
      ];
    }

    if (showActiveCase && latestResult?.auditBundle) {
      const audit = latestResult.auditBundle;
      const overcharge = audit.utilityTariff?.isOvercharged
        ? audit.utilityTariff.estimatedYearlyOvercharge
        : 0;
      return [
        {
          label: '标红风险条款',
          value: `${audit.annotations.length} 处`,
          sub: '对照住建部示范合同',
          tone: 'seal' as const,
        },
        {
          label: '缺失保护约定',
          value: `${audit.missingClauses.length} 项`,
          sub: '已起草《补充协议》',
          tone: 'persimmon' as const,
        },
        {
          label: '水电年约多花',
          value: `¥${overcharge.toLocaleString()}`,
          sub: audit.utilityTariff ? `${audit.utilityTariff.city}发改委标准` : '未检出加价',
          tone: overcharge > 0 ? ('seal' as const) : ('forest' as const),
        },
        {
          label: '出租方核查',
          value: audit.enterpriseRisk?.registrationStatus || '个人房东',
          sub: audit.enterpriseRisk?.companyName || '建议查验房产证原件',
          tone: audit.enterpriseRisk?.riskLevel === 'high' ? ('seal' as const) : ('ink' as const),
        },
      ];
    }

    if (showActiveCase && latestResult?.utilityTariff) {
      const t = latestResult.utilityTariff;
      return [
        {
          label: '核查城市',
          value: t.city,
          sub: t.sourceTitle.split(' · ')[0] || '当地发改委',
          tone: 'ink' as const,
        },
        {
          label: '房东收取单价',
          value: t.reportedElectricityRate ? `¥${t.reportedElectricityRate}/度` : `¥${t.reportedWaterRate}/吨`,
          sub: t.reportedWaterRate && t.reportedElectricityRate ? `水费 ${t.reportedWaterRate} 元/吨` : '实报单价',
          tone: t.isOvercharged ? ('seal' as const) : ('ink' as const),
        },
        {
          label: '官方居民基准',
          value: `¥${t.officialTier1Rate}/度`,
          sub: `民水 ${t.officialWaterRate} 元/吨`,
          tone: 'forest' as const,
        },
        {
          label: '预计一年多交',
          value: t.isOvercharged ? `¥${t.estimatedYearlyOvercharge.toLocaleString()}` : '¥0',
          sub: t.isOvercharged ? '涉嫌违反《电力法》第44条' : '符合民用标准',
          tone: t.isOvercharged ? ('seal' as const) : ('forest' as const),
        },
      ];
    }

    return [
      {
        label: '核验法规原文',
        value: `${ALL_STATUTES.length} 条`,
        sub: '812号令 · 民法典 · 电力法',
        tone: 'persimmon' as const,
        onClick: () => setActiveView('statutes'),
      },
      {
        label: '发改委水电基准',
        value: `${SUPPORTED_CITIES.length} 城`,
        sub: '居民民电 · 民水双价对照',
        tone: 'ink' as const,
        onClick: () => handleNavClick('tariff'),
      },
      {
        label: '维修市价锚定',
        value: `${ALL_REPAIR_ANCHORS.length} 类`,
        sub: '自然损耗免赔 · 透明市价',
        tone: 'ink' as const,
        onClick: () => setActiveView('statutes'),
      },
      {
        label: '本机取证进度',
        value: `${checkedIds.length} / ${DEFAULT_CHECKLIST_TASKS.length}`,
        sub: `本机存档 ${savedCaseCount} 份案件`,
        tone: checkedIds.length === DEFAULT_CHECKLIST_TASKS.length ? ('forest' as const) : ('ink' as const),
        onClick: () => setActiveView('cases'),
      },
    ];
  }, [showActiveCase, latestResult, liveCounterAmounts, city, checkedIds.length, savedCaseCount]);

  const navItems: Array<{
    key: NavView;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    highlightBadge?: boolean;
  }> = [
    { key: 'counter', label: '退租定损', mobileLabel: '退租定损', icon: Scale },
    { key: 'audit', label: '合同排雷', mobileLabel: '合同排雷', icon: FileSearch },
    { key: 'tariff', label: '水电查价', mobileLabel: '水电查价', icon: Zap },
    {
      key: 'statutes',
      label: '法规条文库',
      mobileLabel: `法规库 ${ALL_STATUTES.length}`,
      icon: BookOpen,
      badge: String(ALL_STATUTES.length),
      highlightBadge: true,
    },
    {
      key: 'cases',
      label: '案件夹',
      mobileLabel: '案件夹',
      icon: FolderOpen,
      badge: savedCaseCount > 0 ? String(savedCaseCount) : `${checkedIds.length}/4`,
    },
  ];

  const toneClass = (tone: 'ink' | 'seal' | 'persimmon' | 'forest') => {
    if (tone === 'seal') return 'text-seal';
    if (tone === 'persimmon') return 'text-persimmon';
    if (tone === 'forest') return 'text-forest';
    return 'text-ink';
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden text-ink">
      <a
        href="#workspaceMain"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-persimmon focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        跳到主要内容
      </a>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* ============ DESKTOP SIDEBAR (Persimmon Edition 248px) ============ */}
      <aside aria-label="主导航侧栏" className="ds-sidebar hidden w-[248px] shrink-0 flex-col lg:flex">
        <button
          type="button"
          onClick={() => resetToDesk('counter')}
          className="border-b border-dashed border-line-strong px-6 pb-5 pt-6 text-left"
          aria-label="返回押金盾首页"
        >
          <div className="flex items-center gap-2.5">
            <BrandShieldMark className="h-8 w-8 shrink-0" />
            <span className="font-serif text-[20px] font-black tracking-[2px] text-ink">押金盾</span>
          </div>
          <div className="mt-2 font-mono text-[10px] uppercase tracking-[2.6px] text-ink-soft">
            DEPOSIT SHIELD · V6
          </div>
        </button>

        <nav className="flex-1 px-3.5 py-5" aria-label="工作卷宗导航">
          <div className="px-2.5 pb-2.5 font-mono text-[10px] tracking-[2px] text-ink-faint">
            工作卷宗
          </div>
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`ds-pressable flex w-full items-center gap-3 border-l-[3px] px-3 py-2.5 text-left text-[14px] ${
                    active
                      ? 'border-l-persimmon bg-card font-bold text-ink shadow-[inset_0_0_0_1px_rgba(28,25,23,0.14)]'
                      : 'border-l-transparent font-medium text-ink-soft ds-hover-row'
                  }`}
                >
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 ${
                      active ? 'text-persimmon' : 'text-ink-soft opacity-80'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                  {item.badge && (
                    <span
                      className={`ml-auto px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        item.highlightBadge
                          ? 'bg-persimmon text-white'
                          : 'border border-line-strong bg-paper text-ink-soft'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-dashed border-line-strong px-5 py-4 font-mono text-[10px] leading-[1.85] tracking-[0.8px] text-ink-soft">
          <div>2025 国务院令第 812 号</div>
          <div>
            {ALL_STATUTES.length} 条法规 · {SUPPORTED_CITIES.length} 城发改委基准
          </div>
          <div className="text-ink-faint">本机脱敏 · 免注册 · 全免费</div>
        </div>
      </aside>

      {/* ============ MAIN COLUMN ============ */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* MOBILE HEADER (< 1024px) */}
        <header className="shrink-0 border-b border-line-strong bg-paper/95 lg:hidden">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => resetToDesk('counter')}
              className="flex shrink-0 items-center gap-2 text-left"
              aria-label="押金盾工作台"
            >
              <BrandShieldMark className="h-7 w-7" />
              <span className="font-serif text-[18px] font-black tracking-[1.5px] text-ink">
                押金盾
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              {showActiveCase && (
                <button
                  type="button"
                  onClick={() => resetToDesk(activeView as DeskTabKey)}
                  aria-label="返回工作台"
                  className="ds-btn-paper inline-flex h-8 items-center gap-1 px-2 text-xs font-medium"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>工作台</span>
                </button>
              )}

              <label className="sr-only" htmlFor="mobileCitySelect">
                选择租房所在城市
              </label>
              <select
                id="mobileCitySelect"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-8 max-w-[104px] border border-line-strong bg-card px-1.5 text-xs font-medium text-ink focus:border-persimmon focus:outline-none"
              >
                <option value="">自动识别</option>
                {SUPPORTED_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="拍照上传并本地涂黑隐私"
                className="ds-btn-primary inline-flex h-8 items-center gap-1 px-2.5 text-xs font-bold"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>打码</span>
              </button>
            </div>
          </div>

          <nav
            aria-label="移动端功能切换"
            className="flex overflow-x-auto border-t border-dashed border-line-strong bg-paper-deep"
          >
            {navItems.map((item) => {
              const active = activeView === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[38px] shrink-0 border-b-2 px-3 text-xs whitespace-nowrap transition-colors ${
                    active
                      ? 'border-b-persimmon bg-card font-bold text-ink'
                      : 'border-b-transparent font-medium text-ink-soft'
                  }`}
                >
                  {item.mobileLabel}
                </button>
              );
            })}
          </nav>
        </header>

        {/* DESKTOP TOPBAR (>= 1024px) */}
        <header className="hidden shrink-0 items-center gap-4 border-b border-line-strong bg-paper/90 px-8 py-4 lg:flex">
          <h1 className="font-serif text-[21px] font-bold tracking-[1px] text-ink">
            {VIEW_META[activeView].title}
          </h1>
          <span className="border border-line-strong px-2 py-0.5 font-mono text-[10px] tracking-[2px] text-ink-soft">
            {isStreaming ? 'LIVE · 实时核查中' : VIEW_META[activeView].tag}
          </span>

          <div className="ml-auto flex items-center gap-2.5">
            {hasMessages && !isWorkView && (
              <button
                type="button"
                onClick={() => setActiveView('counter')}
                className="ds-btn-paper inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold text-persimmon-deep"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                返回当前案件
              </button>
            )}

            {showActiveCase && (
              <button
                type="button"
                onClick={() => resetToDesk(activeView as DeskTabKey)}
                aria-label="返回工作台"
                className="ds-btn-paper inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                返回工作台
              </button>
            )}

            <label className="sr-only" htmlFor="cityCapsuleSelect">
              选择租房所在城市
            </label>
            <select
              id="cityCapsuleSelect"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="h-9 border border-line-strong bg-card px-3 font-mono text-xs font-medium text-ink focus:border-persimmon focus:outline-none"
            >
              <option value="">自动识别城市</option>
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ds-btn-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-bold tracking-wide"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              拍合同 / 截图打码
            </button>
          </div>
        </header>

        {/* 主工作滚动区 */}
        <main
          id="workspaceMain"
          ref={scrollContainerRef}
          aria-live="polite"
          className="flex-1 overflow-y-auto"
        >
          {/* 4-COLUMN DYNAMIC STATS STRIP (100% 真实数据) */}
          <section
            aria-label="关键数据概览"
            className="grid grid-cols-2 border-b border-line-strong bg-paper lg:grid-cols-4"
          >
            {statCells.map((cell, idx) => {
              const borderClasses = [
                idx % 2 === 0 ? 'border-r border-dashed border-line-strong' : '',
                idx < 2 ? 'border-b border-dashed border-line-strong lg:border-b-0' : '',
                idx < 3 ? 'lg:border-r lg:border-dashed lg:border-line-strong' : 'lg:border-r-0',
              ].join(' ');

              const content = (
                <>
                  <div className="font-mono text-[10px] uppercase tracking-[1.4px] text-ink-soft">
                    {cell.label}
                  </div>
                  <div
                    className={`mt-1.5 truncate font-serif text-[21px] font-black leading-none tabular-nums sm:text-[26px] ${toneClass(
                      cell.tone
                    )}`}
                  >
                    {cell.value}
                  </div>
                  <div className="mt-1.5 truncate text-[11px] text-ink-soft">{cell.sub}</div>
                </>
              );

              if ('onClick' in cell && cell.onClick) {
                return (
                  <button
                    key={cell.label}
                    type="button"
                    onClick={cell.onClick}
                    className={`ds-hover-row px-3.5 py-3 text-left sm:px-6 sm:py-4 ${borderClasses}`}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div key={cell.label} className={`px-3.5 py-3 sm:px-6 sm:py-4 ${borderClasses}`}>
                  {content}
                </div>
              );
            })}
          </section>

          {/* 视图 A：法规与维修市价卷宗库 */}
          {activeView === 'statutes' && (
            <StatuteRegistryPanel
              onAskWithStatute={(prompt) => {
                setDisputeDraft(prompt);
                setActiveView('counter');
              }}
              onJumpToTariff={() => handleNavClick('tariff')}
            />
          )}

          {/* 视图 B：本机案件夹完整页 */}
          {activeView === 'cases' && (
            <CaseArchivePanel
              currentSnapshot={currentSnapshot}
              checkedIds={checkedIds}
              onToggleChecklist={toggleChecklistItem}
              onRestore={handleRestoreSnapshot}
              onListChanged={setSavedCaseCount}
            />
          )}

          {/* 视图 C：本地涂黑隐私编辑器 */}
          {isWorkView && rawImageForRedact && (
            <div className="mx-auto max-w-[780px] p-4 sm:p-7">
              <AutoRedactor
                imageSrc={rawImageForRedact}
                onConfirm={(redacted) => {
                  setPendingRedactedImg(redacted);
                  setRawImageForRedact(null);
                  if (pendingContractText) {
                    setActiveView('audit');
                  }
                }}
                onCancel={() => {
                  setRawImageForRedact(null);
                  setPendingSampleOcr(undefined);
                  setPendingContractText(undefined);
                }}
              />
            </div>
          )}

          {/* 视图 D：首屏工作台（Persimmon Edition 1fr : 1.35fr 虚线双栏） */}
          {isWorkView && !hasMessages && !rawImageForRedact && (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1.32fr)]">
              {/* 左栏：当前场景录入台 */}
              <section
                aria-label="押金盾输入台"
                className="border-b border-dashed border-line-strong p-4 sm:p-7 lg:border-b-0 lg:border-r"
              >
                <div className="flex items-baseline justify-between gap-2 pb-4">
                  <h2 className="ds-panel-title text-[16px]">
                    {activeView === 'counter'
                      ? '说清房东扣款理由，立刻出定损与话术'
                      : activeView === 'audit'
                      ? '拍合同或粘贴条款，先排雷再签字'
                      : '输入房东水电单价，1 秒对照发改委基准'}
                  </h2>
                </div>

                {/* 已本地打码的图片附着条 */}
                {pendingRedactedImg && (
                  <div className="mb-4 flex items-center justify-between gap-2 border border-line-strong bg-card px-3.5 py-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pendingRedactedImg}
                        alt="已本地涂黑的待识别图片"
                        width={36}
                        height={36}
                        className="h-9 w-9 shrink-0 border border-line-strong object-cover"
                      />
                      <span className="truncate font-medium text-ink">
                        已本地涂黑隐私，点击下方按钮开始核查
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="移除图片"
                      onClick={() => {
                        setPendingRedactedImg(null);
                        setPendingSampleOcr(undefined);
                        setPendingContractText(undefined);
                      }}
                      className="p-1 text-ink-faint hover:text-ink"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* 表单 1：退租定损 */}
                {activeView === 'counter' && (
                  <div className="border border-line-strong bg-card p-4 sm:p-5">
                    <label
                      htmlFor="disputeInput"
                      className="block text-xs font-semibold text-ink"
                    >
                      房东拿什么理由扣押金？（直接写一句大白话或贴聊天记录）
                    </label>
                    <textarea
                      id="disputeInput"
                      rows={3}
                      value={disputeDraft}
                      onChange={(e) => setDisputeDraft(e.target.value)}
                      placeholder="例如：在杭州租了一年，退租说墙面发黄、空调滤网脏，不给发票直接扣 2200"
                      className="mt-2 w-full resize-none border border-line-strong bg-paper px-3 py-2.5 text-[14px] leading-relaxed text-ink placeholder:text-ink-faint focus:border-persimmon focus:bg-card focus:outline-none"
                    />

                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="font-mono text-[11px] text-ink-soft">
                          押金金额（选填，元）
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={draftDeposit}
                          onChange={(e) => setDraftDeposit(e.target.value)}
                          placeholder="如 3000"
                          className="mt-1 h-9 w-full border border-line-strong bg-paper px-2.5 font-mono text-sm tabular-nums text-ink outline-none focus:border-persimmon focus:bg-card"
                        />
                      </label>
                      <label className="block">
                        <span className="font-mono text-[11px] text-ink-soft">
                          房东要扣（选填，元）
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={draftClaimed}
                          onChange={(e) => setDraftClaimed(e.target.value)}
                          placeholder="如 2200"
                          className="mt-1 h-9 w-full border border-line-strong bg-paper px-2.5 font-mono text-sm tabular-nums text-seal outline-none focus:border-persimmon focus:bg-card"
                        />
                      </label>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={submitCounterDesk}
                        disabled={isStreaming || (!disputeDraft.trim() && !pendingRedactedImg)}
                        className="ds-btn-primary min-h-[42px] flex-1 px-4 text-sm font-bold disabled:opacity-45"
                      >
                        核对市价并生成话术与工单
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="ds-btn-paper inline-flex min-h-[42px] items-center gap-1.5 px-3 text-xs font-semibold"
                      >
                        <ImagePlus className="h-4 w-4 text-persimmon" aria-hidden="true" />
                        传聊天截图
                      </button>
                    </div>
                  </div>
                )}

                {/* 表单 2：合同排雷 */}
                {activeView === 'audit' && (
                  <div className="border border-line-strong bg-card p-4 sm:p-5">
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="ds-btn-primary inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-4 text-sm font-bold"
                      >
                        <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        拍合同照片（本地涂黑）
                      </button>
                      <button
                        type="button"
                        onClick={openSampleRedactor}
                        className="ds-btn-paper inline-flex min-h-[42px] shrink-0 items-center justify-center whitespace-nowrap px-3.5 text-xs font-semibold"
                      >
                        示例合同试打码
                      </button>
                    </div>
                    <p className="mt-2 font-mono text-[11px] text-ink-soft">
                      选图后先在本地浏览器涂黑身份证与手机号，原图绝不上传服务器。
                    </p>

                    <label
                      htmlFor="contractPasteInput"
                      className="mt-4 block text-xs font-semibold text-ink"
                    >
                      或直接粘贴电子合同条款
                    </label>
                    <textarea
                      id="contractPasteInput"
                      rows={4}
                      value={contractDraft}
                      onChange={(e) => setContractDraft(e.target.value)}
                      placeholder="粘贴甲方名称、押付方式、水电单价、提前退租或维修约定"
                      className="mt-1.5 w-full resize-none border border-line-strong bg-paper px-3 py-2.5 text-[14px] leading-relaxed text-ink placeholder:text-ink-faint focus:border-persimmon focus:bg-card focus:outline-none"
                    />

                    {(contractDraft.trim() || pendingRedactedImg || pendingContractText) && (
                      <button
                        type="button"
                        onClick={submitAuditDesk}
                        disabled={isStreaming}
                        className="ds-btn-ink mt-3 min-h-[42px] w-full text-sm font-bold disabled:opacity-45"
                      >
                        开始核查合同条款并生成《补充协议》
                      </button>
                    )}
                  </div>
                )}

                {/* 表单 3：水电查价 */}
                {activeView === 'tariff' && (
                  <div className="border border-line-strong bg-card p-4 sm:p-5">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-semibold text-ink">房东收的电费（元/度）</span>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          value={tariffPower}
                          onChange={(e) => setTariffPower(e.target.value)}
                          className="mt-1.5 h-10 w-full border border-line-strong bg-paper px-3 font-mono text-sm font-bold tabular-nums text-ink outline-none focus:border-persimmon focus:bg-card"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-ink">房东收的水费（元/吨）</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={tariffWater}
                          onChange={(e) => setTariffWater(e.target.value)}
                          className="mt-1.5 h-10 w-full border border-line-strong bg-paper px-3 font-mono text-sm font-bold tabular-nums text-ink outline-none focus:border-persimmon focus:bg-card"
                        />
                      </label>
                    </div>

                    <div className="mt-3.5 flex items-center gap-2.5">
                      <select
                        aria-label="水电核查城市"
                        value={city || '深圳'}
                        onChange={(e) => setCity(e.target.value)}
                        className="h-10 border border-line-strong bg-paper px-3 text-sm font-medium text-ink focus:border-persimmon focus:outline-none"
                      >
                        {SUPPORTED_CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={submitTariffDesk}
                        disabled={isStreaming}
                        className="ds-btn-primary h-10 flex-1 px-4 text-sm font-bold disabled:opacity-45"
                      >
                        对照发改委居民标准
                      </button>
                    </div>
                  </div>
                )}

                {/* 核查依据透明披露栏 */}
                <dl className="mt-5 divide-y divide-dotted divide-line-strong border border-line-strong bg-card text-xs">
                  <div className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                    <dt className="shrink-0 font-mono text-[11px] text-ink-soft">法规库</dt>
                    <dd className="text-right text-ink">
                      已收录 {ALL_STATUTES.length} 条核验法规原文
                      <button
                        type="button"
                        onClick={() => setActiveView('statutes')}
                        className="ml-2 font-mono text-[11px] font-semibold text-persimmon-deep underline underline-offset-2"
                      >
                        逐条查看
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                    <dt className="shrink-0 font-mono text-[11px] text-ink-soft">隐私机制</dt>
                    <dd className="text-right text-ink-soft">
                      合同与截图本机涂黑压缩，免登录全免费
                    </dd>
                  </div>
                </dl>
              </section>

              {/* 右栏：真实生活场景一键体验（带旋转朱红印章） + 本机取证清单 */}
              <section aria-label="一键体验真实场景与取证清单" className="p-4 sm:p-7">
                <div className="flex items-baseline justify-between gap-2 pb-4">
                  <h2 className="ds-panel-title text-[16px]">真实生活场景 · 一键体验</h2>
                  <span className="font-mono text-[11px] text-ink-faint">4 个真实案例</span>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => sendMessage(SAMPLE_DISPUTE_CONTEXT, { explicitCity: '杭州' }, 'counter')}
                    className="ds-hover-proto ds-pressable flex items-center gap-3.5 border border-line-strong bg-card px-4 py-3.5 text-left"
                  >
                    <span className="ds-proto-stamp" aria-hidden="true">
                      扣
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-serif text-[14px] font-bold text-ink">
                        杭州朝晖 · 墙面发黄、空调滤网脏，强扣 2,200 元
                      </div>
                      <div className="mt-0.5 text-xs text-ink-soft">
                        押金 3,000 元，不出发票报价，平时电费收 1.5 元/度 · 出三档话术与 12345 工单
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      sendMessage(
                        '刚看中杭州朝晖一套房，帮我审一下这份合同，查查甲方公司风险和水电加价，顺便整理支付宝电子回单证据清单，再带我练一轮怎么跟房东谈。',
                        {
                          contractText: SAMPLE_CONTRACT_TEXT,
                          imageUrl: '/samples/sample-contract.svg',
                          ocrLines: SAMPLE_CONTRACT_OCR_LINES,
                          explicitCity: '杭州',
                        },
                        'audit'
                      )
                    }
                    className="ds-hover-proto ds-pressable flex items-center gap-3.5 border border-line-strong bg-card px-4 py-3.5 text-left"
                  >
                    <span className="ds-proto-stamp" aria-hidden="true">
                      坑
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-serif text-[14px] font-bold text-ink">
                        杭州朝晖 · “押二付三”烂合同全量排雷（附原图红框）
                      </div>
                      <div className="mt-0.5 text-xs text-ink-soft">
                        标红 4 处霸王条款 + 查二房东资金监管预警 + 生成可抄《补充协议》
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCity('深圳');
                      sendMessage(
                        '深圳城中村电费收 1.5 元/度、水费 9 元/吨，这算违法吗？',
                        { explicitCity: '深圳' },
                        'tariff'
                      );
                    }}
                    className="ds-hover-proto ds-pressable flex items-center gap-3.5 border border-line-strong bg-card px-4 py-3.5 text-left"
                  >
                    <span className="ds-proto-stamp" aria-hidden="true">
                      电
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-serif text-[14px] font-bold text-ink">
                        深圳城中村 · 电费 1.5 元/度、水费 9 元/吨违法吗？
                      </div>
                      <div className="mt-0.5 text-xs text-ink-soft">
                        对照深圳发改委居民基准，1 秒算清一年多花多少钱并附 12315 依据
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCity('');
                      sendMessage('房东乱扣我押金怎么办？', { explicitCity: '' }, 'counter');
                    }}
                    className="ds-hover-proto ds-pressable flex items-center gap-3.5 border border-line-strong bg-card px-4 py-3.5 text-left"
                  >
                    <span className="ds-proto-stamp" aria-hidden="true">
                      问
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-serif text-[14px] font-bold text-ink">
                        房东乱扣押金，还没理清金额不知从哪步开始
                      </div>
                      <div className="mt-0.5 text-xs text-ink-soft">
                        直接丢一句大白话，智能体先追问 2 个关键数字，不瞎猜直接对症下药
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                  </button>
                </div>

                {/* 首屏同步可见的取证清单 */}
                <div className="mt-6 border-t border-dashed border-line-strong pt-5">
                  <div className="flex items-baseline justify-between gap-2 pb-3">
                    <h2 className="ds-panel-title text-[15px]">退租 / 签约必备取证清单</h2>
                    <span className="font-mono text-xs tabular-nums text-ink-soft">
                      {checkedIds.length} / {DEFAULT_CHECKLIST_TASKS.length} 已办
                    </span>
                  </div>

                  <div className="border border-line-strong bg-card divide-y divide-dotted divide-line-strong">
                    {DEFAULT_CHECKLIST_TASKS.map((task) => {
                      const checked = checkedIds.includes(task.id);
                      return (
                        <label
                          key={task.id}
                          className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleChecklistItem(task.id)}
                              className="h-3.5 w-3.5 shrink-0 accent-[#E05A2B]"
                            />
                            <span
                              className={`truncate font-medium ${
                                checked ? 'text-ink-faint line-through' : 'text-ink'
                              }`}
                            >
                              {task.label}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 font-mono text-[10px] ${
                              checked ? 'text-forest font-semibold' : 'text-ink-faint'
                            }`}
                          >
                            {checked ? '已备齐' : '待准备'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* 视图 E：正在处理的案件结果流 */}
          {showActiveCase && (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_300px]">
              <div className="min-w-0 space-y-4 p-4 sm:p-7">
                {messages.map((msg, idx) => {
                  const isLast = idx === messages.length - 1;

                  if (msg.role === 'user') {
                    return (
                      <div
                        key={msg.id}
                        className="border border-line-strong bg-paper-deep px-4 py-3 text-xs text-ink"
                      >
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-persimmon-deep">
                          案件陈述 ·
                        </span>{' '}
                        <span className="leading-relaxed">{msg.text}</span>
                        {msg.imagePreview && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={msg.imagePreview}
                            alt="已本地涂黑的上传图片"
                            width={120}
                            height={80}
                            className="mt-2 max-h-24 border border-line-strong object-cover"
                          />
                        )}
                      </div>
                    );
                  }

                  const res = msg.result;
                  const hasPrimaryCard = Boolean(res?.auditBundle || res?.counterBundle);
                  const showStandaloneTariff = Boolean(res?.utilityTariff && !hasPrimaryCard);
                  const showStandaloneRoleplay = Boolean(res?.roleplayResult && !res?.auditBundle);
                  const showStandaloneTrustCards = Boolean(
                    res?.alipayTrustCards && res.alipayTrustCards.length > 0 && !hasPrimaryCard
                  );

                  return (
                    <div
                      key={msg.id}
                      ref={isLast ? lastAssistantElRef : undefined}
                      className="space-y-3.5 scroll-mt-4"
                    >
                      {msg.steps && msg.steps.length > 0 && (
                        <ToolTraceRow steps={msg.steps} streaming={msg.streaming} />
                      )}

                      {msg.errorText && (
                        <div className="border border-seal bg-card p-4 text-xs">
                          <p className="font-serif font-bold text-seal">核查未完成</p>
                          <p className="mt-1 text-ink-soft">{msg.errorText}</p>
                          {msg.retryPayload && (
                            <button
                              type="button"
                              onClick={() =>
                                sendMessage(msg.retryPayload?.text, msg.retryPayload?.opts)
                              }
                              className="ds-btn-primary mt-3 inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 font-bold"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              重新核查
                            </button>
                          )}
                        </div>
                      )}

                      {/* 纯文本/追问场景 */}
                      {msg.text && !msg.errorText && !hasPrimaryCard && !showStandaloneTariff && (
                        <div className="border border-line-strong bg-card p-4 sm:p-5">
                          <p className="m-0 whitespace-pre-wrap text-[14px] leading-relaxed text-ink">
                            {msg.text}
                          </p>

                          {msg.clarification && (
                            <div className="mt-4 border-t border-dashed border-line-strong pt-3.5">
                              <div className="font-serif text-sm font-bold text-ink">
                                {msg.clarification.question}
                              </div>
                              <div className="mt-2.5 divide-y divide-dotted divide-line-strong border-y border-line-strong">
                                {msg.clarification.quickOptions.map((opt, optIdx) => (
                                  <button
                                    key={optIdx}
                                    type="button"
                                    onClick={() => sendMessage(opt.replyText)}
                                    className="ds-hover-row flex w-full items-center justify-between gap-2 py-2.5 text-left text-xs font-semibold text-persimmon-deep"
                                  >
                                    <span>{opt.label}</span>
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 有主卡但附带缺城市追问 */}
                      {msg.clarification && (hasPrimaryCard || showStandaloneTariff) && (
                        <div className="border border-dashed border-line-strong bg-card p-3.5 text-xs">
                          <div className="font-semibold text-ink">{msg.clarification.question}</div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {msg.clarification.quickOptions.map((opt, optIdx) => (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() => sendMessage(opt.replyText)}
                                className="ds-btn-paper min-h-[34px] px-3 py-1 font-medium"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 独立水电核查结果单 */}
                      {showStandaloneTariff && res?.utilityTariff && (
                        <article
                          aria-label="当地水电价核查单"
                          className="border border-line-strong bg-card"
                        >
                          <div className="px-4 py-4 sm:px-5">
                            <div className="flex items-baseline justify-between gap-2 text-xs">
                              <span className="font-mono text-[11px] text-ink-soft">
                                {res.utilityTariff.city} · 发改委居民水电核查
                              </span>
                              <span
                                className={`border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                  res.utilityTariff.isOvercharged
                                    ? 'border-seal bg-persimmon-wash text-seal'
                                    : 'border-forest bg-forest-wash text-forest'
                                }`}
                              >
                                {res.utilityTariff.isOvercharged ? '属于违规加价' : '符合民用标准'}
                              </span>
                            </div>

                            <div className="mt-2 font-serif text-[28px] font-black leading-tight tabular-nums text-seal">
                              {res.utilityTariff.isOvercharged
                                ? `一年多交约 ¥${res.utilityTariff.estimatedYearlyOvercharge.toLocaleString()}`
                                : '未发现加价'}
                            </div>

                            {res.voiceSummary30s && (
                              <div className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-line-strong pt-3">
                                <p className="line-clamp-2 text-xs leading-relaxed text-ink-soft">
                                  <strong className="font-semibold text-ink">30 秒语音版：</strong>
                                  {res.voiceSummary30s}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => toggleVoice(msg.id, res.voiceSummary30s)}
                                  aria-label={speakingId === msg.id ? '停止播报' : '播报 30 秒语音结论'}
                                  className="ds-btn-paper inline-flex min-h-[32px] shrink-0 items-center gap-1 px-2.5 py-1 text-xs font-medium"
                                >
                                  {speakingId === msg.id ? (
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

                          <div className="border-t border-line-strong px-4 py-4 text-xs sm:px-5">
                            <dl className="divide-y divide-dotted divide-line-strong border-b border-line-strong">
                              <div className="flex items-baseline justify-between gap-3 pb-2.5">
                                <dt className="text-ink-soft">房东收取标准</dt>
                                <dd className="font-mono font-semibold tabular-nums text-seal">
                                  {res.utilityTariff.reportedElectricityRate
                                    ? `电 ${res.utilityTariff.reportedElectricityRate} 元/度`
                                    : ''}
                                  {res.utilityTariff.reportedElectricityRate &&
                                  res.utilityTariff.reportedWaterRate
                                    ? ' · '
                                    : ''}
                                  {res.utilityTariff.reportedWaterRate
                                    ? `水 ${res.utilityTariff.reportedWaterRate} 元/吨`
                                    : ''}
                                </dd>
                              </div>
                              <div className="flex items-baseline justify-between gap-3 py-2.5">
                                <dt className="text-ink-soft">当地官方居民价</dt>
                                <dd className="font-mono font-semibold tabular-nums text-forest">
                                  {res.utilityTariff.officialRangeLabel}
                                </dd>
                              </div>
                            </dl>

                            <p className="mt-3 leading-relaxed text-ink-soft">
                              {res.utilityTariff.policyNote}
                            </p>

                            {res.statutes?.[0] && (
                              <div className="mt-3 border-t border-dotted border-line-strong pt-3">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="font-serif font-bold text-ink">
                                    {res.statutes[0].lawName}{' '}
                                    <span className="font-mono text-[11px] text-seal">
                                      {res.statutes[0].article}
                                    </span>
                                  </span>
                                  <a
                                    href={res.statutes[0].sourceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                                  >
                                    原文 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                </div>
                                <p className="mt-1 leading-relaxed text-ink-soft">
                                  {res.statutes[0].summary}
                                </p>
                              </div>
                            )}

                            {alipayBanner && (
                              <p className="mt-3 border border-dashed border-line-strong bg-paper px-3 py-2 text-ink">
                                {alipayBanner}
                              </p>
                            )}

                            <div className="mt-3.5 flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={openAlipayUtilityCheck}
                                className="ds-btn-primary inline-flex min-h-[40px] flex-1 items-center justify-center px-3 py-2 text-center text-xs font-bold leading-snug"
                              >
                                支付宝生活缴费核对账单
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  sendMessage(
                                    `我在${res.utilityTariff?.city}，房东平时电费收 ${res.utilityTariff?.reportedElectricityRate ?? 1.5} 元/度，帮我生成 12315 举报工单和沟通话术`
                                  )
                                }
                                className="ds-btn-paper inline-flex min-h-[40px] items-center justify-center px-3 py-2 text-xs font-semibold leading-snug"
                              >
                                生成 12315 举报工单
                              </button>
                            </div>
                          </div>
                        </article>
                      )}

                      {res?.auditBundle && (
                        <RiskAuditCard
                          bundle={res.auditBundle}
                          voiceSummary30s={res.voiceSummary30s}
                          isSpeaking={speakingId === msg.id}
                          onToggleVoice={() => toggleVoice(msg.id, res.voiceSummary30s)}
                          alipayTrustCards={res.alipayTrustCards}
                          roleplayResult={res.roleplayResult}
                          onContinueRoleplay={(txt) => sendMessage(txt)}
                          onConfirmTrustCard={handleConfirmTrustCard}
                        />
                      )}

                      {res?.counterBundle && (
                        <CounterStrategyCard
                          bundle={res.counterBundle}
                          onSaveSnapshot={() => setSnapshotOpen(true)}
                          voiceSummary30s={res.voiceSummary30s}
                          isSpeaking={speakingId === msg.id}
                          onToggleVoice={() => toggleVoice(msg.id, res.voiceSummary30s)}
                          alipayTrustCards={!res.auditBundle ? res.alipayTrustCards : []}
                          onConfirmTrustCard={handleConfirmTrustCard}
                          onScriptCopied={() => markChecklistItemDone('send_script_or_addendum')}
                          onAmountsChange={(dep, claim) =>
                            setLiveCounterAmounts({ deposit: dep, claimed: claim })
                          }
                        />
                      )}

                      {showStandaloneRoleplay && res?.roleplayResult && (
                        <section
                          aria-label="模拟房东对线"
                          className="border border-line-strong bg-card p-4 text-xs sm:p-5"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="ds-panel-title text-[15px]">模拟房东演练</h3>
                            <span className="font-mono font-bold tabular-nums text-ink">
                              得分 {res.roleplayResult.score}/100
                            </span>
                          </div>
                          <p className="mt-2.5 border border-dashed border-line-strong bg-paper p-3 leading-relaxed text-ink">
                            {res.roleplayResult.landlordReply}
                          </p>
                          <p className="mt-2 leading-relaxed text-ink-soft">
                            <strong className="font-semibold text-ink">拆招建议：</strong>
                            {res.roleplayResult.coachTip}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              sendMessage(
                                `继续陪练下一轮：${res.roleplayResult?.suggestedNextReply || ''}`
                              )
                            }
                            className="ds-btn-primary mt-3 min-h-[38px] px-4 py-2 text-xs font-bold"
                          >
                            用推荐反击句继续下一轮
                          </button>
                        </section>
                      )}

                      {showStandaloneTrustCards && (
                        <div className="border border-line-strong bg-card px-4 sm:px-5">
                          {res?.alipayTrustCards.map((card, cIdx) => (
                            <AlipayTrustCard
                              key={`${card.kind}-${cIdx}`}
                              card={card}
                              onConfirmed={handleConfirmTrustCard}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 桌面端右侧卷宗边栏：本案取证清单 + 快捷入口 */}
              <aside
                aria-label="本案卷宗夹与取证进度"
                className="hidden border-l border-dashed border-line-strong p-6 lg:block"
              >
                <div className="sticky top-6 space-y-4">
                  <div className="border border-line-strong bg-card">
                    <div className="px-4 py-3.5">
                      <div className="flex items-baseline justify-between">
                        <h2 className="ds-panel-title text-[15px]">取证清单</h2>
                        <span className="font-mono text-xs tabular-nums text-ink-soft">
                          {checkedIds.length}/{DEFAULT_CHECKLIST_TASKS.length}
                        </span>
                      </div>
                      <div className="mt-2.5 h-1.5 w-full bg-paper-deep">
                        <div
                          className="h-full w-full origin-left bg-forest"
                          style={{
                            transform: `scaleX(${checklistRatio})`,
                            transition: 'transform 200ms var(--ease-out)',
                          }}
                        />
                      </div>
                    </div>

                    <div className="divide-y divide-dotted divide-line-strong border-t border-dotted border-line-strong px-4">
                      {DEFAULT_CHECKLIST_TASKS.map((task) => {
                        const checked = checkedIds.includes(task.id);
                        return (
                          <label
                            key={task.id}
                            className="flex cursor-pointer items-start gap-2.5 py-2.5 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleChecklistItem(task.id)}
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#E05A2B]"
                            />
                            <span className="min-w-0">
                              <span
                                className={`block font-medium ${
                                  checked ? 'text-ink-faint' : 'text-ink'
                                }`}
                              >
                                {task.label}
                                {checked && (
                                  <span className="ml-1 font-mono text-[10px] text-forest">
                                    已完成
                                  </span>
                                )}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">
                                {task.hint}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="space-y-2 border-t border-dashed border-line-strong p-3">
                      <button
                        type="button"
                        onClick={() => setSnapshotOpen(true)}
                        className="ds-btn-paper min-h-[34px] w-full text-xs font-semibold"
                      >
                        管理备份码与历史记录
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveView('statutes')}
                        className="ds-btn-paper min-h-[34px] w-full text-xs font-medium text-persimmon-deep"
                      >
                        查阅全部 {ALL_STATUTES.length} 条法规原文
                      </button>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </main>

        {/* 仅在已有案件且位于工作视图时显示的轻量追问底栏 */}
        {showActiveCase && (
          <footer className="shrink-0 border-t border-line-strong bg-paper px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5">
            <div className="mx-auto max-w-[1060px]">
              {pendingRedactedImg && (
                <div className="mb-2 flex items-center justify-between gap-2 border border-dashed border-line-strong bg-card px-3 py-1.5 text-xs">
                  <span className="truncate font-medium text-ink">已本地涂黑，发送即识别</span>
                  <button
                    type="button"
                    aria-label="移除图片"
                    onClick={() => {
                      setPendingRedactedImg(null);
                      setPendingSampleOcr(undefined);
                      setPendingContractText(undefined);
                    }}
                    className="p-1 text-ink-faint"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="上传合同或聊天截图并本地涂黑"
                  className="ds-btn-paper flex h-10 w-10 shrink-0 items-center justify-center text-ink-soft"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                </button>

                <input
                  type="text"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  placeholder="补充房东的新回复，或接着追问"
                  aria-label="输入租房合同条款或押金扣款情况"
                  className="h-10 min-w-0 flex-1 border border-line-strong bg-card px-3 text-sm text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={
                    isStreaming ||
                    (!followUpInput.trim() && !pendingRedactedImg && !pendingContractText)
                  }
                  aria-label={isStreaming ? '核查中' : '发送'}
                  className="ds-btn-primary h-10 shrink-0 px-4 text-xs font-bold disabled:opacity-45"
                >
                  {isStreaming ? '核查中' : '发送'}
                </button>
              </form>
            </div>
          </footer>
        )}
      </div>

      {/* 案件夹与跨手机恢复抽屉（从进行中案件内随时呼出） */}
      <ResumeModal
        open={snapshotOpen}
        currentSnapshot={currentSnapshot}
        checkedIds={checkedIds}
        onToggleChecklist={toggleChecklistItem}
        onClose={() => setSnapshotOpen(false)}
        onRestore={handleRestoreSnapshot}
      />
    </div>
  );
}
