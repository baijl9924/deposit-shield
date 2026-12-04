'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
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
import { LAW_CORPUS_META } from '@/lib/rag/corpusMeta';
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
import { LegalRagCard } from '@/components/a2ui/LegalRagCard';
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

type PageMode = 'home' | 'statutes' | 'cases';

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
          <span className="font-serif">押金盾正在自动查法规与当地标准</span>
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
  const [pageMode, setPageMode] = useState<PageMode>('home');
  const [city, setCity] = useState<string>('');

  // 统一 AI 原生大白话求助框（首屏与追问共用）
  const [promptInput, setPromptInput] = useState('');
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
  const heroInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setCheckedIds(loadCheckedIds());
    setSavedCaseCount(loadAllSnapshotsLocal().length);
  }, []);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [pageMode]);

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
        setPageMode('home');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const openSampleRedactor = () => {
    setPendingSampleOcr(SAMPLE_CONTRACT_OCR_LINES);
    setPendingContractText(SAMPLE_CONTRACT_TEXT);
    setCity('杭州');
    setPageMode('home');
    setRawImageForRedact('/samples/sample-contract.svg');
  };

  const resetToHome = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setMessages([]);
    setCaseContext({});
    setCity('');
    setRawImageForRedact(null);
    setPendingRedactedImg(null);
    setPendingSampleOcr(undefined);
    setPendingContractText(undefined);
    setPromptInput('');
    setFollowUpInput('');
    setPageMode('home');
    userScrolledUpRef.current = false;
  }, []);

  const sendMessage = async (textOverride?: string, opts?: SendOptions) => {
    if (isStreaming) return;
    const queryText = (textOverride ?? followUpInput).trim();
    const imgToSend = opts?.imageUrl ?? pendingRedactedImg ?? undefined;
    const ocrToSend = opts?.ocrLines ?? pendingSampleOcr;
    const contractToSend = opts?.contractText ?? pendingContractText;

    if (!queryText && !imgToSend && !contractToSend) return;

    setPageMode('home');
    if (textOverride === undefined || textOverride === followUpInput) setFollowUpInput('');
    if (textOverride === promptInput) setPromptInput('');
    setPendingRedactedImg(null);
    setPendingSampleOcr(undefined);
    setPendingContractText(undefined);

    userScrolledUpRef.current = false;
    const userMsgId = `u_${Date.now()}`;
    const assistantMsgId = `a_${Date.now() + 1}`;
    const displayUserText = queryText || '帮我审查这份已涂黑隐私的租房合同或聊天截图';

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

  const submitHeroPrompt = () => {
    const q = promptInput.trim();
    if (!q && !pendingRedactedImg && !pendingContractText) return;
    const looksLikeContract =
      Boolean(pendingContractText) ||
      /(甲方|乙方|押[一二三]付[一二三]|合同|补充协议|提前退租|概不负责)/.test(q);
    sendMessage(
      q || '帮我审查这份已涂黑隐私的租房合同，查查霸王条款、二房东风险和水电加价，并生成《补充协议》',
      {
        contractText: looksLikeContract ? pendingContractText || q : undefined,
        explicitCity: city || undefined,
      }
    );
    setPromptInput('');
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
    setPageMode('home');
    sendMessage(
      `恢复我在${snap.city}的押金争议：押金 ${snap.deposit} 元，房东要扣 ${snap.claimed_deduction} 元，涉及${snap.key_facts.join('、')}，帮我继续生成反制话术和 12345 投诉正文。`,
      {
        explicitCity: snap.city,
        depositAmount: snap.deposit,
        claimedDeduction: snap.claimed_deduction,
      }
    );
  };

  const hasMessages = messages.length > 0;
  const showActiveCase = pageMode === 'home' && hasMessages && !rawImageForRedact;
  const showLandingHero = pageMode === 'home' && !hasMessages && !rawImageForRedact;
  const checklistRatio = checkedIds.length / DEFAULT_CHECKLIST_TASKS.length;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden text-ink">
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

      {/* ============ 极简消费级顶栏（无后台侧栏、无多余噪音） ============ */}
      <header className="shrink-0 border-b border-line-strong bg-paper/95">
        <div className="mx-auto flex h-14 max-w-[1000px] items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={resetToHome}
              className="flex shrink-0 items-center gap-2 text-left"
              aria-label="返回押金盾首页"
            >
              <BrandShieldMark className="h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-serif text-[19px] font-black tracking-[1.5px] text-ink">
                    押金盾
                  </span>
                  <span className="hidden text-xs font-medium text-ink-soft sm:inline">
                    租房防坑与退租押金反杀智能体
                  </span>
                </div>
              </div>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {(showActiveCase || pageMode !== 'home') && (
              <button
                type="button"
                onClick={() => (pageMode !== 'home' ? setPageMode('home') : resetToHome())}
                aria-label={pageMode !== 'home' ? '返回主页面' : '返回首页新起一案'}
                className="ds-btn-paper inline-flex h-8 items-center gap-1 px-2.5 text-xs font-semibold"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pageMode !== 'home' && hasMessages ? '回案件' : '首页'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPageMode(pageMode === 'statutes' ? 'home' : 'statutes')}
              aria-current={pageMode === 'statutes' ? 'page' : undefined}
              className={`ds-pressable inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-medium ${
                pageMode === 'statutes'
                  ? 'border-ink bg-ink text-card font-bold'
                  : 'border-line-strong bg-card text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" />
              <span>法规库</span>
              <span className="font-mono text-[10px] font-bold">{LAW_CORPUS_META.totalArticles}</span>
            </button>

            <label className="sr-only" htmlFor="cityCapsuleSelect">
              选择租房所在城市
            </label>
            <select
              id="cityCapsuleSelect"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="hidden h-8 border border-line-strong bg-card px-2 font-mono text-xs font-medium text-ink focus:border-persimmon focus:outline-none sm:block"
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
              onClick={() => setPageMode(pageMode === 'cases' ? 'home' : 'cases')}
              aria-label="打开我的租房案件夹"
              aria-current={pageMode === 'cases' ? 'page' : undefined}
              className={`ds-pressable inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-medium ${
                pageMode === 'cases'
                  ? 'border-ink bg-ink text-card font-bold'
                  : 'border-line-strong bg-card text-ink'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
              <span className="hidden sm:inline">案件夹</span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-persimmon-deep">
                {savedCaseCount > 0 ? savedCaseCount : `${checkedIds.length}/4`}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ============ 主滚动区 ============ */}
      <main
        id="workspaceMain"
        ref={scrollContainerRef}
        aria-live="polite"
        className="flex-1 overflow-y-auto"
      >
        {/* 视图 1：法规与维修市价卷宗库（辅助专业底库，不抢首屏） */}
        {pageMode === 'statutes' && (
          <div className="mx-auto max-w-[1000px]">
            <div className="border-b border-dashed border-line-strong px-4 pb-3 pt-5 sm:px-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="font-serif text-[22px] font-black text-ink">
                  租房维权法规与维修市价底库
                </h1>
                <span className="font-mono text-[11px] text-ink-soft">
                  {LAW_CORPUS_META.totalLaws} 部法典 {LAW_CORPUS_META.totalArticles} 条原文 ·{' '}
                  {ALL_REPAIR_ANCHORS.length} 类维修市价 · {SUPPORTED_CITIES.length} 城水电标准
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-soft">
                全量条文切片自国家法律法规数据库同步开源库（含 2025 国务院 812 号令、民法典、最高法司法解释及京沪深广蓉汉郑西地方条例），AI 回答均实时 BM25 检索精读原文。
              </p>
            </div>
            <StatuteRegistryPanel
              onAskWithStatute={(prompt) => {
                setPromptInput(prompt);
                setPageMode('home');
                requestAnimationFrame(() => heroInputRef.current?.focus());
              }}
              onJumpToTariff={() => {
                setCity('深圳');
                sendMessage('深圳城中村电费收 1.5 元/度、水费 9 元/吨，这算违法吗？', {
                  explicitCity: '深圳',
                });
              }}
            />
          </div>
        )}

        {/* 视图 2：本机案件夹完整页 */}
        {pageMode === 'cases' && (
          <div className="mx-auto max-w-[1000px]">
            <div className="border-b border-dashed border-line-strong px-4 pb-3 pt-5 sm:px-7">
              <h1 className="font-serif text-[22px] font-black text-ink">
                我的租房案件夹与取证清单
              </h1>
              <p className="mt-1 text-xs text-ink-soft">
                免注册登录，所有取证勾选与案件快照仅存本机浏览器；换手机可凭 DS51 备份码无损接力。
              </p>
            </div>
            <CaseArchivePanel
              currentSnapshot={currentSnapshot}
              checkedIds={checkedIds}
              onToggleChecklist={toggleChecklistItem}
              onRestore={handleRestoreSnapshot}
              onListChanged={setSavedCaseCount}
            />
          </div>
        )}

        {/* 视图 3：本地涂黑隐私编辑器 */}
        {pageMode === 'home' && rawImageForRedact && (
          <div className="mx-auto max-w-[760px] px-4 py-6 sm:px-6">
            <AutoRedactor
              imageSrc={rawImageForRedact}
              onConfirm={(redacted) => {
                setPendingRedactedImg(redacted);
                setRawImageForRedact(null);
              }}
              onCancel={() => {
                setRawImageForRedact(null);
                setPendingSampleOcr(undefined);
                setPendingContractText(undefined);
              }}
            />
          </div>
        )}

        {/* 视图 4：首屏 Hero + AI 原生统一求助框 + 3 大能力场景卡（3 秒一眼看懂押金盾是干啥的！） */}
        {showLandingHero && (
          <div className="mx-auto max-w-[960px] px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
            {/* 1. 一眼看懂核心定位的 Hero */}
            <section aria-label="押金盾产品定位" className="max-w-[760px]">
              <div className="inline-flex max-w-full items-center gap-1.5 border border-line-strong bg-card px-2.5 py-1 text-[10.5px] sm:gap-2 sm:text-[11px]">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-persimmon-deep">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  租房免费 AI 维权搭子
                </span>
                <span className="text-ink-faint" aria-hidden="true">
                  ·
                </span>
                <span className="truncate font-mono text-ink-soft">2025《住房租赁条例》812号令</span>
              </div>

              <h1 className="mt-3.5 font-serif text-[22px] font-black leading-[1.34] tracking-tight text-ink sm:mt-4 sm:text-[38px] sm:leading-[1.26]">
                签合同怕踩坑、退租被扣押金？
                <br />
                <span className="text-persimmon">说一句大白话</span>，30 秒帮你反杀。
              </h1>

              <p className="mt-2.5 text-[13.5px] leading-relaxed text-ink-soft sm:mt-3 sm:text-[15px]">
                <strong className="font-semibold text-ink">签约前</strong> 3 分钟标红霸王条款、二房东暴雷风险与黑水电，自动写好《补充协议》；
                <strong className="font-semibold text-ink">退租被“提灯定损”</strong>直接拆穿虚高维修价，出三档谈判话术、支付宝电子回单指引和 12345 投诉正文。
              </p>
            </section>

            {/* 2. AI 原生统一求助框（一句话 / 拍合同 / 传聊天截图，智能体自主判断全包） */}
            <section
              aria-label="直接向押金盾求助"
              className="mt-6 border-[1.5px] border-ink bg-card shadow-[4px_4px_0_rgba(28,25,23,0.9)]"
            >
              {pendingRedactedImg && (
                <div className="flex items-center justify-between gap-2 border-b border-dashed border-line-strong bg-paper px-4 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingRedactedImg}
                      alt="已本地涂黑的待识别图片"
                      width={36}
                      height={36}
                      className="h-9 w-9 shrink-0 border border-line-strong object-cover"
                    />
                    <span className="truncate font-semibold text-ink">
                      已本地涂黑身份证和手机号，点右侧按钮立即核查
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

              <div className="p-4 sm:p-5">
                <label htmlFor="heroPromptInput" className="sr-only">
                  直接描述你的租房合同条款、水电单价或退租押金扣款情况
                </label>
                <textarea
                  ref={heroInputRef}
                  id="heroPromptInput"
                  rows={3}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      submitHeroPrompt();
                    }
                  }}
                  placeholder="直接说你遇到什么麻烦：比如“在杭州退租，房东说墙面发黄要扣 2200 押金” · “帮我审一下这份押二付三的合同” · “深圳电费收 1.5 元/度违法吗？”"
                  className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-2 border-t border-dashed border-line-strong bg-paper/75 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="ds-btn-paper inline-flex h-9 flex-1 items-center justify-center gap-1.5 px-3 text-xs font-semibold sm:flex-none"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" />
                    <span>拍合同 / 聊天截图</span>
                  </button>
                  <button
                    type="button"
                    onClick={openSampleRedactor}
                    className="ds-btn-paper inline-flex h-9 items-center justify-center px-3 text-xs font-medium text-ink-soft"
                  >
                    示例合同试打码
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="移动端选择所在城市"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="h-10 border border-line-strong bg-card px-2 font-mono text-xs text-ink focus:border-persimmon focus:outline-none sm:hidden"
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
                    onClick={submitHeroPrompt}
                    disabled={
                      isStreaming ||
                      (!promptInput.trim() && !pendingRedactedImg && !pendingContractText)
                    }
                    className="ds-btn-primary inline-flex h-10 flex-1 items-center justify-center px-5 text-sm font-bold disabled:opacity-45 sm:flex-none"
                  >
                    立刻帮我核查
                  </button>
                </div>
              </div>
            </section>

            {/* 3. 三大核心场景 · 评委与租客 3 秒一键体验 */}
            <section aria-label="三大核心场景一键体验" className="mt-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3.5">
                <h2 className="ds-panel-title text-[16px]">
                  不知道怎么问？点一个真实场景，3 秒看完整方案
                </h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setCity('');
                      sendMessage('房东乱扣我押金怎么办？', { explicitCity: '' });
                    }}
                    className="ds-pressable font-mono font-semibold text-persimmon-deep underline underline-offset-4"
                  >
                    试试“房东乱扣押金怎么办”
                  </button>
                  <span className="text-ink-faint" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      sendMessage('租期还没到，房东把房子卖了，新买家让我下周必须搬走合法吗？')
                    }
                    className="ds-pressable font-mono font-semibold text-ink underline underline-offset-4 hover:text-persimmon-deep"
                  >
                    冷门法条实测：“房东卖房赶我走合法吗？”
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* 能力一：退租被提灯定损反杀 */}
                <button
                  type="button"
                  onClick={() => sendMessage(SAMPLE_DISPUTE_CONTEXT, { explicitCity: '杭州' })}
                  className="ds-hover-proto ds-pressable flex flex-col justify-between border border-line-strong bg-card p-4 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="ds-proto-stamp" aria-hidden="true">
                          杀
                        </span>
                        <div>
                          <div className="font-mono text-[10px] font-semibold tracking-wider text-seal">
                            退租押金反杀
                          </div>
                          <div className="font-mono text-[11px] text-ink-soft">
                            杭州朝晖 · 押金 ¥3,000
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                    </div>

                    <div className="mt-3 font-serif text-[15px] font-bold leading-snug text-ink">
                      墙面发黄、空调滤网脏，房东没发票强扣 ¥2,200
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                      拆穿无票据虚高要价，直接给可微调金额的三档谈判话术、12345 投诉正文和模拟房东对线。
                    </p>
                  </div>

                  <div className="mt-3.5 border-t border-dotted border-line-strong pt-2.5 font-mono text-[11px] font-semibold text-persimmon-deep">
                    点击立看三档话术 + 12345 工单
                  </div>
                </button>

                {/* 能力二：签前 3 分钟合同排雷 */}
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
                      }
                    )
                  }
                  className="ds-hover-proto ds-pressable flex flex-col justify-between border border-line-strong bg-card p-4 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="ds-proto-stamp" aria-hidden="true">
                          排
                        </span>
                        <div>
                          <div className="font-mono text-[10px] font-semibold tracking-wider text-seal">
                            签前合同排雷
                          </div>
                          <div className="font-mono text-[11px] text-ink-soft">
                            附原图红框 · 查二房东
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                    </div>

                    <div className="mt-3 font-serif text-[15px] font-bold leading-snug text-ink">
                      “押二付三”租房合同，电费 1.5 元 + 500 元保洁费
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                      原图红框标出 4 处暗坑、预警二房东长收短付资金风险，一键生成可抄在合同末页的《补充协议》。
                    </p>
                  </div>

                  <div className="mt-3.5 border-t border-dotted border-line-strong pt-2.5 font-mono text-[11px] font-semibold text-persimmon-deep">
                    点击立看原图红框 + 补充协议
                  </div>
                </button>

                {/* 能力三：1 秒查黑水电 */}
                <button
                  type="button"
                  onClick={() => {
                    setCity('深圳');
                    sendMessage('深圳城中村电费收 1.5 元/度、水费 9 元/吨，这算违法吗？', {
                      explicitCity: '深圳',
                    });
                  }}
                  className="ds-hover-proto ds-pressable flex flex-col justify-between border border-line-strong bg-card p-4 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="ds-proto-stamp" aria-hidden="true">
                          查
                        </span>
                        <div>
                          <div className="font-mono text-[10px] font-semibold tracking-wider text-seal">
                            水电加价核查
                          </div>
                          <div className="font-mono text-[11px] text-ink-soft">
                            全国 25 城发改委基准
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                    </div>

                    <div className="mt-3 font-serif text-[15px] font-bold leading-snug text-ink">
                      深圳城中村电费 1.5 元/度、水费 9 元/吨违法吗？
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                      对照当地居民阶梯水电标准，1 秒算清一年多花多少钱，直连支付宝生活缴费核账与 12315 依据。
                    </p>
                  </div>

                  <div className="mt-3.5 border-t border-dotted border-line-strong pt-2.5 font-mono text-[11px] font-semibold text-persimmon-deep">
                    点击 1 秒算清年损 + 30 秒语音
                  </div>
                </button>
              </div>
            </section>

            {/* 4. 底部极简透明信任底线（不抢眼，但经得起深挖） */}
            <section
              aria-label="专业依据与隐私说明"
              className="mt-8 flex flex-col gap-3 border-t border-dashed border-line-strong pt-5 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="leading-relaxed">
                <strong className="font-semibold text-ink">隐私不出本机：</strong>
                合同和截图先在浏览器本地涂黑压缩，原图不上传；免登录、零扣费，仅作生活维权参考。
              </div>
              <div className="flex shrink-0 items-center gap-3 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setPageMode('statutes')}
                  className="font-semibold text-ink underline underline-offset-4 hover:text-persimmon-deep"
                >
                  查全部 {LAW_CORPUS_META.totalLaws} 部法典 {LAW_CORPUS_META.totalArticles} 条原文与{' '}
                  {ALL_REPAIR_ANCHORS.length} 类市价
                </button>
                <span className="text-ink-faint">·</span>
                <button
                  type="button"
                  onClick={() => setPageMode('cases')}
                  className="font-semibold text-ink underline underline-offset-4 hover:text-persimmon-deep"
                >
                  取证清单 ({checkedIds.length}/4)
                </button>
              </div>
            </section>
          </div>
        )}

        {/* 视图 5：专心办案结果流（居中清晰排版 + 桌面右侧粘性取证清单） */}
        {showActiveCase && (
          <div className="mx-auto max-w-[1000px] px-4 py-5 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_288px] lg:items-start lg:gap-6">
            <div className="min-w-0 space-y-4">
              {messages.map((msg, idx) => {
                const isLast = idx === messages.length - 1;

                if (msg.role === 'user') {
                  return (
                    <div
                      key={msg.id}
                      className="border border-line-strong bg-paper-deep px-4 py-3 text-xs text-ink"
                    >
                      <span className="font-mono text-[10px] font-semibold text-persimmon-deep">
                        我的情况 ·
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
                const hasPrimaryCard = Boolean(
                  res?.auditBundle || res?.counterBundle || res?.legalRag
                );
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

                    {/* 纯文本/缺参追问场景 */}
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

                    {res?.legalRag && (
                      <LegalRagCard
                        rag={res.legalRag}
                        voiceSummary30s={res.voiceSummary30s}
                        isSpeaking={speakingId === msg.id}
                        onToggleVoice={() => toggleVoice(msg.id, res.voiceSummary30s)}
                        onDraftMessage={(prompt) => sendMessage(prompt)}
                      />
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

            {/* 桌面端伴随取证清单（仅办案态出现，不抢首页） */}
            <aside aria-label="本案取证清单" className="hidden lg:sticky lg:top-5 lg:block">
              <div className="border border-line-strong bg-card">
                <div className="px-4 py-3.5">
                  <div className="flex items-baseline justify-between">
                    <h2 className="ds-panel-title text-[15px]">本案取证清单</h2>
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
                    复制 DS51 备份码 / 历史案卷
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageMode('statutes')}
                    className="ds-btn-paper min-h-[34px] w-full text-xs font-medium text-persimmon-deep"
                  >
                    查阅全部 {LAW_CORPUS_META.totalArticles} 条法规原文
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* 仅办案态出现的底部追问栏 */}
      {showActiveCase && (
        <footer className="shrink-0 border-t border-line-strong bg-paper px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5">
          <div className="mx-auto max-w-[1000px]">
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
                placeholder="贴房东的新回复，或接着追问（如“房东说必须扣 1000 怎么办”）"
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
