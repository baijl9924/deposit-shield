'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  BookOpen,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Cloud,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  MessageCircle,
  Mic,
  MicOff,
  RotateCcw,
  Share2,
  ShieldCheck,
  User,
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
  ThoughtNote,
  ToolTraceStep,
} from '@/lib/types';
import { SUPPORTED_CITIES } from '@/lib/tools/utilityTariff';
import { LAW_CORPUS_META } from '@/lib/rag/corpusMeta';
import { ALL_REPAIR_ANCHORS } from '@/lib/tools/repairAnchor';
import {
  EVIDENCE_SAMPLES,
  EvidenceSamplePreset,
  SAMPLE_CONTRACT_OCR_LINES,
  SAMPLE_CONTRACT_TEXT,
  SAMPLE_DISPUTE_CONTEXT,
} from '@/lib/samples';
import { getClientFingerprint } from '@/lib/clientIdentity';
import {
  loadAllSnapshotsLocal,
  replaceAllSnapshotsLocal,
  saveSnapshotLocal,
} from '@/lib/session/resumeSnapshot';
import {
  DEFAULT_CHECKLIST_TASKS,
  loadCheckedIds,
  saveCheckedIds,
} from '@/lib/session/caseChecklist';
import { RiskAuditCard } from '@/components/a2ui/RiskAuditCard';
import { CounterStrategyCard } from '@/components/a2ui/CounterStrategyCard';
import { AlipayTrustCard } from '@/components/a2ui/AlipayTrustCard';
import { LegalRagCard } from '@/components/a2ui/LegalRagCard';
import { RealPrecedentList } from '@/components/a2ui/RealPrecedentList';
import type { ShareWarCardPayload } from '@/components/a2ui/ShareWarCardModal';
import type { AuthUserInfo, ClientCloudState } from '@/components/a2ui/AuthModal';
import { downloadFollowupIcs } from '@/lib/session/followupCalendar';
import { copyToClipboard } from '@/lib/clipboard';
import { AdaptiveSheet } from '@/components/ui/AdaptiveSheet';

const StatuteRegistryPanel = dynamic(
  () => import('@/components/a2ui/StatuteRegistryPanel').then((m) => m.StatuteRegistryPanel),
  { ssr: false }
);

const CaseArchivePanel = dynamic(
  () => import('@/components/a2ui/CaseArchivePanel').then((m) => m.CaseArchivePanel),
  { ssr: false }
);

const AutoRedactor = dynamic(
  () => import('@/components/vision/AutoRedactor').then((m) => m.AutoRedactor),
  { ssr: false }
);

const ResumeModal = dynamic(
  () => import('@/components/a2ui/ResumeModal').then((m) => m.ResumeModal),
  { ssr: false }
);

const ShareWarCardModal = dynamic(
  () => import('@/components/a2ui/ShareWarCardModal').then((m) => m.ShareWarCardModal),
  { ssr: false }
);

const AuthModal = dynamic(
  () => import('@/components/a2ui/AuthModal').then((m) => m.AuthModal),
  { ssr: false }
);

type PageMode = 'home' | 'statutes' | 'cases';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  steps?: ToolTraceStep[];
  thoughtNotes?: ThoughtNote[];
  reasoningText?: string;
  thinkingDurationMs?: number;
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
  replaceThread?: boolean;
}

function BrandShieldMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" fill="#FDFCFA" stroke="#1C1917" strokeWidth="2" />
      <path
        d="M20 7L10 11v8.2c0 6.8 4.2 12.6 10 14.8 5.8-2.2 10-8 10-14.8V11L20 7z"
        fill="rgba(31,78,95,0.13)"
        stroke="#1F4E5F"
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

const PHASE_LABELS: Record<ThoughtNote['phase'], string> = {
  parse: '拆解',
  retrieve: '检索',
  verify: '核验',
  reason: '推演',
};

function ThinkingProcessPanel({
  steps,
  thoughtNotes = [],
  reasoningText = '',
  thinkingDurationMs,
  modelUsed,
  streaming,
}: {
  steps: ToolTraceStep[];
  thoughtNotes?: ThoughtNote[];
  reasoningText?: string;
  thinkingDurationMs?: number;
  modelUsed?: string;
  streaming?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startRef = useRef<number>(Date.now());
  const streamBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!streaming) return;
    startRef.current = Date.now();
    setElapsedMs(0);
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, [streaming]);

  useEffect(() => {
    if (streaming && streamBoxRef.current) {
      streamBoxRef.current.scrollTop = streamBoxRef.current.scrollHeight;
    }
  }, [streaming, reasoningText]);

  const hasContent =
    Boolean(streaming) ||
    steps.length > 0 ||
    thoughtNotes.length > 0 ||
    reasoningText.trim().length > 0;
  if (!hasContent) return null;

  const displaySec = (
    (streaming
      ? elapsedMs
      : thinkingDurationMs ?? steps.reduce((acc, s) => acc + (s.durationMs || 0), 0)) / 1000
  ).toFixed(1);

  const runningStep = steps.find((s) => s.status === 'running');
  const cleanReasoning = reasoningText.trim();

  if (streaming) {
    return (
      <section
        aria-label="智能体实时思考过程"
        className="ds-enter border border-line-strong bg-card text-xs"
      >
        <div className="flex items-center justify-between gap-2 border-b border-dashed border-line-strong bg-paper/75 px-4 py-2.5">
          <span className="inline-flex items-center gap-2 font-serif text-[13px] font-bold text-ink">
            <span className="ds-pulse-dot h-2 w-2 shrink-0 bg-persimmon" aria-hidden="true" />
            正在思考并核验 {LAW_CORPUS_META.totalArticles} 条现行法典…
          </span>
          <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-persimmon-deep">
            已思考 {displaySec}s
          </span>
        </div>

        <div className="space-y-2.5 px-4 py-3">
          {/* 阶段 1：事实拆解与工具证据节点 */}
          {thoughtNotes.length > 0 ? (
            <div className="space-y-2">
              {thoughtNotes.map((note, idx) => (
                <div key={`${note.phase}-${idx}`} className="ds-fade-in flex items-start gap-2">
                  <span className="mt-0.5 shrink-0 border border-forest/45 bg-forest-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-forest">
                    {PHASE_LABELS[note.phase]}
                  </span>
                  <div className="min-w-0 flex-1 leading-relaxed">
                    <span className="font-semibold text-ink">{note.title}：</span>
                    <span className="text-ink-soft">{note.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-start gap-2 text-ink-soft">
              <span
                className="ds-pulse-dot mt-1.5 h-1.5 w-1.5 shrink-0 bg-persimmon"
                aria-hidden="true"
              />
              <span>
                {runningStep?.label || '正在拆解你的诉求关键词、定位所在城市并检索相关法典原文…'}
              </span>
            </div>
          )}

          {/* 阶段 2：当前运行中的工具步骤提示 */}
          {runningStep && thoughtNotes.length > 0 && !cleanReasoning && (
            <div className="ds-fade-in flex items-center gap-2 font-mono text-[11px] text-persimmon-deep">
              <span className="ds-pulse-dot h-1.5 w-1.5 shrink-0 bg-persimmon" aria-hidden="true" />
              <span>{runningStep.label}</span>
            </div>
          )}

          {/* 阶段 3：大模型逐字流式原生推理链 */}
          {cleanReasoning && (
            <div className="ds-fade-in border-t border-dotted border-line-strong pt-2.5">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10.5px] text-ink-faint">
                <span className="font-semibold text-persimmon-deep">实时推理思路</span>
                <span>逐字生成中</span>
              </div>
              <div
                ref={streamBoxRef}
                className="max-h-44 overflow-y-auto border-l-2 border-persimmon bg-paper/85 px-3 py-2 text-[12.5px] leading-relaxed text-ink-soft"
              >
                <span className="whitespace-pre-wrap">{cleanReasoning}</span>
                <span
                  aria-hidden="true"
                  className="ds-pulse-dot ml-0.5 inline-block h-3.5 w-[2px] bg-persimmon align-middle"
                />
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="智能体思考过程记录"
      className="ds-fade-in border border-line-strong bg-card text-xs"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 bg-paper/65 px-3.5 py-2.5 text-left"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Check className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
          <span className="truncate font-serif font-bold text-ink">
            思考过程（已用 {displaySec}s）
          </span>
          <span className="hidden shrink-0 font-mono text-[10.5px] text-ink-soft sm:inline">
            · 核验 {steps.length} 步{modelUsed ? ' · 法典与判例原文推演' : ''}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-semibold text-persimmon-deep">
          {expanded ? '收起思考' : '展开全文'}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {/* 桌面端展示 2 行真实思考摘要，移动端默认折叠为单行胶囊，把首屏黄金位置留给核心定损单 */}
      {!expanded && (thoughtNotes.length > 0 || cleanReasoning) && (
        <div
          onClick={() => setExpanded(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpanded(true);
            }
          }}
          className="hidden cursor-pointer border-t border-dotted border-line-strong px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-soft transition-colors hover:bg-paper/60 sm:block"
        >
          {thoughtNotes.length > 0 && (
            <div className="line-clamp-1 text-ink">
              <span className="mr-1.5 border border-forest/40 bg-forest-wash px-1 py-0.5 font-mono text-[10px] font-semibold text-forest">
                {PHASE_LABELS[thoughtNotes[0].phase]}
              </span>
              <span className="font-medium">{thoughtNotes[0].title}：</span>
              <span className="text-ink-soft">{thoughtNotes[0].detail}</span>
            </div>
          )}
          {cleanReasoning && (
            <p className="mt-1.5 line-clamp-2 border-l-2 border-persimmon/75 pl-2.5 text-[12px] leading-relaxed text-ink-soft">
              {cleanReasoning}
            </p>
          )}
        </div>
      )}

      {/* 展开后以紧凑两栏事实条 + 高对比清晰法理推演展示，确保下方定损单与行动按钮稳居首屏 */}
      {expanded && (
        <div className="ds-fade-in space-y-2 border-t border-dashed border-line-strong px-3.5 py-2">
          {thoughtNotes.length > 0 && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {thoughtNotes.map((note, idx) => (
                <div
                  key={`${note.phase}-${idx}`}
                  className="flex items-start gap-1.5 border border-dotted border-line-strong bg-paper/75 px-2.5 py-1.5"
                >
                  <span className="mt-0.5 shrink-0 border border-forest/45 bg-forest-wash px-1 py-0.5 font-mono text-[10px] font-semibold text-forest">
                    {PHASE_LABELS[note.phase]}
                  </span>
                  <div className="min-w-0 flex-1 text-[12px] leading-snug">
                    <span className="font-semibold text-ink">{note.title}：</span>
                    <span className="line-clamp-1 text-ink/80">{note.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {cleanReasoning && (
            <div className="border-l-2 border-persimmon bg-paper/90 px-3 py-2">
              <div className="mb-1 flex items-center justify-between font-mono text-[10.5px] text-ink-soft">
                <span className="font-semibold text-persimmon-deep">
                  法理核验与推演思路
                </span>
                <span>依据现行法典与真实判例</span>
              </div>
              <p className="max-h-28 overflow-y-auto whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink/90">
                {cleanReasoning}
              </p>
            </div>
          )}

          {steps.length > 0 && (
            <details className="border-t border-dotted border-line-strong pt-1.5 text-[11px] text-ink-soft">
              <summary className="cursor-pointer select-none font-medium text-ink-soft hover:text-ink">
                查看 {steps.length} 步核验依据明细
              </summary>
              <ol className="mt-1.5 space-y-1">
                {steps.map((s, idx) => (
                  <li key={`${s.tool}-${idx}`} className="leading-relaxed">
                    <strong className="font-semibold text-ink">
                      {idx + 1}. {s.label.replace(/^正在/, '').replace(/…$/, '')}：
                    </strong>
                    <span>{s.summary || '已完成核验'}</span>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

const QUICK_CLARIFY_CITIES = ['杭州', '上海', '北京', '深圳', '广州', '成都', '其他城市'] as const;
const QUICK_CLARIFY_REASONS = [
  '墙面发黄/轻微划痕',
  '空调滤网/深度保洁费',
  '沙发/家具自然磨损',
  '提前退租押金全扣',
  '水电违规加价',
  '房东无理由拖延不退',
] as const;

function QuickClarifyDepositForm({
  defaultCity,
  onSubmit,
}: {
  defaultCity?: string;
  onSubmit: (composedText: string, explicitCity?: string) => void;
}) {
  const [selectedCity, setSelectedCity] = useState<string>(defaultCity || '杭州');
  const [depositVal, setDepositVal] = useState<string>('3000');
  const [claimedVal, setClaimedVal] = useState<string>('2000');
  const [reasons, setReasons] = useState<string[]>(['墙面发黄/轻微划痕']);
  const [customNote, setCustomNote] = useState('');

  const toggleReason = (item: string) => {
    setReasons((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleGo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCity = selectedCity === '其他城市' ? '' : selectedCity;
    const dep = Math.max(0, Number(depositVal) || 3000);
    const claim = Math.max(0, Number(claimedVal) || dep);
    const reasonStr =
      [...reasons, customNote.trim()].filter(Boolean).join('、') || '无明确依据扣押金';
    const prompt = `${cleanCity ? `我在${cleanCity}租房，` : ''}押金 ${dep} 元，退租时房东以「${reasonStr}」为由硬要扣我 ${claim} 元，不出示原始发票和正规报价单，请给我三档反杀话术和 12345 投诉工单。`;
    onSubmit(prompt, cleanCity || undefined);
  };

  return (
    <form
      onSubmit={handleGo}
      className="mt-3.5 space-y-3 border border-ink bg-paper p-3.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-serif text-[13.5px] font-bold text-ink">
          3 秒填清你的情况，立刻生成专属反杀方案
        </span>
        <span className="font-mono text-[10px] font-semibold text-forest">
          免费 · 隐私不出本机
        </span>
      </div>

      <div>
        <div className="mb-1.5 font-mono text-[11px] font-semibold text-ink-soft">
          1. 租房所在城市（用于匹配地方租赁条例与当地水电价）
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CLARIFY_CITIES.map((c) => {
            const active = selectedCity === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCity(c)}
                className={`ds-pressable border px-2.5 py-1 text-xs font-medium ${
                  active
                    ? 'border-ink bg-ink font-bold text-card'
                    : 'border-line-strong bg-card text-ink hover:border-persimmon'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="block">
          <span className="font-mono text-[11px] font-semibold text-ink-soft">
            2. 合同押金总额（元）
          </span>
          <input
            type="number"
            min={0}
            step={100}
            value={depositVal}
            onChange={(e) => setDepositVal(e.target.value)}
            className="mt-1 h-9 w-full border border-line-strong bg-card px-2.5 font-mono text-sm font-bold tabular-nums text-ink focus:border-persimmon focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="font-mono text-[11px] font-semibold text-ink-soft">
            房东要扣多少（元）
          </span>
          <input
            type="number"
            min={0}
            step={100}
            value={claimedVal}
            onChange={(e) => setClaimedVal(e.target.value)}
            className="mt-1 h-9 w-full border border-line-strong bg-card px-2.5 font-mono text-sm font-bold tabular-nums text-seal focus:border-persimmon focus:outline-none"
          />
        </label>
      </div>

      <div>
        <div className="mb-1.5 font-mono text-[11px] font-semibold text-ink-soft">
          3. 房东拿什么理由扣钱？（可多选）
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CLARIFY_REASONS.map((r) => {
            const active = reasons.includes(r);
            return (
              <button
                key={r}
                type="button"
                onClick={() => toggleReason(r)}
                className={`ds-pressable border px-2.5 py-1 text-xs ${
                  active
                    ? 'border-persimmon bg-persimmon-wash font-semibold text-persimmon-deep'
                    : 'border-line-strong bg-card text-ink-soft hover:text-ink'
                }`}
              >
                {active ? '✓ ' : '+ '}
                {r}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          placeholder="有其他具体情况可补充一句（选填，如：房东平时电费还收 1.5 元/度）"
          className="mt-2 h-8 w-full border border-line-strong bg-card px-2.5 text-xs text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
        />
      </div>

      <button
        type="submit"
        className="ds-btn-primary inline-flex min-h-[40px] w-full items-center justify-center text-sm font-bold"
      >
        立刻生成我的反杀话术与 12345 投诉工单 →
      </button>
    </form>
  );
}

function StreamingVerdictSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="ds-enter border border-line-strong bg-card px-4 py-4 sm:px-5"
    >
      <div className="ds-skeleton-pulse space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="h-3 w-36 bg-paper-deep" />
          <div className="h-4 w-20 bg-paper-deep" />
        </div>
        <div className="h-7 w-56 bg-paper-deep" />
        <div className="h-1.5 w-full bg-paper-deep" />
        <div className="border-t border-dashed border-line-strong pt-3 space-y-2">
          <div className="h-3.5 w-full bg-paper-deep" />
          <div className="h-3.5 w-4/5 bg-paper-deep" />
        </div>
      </div>
    </div>
  );
}

export function AgentWorkspace({ initialPageMode = 'home' }: { initialPageMode?: PageMode } = {}) {
  const [pageMode, setPageMode] = useState<PageMode>(initialPageMode);
  const [mobileChecklistOpen, setMobileChecklistOpen] = useState(false);
  const [city, setCity] = useState<string>('');

  // 统一 AI 原生大白话求助框（首屏与冒泡悬浮追问共用）
  const [promptInput, setPromptInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [bubblePrompt, setBubblePrompt] = useState<string | null>(null);
  const [bubbleDismissedId, setBubbleDismissedId] = useState<string | null>(null);
  const followUpInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingVoiceId, setLoadingVoiceId] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobCacheRef = useRef<Map<string, string>>(new Map());
  const ttsAbortRef = useRef<AbortController | null>(null);
  const [alipayBanner, setAlipayBanner] = useState<string | null>(null);
  const [expandedTariffStatuteId, setExpandedTariffStatuteId] = useState<string | null>(null);

  // 本地隐私打码态（支持 4 套实拍样本切换）
  const [rawImageForRedact, setRawImageForRedact] = useState<string | null>(null);
  const [activeSamplePreset, setActiveSamplePreset] = useState<EvidenceSamplePreset | null>(null);
  const [pendingRedactedImg, setPendingRedactedImg] = useState<string | null>(null);
  const [pendingSampleOcr, setPendingSampleOcr] = useState<OcrLineBox[] | undefined>(undefined);
  const [pendingContractText, setPendingContractText] = useState<string | undefined>(undefined);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);
  const [shareCardPayload, setShareCardPayload] = useState<ShareWarCardPayload | null>(null);
  const [icsTip, setIcsTip] = useState(false);
  const [listeningTarget, setListeningTarget] = useState<'hero' | 'followup' | null>(null);
  const [voiceInputHint, setVoiceInputHint] = useState<string | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);

  // 案件夹、受理编号回流、云端登录同步与取证清单
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [currentSnapshot, setCurrentSnapshot] = useState<ResumeSnapshot | null>(null);
  const [savedCaseCount, setSavedCaseCount] = useState(0);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [sidebarReceiptNo, setSidebarReceiptNo] = useState('');
  const [sidebarReceiptSaved, setSidebarReceiptSaved] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [cloudSavedMessages, setCloudSavedMessages] = useState<ChatMessage[]>([]);
  const authReadyForAutoSyncRef = useRef(false);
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

  // 实时镜像引用，供手机右滑返回 / Android 系统返回键（popstate）零延迟读取
  const anySheetOpenRef = useRef(false);
  anySheetOpenRef.current =
    mobileChecklistOpen ||
    authModalOpen ||
    snapshotOpen ||
    Boolean(shareCardPayload) ||
    Boolean(lightboxImage);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;
  const stashedCaseMessagesRef = useRef<ChatMessage[]>([]);
  const rawRedactRef = useRef<string | null>(rawImageForRedact);
  rawRedactRef.current = rawImageForRedact;
  const followUpOpenRef = useRef(followUpOpen);
  followUpOpenRef.current = followUpOpen;

  const pushRouteHistory = useCallback(
    (targetUrl: string, stateTag?: Record<string, unknown>, replace = false) => {
      if (typeof window === 'undefined') return;
      const current = `${window.location.pathname}${window.location.search}`;
      if (current === targetUrl && !replace) return;
      const nextState = { ...(stateTag || {}), __dsRoute: targetUrl };
      if (replace) {
        window.history.replaceState(nextState, '', targetUrl);
      } else {
        window.history.pushState(nextState, '', targetUrl);
      }
    },
    []
  );

  const navigatePageMode = useCallback(
    (next: PageMode) => {
      setPageMode(next);
      if (next === 'statutes') {
        pushRouteHistory('/statutes', { __dsPage: 'statutes' });
      } else if (next === 'cases') {
        pushRouteHistory('/cases', { __dsPage: 'cases' });
      } else {
        const homeUrl = rawRedactRef.current
          ? '/?redact=1'
          : messagesRef.current.length > 0
          ? '/?view=case'
          : '/';
        pushRouteHistory(homeUrl, { __dsPage: 'home' });
      }
    },
    [pushRouteHistory]
  );

  const buildLocalCloudPayload = useCallback((): Partial<ClientCloudState> => {
    const safeMessages = messages
      .filter((m) => !m.streaming && !m.errorText)
      .slice(-6)
      .map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        imagePreview:
          m.imagePreview && m.imagePreview.startsWith('/samples/') ? m.imagePreview : undefined,
        result: m.result,
        clarification: m.clarification,
        steps: m.steps,
        thoughtNotes: m.thoughtNotes,
        reasoningText: m.reasoningText,
        thinkingDurationMs: m.thinkingDurationMs,
      }));
    return {
      city,
      checkedIds,
      snapshots: loadAllSnapshotsLocal(),
      activeMessages: safeMessages,
    };
  }, [city, checkedIds, messages]);

  const applyHydratedCloudState = useCallback((state: ClientCloudState) => {
    if (state.city && SUPPORTED_CITIES.includes(state.city)) {
      setCity(state.city);
    }
    if (Array.isArray(state.checkedIds)) {
      setCheckedIds(state.checkedIds);
      saveCheckedIds(state.checkedIds);
    }
    if (Array.isArray(state.snapshots)) {
      replaceAllSnapshotsLocal(state.snapshots);
      setSavedCaseCount(state.snapshots.length);
      if (state.snapshots[0]) {
        setCurrentSnapshot(state.snapshots[0]);
      }
    }
    if (Array.isArray(state.activeMessages) && state.activeMessages.length > 0) {
      setCloudSavedMessages(state.activeMessages as ChatMessage[]);
    } else {
      setCloudSavedMessages([]);
    }
    if (state.updatedAt) {
      setLastSyncedAt(state.updatedAt);
    }
    setCloudSyncStatus('synced');
  }, []);

  const syncNowToCloud = useCallback(async () => {
    if (!authUser) return;
    setCloudSyncStatus('syncing');
    try {
      const res = await fetch('/api/account/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildLocalCloudPayload()),
      });
      if (res.ok) {
        const json = (await res.json()) as { updatedAt?: string };
        if (json.updatedAt) setLastSyncedAt(json.updatedAt);
        setCloudSyncStatus('synced');
      } else {
        setCloudSyncStatus('error');
      }
    } catch {
      setCloudSyncStatus('error');
    }
  }, [authUser, buildLocalCloudPayload]);

  const handleRestoreCloudMessages = useCallback(() => {
    if (cloudSavedMessages.length === 0) return;
    setMessages(cloudSavedMessages);
    setPageMode('home');
    pushRouteHistory('/?view=case', { __dsPage: 'home', __dsView: 'case' });
    const lastRes = [...cloudSavedMessages].reverse().find((m) => m.result)?.result;
    if (lastRes?.extractedMeta) {
      setCaseContext({
        city: lastRes.extractedMeta.city,
        depositAmount: lastRes.extractedMeta.depositAmount,
        claimedDeduction: lastRes.extractedMeta.claimedDeduction,
        extractedItems: lastRes.extractedMeta.extractedItems,
      });
    }
  }, [cloudSavedMessages, pushRouteHistory]);

  useEffect(() => {
    setCheckedIds(loadCheckedIds());
    setSavedCaseCount(loadAllSnapshotsLocal().length);
    // 静默探测已登录会话 Cookie，若已登录则自动恢复云端案卷与取证清单
    let cancelled = false;
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { authenticated?: boolean; user?: AuthUserInfo; state?: ClientCloudState } | null) => {
        if (cancelled || !json?.authenticated || !json.user || !json.state) return;
        setAuthUser(json.user);
        applyHydratedCloudState(json.state);
        window.setTimeout(() => {
          authReadyForAutoSyncRef.current = true;
        }, 400);
      })
      .catch(() => {
        // 离线或访客模式静默忽略
      });
    return () => {
      cancelled = true;
    };
  }, [applyHydratedCloudState]);

  // 已登录态：当城市、取证勾选、案卷、受理号或对话结论更新后，自动防抖同步到云端
  useEffect(() => {
    if (!authUser || !authReadyForAutoSyncRef.current || isStreaming) return;
    const timer = window.setTimeout(() => {
      void syncNowToCloud();
    }, 750);
    return () => window.clearTimeout(timer);
  }, [authUser, isStreaming, city, checkedIds, savedCaseCount, currentSnapshot, messages, syncNowToCloud]);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [pageMode]);

  // 结果刚生成后 650ms 在右下角轻轻「冒个泡」，让用户一眼发现随时可以贴房东新回复接着追问
  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');
  useEffect(() => {
    if (pageMode !== 'home' || messages.length === 0 || isStreaming) return;
    if (!lastAssistantMsg || lastAssistantMsg.errorText) return;
    if (bubbleDismissedId === lastAssistantMsg.id) return;
    const isAuditOnly = Boolean(lastAssistantMsg.result?.auditBundle && !lastAssistantMsg.result?.counterBundle);
    const nextCopy = isAuditOnly
      ? '对某条合同还不放心？点我继续问，或贴中介新回复 →'
      : '房东回消息了？点我贴原话或传截图，接着帮你拆招 →';
    const timer = window.setTimeout(() => {
      setBubblePrompt(nextCopy);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [pageMode, messages.length, isStreaming, lastAssistantMsg, bubbleDismissedId]);

  // 办案态上传本地脱敏截图后，自动展开追问浮窗方便直接点发送
  useEffect(() => {
    if (pendingRedactedImg && messages.length > 0 && pageMode === 'home') {
      setFollowUpOpen(true);
    }
  }, [pendingRedactedImg, messages.length, pageMode]);

  useEffect(() => {
    if (followUpOpen) {
      const id = window.setTimeout(() => followUpInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [followUpOpen]);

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

  const handleReceiptWriteback = useCallback(
    (payload: { receiptNo: string; status: 'draft' | 'submitted' | 'mediating' | 'resolved' }) => {
      const today = new Date().toISOString().slice(0, 10);
      const statusLabelMap = {
        draft: '待提交',
        submitted: '已提交受理',
        mediating: '核查调解中',
        resolved: '已退款结案',
      };
      setCurrentSnapshot((prev) => {
        const base: ResumeSnapshot = prev || {
          v: '5.1',
          case_id: `DS-${today.replace(/-/g, '')}-LIVE`,
          city: caseContext.city || city || '杭州',
          deposit: caseContext.depositAmount || 3000,
          claimed_deduction: caseContext.claimedDeduction || 2200,
          key_facts: caseContext.extractedItems || ['押金退租争议'],
          last_strategy: '已启动 12345 / 支付宝取证回单留痕',
          next_action: '48 小时内跟进 12345/12315 核查回执',
          timeline: [],
          updated_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
        };
        const updated: ResumeSnapshot = {
          ...base,
          complaint_receipt_no: payload.receiptNo,
          complaint_status: payload.status,
          timeline: [
            ...(base.timeline || []),
            {
              date: today,
              action: `回填受理进度【${statusLabelMap[payload.status]}】：${payload.receiptNo}`,
            },
          ].slice(-8),
          updated_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
        };
        saveSnapshotLocal(updated);
        setSavedCaseCount(loadAllSnapshotsLocal().length);
        return updated;
      });
      markChecklistItemDone('alipay_receipt');
      setSidebarReceiptNo(payload.receiptNo);
      setSidebarReceiptSaved(true);
      setTimeout(() => setSidebarReceiptSaved(false), 2200);
    },
    [caseContext, city, markChecklistItemDone]
  );

  const stopActiveVoice = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setLoadingVoiceId(null);
  }, []);

  useEffect(() => {
    const cache = audioBlobCacheRef.current;
    return () => {
      stopActiveVoice();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [stopActiveVoice]);

  // 监听手机端「向右滑动返回 / Android 返回键」：逐层退回抽屉 -> 打码器 -> 法规/案件子页 -> 首页，绝不把用户踢出网站
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      if (anySheetOpenRef.current) return;
      const win = window as unknown as { __dsIgnoreNextPopAt?: number };
      if (win.__dsIgnoreNextPopAt && Date.now() < win.__dsIgnoreNextPopAt) {
        win.__dsIgnoreNextPopAt = 0;
        return;
      }

      const pathname = window.location.pathname;
      const params = new URLSearchParams(window.location.search);
      const wantsCase = params.get('view') === 'case';
      const wantsRedact = params.get('redact') === '1';

      if (followUpOpenRef.current) {
        setFollowUpOpen(false);
      }

      if (pathname === '/statutes') {
        setPageMode('statutes');
        return;
      }
      if (pathname === '/cases') {
        setPageMode('cases');
        return;
      }

      setPageMode('home');
      if (!wantsRedact && rawRedactRef.current) {
        setRawImageForRedact(null);
        setActiveSamplePreset(null);
      }
      if (!wantsCase && messagesRef.current.length > 0) {
        stashedCaseMessagesRef.current = messagesRef.current;
        stopActiveVoice();
        setMessages([]);
        setBubblePrompt(null);
        setFollowUpOpen(false);
        userScrolledUpRef.current = false;
      } else if (
        wantsCase &&
        messagesRef.current.length === 0 &&
        stashedCaseMessagesRef.current.length > 0
      ) {
        setMessages(stashedCaseMessagesRef.current);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [stopActiveVoice]);

  const speakWithBrowserFallback = useCallback((id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 1.02;
    // 优先挑选系统内自然神经网络中文人声，避免退回早期机械电子音
    const voices = window.speechSynthesis.getVoices() || [];
    const preferred =
      voices.find((v) => /zh/i.test(v.lang) && /(Natural|Xiaoxiao|Yunxi|Xiaoyi|Tingting|Google)/i.test(v.name)) ||
      voices.find((v) => /zh-CN/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  }, []);

  const toggleVoice = useCallback(
    async (id: string, text: string) => {
      if (typeof window === 'undefined') return;
      if (speakingId === id || loadingVoiceId === id) {
        stopActiveVoice();
        return;
      }
      stopActiveVoice();

      const playAudioUrl = async (url: string) => {
        const audio = new Audio(url);
        audioElRef.current = audio;
        audio.onended = () => {
          audioElRef.current = null;
          setSpeakingId(null);
        };
        audio.onerror = () => {
          audioElRef.current = null;
          setSpeakingId(null);
        };
        setSpeakingId(id);
        await audio.play();
      };

      const cacheKey = text.trim();
      const cachedUrl = audioBlobCacheRef.current.get(cacheKey);
      if (cachedUrl) {
        try {
          await playAudioUrl(cachedUrl);
          return;
        } catch {
          audioBlobCacheRef.current.delete(cacheKey);
        }
      }

      const ctrl = new AbortController();
      ttsAbortRef.current = ctrl;
      setLoadingVoiceId(id);
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cacheKey, voice: 'Cherry' }),
          signal: ctrl.signal,
        });
        if (ctrl.signal.aborted) return;
        if (res.ok) {
          const blob = await res.blob();
          if (ctrl.signal.aborted) return;
          const blobUrl = URL.createObjectURL(blob);
          audioBlobCacheRef.current.set(cacheKey, blobUrl);
          setLoadingVoiceId(null);
          await playAudioUrl(blobUrl);
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      } finally {
        if (ttsAbortRef.current === ctrl) ttsAbortRef.current = null;
      }

      setLoadingVoiceId(null);
      speakWithBrowserFallback(id, cacheKey);
    },
    [speakingId, loadingVoiceId, stopActiveVoice, speakWithBrowserFallback]
  );

  // 中文语音一键转文字输入（兼容 Chrome / Edge / Safari / 移动端 WebView SpeechRecognition）
  const toggleVoiceInput = useCallback(
    (target: 'hero' | 'followup') => {
      if (typeof window === 'undefined') return;
      if (listeningTarget) {
        try {
          speechRecRef.current?.stop();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
        setListeningTarget(null);
        return;
      }
      const win = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
      };
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) {
        setVoiceInputHint('当前浏览器暂不支持麦克风转文字，请用手机输入法语音键或直接打字。');
        setTimeout(() => setVoiceInputHint(null), 4000);
        return;
      }
      try {
        const rec = new Ctor();
        rec.lang = 'zh-CN';
        rec.interimResults = true;
        rec.continuous = false;
        rec.onresult = (event) => {
          let spoken = '';
          for (let i = 0; i < event.results.length; i += 1) {
            spoken += event.results[i]?.[0]?.transcript || '';
          }
          if (spoken.trim()) {
            if (target === 'hero') setPromptInput(spoken.trim());
            else setFollowUpInput(spoken.trim());
          }
        };
        rec.onerror = () => {
          setListeningTarget(null);
          speechRecRef.current = null;
          setVoiceInputHint('未检测到麦克风权限，请在浏览器允许麦克风后重试。');
          setTimeout(() => setVoiceInputHint(null), 4000);
        };
        rec.onend = () => {
          setListeningTarget(null);
          speechRecRef.current = null;
        };
        speechRecRef.current = rec;
        setListeningTarget(target);
        setVoiceInputHint(null);
        rec.start();
      } catch {
        setListeningTarget(null);
      }
    },
    [listeningTarget]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setActiveSamplePreset(null);
        setRawImageForRedact(reader.result);
        setPageMode('home');
        pushRouteHistory('/?redact=1', { __dsPage: 'home', __dsRedact: true });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const applySamplePreset = (preset: EvidenceSamplePreset) => {
    setActiveSamplePreset(preset);
    setPendingSampleOcr(preset.ocrLines);
    setPendingContractText(preset.contractText);
    setCity(preset.city);
    setPromptInput(preset.prompt);
    setPageMode('home');
    setRawImageForRedact(preset.imageUrl);
    pushRouteHistory('/?redact=1', { __dsPage: 'home', __dsRedact: true });
  };

  const openSampleRedactor = (sampleId: EvidenceSamplePreset['id'] = 'contract') => {
    const target = EVIDENCE_SAMPLES.find((s) => s.id === sampleId) || EVIDENCE_SAMPLES[0];
    applySamplePreset(target);
  };

  const resetToHome = useCallback(() => {
    stopActiveVoice();
    setMessages([]);
    setCaseContext({});
    setCity('');
    setRawImageForRedact(null);
    setPendingRedactedImg(null);
    setPendingSampleOcr(undefined);
    setPendingContractText(undefined);
    setPromptInput('');
    setFollowUpInput('');
    setFollowUpOpen(false);
    setBubblePrompt(null);
    setMobileChecklistOpen(false);
    setPageMode('home');
    userScrolledUpRef.current = false;
    pushRouteHistory('/', { __dsPage: 'home' });
  }, [stopActiveVoice, pushRouteHistory]);

  const sendMessage = async (textOverride?: string, opts?: SendOptions) => {
    if (isStreaming) return;
    const queryText = (textOverride ?? followUpInput).trim();
    const imgToSend = opts?.imageUrl ?? pendingRedactedImg ?? undefined;
    const ocrToSend = opts?.ocrLines ?? pendingSampleOcr;
    const contractToSend = opts?.contractText ?? pendingContractText;

    if (!queryText && !imgToSend && !contractToSend) return;

    setPageMode('home');
    pushRouteHistory('/?view=case', { __dsPage: 'home', __dsView: 'case' });
    if (textOverride === undefined || textOverride === followUpInput) setFollowUpInput('');
    if (textOverride === promptInput) setPromptInput('');
    setPendingRedactedImg(null);
    setPendingSampleOcr(undefined);
    setPendingContractText(undefined);

    const replaceThread = Boolean(opts?.replaceThread);
    if (replaceThread) {
      stopActiveVoice();
      setCaseContext({});
      setBubblePrompt(null);
      setFollowUpOpen(false);
    }

    userScrolledUpRef.current = false;
    const isFirstTurn = replaceThread || messages.length === 0;
    const userMsgId = `u_${Date.now()}`;
    const assistantMsgId = `a_${Date.now() + 1}`;
    const displayUserText = queryText || '帮我审查这份已涂黑隐私的租房合同或聊天截图';

    const historyPayload = replaceThread
      ? []
      : messages.slice(-6).map((m) => ({
          role: m.role,
          content: (m.result?.reply || m.text || '').slice(0, 600),
        }));
    const activeCaseCtx = replaceThread ? {} : caseContext;

    setMessages((prev) => [
      ...(replaceThread ? [] : prev),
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
        thoughtNotes: [],
        reasoningText: '',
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
      if (isFirstTurn) {
        scrollContainerRef.current?.scrollTo({ top: 0 });
      } else {
        scrollTargetIntoView(lastAssistantElRef.current, 'start');
      }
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
          caseContext: activeCaseCtx,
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
          } else if (ev.type === 'thought_note') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, thoughtNotes: [...(m.thoughtNotes || []), ev.note] }
                  : m
              )
            );
          } else if (ev.type === 'thought_delta') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, reasoningText: (m.reasoningText || '') + ev.delta }
                  : m
              )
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
                      thoughtNotes: autoData.thoughtNotes?.length
                        ? autoData.thoughtNotes
                        : m.thoughtNotes,
                      reasoningText: autoData.reasoningText || m.reasoningText,
                      thinkingDurationMs: autoData.thinkingDurationMs,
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

  const openAlipayUtilityCheck = async () => {
    const isAlipayUA = typeof navigator !== 'undefined' && /AlipayClient/i.test(navigator.userAgent);
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad/i.test(navigator.userAgent);
    await copyToClipboard('生活缴费');
    if (isAlipayUA || isMobile) {
      window.location.href = 'alipays://platformapi/startapp?appId=20000193';
    }
    setAlipayBanner(
      '已复制关键词「生活缴费」：打开支付宝 →「生活缴费」→ 绑定户号即可核对供电局原始账单，留存差价截图。'
    );
    setTimeout(() => setAlipayBanner(null), 5500);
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

  const launchQuickScenario = (
    scenario: 'counter' | 'contract' | 'utility' | 'evict',
    replaceThread = false
  ) => {
    if (scenario === 'counter') {
      setCity('杭州');
      sendMessage(SAMPLE_DISPUTE_CONTEXT, {
        explicitCity: '杭州',
        imageUrl: '/samples/sample-chat-deduction.jpg',
        replaceThread,
      });
    } else if (scenario === 'contract') {
      setCity('杭州');
      sendMessage(
        '刚看中杭州朝晖一套房，帮我审一下这份合同，查查甲方公司风险和水电加价，顺便整理支付宝电子回单证据清单，再带我练一轮怎么跟房东谈。',
        {
          contractText: SAMPLE_CONTRACT_TEXT,
          imageUrl: '/samples/sample-contract-redacted.jpg',
          ocrLines: SAMPLE_CONTRACT_OCR_LINES,
          explicitCity: '杭州',
          replaceThread,
        }
      );
    } else if (scenario === 'utility') {
      setCity('深圳');
      sendMessage(
        '深圳城中村电费收 1.5 元/度、水费 9 元/吨，这是房东开的手写水电收据，这算违法吗？',
        {
          explicitCity: '深圳',
          imageUrl: '/samples/sample-sz-utility-bill.jpg',
          replaceThread,
        }
      );
    } else {
      setCity('');
      sendMessage(
        '租期还剩 7 个月，房东把房子卖了，新买家在我家防盗门贴了《限期搬离通知》让我下周必须搬走，还说不搬就换锁停水电，这合法吗？',
        {
          imageUrl: '/samples/sample-evict-notice.jpg',
          replaceThread,
        }
      );
    }
  };

  const hasMessages = messages.length > 0;
  const showActiveCase = pageMode === 'home' && hasMessages && !rawImageForRedact;
  const showLandingHero = pageMode === 'home' && !hasMessages && !rawImageForRedact;
  const checklistRatio = checkedIds.length / DEFAULT_CHECKLIST_TASKS.length;
  const latestCaseImage = [...messages].reverse().find((m) => m.imagePreview)?.imagePreview;
  const latestAssistantResult = [...messages].reverse().find((m) => m.result)?.result;
  const activeScenarioKey: 'counter' | 'contract' | 'utility' | 'evict' | null =
    latestCaseImage === '/samples/sample-chat-deduction.jpg' ||
    Boolean(latestAssistantResult?.counterBundle)
      ? 'counter'
      : latestCaseImage === '/samples/sample-contract-redacted.jpg' ||
        Boolean(latestAssistantResult?.auditBundle)
      ? 'contract'
      : latestCaseImage === '/samples/sample-sz-utility-bill.jpg' ||
        (Boolean(latestAssistantResult?.utilityTariff) && !latestAssistantResult?.counterBundle)
      ? 'utility'
      : latestCaseImage === '/samples/sample-evict-notice.jpg' ||
        Boolean(latestAssistantResult?.legalRag)
      ? 'evict'
      : null;
  const activeStatuteHitCount =
    latestAssistantResult?.counterBundle?.statutes.length ||
    latestAssistantResult?.legalRag?.statutes.length ||
    latestAssistantResult?.auditBundle?.annotations.length ||
    0;
  const activePrecedentHitCount = latestAssistantResult?.precedents?.length || 0;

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
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3.5 sm:px-6">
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
                onClick={() => (pageMode !== 'home' ? navigatePageMode('home') : resetToHome())}
                aria-label={pageMode !== 'home' ? '返回主页面' : '返回首页新起一案'}
                className="ds-btn-paper inline-flex h-8 items-center gap-1 px-2 text-xs font-semibold sm:px-2.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pageMode !== 'home' && hasMessages ? '回案件' : '首页'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigatePageMode(pageMode === 'statutes' ? 'home' : 'statutes')}
              aria-current={pageMode === 'statutes' ? 'page' : undefined}
              className={`ds-pressable inline-flex h-8 items-center gap-1.5 border px-2 text-xs font-medium sm:px-2.5 ${
                pageMode === 'statutes'
                  ? 'border-ink bg-ink text-card font-bold'
                  : 'border-line-strong bg-card text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" />
              <span>法规库</span>
              <span className="hidden font-mono text-[10px] font-bold sm:inline">
                {LAW_CORPUS_META.totalArticles}
              </span>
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
              onClick={() => navigatePageMode(pageMode === 'cases' ? 'home' : 'cases')}
              aria-label="打开我的租房案件夹"
              aria-current={pageMode === 'cases' ? 'page' : undefined}
              className={`ds-pressable inline-flex h-8 items-center gap-1.5 border px-2 text-xs font-medium sm:px-2.5 ${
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

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label={authUser ? `已登录账号 ${authUser.username}，查看云同步状态` : '登录账号保存云端状态'}
              className={`ds-pressable inline-flex h-8 max-w-[116px] items-center gap-1.5 border px-2 text-xs font-semibold sm:max-w-[140px] sm:px-2.5 ${
                authUser
                  ? 'border-forest/55 bg-forest-wash text-forest'
                  : 'border-ink bg-card text-ink hover:border-persimmon hover:text-persimmon-deep'
              }`}
            >
              {authUser ? (
                <>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      cloudSyncStatus === 'syncing' ? 'bg-persimmon animate-pulse' : 'bg-forest'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{authUser.username}</span>
                </>
              ) : (
                <>
                  <User className="h-3.5 w-3.5 shrink-0 text-persimmon" aria-hidden="true" />
                  <span>登录</span>
                </>
              )}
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
          <div className="ds-enter mx-auto max-w-[1240px]">
            <div className="border-b border-dashed border-line-strong px-4 pb-3 pt-5 sm:px-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="font-serif text-[22px] font-black text-ink">
                  租房维权法规与维修市价底库
                </h1>
                <span className="font-mono text-[11px] text-ink-soft">
                  {LAW_CORPUS_META.totalLaws} 部法典 {LAW_CORPUS_META.totalArticles} 条原文 ·{' '}
                  {LAW_CORPUS_META.totalPrecedents} 起真实判例与罚单 · {ALL_REPAIR_ANCHORS.length} 类市价
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-soft">
                全量条文切片自国家法律法规数据库同步开源库，叠加最高法「人民法院案例库」公开案号与深圳/广州政府水电执法罚单通报，AI 回答均实时检索原文与判例。
              </p>
            </div>
            <StatuteRegistryPanel
              onAskWithStatute={(prompt) => {
                setPromptInput(prompt);
                navigatePageMode('home');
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
          <div className="ds-enter mx-auto max-w-[1240px]">
            <div className="border-b border-dashed border-line-strong px-4 pb-3 pt-5 sm:px-7">
              <h1 className="font-serif text-[22px] font-black text-ink">
                我的租房案件夹与取证清单
              </h1>
              <p className="mt-1 text-xs text-ink-soft">
                {authUser
                  ? `已登录「${authUser.username}」· 所有案卷、12345 受理号与取证清单均已自动加密云端同步，换设备登录即续办。`
                  : '免登录即可保存至本机浏览器；点击右上角「登录」可开启云端自动同步，换手机也能直接接力。'}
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

        {/* 视图 3：本地涂黑隐私编辑器（支持 4 套实拍样本切换） */}
        {pageMode === 'home' && rawImageForRedact && (
          <div className="mx-auto max-w-[760px] px-4 py-6 sm:px-6">
            <AutoRedactor
              imageSrc={rawImageForRedact}
              initialMask={activeSamplePreset?.defaultMask}
              sampleOptions={
                activeSamplePreset
                  ? EVIDENCE_SAMPLES.map((s) => ({
                      id: s.id,
                      label: s.shortLabel,
                      active: s.id === activeSamplePreset.id,
                    }))
                  : undefined
              }
              onSelectSample={(id) => {
                const next = EVIDENCE_SAMPLES.find((s) => s.id === id);
                if (next) applySamplePreset(next);
              }}
              onConfirm={(redacted) => {
                setPendingRedactedImg(redacted);
                setRawImageForRedact(null);
                setActiveSamplePreset(null);
                pushRouteHistory(messages.length > 0 ? '/?view=case' : '/', { __dsPage: 'home' }, true);
              }}
              onCancel={() => {
                setRawImageForRedact(null);
                setActiveSamplePreset(null);
                setPendingSampleOcr(undefined);
                setPendingContractText(undefined);
                pushRouteHistory(messages.length > 0 ? '/?view=case' : '/', { __dsPage: 'home' }, true);
              }}
            />
          </div>
        )}

        {/* 视图 4：首屏 Hero + AI 原生统一求助框 + 2×2 四大真实生活场景卡 */}
        {showLandingHero && (
          <div className="ds-fade-in mx-auto max-w-[1200px] px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
            {/* 1. 一眼看懂核心定位的 Hero（宽屏右侧补充真实底库与隐私承诺档案徽章，消除大屏右空） */}
            <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_300px] xl:items-end xl:gap-8">
            <section aria-label="押金盾产品定位" className="max-w-[780px]">
              {authUser && cloudSavedMessages.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-forest/45 bg-forest-wash px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-forest">
                    <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    已登录「{authUser.username}」· 云端为你保留了上次办案记录
                  </span>
                  <button
                    type="button"
                    onClick={handleRestoreCloudMessages}
                    className="font-mono text-[11px] font-bold text-persimmon-deep underline underline-offset-2"
                  >
                    一键恢复上次现场 →
                  </button>
                </div>
              )}

              <div className="inline-flex max-w-full items-center gap-1.5 border border-line-strong bg-card px-2.5 py-1 text-[10.5px] sm:gap-2 sm:text-[11px]">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-persimmon-deep">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  租房免费 AI 维权搭子
                </span>
                <span className="text-ink-faint" aria-hidden="true">
                  ·
                </span>
                <span className="truncate font-mono text-ink-soft">
                  {LAW_CORPUS_META.totalLaws} 部真法典 {LAW_CORPUS_META.totalArticles} 条 ·{' '}
                  {LAW_CORPUS_META.totalPrecedents} 起真实判例与罚单
                </span>
              </div>

              <h1 className="mt-3 font-serif text-[22px] font-black leading-[1.34] tracking-tight text-ink sm:mt-3.5 sm:text-[36px] sm:leading-[1.24]">
                签合同怕踩坑、退租被扣押金？
                <br />
                <span className="text-persimmon">说一句大白话</span>，30 秒帮你反杀。
              </h1>

              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft sm:mt-2.5 sm:text-[14.5px]">
                <strong className="font-semibold text-ink">签约前</strong> 3 分钟标红霸王条款、二房东暴雷风险与黑水电，自动写好《补充协议》；
                <strong className="font-semibold text-ink">退租被“提灯定损”</strong>直接拆穿虚高维修价，出三档谈判话术、支付宝电子回单指引和 12345 投诉正文。
              </p>
            </section>

            {/* 宽屏 PC 专属右侧底库凭证徽章卡 */}
            <aside
              aria-label="核心法典底库与隐私保障"
              className="hidden border border-ink bg-card p-3.5 text-xs shadow-[4px_4px_0_rgba(28,25,23,0.12)] xl:block"
            >
              <div className="flex items-center justify-between border-b border-dashed border-line-strong pb-2">
                <span className="font-serif text-[13px] font-bold text-ink">现行底库 · 零幻觉溯源</span>
                <span className="border border-forest/45 bg-forest-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-forest">
                  原图不出机
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                <div className="border border-line-strong bg-paper px-1.5 py-2">
                  <div className="font-serif text-[17px] font-black leading-none tabular-nums text-ink">
                    {LAW_CORPUS_META.totalArticles}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-ink-soft">条现行法典</div>
                </div>
                <div className="border border-line-strong bg-paper px-1.5 py-2">
                  <div className="font-serif text-[17px] font-black leading-none tabular-nums text-seal">
                    {LAW_CORPUS_META.totalPrecedents}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-ink-soft">起真实判例</div>
                </div>
                <div className="border border-line-strong bg-paper px-1.5 py-2">
                  <div className="font-serif text-[17px] font-black leading-none tabular-nums text-persimmon-deep">
                    {SUPPORTED_CITIES.length}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-ink-soft">城水电红线</div>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-dotted border-line-strong pt-2 font-mono text-[10.5px] text-ink-soft">
                <span>浏览器本地 Canvas 涂黑</span>
                <button
                  type="button"
                  onClick={() => navigatePageMode('statutes')}
                  className="font-semibold text-persimmon-deep underline underline-offset-2"
                >
                  翻看底库 →
                </button>
              </div>
            </aside>
            </div>

            {/* 2. AI 原生统一求助框（一句话 / 拍合同 / 传聊天截图，智能体自主判断全包） */}
            <section
              aria-label="直接向押金盾求助"
              className="mt-5 border-[1.5px] border-ink bg-card shadow-[4px_4px_0_rgba(28,25,23,0.9)]"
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

              <div className="p-3.5 sm:px-5 sm:py-4">
                <label htmlFor="heroPromptInput" className="sr-only">
                  直接描述你的租房合同条款、水电单价或退租押金扣款情况
                </label>
                <textarea
                  ref={heroInputRef}
                  id="heroPromptInput"
                  rows={2}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      submitHeroPrompt();
                    }
                  }}
                  placeholder="直接说你的麻烦，如“杭州退租房东说墙面发黄扣 2200”，或贴合同条款、水电单价…"
                  className="w-full resize-none bg-transparent text-[14.5px] leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none sm:text-[15px]"
                />
              </div>

              <div className="flex flex-col gap-2 border-t border-dashed border-line-strong bg-paper/75 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    onClick={() => toggleVoiceInput('hero')}
                    aria-label={listeningTarget === 'hero' ? '停止语音输入' : '语音说一句描述租房问题'}
                    className={`ds-btn-paper inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-semibold sm:px-3 ${
                      listeningTarget === 'hero'
                        ? 'border-seal bg-seal-wash text-seal'
                        : 'text-ink'
                    }`}
                  >
                    {listeningTarget === 'hero' ? (
                      <>
                        <MicOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>正在听你说…</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5 shrink-0 text-persimmon" aria-hidden="true" />
                        <span>语音说一句</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="ds-btn-paper inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-semibold sm:px-3"
                  >
                    <ImagePlus className="h-3.5 w-3.5 shrink-0 text-persimmon" aria-hidden="true" />
                    <span>拍合同 / 聊天截图</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openSampleRedactor('contract')}
                    className="ds-btn-paper col-span-2 inline-flex h-9 items-center justify-center whitespace-nowrap px-3 text-xs font-medium text-ink-soft sm:col-span-1"
                  >
                    4 套实拍样本试打码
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

            {/* 3. 四大高频真实生活案例 · 2×2 均布，点一下 2 秒出完整方案 */}
            <section aria-label="四大高频真实租房场景一键体验" className="mt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
                <h2 className="ds-panel-title text-[16px]">
                  挑一个常见坑，点一下立刻看完整方案
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setCity('');
                    sendMessage('房东乱扣我押金怎么办？', { explicitCity: '' });
                  }}
                  className="ds-pressable text-xs font-semibold text-persimmon-deep underline underline-offset-4"
                >
                  没理清金额？试试只说一句“房东乱扣我押金怎么办？”
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {/* 案例 1：退租提灯定损反杀（附真实微信扣款聊天截图） */}
                <button
                  type="button"
                  onClick={() =>
                    sendMessage(SAMPLE_DISPUTE_CONTEXT, {
                      explicitCity: '杭州',
                      imageUrl: '/samples/sample-chat-deduction.jpg',
                    })
                  }
                  className="ds-case-card flex flex-col justify-between border border-line-strong bg-card p-4 text-left sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="ds-proto-stamp" aria-hidden="true">
                          杀
                        </span>
                        <div>
                          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-seal">
                            退租押金反杀
                          </div>
                          <div className="font-mono text-[11px] text-ink-soft">
                            杭州拱墅朝晖 · 附微信扣款截图
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 border border-seal bg-persimmon-wash px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-seal">
                        强扣 ¥2,200
                      </span>
                    </div>

                    <div className="mt-3 font-serif text-[15.5px] font-bold leading-snug text-ink">
                      “墙面发黄、空调滤网积灰，不给发票硬扣 ¥2,200”
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                      拆穿把自然损耗算成全屋翻新的套路，按 12 类维修市价、812 号令第 10 条与真实法院判例，直接出三档话术与 12345 工单。
                    </p>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-dotted border-line-strong pt-2.5 font-mono text-[11px] font-semibold text-persimmon-deep">
                    <span className="truncate">微信凭证 · 自然损耗判例 · 三档话术</span>
                    <ChevronRight className="ds-case-arrow h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                  </div>
                </button>

                {/* 案例 2：签前 3 分钟合同排雷（附 A4 纸质合同实拍原图红框） */}
                <button
                  type="button"
                  onClick={() =>
                    sendMessage(
                      '刚看中杭州朝晖一套房，帮我审一下这份合同，查查甲方公司风险和水电加价，顺便整理支付宝电子回单证据清单，再带我练一轮怎么跟房东谈。',
                      {
                        contractText: SAMPLE_CONTRACT_TEXT,
                        imageUrl: '/samples/sample-contract-redacted.jpg',
                        ocrLines: SAMPLE_CONTRACT_OCR_LINES,
                        explicitCity: '杭州',
                      }
                    )
                  }
                  className="ds-case-card flex flex-col justify-between border border-line-strong bg-card p-4 text-left sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="ds-proto-stamp" aria-hidden="true">
                          排
                        </span>
                        <div>
                          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-seal">
                            签前合同排雷
                          </div>
                          <div className="font-mono text-[11px] text-ink-soft">
                            杭州二房东公寓 · 附合同实拍红框
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 border border-seal bg-persimmon-wash px-1.5 py-0.5 font-mono text-[10px] font-bold text-seal">
                        4 处高危暗坑
                      </span>
                    </div>

                    <div className="mt-3 font-serif text-[15.5px] font-bold leading-snug text-ink">
                      “押二付三 + 1.5 元电费，提前退租押金全没收”
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                      在实拍合同原图精准画 4 处红框、对照杭州长收短付爆雷判例预警资金风险，并自动写好手写《补充协议》。
                    </p>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-dotted border-line-strong pt-2.5 font-mono text-[11px] font-semibold text-persimmon-deep">
                    <span className="truncate">合同红框 · 长收短付判例 · 《补充协议》</span>
                    <ChevronRight className="ds-case-arrow h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                  </div>
                </button>

                {/* 案例 3：深圳城中村黑水电核查（附手写水电收据实拍） */}
                <button
                  type="button"
                  onClick={() => {
                    setCity('深圳');
                    sendMessage(
                      '深圳城中村电费收 1.5 元/度、水费 9 元/吨，这是房东开的手写水电收据，这算违法吗？',
                      {
                        explicitCity: '深圳',
                        imageUrl: '/samples/sample-sz-utility-bill.jpg',
                      }
                    );
                  }}
                  className="ds-case-card flex flex-col justify-between border border-line-strong bg-card p-4 text-left sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="ds-proto-stamp" aria-hidden="true">
                          查
                        </span>
                        <div>
                          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-seal">
                            黑水电加价核查
                          </div>
                          <div className="font-mono text-[11px] text-ink-soft">
                            深圳龙华大浪 · 附手写水电收据
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 border border-seal bg-persimmon-wash px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-seal">
                        年多花 ¥2,401
                      </span>
                    </div>

                    <div className="mt-3 font-serif text-[15.5px] font-bold leading-snug text-ink">
                      “城中村电费 1.5 元/度、水费 9 元/吨违法吗？”
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                      算清一年多交的冤枉钱，调出《深圳水电价规定》最高罚 20 万原文与龙华区大浪街道 2026 年实罚 2,000 元官方通报。
                    </p>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-dotted border-line-strong pt-2.5 font-mono text-[11px] font-semibold text-persimmon-deep">
                    <span className="truncate">收据凭证 · 深圳实罚通报 · 12315 举报</span>
                    <ChevronRight className="ds-case-arrow h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
                  </div>
                </button>

                {/* 案例 4：511 条法典 BM25 精读（附贴门《限期搬离通知》实拍） */}
                <button
                  type="button"
                  onClick={() =>
                    sendMessage(
                      '租期还剩 7 个月，房东把房子卖了，新买家在我家防盗门贴了《限期搬离通知》让我下周必须搬走，还说不搬就换锁停水电，这合法吗？',
                      {
                        imageUrl: '/samples/sample-evict-notice.jpg',
                      }
                    )
                  }
                  className="ds-case-card flex flex-col justify-between border border-line-strong bg-card p-4 text-left sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="ds-proto-stamp" aria-hidden="true">
                          破
                        </span>
                        <div>
                          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-forest">
                            511 条法典精读
                          </div>
                          <div className="font-mono text-[11px] text-ink-soft">
                            买卖不破租赁 · 附门上搬离通知
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 border border-forest bg-forest-wash px-1.5 py-0.5 font-mono text-[10px] font-bold text-forest">
                        案例库真判例
                      </span>
                    </div>

                    <div className="mt-3 font-serif text-[15.5px] font-bold leading-snug text-ink">
                      “租期还剩 7 个月，新买家贴门让下周搬、不搬就换锁”
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                      检索 511 条法典原文与最高法「人民法院案例库」入库参考案例，逐条拆解《民法典》第 725 条、例外边界与 3 步防换锁留证。
                    </p>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-dotted border-line-strong pt-2.5 font-mono text-[11px] font-semibold text-forest">
                    <span className="truncate">搬离通知实拍 · 案例库编号 · 防换锁步骤</span>
                    <ChevronRight className="ds-case-arrow h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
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
                  onClick={() => navigatePageMode('statutes')}
                  className="font-semibold text-ink underline underline-offset-4 hover:text-persimmon-deep"
                >
                  查全部 {LAW_CORPUS_META.totalArticles} 条原文 · {LAW_CORPUS_META.totalPrecedents}{' '}
                  起真实判例与罚单
                </button>
                <span className="text-ink-faint">·</span>
                <button
                  type="button"
                  onClick={() => navigatePageMode('cases')}
                  className="font-semibold text-ink underline underline-offset-4 hover:text-persimmon-deep"
                >
                  取证清单 ({checkedIds.length}/4)
                </button>
              </div>
            </section>
          </div>
        )}

        {/* 视图 5：专心办案结果流（宽屏 xl 三栏专业工作台：左卷宗场景导航 + 中主裁定流 + 右粘性指挥台；手机端单栏 + 底部双胶囊抽屉） */}
        {showActiveCase && (
          <div className="mx-auto max-w-[1440px] px-3.5 pb-24 pt-2.5 sm:px-6 sm:pb-24 sm:py-3.5 lg:grid lg:grid-cols-[minmax(0,1fr)_292px] lg:items-start lg:gap-5 xl:grid-cols-[248px_minmax(0,1fr)_308px] xl:gap-5">
            {/* 宽屏 PC 专属左栏（>= 1280px）：本案凭证直览 + 4 大高频场景一键切换 + 核验快捷入口 */}
            <aside
              aria-label="本案卷宗与场景切换导航"
              className="hidden xl:sticky xl:top-3.5 xl:block xl:space-y-3"
            >
              {/* 左栏卡 1：本案卷宗摘要 & 凭证直览 */}
              <div className="border-[1.5px] border-ink bg-card shadow-[4px_4px_0_rgba(28,25,23,0.1)]">
                <div className="flex items-center justify-between gap-2 bg-ink px-3.5 py-2 text-card">
                  <span className="inline-flex items-center gap-1.5 font-serif text-[13px] font-bold tracking-wide">
                    <span className="h-1.5 w-1.5 bg-[#7FB3C7]" aria-hidden="true" />
                    本案卷宗 · 凭证直览
                  </span>
                  <span className="border border-card/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                    {caseContext.city || city || '自动定位'}
                  </span>
                </div>

                <div className="p-3 text-xs">
                  {latestCaseImage ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: latestCaseImage,
                          caption: '本案凭证原图（本地脱敏 · 点击关闭）',
                        })
                      }
                      className="group relative block w-full overflow-hidden border border-line-strong bg-paper text-left transition-colors hover:border-persimmon"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={latestCaseImage}
                        alt="本案凭证缩略预览"
                        className="h-[132px] w-full object-cover object-top"
                      />
                      <div className="flex items-center justify-between border-t border-line-strong bg-card px-2.5 py-1.5 font-mono text-[10.5px]">
                        <span className="font-semibold text-forest">✓ 凭证已入卷</span>
                        <span className="font-semibold text-persimmon-deep underline underline-offset-2">
                          放大原图
                        </span>
                      </div>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="ds-btn-paper flex w-full flex-col items-center justify-center gap-1.5 border-dashed px-3 py-4 text-center"
                    >
                      <ImagePlus className="h-4 w-4 text-persimmon" aria-hidden="true" />
                      <span className="text-[11.5px] font-semibold text-ink">补充合同或聊天截图</span>
                      <span className="font-mono text-[10px] text-ink-soft">本地先涂黑 · 原图不上传</span>
                    </button>
                  )}

                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-center">
                    <div className="border border-line-strong bg-paper px-2 py-1.5">
                      <div className="font-mono text-[10px] text-ink-soft">本案命中法条</div>
                      <div className="mt-0.5 font-serif text-[16px] font-black tabular-nums text-ink">
                        {activeStatuteHitCount > 0 ? `${activeStatuteHitCount} 条` : '实时检索'}
                      </div>
                    </div>
                    <div className="border border-line-strong bg-paper px-2 py-1.5">
                      <div className="font-mono text-[10px] text-ink-soft">参考判例/罚单</div>
                      <div className="mt-0.5 font-serif text-[16px] font-black tabular-nums text-persimmon-deep">
                        {activePrecedentHitCount > 0 ? `${activePrecedentHitCount} 起` : `${LAW_CORPUS_META.totalPrecedents} 起底库`}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 左栏卡 2：4 大高频维权场景一键秒切 */}
              <div className="border border-ink/85 bg-card shadow-[3px_3px_0_rgba(28,25,23,0.08)]">
                <div className="flex items-center justify-between border-b border-dashed border-line-strong bg-paper/80 px-3.5 py-2">
                  <span className="font-serif text-[12.5px] font-bold text-ink">
                    快捷切换 · 4 大实测场景
                  </span>
                  <span className="font-mono text-[10px] text-ink-soft">秒切体验</span>
                </div>
                <div className="divide-y divide-dotted divide-line-strong p-1.5 text-xs">
                  {(
                    [
                      {
                        key: 'counter' as const,
                        stamp: '杀',
                        title: '退租押金反杀',
                        sub: '杭州 · 强扣 ¥2,200 提灯定损',
                      },
                      {
                        key: 'contract' as const,
                        stamp: '排',
                        title: '签前合同排雷',
                        sub: '杭州 · 实拍合同 4 处红框标坑',
                      },
                      {
                        key: 'utility' as const,
                        stamp: '查',
                        title: '黑水电加价核查',
                        sub: '深圳 · 1.5元电费 + 实罚通报',
                      },
                      {
                        key: 'evict' as const,
                        stamp: '破',
                        title: '买卖不破租赁',
                        sub: '511 条法典 + 最高法案例库',
                      },
                    ] as const
                  ).map((item) => {
                    const isActive = activeScenarioKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={isStreaming}
                        onClick={() => launchQuickScenario(item.key, true)}
                        className={`ds-pressable flex w-full items-center gap-2.5 px-2.5 py-2 text-left transition-colors disabled:opacity-50 ${
                          isActive
                            ? 'bg-persimmon-wash/90 text-ink'
                            : 'hover:bg-paper/80 text-ink-soft hover:text-ink'
                        }`}
                      >
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center border font-serif text-[11px] font-bold ${
                            isActive
                              ? 'border-ink bg-ink text-card'
                              : 'border-seal/55 bg-card text-seal'
                          }`}
                        >
                          {item.stamp}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-1">
                            <span className="truncate font-semibold text-ink">{item.title}</span>
                            {isActive && (
                              <span className="shrink-0 font-mono text-[9.5px] font-bold text-persimmon-deep">
                                当前
                              </span>
                            )}
                          </span>
                          <span className="block truncate font-mono text-[10px] text-ink-soft">
                            {item.sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 左栏卡 3：高频工具快捷入口 */}
              <div className="border border-line-strong bg-card p-3 text-xs">
                <div className="font-mono text-[10.5px] font-semibold text-ink-soft">
                  本机隐私工具箱
                </div>
                <div className="mt-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => openSampleRedactor('contract')}
                    className="ds-btn-paper flex min-h-[34px] w-full items-center justify-between px-2.5 text-[11.5px] font-semibold text-ink"
                  >
                    <span>4 套实拍样本试涂黑</span>
                    <ChevronRight className="h-3.5 w-3.5 text-ink-faint" aria-hidden="true" />
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={resetToHome}
                      className="ds-btn-paper inline-flex min-h-[32px] items-center justify-center gap-1 px-2 text-[11px] font-semibold text-ink"
                    >
                      <RotateCcw className="h-3 w-3 text-persimmon" aria-hidden="true" />
                      新起一案
                    </button>
                    <button
                      type="button"
                      onClick={() => navigatePageMode('cases')}
                      className="ds-btn-paper inline-flex min-h-[32px] items-center justify-center gap-1 px-2 text-[11px] font-semibold text-ink"
                    >
                      <FolderOpen className="h-3 w-3 text-persimmon" aria-hidden="true" />
                      案件夹 {savedCaseCount > 0 ? savedCaseCount : ''}
                    </button>
                  </div>
                </div>
              </div>
            </aside>

            <div className="min-w-0 space-y-2.5 sm:space-y-3">
              {messages.map((msg, idx) => {
                const isLast = idx === messages.length - 1;

                if (msg.role === 'user') {
                  return (
                    <div
                      key={msg.id}
                      className="ds-enter border border-line-strong bg-paper-deep px-3 py-2 text-[12px] text-ink sm:px-3.5 sm:py-2.5 sm:text-[12.5px]"
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <span className="font-mono text-[10.5px] font-semibold text-persimmon-deep">
                            我的情况 ·
                          </span>{' '}
                          <span className="line-clamp-2 leading-snug text-ink">
                            {msg.text}
                          </span>
                        </div>
                        {msg.imagePreview && (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage({
                                url: msg.imagePreview!,
                                caption: '本案凭证原图（可随时在首页试打码体验本地脱敏）',
                              })
                            }
                            className="group relative inline-flex shrink-0 items-center gap-1.5 border border-line-strong bg-card p-1 text-left hover:border-persimmon"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={msg.imagePreview}
                              alt="本案凭证图片"
                              width={52}
                              height={40}
                              className="h-10 w-12 object-cover sm:h-12 sm:w-16"
                            />
                            <span className="hidden pr-1.5 font-mono text-[11px] font-medium text-persimmon-deep underline underline-offset-2 sm:inline">
                              点开查看大图凭证
                            </span>
                          </button>
                        )}
                      </div>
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

                const isPureClarificationMsg = Boolean(
                  !msg.streaming && msg.clarification && !hasPrimaryCard && !showStandaloneTariff
                );

                return (
                  <div
                    key={msg.id}
                    ref={isLast ? lastAssistantElRef : undefined}
                    className="space-y-3.5 scroll-mt-4"
                  >
                    {!isPureClarificationMsg &&
                      (msg.streaming ||
                        (msg.steps && msg.steps.length > 0) ||
                        (msg.thoughtNotes && msg.thoughtNotes.length > 0) ||
                        Boolean(msg.reasoningText)) && (
                        <ThinkingProcessPanel
                          steps={msg.steps || []}
                          thoughtNotes={msg.thoughtNotes}
                          reasoningText={msg.reasoningText}
                          thinkingDurationMs={msg.thinkingDurationMs}
                          modelUsed={res?.aiModelUsed}
                          streaming={msg.streaming}
                        />
                      )}

                    {msg.streaming && !res && !msg.errorText && <StreamingVerdictSkeleton />}

                    {msg.errorText && (
                      <div className="ds-enter border border-seal bg-card p-4 text-xs">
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

                    {/* 纯文本/缺参追问场景：内置 3 秒快捷填写表单 + 常见案例一键体验 */}
                    {msg.text && !msg.errorText && !hasPrimaryCard && !showStandaloneTariff && (
                      <div className="ds-enter border-[1.5px] border-ink bg-card p-4 shadow-[4px_4px_0_rgba(28,25,23,0.12)] sm:p-5">
                        <div className="inline-flex items-center gap-1.5 border border-forest/40 bg-forest-wash px-2 py-0.5 font-mono text-[10.5px] font-semibold text-forest">
                          先定心 · 2025《住房租赁条例》第 10 条明文保护
                        </div>
                        <p className="mt-2.5 whitespace-pre-wrap text-[14.5px] leading-relaxed text-ink">
                          {msg.text}
                        </p>

                        {msg.clarification && (
                          <div className="mt-3">
                            {(msg.clarification.missingSlots.includes('claimed_deduction') ||
                              msg.clarification.missingSlots.includes('dispute_items')) && (
                              <QuickClarifyDepositForm
                                defaultCity={city || undefined}
                                onSubmit={(composed, explicitC) => {
                                  if (explicitC) setCity(explicitC);
                                  sendMessage(composed, { explicitCity: explicitC });
                                }}
                              />
                            )}

                            <div className="mt-4 border-t border-dashed border-line-strong pt-3">
                              <div className="font-mono text-[11px] font-semibold text-ink-soft">
                                还没理清金额？也可以直接点下面常见真实情景一键体验：
                              </div>
                              <div className="mt-2 divide-y divide-dotted divide-line-strong border-y border-line-strong">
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
                        className="ds-enter border border-line-strong bg-card"
                      >
                        <div className="px-4 py-4 sm:px-5">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-mono text-[11px] text-ink-soft">
                              {res.utilityTariff.city} · 发改委居民水电核查
                            </span>
                            <span
                              className={`border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                res.utilityTariff.isOvercharged
                                  ? 'border-seal bg-seal-wash text-seal'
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
                                {loadingVoiceId === msg.id ? (
                                  <>
                                    <Volume2 className="h-3.5 w-3.5 animate-pulse text-persimmon" aria-hidden="true" /> 合成中…
                                  </>
                                ) : speakingId === msg.id ? (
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

                          {res.statutes && res.statutes.length > 0 && (
                            <div className="mt-3.5 border-t border-dotted border-line-strong pt-3">
                              <div className="mb-2 flex items-baseline justify-between gap-2">
                                <span className="font-mono text-[10.5px] font-semibold text-ink-soft">
                                  已核对 {Math.min(3, res.statutes.length)} 条现行法规原文
                                </span>
                                <span className="font-mono text-[10px] text-ink-faint">
                                  点击可展完整条文
                                </span>
                              </div>
                              <div className="divide-y divide-dotted divide-line-strong border-y border-line-strong">
                                {res.statutes.slice(0, 3).map((st, sIdx) => {
                                  const key = `${msg.id}-${st.id}`;
                                  const isOpen =
                                    expandedTariffStatuteId === key ||
                                    (expandedTariffStatuteId === null && sIdx === 0);
                                  return (
                                    <div key={st.id} className="py-2.5">
                                      <div className="flex items-start justify-between gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedTariffStatuteId(isOpen ? '__closed__' : key)
                                          }
                                          aria-expanded={isOpen}
                                          className="min-w-0 flex-1 text-left"
                                        >
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            {st.cityScope && st.cityScope !== '全国' && (
                                              <span className="border border-persimmon bg-persimmon-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-persimmon-deep">
                                                {st.cityScope}地方条例
                                              </span>
                                            )}
                                            <span className="font-serif font-bold text-ink">
                                              {st.lawName}{' '}
                                              <span className="font-mono text-[11px] text-seal">
                                                {st.article}
                                              </span>
                                            </span>
                                          </div>
                                          {!isOpen && (
                                            <p className="mt-1 line-clamp-2 leading-relaxed text-ink-soft">
                                              {st.summary}
                                            </p>
                                          )}
                                        </button>
                                        <a
                                          href={st.sourceUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-medium text-forest underline underline-offset-2"
                                        >
                                          原文 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                        </a>
                                      </div>
                                      {isOpen && (
                                        <p className="ds-fade-in mt-2 whitespace-pre-wrap border border-dashed border-line-strong bg-paper p-2.5 font-serif text-[12.5px] leading-6 text-ink">
                                          {st.fullText}
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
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
                            <button
                              type="button"
                              onClick={() => {
                                const ut = res.utilityTariff;
                                if (!ut) return;
                                const topSt = res.statutes?.[0];
                                const topPr = res.precedents?.[0];
                                setShareCardPayload({
                                  kind: 'tariff',
                                  city: ut.city,
                                  badgeText: ut.isOvercharged ? '水电违规加价' : '水电合规',
                                  headlineLabel: '按年估算多交水电费',
                                  headlineValue: ut.isOvercharged
                                    ? `¥${ut.estimatedYearlyOvercharge.toLocaleString()}`
                                    : '¥0',
                                  subline: `当地官方标准 ${ut.officialRangeLabel}；${ut.policyNote.slice(0, 70)}`,
                                  statuteHighlight: topSt
                                    ? `${topSt.lawName}${topSt.article}：${topSt.summary}`
                                    : '《中华人民共和国电力法》第四十四条：禁止任何单位和个人在电费中加收其他费用。',
                                  precedentHighlight: topPr
                                    ? `${topPr.caseNumber} · ${topPr.rulingSummary}`
                                    : undefined,
                                  bullets: [
                                    '打开支付宝「生活缴费」截图官方居民电价/水价作为对照基准',
                                    '保留房东手写水电收据或微信催收转账记录',
                                    '通过支付宝市民中心 12315 / 街道办实名举报要求退还差价',
                                  ],
                                  caseId: currentSnapshot?.case_id,
                                });
                              }}
                              className="ds-btn-paper inline-flex min-h-[40px] items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-persimmon-deep"
                            >
                              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                              战报图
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
                        isVoiceLoading={loadingVoiceId === msg.id}
                        onToggleVoice={() => toggleVoice(msg.id, res.voiceSummary30s)}
                        onDraftMessage={(prompt) => sendMessage(prompt)}
                        alipayTrustCards={!res.auditBundle && !res.counterBundle ? res.alipayTrustCards : []}
                        onConfirmTrustCard={handleConfirmTrustCard}
                        onOpenShareCard={() => {
                          const rag = res.legalRag;
                          if (!rag) return;
                          const topSt = rag.statutes[0];
                          const topPr = res.precedents?.[0];
                          setShareCardPayload({
                            kind: 'rag',
                            city: rag.city || city || '全国',
                            badgeText: '法典核验定论',
                            headlineLabel: '现行法规直查结论',
                            headlineValue: rag.answer.startsWith('不合法') ? '明确违法' : '依法维权',
                            subline: rag.answer.slice(0, 86),
                            statuteHighlight: topSt
                              ? `${topSt.lawName}${topSt.article}：${topSt.summary}`
                              : '依据 18 部中国住房租赁现行法典 511 条原文核验。',
                            precedentHighlight: topPr
                              ? `${topPr.caseNumber} · ${topPr.rulingSummary}`
                              : undefined,
                            bullets:
                              rag.actionChecklist.length > 0
                                ? rag.actionChecklist
                                : ['录像固定现场证据', '导出支付宝转账电子回单', '通过 110 / 12345 维权'],
                            caseId: currentSnapshot?.case_id,
                          });
                        }}
                      />
                    )}

                    {res?.auditBundle && (
                      <RiskAuditCard
                        bundle={res.auditBundle}
                        voiceSummary30s={res.voiceSummary30s}
                        isSpeaking={speakingId === msg.id}
                        isVoiceLoading={loadingVoiceId === msg.id}
                        onToggleVoice={() => toggleVoice(msg.id, res.voiceSummary30s)}
                        alipayTrustCards={res.alipayTrustCards}
                        roleplayResult={res.roleplayResult}
                        onContinueRoleplay={(txt) => sendMessage(txt)}
                        onConfirmTrustCard={handleConfirmTrustCard}
                        onOpenShareCard={() => {
                          const ab = res.auditBundle;
                          if (!ab) return;
                          const topPr = res.precedents?.[0];
                          setShareCardPayload({
                            kind: 'audit',
                            city: ab.extractedMeta?.city || city || '当地',
                            badgeText: '签前排雷单',
                            headlineLabel: '合同共检出风险与缺失保护',
                            headlineValue: `${ab.annotations.length} 坑 / 缺 ${ab.missingClauses.length} 项`,
                            subline: ab.utilityTariff?.isOvercharged
                              ? `水电加价年约多花 ¥${ab.utilityTariff.estimatedYearlyOvercharge.toLocaleString()}；${ab.summary.slice(0, 62)}`
                              : ab.summary.slice(0, 86),
                            statuteHighlight:
                              ab.annotations
                                .slice(0, 2)
                                .map((a) => `${a.statuteRef.title}${a.statuteRef.article}（${a.clauseTitle}）`)
                                .join('；') || '依据 2025《住房租赁条例》及《民法典》租赁合同章核验。',
                            precedentHighlight: topPr
                              ? `${topPr.caseNumber} · ${topPr.rulingSummary}`
                              : undefined,
                            bullets: [
                              '签约前把《缺失条款补充协议》手写附在合同末页并双方签字',
                              '拒绝向个人微信/支付宝预付押二付三，优先走资金监管或芝麻免押',
                              '入住当天拍水电表读数与房屋现状发房东微信锁定时间戳',
                            ],
                            sensitiveEntity: ab.extractedMeta?.companyName,
                            caseId: currentSnapshot?.case_id,
                          });
                        }}
                      />
                    )}

                    {res?.counterBundle && (
                      <CounterStrategyCard
                        bundle={res.counterBundle}
                        onSaveSnapshot={() => setSnapshotOpen(true)}
                        voiceSummary30s={res.voiceSummary30s}
                        isSpeaking={speakingId === msg.id}
                        isVoiceLoading={loadingVoiceId === msg.id}
                        onToggleVoice={() => toggleVoice(msg.id, res.voiceSummary30s)}
                        alipayTrustCards={!res.auditBundle ? res.alipayTrustCards : []}
                        onConfirmTrustCard={handleConfirmTrustCard}
                        onScriptCopied={() => {
                          markChecklistItemDone('send_script_or_addendum');
                          setBubbleDismissedId(null);
                          setBubblePrompt(
                            '✓ 话术已复制！房东回完消息点我贴原话，马上帮你出下一轮反杀 →'
                          );
                        }}
                        onOpenShareCard={(liveDeposit, liveClaimed) => {
                          const cb = res.counterBundle;
                          if (!cb) return;
                          const topSt = cb.statutes[0];
                          const topPr = res.precedents?.[0];
                          setShareCardPayload({
                            kind: 'counter',
                            city: cb.extractedMeta?.city || city || '当地',
                            badgeText: '自然损耗免赔',
                            headlineLabel: `押金 ¥${liveDeposit.toLocaleString()} · 可主张追回`,
                            headlineValue: `¥${liveClaimed.toLocaleString()}`,
                            subline: `涉及争议：${cb.extractedItems.join(' / ')}；要求房东出示原始发票与第三方报价单。`,
                            statuteHighlight: topSt
                              ? `${topSt.lawName}${topSt.article}：${topSt.summary}`
                              : '《住房租赁条例》第 10 条 + 《民法典》第 710 条：正常使用损耗免赔。',
                            precedentHighlight: topPr
                              ? `${topPr.caseNumber} · ${topPr.rulingSummary}`
                              : undefined,
                            bullets: [
                              '发送第一/二档谈判话术，明确 24 小时退款期限并要求出示原始发票',
                              '在支付宝账单免费导出带官方电子签章的《转账电子回单》PDF',
                              '逾期未退直接提交 12345 / 12315 工单，必要时走 50 元小额诉讼',
                            ],
                            caseId: currentSnapshot?.case_id || cb.suggestedSnapshot.case_id,
                          });
                        }}
                      />
                    )}

                    {res?.precedents && res.precedents.length > 0 && (
                      <RealPrecedentList precedents={res.precedents} />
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
                            onWritebackReceipt={handleReceiptWriteback}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 桌面端伴随作战指挥台（厚重锚定感：主取证进度卡 + 3 步升级时间轴卡） */}
            <aside aria-label="本案取证清单" className="hidden space-y-3.5 lg:sticky lg:top-4 lg:block">
              <div className="border-[1.5px] border-ink bg-card shadow-[4px_4px_0_rgba(28,25,23,0.14)]">
                {/* 墨黑稳重顶栏 */}
                <div className="bg-ink px-4 py-3 text-card">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 font-serif text-[15px] font-bold tracking-wide text-card">
                      <span className="inline-block h-2 w-2 bg-[#7FB3C7]" aria-hidden="true" />
                      本案取证清单
                    </h2>
                    <span className="border border-card/30 bg-card/10 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-card">
                      {checkedIds.length}/{DEFAULT_CHECKLIST_TASKS.length} 已备齐
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full bg-card/20">
                    <div
                      className="h-full w-full origin-left bg-[#7FB3C7]"
                      style={{
                        transform: `scaleX(${Math.max(0.08, checklistRatio)})`,
                        transition: 'transform 200ms var(--ease-out)',
                      }}
                    />
                  </div>
                </div>

                {/* 本案实时标的锚定条（仅已有案情金额时显示） */}
                {(currentSnapshot || caseContext.depositAmount) && (
                  <div className="flex items-center justify-between gap-2 border-b border-line-strong bg-paper-deep/85 px-4 py-2 font-mono text-[11px] text-ink">
                    <span className="truncate font-semibold">
                      {currentSnapshot?.city || caseContext.city || city || '全国'} · 押金 ¥
                      {(
                        currentSnapshot?.deposit ||
                        caseContext.depositAmount ||
                        3000
                      ).toLocaleString()}
                    </span>
                    <span className="shrink-0 font-bold text-seal">
                      争议 ¥
                      {(
                        currentSnapshot?.claimed_deduction ||
                        caseContext.claimedDeduction ||
                        2200
                      ).toLocaleString()}
                    </span>
                  </div>
                )}

                <div className="divide-y divide-dotted divide-line-strong px-4">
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
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#1F4E5F]"
                        />
                        <span className="min-w-0">
                          <span
                            className={`block font-semibold ${
                              checked ? 'text-ink-faint line-through' : 'text-ink'
                            }`}
                          >
                            {task.label}
                            {checked && (
                              <span className="ml-1 inline-block font-mono text-[10px] font-bold text-forest no-underline">
                                已完成
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 block text-[11.5px] leading-snug text-ink/75">
                            {task.hint}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                {/* 12345 / 支付宝电子回单受理编号回填与进度追踪 */}
                <div className="border-t border-dashed border-line-strong bg-paper/80 px-4 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif text-[12.5px] font-bold text-ink">
                      12345 / 回单进度回流
                    </span>
                    <span className="border border-forest/40 bg-forest-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-forest">
                      {currentSnapshot?.complaint_status === 'resolved'
                        ? '已退款结案'
                        : currentSnapshot?.complaint_status === 'mediating'
                        ? '核查调解中'
                        : currentSnapshot?.complaint_status === 'submitted'
                        ? '已受理追踪中'
                        : '待回填编号'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={sidebarReceiptNo}
                      onChange={(e) => setSidebarReceiptNo(e.target.value)}
                      placeholder="粘贴 12345 受理号 / 支付宝回单号"
                      className="h-8 min-w-0 flex-1 border border-line-strong bg-card px-2 font-mono text-[11px] text-ink placeholder:text-ink-soft/75 focus:border-persimmon focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleReceiptWriteback({
                          receiptNo: sidebarReceiptNo.trim() || '12345已提交受理',
                          status: 'submitted',
                        })
                      }
                      className="ds-btn-paper h-8 shrink-0 px-2.5 font-mono text-[11px] font-bold text-persimmon-deep"
                    >
                      {sidebarReceiptSaved ? '已入档' : '登记'}
                    </button>
                  </div>
                  {currentSnapshot?.complaint_receipt_no && (
                    <div className="mt-1.5 truncate font-mono text-[10.5px] font-medium text-forest">
                      ✓ 已存案卷：{currentSnapshot.complaint_receipt_no}
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-t border-line-strong bg-card p-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      downloadFollowupIcs({
                        caseId: currentSnapshot?.case_id,
                        city: currentSnapshot?.city || city || '杭州',
                        deposit: currentSnapshot?.deposit || caseContext.depositAmount || 3000,
                        claimed: currentSnapshot?.claimed_deduction || caseContext.claimedDeduction || 2200,
                      });
                      setIcsTip(true);
                      setTimeout(() => setIcsTip(false), 2000);
                    }}
                    className="ds-btn-ink inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 text-xs font-bold"
                  >
                    {icsTip ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已导出 .ics 日历提醒
                      </>
                    ) : (
                      <>
                        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" /> 导出 24h/48h/7天日历 (.ics)
                      </>
                    )}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSnapshotOpen(true)}
                      className="ds-btn-paper min-h-[34px] px-2 text-[11.5px] font-semibold"
                    >
                      DS51 续办码
                    </button>
                    <button
                      type="button"
                      onClick={() => navigatePageMode('statutes')}
                      className="ds-btn-paper min-h-[34px] px-2 text-[11.5px] font-semibold text-persimmon-deep"
                    >
                      查 {LAW_CORPUS_META.totalArticles} 条法典
                    </button>
                  </div>
                </div>
              </div>

              {/* 副卡：3 步维权升级节奏表（消除右侧留白空虚感，给租客清晰多日预期） */}
              <div className="border border-ink/80 bg-card p-3.5 text-xs shadow-[3px_3px_0_rgba(28,25,23,0.08)]">
                <div className="flex items-center justify-between border-b border-dashed border-line-strong pb-2">
                  <span className="font-serif text-[13px] font-bold text-ink">
                    3 步升级推进路线
                  </span>
                  <span className="font-mono text-[10px] text-persimmon-deep">按节点升级</span>
                </div>
                <ol className="mt-2.5 space-y-2 text-[11.5px] leading-snug">
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-ink font-mono text-[10px] font-bold text-card">
                      1
                    </span>
                    <div>
                      <strong className="font-semibold text-ink">今晚 20:00 前</strong>
                      <p className="text-ink/75">发第一/二档话术，让房东出示原始发票并锁定文字拒退证据。</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-persimmon font-mono text-[10px] font-bold text-white">
                      2
                    </span>
                    <div>
                      <strong className="font-semibold text-ink">逾期满 24 小时</strong>
                      <p className="text-ink/75">支付宝导《电子回单》，市民中心提交 12345 / 12315 并将受理号回填上方。</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-forest font-mono text-[10px] font-bold text-white">
                      3
                    </span>
                    <div>
                      <strong className="font-semibold text-ink">满 7 天仍拒退</strong>
                      <p className="text-ink/75">「人民法院在线服务」立案小额诉讼（标的 1 万内诉讼费仅 50 元）。</p>
                    </div>
                  </li>
                </ol>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* 手机端专属左下角「取证清单 + 3步路线」底部抽屉呼出胶囊（与右下角「接着追问」左右对称、零碰撞） */}
      {showActiveCase && (
        <button
          type="button"
          onClick={() => {
            setFollowUpOpen(false);
            setMobileChecklistOpen(true);
          }}
          aria-label="打开本案取证清单与 3 步升级推进路线"
          className="ds-pressable fixed bottom-[calc(16px+env(safe-area-inset-bottom))] left-3.5 z-40 inline-flex min-h-[44px] items-center gap-1.5 border-[1.5px] border-ink bg-card px-3 py-2 text-xs font-bold text-ink shadow-[4px_4px_0_rgba(28,25,23,0.18)] lg:hidden"
        >
          <ClipboardList className="h-4 w-4 shrink-0 text-persimmon" aria-hidden="true" />
          <span>清单</span>
          <span className="border border-persimmon/40 bg-persimmon-wash px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums text-persimmon-deep">
            {checkedIds.length}/{DEFAULT_CHECKLIST_TASKS.length}
          </span>
        </button>
      )}

      {/* 仅办案态出现的右下角「押金盾 AI 搭子」冒泡悬浮追问控件（不挡页面内容 + 主动冒泡一眼看见） */}
      {showActiveCase && (
        <div
          aria-label="继续追问浮窗"
          className="pointer-events-none fixed bottom-[calc(16px+env(safe-area-inset-bottom))] right-3.5 z-40 flex flex-col items-end gap-2.5 sm:bottom-6 sm:right-6"
        >
          {/* 展开态：精致悬浮追问卡片 */}
          {followUpOpen && (
            <div className="pointer-events-auto ds-bubble-pop w-[min(430px,calc(100vw-24px))] border-[1.5px] border-ink bg-card shadow-[6px_6px_0_rgba(28,25,23,0.22)]">
              <div className="flex items-center justify-between gap-2 bg-ink px-3.5 py-2.5 text-card">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span className="ds-ping-ring absolute inline-flex h-full w-full rounded-full bg-[#6EE7B7]" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34D399]" />
                  </span>
                  <span className="font-serif text-[13.5px] font-bold tracking-wide">
                    接着追问 · 贴房东新回复或继续拆招
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFollowUpOpen(false)}
                  aria-label="收起追问浮窗"
                  className="inline-flex items-center gap-0.5 border border-card/30 px-2 py-0.5 font-mono text-[10.5px] text-card/90 hover:bg-card/15"
                >
                  收起 <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <div className="p-3.5">
                {/* 3 个高频快捷追问胶囊 */}
                <div className="mb-2.5 flex flex-wrap gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setFollowUpOpen(false);
                      sendMessage('房东说发票早丢了，但熟人报价至少要扣我 1000 元，下一步怎么回？');
                    }}
                    className="ds-pressable border border-line-strong bg-paper px-2.5 py-1 font-medium text-ink hover:border-persimmon hover:text-persimmon-deep"
                  >
                    房东说“至少扣 1000”
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFollowUpOpen(false);
                      sendMessage('房东现在已读不回甚至威胁拉黑我，怎么走 12345 和小额诉讼？');
                    }}
                    className="ds-pressable border border-line-strong bg-paper px-2.5 py-1 font-medium text-ink hover:border-persimmon hover:text-persimmon-deep"
                  >
                    房东拉黑不回怎么办
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="ds-pressable border border-persimmon/60 bg-persimmon-wash px-2.5 py-1 font-semibold text-persimmon-deep"
                  >
                    + 传房东新截图
                  </button>
                </div>

                {pendingRedactedImg && (
                  <div className="mb-2 flex items-center justify-between gap-2 border border-dashed border-persimmon bg-persimmon-wash px-2.5 py-1.5 text-xs">
                    <span className="truncate font-semibold text-ink">
                      ✓ 已本地涂黑，点下方「发送追问」即可识别
                    </span>
                    <button
                      type="button"
                      aria-label="移除图片"
                      onClick={() => {
                        setPendingRedactedImg(null);
                        setPendingSampleOcr(undefined);
                        setPendingContractText(undefined);
                      }}
                      className="p-0.5 text-ink-soft hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {voiceInputHint && (
                  <p className="mb-2 border border-dashed border-line-strong bg-paper px-2.5 py-1.5 text-xs text-ink">
                    {voiceInputHint}
                  </p>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      isStreaming ||
                      (!followUpInput.trim() && !pendingRedactedImg && !pendingContractText)
                    ) {
                      return;
                    }
                    setFollowUpOpen(false);
                    sendMessage();
                  }}
                >
                  <textarea
                    ref={followUpInputRef}
                    rows={3}
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (
                          !isStreaming &&
                          (followUpInput.trim() || pendingRedactedImg || pendingContractText)
                        ) {
                          setFollowUpOpen(false);
                          sendMessage();
                        }
                      }
                    }}
                    placeholder="把房东的新回复贴这里，或直接追问（如：房东说只退一半怎么办？）…"
                    aria-label="输入房东新回复或继续追问"
                    className="w-full resize-none border-[1.5px] border-ink bg-white p-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
                  />

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleVoiceInput('followup')}
                        aria-label={listeningTarget === 'followup' ? '停止语音输入' : '语音输入追问'}
                        className={`ds-btn-paper inline-flex h-9 items-center gap-1 px-2.5 text-xs font-semibold ${
                          listeningTarget === 'followup'
                            ? 'border-seal bg-seal-wash text-seal'
                            : 'text-ink'
                        }`}
                      >
                        {listeningTarget === 'followup' ? (
                          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Mic className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" />
                        )}
                        <span>{listeningTarget === 'followup' ? '停止' : '语音'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="上传合同或聊天截图并本地涂黑"
                        className="ds-btn-paper inline-flex h-9 items-center gap-1 px-2.5 text-xs font-semibold text-ink"
                      >
                        <ImagePlus className="h-3.5 w-3.5 text-persimmon" aria-hidden="true" />
                        <span>传截图</span>
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        isStreaming ||
                        (!followUpInput.trim() && !pendingRedactedImg && !pendingContractText)
                      }
                      aria-label={isStreaming ? '核查中' : '发送追问'}
                      className="ds-btn-primary h-9 px-4 text-xs font-bold disabled:opacity-55"
                    >
                      {isStreaming ? '核查中…' : '发送追问'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 收起态：主动「冒个泡」纸面提示气泡（点击直接打开追问框，可点 × 关闭） */}
          {!followUpOpen && bubblePrompt && !isStreaming && (
            <div
              role="status"
              className="pointer-events-auto ds-bubble-pop relative max-w-[270px] border-[1.5px] border-ink bg-card px-3.5 py-2.5 text-xs shadow-[4px_4px_0_rgba(28,25,23,0.18)] sm:max-w-[310px]"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-forest">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-forest" aria-hidden="true" />
                  押金盾搭子在线
                </span>
                <button
                  type="button"
                  aria-label="关闭追问提示气泡"
                  onClick={() => {
                    setBubblePrompt(null);
                    setBubbleDismissedId(lastAssistantMsg?.id || 'dismissed');
                  }}
                  className="p-0.5 text-ink-faint hover:text-ink"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBubblePrompt(null);
                  setFollowUpOpen(true);
                }}
                className="block text-left text-[12.5px] font-semibold leading-snug text-ink hover:text-persimmon"
              >
                {bubblePrompt}
              </button>
              {/* 指向下方悬浮按钮的小三角尾巴 */}
              <span
                aria-hidden="true"
                className="absolute -bottom-[7px] right-7 h-3 w-3 rotate-45 border-b-[1.5px] border-r-[1.5px] border-ink bg-card"
              />
            </div>
          )}

          {/* 常驻右下角悬浮主按钮（带呼吸绿点，绝不漏看也不挡正文） */}
          <button
            type="button"
            onClick={() => {
              setBubblePrompt(null);
              setFollowUpOpen((v) => !v);
            }}
            aria-expanded={followUpOpen}
            aria-label={followUpOpen ? '收起继续追问浮窗' : '打开继续追问，贴房东新回复'}
            className="pointer-events-auto ds-btn-primary inline-flex min-h-[44px] items-center gap-2 px-4 py-2 text-xs font-bold sm:px-4 sm:text-[13px]"
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="ds-ping-ring absolute inline-flex h-full w-full rounded-full bg-[#6EE7B7]" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#34D399]" />
            </span>
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{followUpOpen ? '收起追问' : '接着追问'}</span>
            <span className="hidden border-l border-white/30 pl-2 font-normal text-white/90 sm:inline">
              贴房东新回复
            </span>
          </button>
        </div>
      )}

      <ResumeModal
        open={snapshotOpen}
        currentSnapshot={currentSnapshot}
        checkedIds={checkedIds}
        onToggleChecklist={toggleChecklistItem}
        onClose={() => setSnapshotOpen(false)}
        onRestore={handleRestoreSnapshot}
      />

      <ShareWarCardModal
        open={Boolean(shareCardPayload)}
        payload={shareCardPayload}
        onClose={() => setShareCardPayload(null)}
      />

      <AuthModal
        open={authModalOpen}
        user={authUser}
        syncStatus={cloudSyncStatus}
        lastSyncedAt={lastSyncedAt}
        savedCaseCount={savedCaseCount}
        checkedCount={checkedIds.length}
        hasRestorableCloudCase={cloudSavedMessages.length > 0 && messages.length === 0}
        getLocalStatePayload={buildLocalCloudPayload}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user, state) => {
          setAuthUser(user);
          applyHydratedCloudState(state);
          window.setTimeout(() => {
            authReadyForAutoSyncRef.current = true;
          }, 300);
        }}
        onLoggedOut={() => {
          authReadyForAutoSyncRef.current = false;
          setAuthUser(null);
          setCloudSyncStatus('idle');
          setLastSyncedAt('');
          setCloudSavedMessages([]);
        }}
        onManualSync={syncNowToCloud}
        onRestoreCloudCase={handleRestoreCloudMessages}
      />

      {/* 手机端专属「本案取证清单 + 12345 回单回流 + 3 步升级路线」Bottom Sheet 抽屉（与 PC 右侧作战指挥台 100% 同步） */}
      <AdaptiveSheet
        open={mobileChecklistOpen}
        ariaLabel="本案取证清单与 3 步升级路线"
        onClose={() => setMobileChecklistOpen(false)}
        maxWidthClass="sm:max-w-[520px]"
        headerTheme="ink"
        title={
          <div className="flex items-center justify-between gap-2 pr-1">
            <div className="flex items-center gap-1.5 font-serif text-[15px] font-bold tracking-wide text-card">
              <span className="inline-block h-2 w-2 bg-[#7FB3C7]" aria-hidden="true" />
              <span>本案取证清单 · 进度指挥台</span>
            </div>
            <span className="border border-card/30 bg-card/10 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-card">
              {checkedIds.length}/{DEFAULT_CHECKLIST_TASKS.length}
            </span>
          </div>
        }
      >
        <div className="bg-card pb-[calc(16px+env(safe-area-inset-bottom))]">
          {/* 实时标的与进度条 */}
          <div className="border-b border-line-strong bg-paper-deep/85 px-4 py-2.5">
            <div className="flex items-center justify-between gap-2 font-mono text-[11.5px] text-ink">
              <span className="truncate font-semibold">
                {currentSnapshot?.city || caseContext.city || city || '全国'} · 押金 ¥
                {(currentSnapshot?.deposit || caseContext.depositAmount || 3000).toLocaleString()}
              </span>
              <span className="shrink-0 font-bold text-seal">
                争议 ¥
                {(
                  currentSnapshot?.claimed_deduction ||
                  caseContext.claimedDeduction ||
                  2200
                ).toLocaleString()}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full bg-ink/15">
              <div
                className="h-full w-full origin-left bg-persimmon"
                style={{
                  transform: `scaleX(${Math.max(0.08, checklistRatio)})`,
                  transition: 'transform 200ms var(--ease-out)',
                }}
              />
            </div>
          </div>

          {/* 4 项取证勾选 */}
          <div className="divide-y divide-dotted divide-line-strong px-4">
            {DEFAULT_CHECKLIST_TASKS.map((task) => {
              const checked = checkedIds.includes(task.id);
              return (
                <label
                  key={task.id}
                  className="flex cursor-pointer items-start gap-2.5 py-3 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklistItem(task.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#1F4E5F]"
                  />
                  <span className="min-w-0">
                    <span
                      className={`block font-semibold ${
                        checked ? 'text-ink-faint line-through' : 'text-ink'
                      }`}
                    >
                      {task.label}
                      {checked && (
                        <span className="ml-1 inline-block font-mono text-[10px] font-bold text-forest no-underline">
                          已完成
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-ink/75">
                      {task.hint}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          {/* 12345 / 回单编号登记 */}
          <div className="border-t border-dashed border-line-strong bg-paper/80 px-4 py-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-[13px] font-bold text-ink">
                12345 / 回单进度回流
              </span>
              <span className="border border-forest/40 bg-forest-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-forest">
                {currentSnapshot?.complaint_status === 'resolved'
                  ? '已退款结案'
                  : currentSnapshot?.complaint_status === 'mediating'
                  ? '核查调解中'
                  : currentSnapshot?.complaint_status === 'submitted'
                  ? '已受理追踪中'
                  : '待回填编号'}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                value={sidebarReceiptNo}
                onChange={(e) => setSidebarReceiptNo(e.target.value)}
                placeholder="粘贴 12345 受理号 / 支付宝回单号"
                className="h-9 min-w-0 flex-1 border border-line-strong bg-card px-2.5 font-mono text-xs text-ink placeholder:text-ink-soft/75 focus:border-persimmon focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  handleReceiptWriteback({
                    receiptNo: sidebarReceiptNo.trim() || '12345已提交受理',
                    status: 'submitted',
                  })
                }
                className="ds-btn-paper h-9 shrink-0 px-3 font-mono text-xs font-bold text-persimmon-deep"
              >
                {sidebarReceiptSaved ? '已入档' : '登记'}
              </button>
            </div>
            {currentSnapshot?.complaint_receipt_no && (
              <div className="mt-1.5 truncate font-mono text-[11px] font-medium text-forest">
                ✓ 已存案卷：{currentSnapshot.complaint_receipt_no}
              </div>
            )}
          </div>

          {/* 快捷工具按钮 */}
          <div className="space-y-2 border-t border-line-strong bg-card px-4 py-3">
            <button
              type="button"
              onClick={() => {
                downloadFollowupIcs({
                  caseId: currentSnapshot?.case_id,
                  city: currentSnapshot?.city || city || '杭州',
                  deposit: currentSnapshot?.deposit || caseContext.depositAmount || 3000,
                  claimed: currentSnapshot?.claimed_deduction || caseContext.claimedDeduction || 2200,
                });
                setIcsTip(true);
                setTimeout(() => setIcsTip(false), 2000);
              }}
              className="ds-btn-ink inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 text-xs font-bold"
            >
              {icsTip ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已导出 .ics 日历提醒
                </>
              ) : (
                <>
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" /> 导出 24h/48h/7天日历 (.ics)
                </>
              )}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileChecklistOpen(false);
                  window.setTimeout(() => setSnapshotOpen(true), 80);
                }}
                className="ds-btn-paper min-h-[38px] px-2.5 text-xs font-semibold"
              >
                DS51 续办码
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileChecklistOpen(false);
                  navigatePageMode('statutes');
                }}
                className="ds-btn-paper min-h-[38px] px-2.5 text-xs font-semibold text-persimmon-deep"
              >
                查 {LAW_CORPUS_META.totalArticles} 条法典
              </button>
            </div>
          </div>

          {/* 3 步升级推进路线 */}
          <div className="border-t border-dashed border-line-strong bg-paper/60 px-4 py-3.5 text-xs">
            <div className="flex items-center justify-between pb-2">
              <span className="font-serif text-[13.5px] font-bold text-ink">
                3 步升级推进路线
              </span>
              <span className="font-mono text-[10.5px] text-persimmon-deep">按节点升级</span>
            </div>
            <ol className="space-y-2.5 text-[12px] leading-snug">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-ink font-mono text-[10px] font-bold text-card">
                  1
                </span>
                <div>
                  <strong className="font-semibold text-ink">今晚 20:00 前</strong>
                  <p className="text-ink/75">发第一/二档话术，让房东出示原始发票并锁定文字拒退证据。</p>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-persimmon font-mono text-[10px] font-bold text-white">
                  2
                </span>
                <div>
                  <strong className="font-semibold text-ink">逾期满 24 小时</strong>
                  <p className="text-ink/75">支付宝导《电子回单》，市民中心提交 12345 / 12315 并将受理号回填上方。</p>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center bg-forest font-mono text-[10px] font-bold text-white">
                  3
                </span>
                <div>
                  <strong className="font-semibold text-ink">满 7 天仍拒退</strong>
                  <p className="text-ink/75">「人民法院在线服务」立案小额诉讼（标的 1 万内诉讼费仅 50 元）。</p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </AdaptiveSheet>

      {/* 凭证原图全屏预览框（支持手机端下滑/右滑返回关闭） */}
      <AdaptiveSheet
        open={Boolean(lightboxImage)}
        ariaLabel="凭证原图预览"
        onClose={() => setLightboxImage(null)}
        maxWidthClass="sm:max-w-[740px]"
        headerTheme="card"
        title={
          <span className="block truncate font-serif text-sm font-bold text-ink">
            {lightboxImage?.caption || '凭证原图预览'}
          </span>
        }
      >
        {lightboxImage && (
          <div className="bg-paper p-3 pb-[calc(14px+env(safe-area-inset-bottom))] sm:pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption}
              className="mx-auto max-h-[75dvh] w-auto border border-line-strong object-contain"
            />
          </div>
        )}
      </AdaptiveSheet>
    </div>
  );
}
