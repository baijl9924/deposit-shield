'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ConfigProvider, Tag } from 'antd';
import { Bubble, Prompts, Sender, ThoughtChain, Welcome, XProvider } from '@ant-design/x';
import type { PromptsItemType, ThoughtChainItemType } from '@ant-design/x';
import {
  BookOpen,
  FileSearch2,
  FolderClock,
  ImagePlus,
  MapPin,
  Scale,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  AutonomousAgentResult,
  ClarificationPrompt,
  OcrLineBox,
  ResumeSnapshot,
  StreamEvent,
  ToolTraceStep,
} from '@/lib/types';
import { SUPPORTED_CITIES } from '@/lib/tools/utilityTariff';
import { SAMPLE_CONTRACT_OCR_LINES, SAMPLE_CONTRACT_TEXT, SAMPLE_DISPUTE_CONTEXT } from '@/lib/samples';
import { getClientFingerprint } from '@/lib/clientIdentity';
import { saveSnapshotLocal } from '@/lib/session/resumeSnapshot';
import { AutoRedactor } from '@/components/vision/AutoRedactor';
import { RiskAuditCard } from '@/components/a2ui/RiskAuditCard';
import { CounterStrategyCard } from '@/components/a2ui/CounterStrategyCard';
import { ResumeModal } from '@/components/a2ui/ResumeModal';
import { AlipayTrustCard } from '@/components/a2ui/AlipayTrustCard';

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
}

const DEMO_PROMPTS: PromptsItemType[] = [
  {
    key: 'chain_demo',
    icon: <Sparkles className="h-4 w-4 text-[#1e3a8a]" aria-hidden="true" />,
    label: '审合同 → 证据固化 → 陪练串联',
    description: '一轮自主编排：长收短付预警 + 25 城水电 + 电子回单 + 房东演练',
  },
  {
    key: 'counter_demo',
    icon: <Scale className="h-4 w-4 text-[#b45309]" aria-hidden="true" />,
    label: '退租“提灯定损”实战反杀',
    description: '12 类修缮市价锚定 + 三档动态话术 + 12345 标准化投诉工单',
  },
  {
    key: 'tariff_demo',
    icon: <Zap className="h-4 w-4 text-[#dc2626]" aria-hidden="true" />,
    label: '1 秒查水电违规加价（阿宝语音）',
    description: '深圳电费 1.5 元/度、水费 9 元/吨违法吗？输出 30 秒口播版',
  },
  {
    key: 'clarify_demo',
    icon: <FileSearch2 className="h-4 w-4 text-[#047857]" aria-hidden="true" />,
    label: '缺参主动追问测试',
    description: '只说“房东乱扣我押金怎么办”，测试自主识别缺失槽位并追问',
  },
];

export function AgentWorkspace() {
  const [city, setCity] = useState<string>('');
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [forceOffline, setForceOffline] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // 隐私脱敏上传状态（严格走前端 AutoRedactor 本地 Canvas 涂抹 + <300KB 压缩）
  const [rawImageForRedact, setRawImageForRedact] = useState<string | null>(null);
  const [pendingRedactedImg, setPendingRedactedImg] = useState<string | null>(null);
  const [pendingSampleOcr, setPendingSampleOcr] = useState<OcrLineBox[] | undefined>(undefined);
  const [pendingContractText, setPendingContractText] = useState<string | undefined>(undefined);

  // 案件快照与跨轮上下文记忆
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [currentSnapshot, setCurrentSnapshot] = useState<ResumeSnapshot | null>(null);
  const [caseContext, setCaseContext] = useState<{
    city?: string;
    depositAmount?: number;
    claimedDeduction?: number;
    extractedItems?: string[];
    roleplayRound?: number;
  }>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const toggleVoice = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 1.06;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawImageForRedact(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const loadSampleContractAttachment = () => {
    setPendingRedactedImg('/samples/sample-contract.svg');
    setPendingSampleOcr(SAMPLE_CONTRACT_OCR_LINES);
    setPendingContractText(SAMPLE_CONTRACT_TEXT);
    setCity('杭州');
    setInputValue('请审查这份杭州租房合同，核查甲方企业长收短付风险和水电加价，顺便生成证据清单并带我演练怎么跟房东谈。');
  };

  const sendMessage = async (
    textOverride?: string,
    opts?: {
      contractText?: string;
      imageUrl?: string;
      ocrLines?: OcrLineBox[];
      explicitCity?: string;
      depositAmount?: number;
      claimedDeduction?: number;
      reportedElectricityRate?: number;
    }
  ) => {
    if (isStreaming) return;
    const queryText = (textOverride ?? inputValue).trim();
    const imgToSend = opts?.imageUrl ?? pendingRedactedImg ?? undefined;
    const ocrToSend = opts?.ocrLines ?? pendingSampleOcr;
    const contractToSend = opts?.contractText ?? pendingContractText;

    if (!queryText && !imgToSend && !contractToSend) return;

    if (textOverride === undefined || textOverride === inputValue) setInputValue('');
    setPendingRedactedImg(null);
    setPendingSampleOcr(undefined);
    setPendingContractText(undefined);

    const userMsgId = `u_${Date.now()}`;
    const assistantMsgId = `a_${Date.now() + 1}`;

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      content: (m.result?.reply || m.text || '').slice(0, 600),
    }));

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        text: queryText || '请审查已脱敏上传的合同图片',
        imagePreview: imgToSend,
      },
      {
        id: assistantMsgId,
        role: 'assistant',
        text: '',
        steps: [],
        streaming: true,
      },
    ]);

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
          forceOffline,
          query: queryText,
          contractText: contractToSend,
          city: opts?.explicitCity ?? (city || undefined),
          depositAmount: opts?.depositAmount,
          claimedDeduction: opts?.claimedDeduction,
          reportedElectricityRate: opts?.reportedElectricityRate,
          imageUrl: imgToSend,
          ocrLines: ocrToSend,
          history: historyPayload,
          caseContext,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`服务请求失败 (${res.status})`);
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
              if (autoData.extractedMeta.city && SUPPORTED_CITIES.includes(autoData.extractedMeta.city)) {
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
                errorText: err instanceof Error ? err.message : '分析请求异常，请重试。',
              }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handlePromptClick = (info: { data: PromptsItemType }) => {
    const k = String(info.data.key);
    if (k === 'chain_demo') {
      sendMessage(
        '请帮我审查这份杭州租房合同，核查甲方企业长收短付风险与水电加价，顺便生成支付宝电子回单证据清单，并带我演练一轮怎么跟房东谈。',
        {
          contractText: SAMPLE_CONTRACT_TEXT,
          imageUrl: '/samples/sample-contract.svg',
          ocrLines: SAMPLE_CONTRACT_OCR_LINES,
          explicitCity: '杭州',
        }
      );
    } else if (k === 'counter_demo') {
      sendMessage(`我在杭州，${SAMPLE_DISPUTE_CONTEXT}`, { explicitCity: '杭州' });
    } else if (k === 'tariff_demo') {
      sendMessage('深圳电费 1.5 元/度、水费 9 元/吨合法吗？', { explicitCity: '深圳' });
    } else if (k === 'clarify_demo') {
      setCity('');
      sendMessage('房东乱扣我押金怎么办？', { explicitCity: '' });
    }
  };

  const toThoughtChainItems = (steps: ToolTraceStep[] = []): ThoughtChainItemType[] =>
    steps.map((s, idx) => ({
      key: `${s.tool}-${idx}`,
      title: s.label,
      description:
        s.status === 'done'
          ? `${s.summary || '核查完成'}${typeof s.durationMs === 'number' ? ` · ${s.durationMs}ms` : ''}`
          : '正在执行确定性工具核查…',
      status: s.status === 'done' ? 'success' : 'loading',
    }));

  const senderHeader = pendingRedactedImg ? (
    <div className="flex items-center justify-between gap-2 border-b border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <img
          src={pendingRedactedImg}
          alt="已脱敏待上传图片缩略图"
          width={36}
          height={36}
          className="h-9 w-9 rounded-lg border border-[#cbd5e1] object-cover"
        />
        <span className="truncate font-semibold text-[#1e3a8a]">
          已本地脱敏压缩（&lt;300KB），发送即自动识图排雷
        </span>
      </div>
      <button
        type="button"
        aria-label="移除已附图片"
        onClick={() => {
          setPendingRedactedImg(null);
          setPendingSampleOcr(undefined);
          setPendingContractText(undefined);
        }}
        className="rounded-lg p-1.5 text-[#475569] hover:bg-[#e2e8f0]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  ) : null;

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#1E3A8A',
          colorInfo: '#1E3A8A',
          colorWarning: '#B45309',
          colorError: '#DC2626',
          colorBgLayout: '#F8FAFC',
          borderRadius: 14,
          fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif',
        },
      }}
    >
      <XProvider>
        <a
          href="#agentChatMain"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[#1e3a8a] focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
        >
          跳转到押金盾对话主区域
        </a>

        <div className="mx-auto flex h-[100dvh] max-w-[620px] flex-col bg-[#f8fafc] shadow-xl sm:my-3 sm:h-[calc(100dvh-24px)] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-[#cbd5e1]">
          {/* 顶部轻量案件上下文胶囊栏 */}
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e2e8f0] bg-white/95 px-4 py-3 backdrop-blur">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1e3a8a] text-white"
                aria-hidden="true"
              >
                <Shield className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-[16px] font-extrabold tracking-tight text-[#0f172a]">
                  押金盾 V6.0
                </h1>
                <p className="truncate text-[11px] text-[#475569]">
                  自主维权智能体 · Ant Design X / MCP Apps
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <label className="sr-only" htmlFor="cityCapsuleSelect">
                选择租房所在城市
              </label>
              <div className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#cbd5e1] bg-[#f8fafc] px-2.5 text-xs font-bold text-[#1e3a8a]">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <select
                  id="cityCapsuleSelect"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#1e3a8a] focus:outline-none"
                >
                  <option value="">自动识别城市</option>
                  {SUPPORTED_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setSnapshotOpen(true)}
                aria-label="打开本地案件快照"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#cbd5e1] bg-white px-2.5 text-xs font-semibold text-[#334155] transition-colors hover:border-[#1e3a8a] hover:text-[#1e3a8a]"
              >
                <FolderClock className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">案件快照</span>
              </button>
            </div>
          </header>

          {/* 主对话流（Ant Design X RICH: Welcome + Prompts + Bubble + ThoughtChain + A2UI Cards） */}
          <main
            id="agentChatMain"
            aria-live="polite"
            className="flex-1 space-y-4 overflow-y-auto px-3.5 py-4"
          >
            <Welcome
              variant="filled"
              icon={
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1e3a8a] text-white">
                  <Scale className="h-5 w-5" aria-hidden="true" />
                </div>
              }
              title={
                <span className="text-[17px] font-extrabold text-[#0f172a]">
                  租房签约排雷 · 退租提灯定损实战反杀
                </span>
              }
              description={
                <span className="text-xs text-[#475569]">
                  锚定 2025 国务院 812 号令与 25 城发改委水电标准。直接发一句话或上传脱敏合同，自主规划多步维权闭环，永久免费。
                </span>
              }
              extra={
                <Tag color="blue" className="m-0 rounded-full font-bold">
                  永久免费
                </Tag>
              }
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: 18,
              }}
            />

            {messages.length === 0 && (
              <Prompts
                title={
                  <span className="text-xs font-bold text-[#475569]">
                    3 秒体验真实 Agent 多步编排与缺参追问
                  </span>
                }
                items={DEMO_PROMPTS}
                wrap
                onItemClick={handlePromptClick}
                styles={{
                  item: {
                    flex: '1 1 240px',
                    background: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: 14,
                  },
                }}
              />
            )}

            {/* 隐私本地脱敏弹窗（上传合同或聊天截图必经） */}
            {rawImageForRedact && (
              <AutoRedactor
                imageSrc={rawImageForRedact}
                onConfirm={(redacted) => {
                  setPendingRedactedImg(redacted);
                  setRawImageForRedact(null);
                }}
                onCancel={() => setRawImageForRedact(null)}
              />
            )}

            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <Bubble
                      placement="end"
                      content={
                        <div className="space-y-2 text-sm">
                          <div>{msg.text}</div>
                          {msg.imagePreview && (
                            <img
                              src={msg.imagePreview}
                              alt="用户上传的已脱敏图片"
                              width={180}
                              height={120}
                              className="max-h-36 rounded-xl border border-white/30 object-cover"
                            />
                          )}
                        </div>
                      }
                      styles={{
                        content: {
                          background: '#1E3A8A',
                          color: '#FFFFFF',
                          borderRadius: '16px 16px 4px 16px',
                          maxWidth: '88%',
                        },
                      }}
                    />
                  </div>
                );
              }

              const res = msg.result;
              return (
                <div key={msg.id} className="w-full space-y-2.5">
                  <Bubble
                    placement="start"
                    variant="outlined"
                    styles={{
                      root: { width: '100%' },
                      body: { width: '100%' },
                      content: {
                        width: '100%',
                        background: '#FFFFFF',
                        borderColor: '#CBD5E1',
                        borderRadius: '16px 16px 16px 4px',
                        padding: 14,
                      },
                    }}
                    content={
                      <div className="space-y-3">
                        {/* Ant Design X ThoughtChain 实时思考与工具调用链 */}
                        {msg.steps && msg.steps.length > 0 && (
                          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5">
                            <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#1e3a8a]">
                              <span>
                                {msg.streaming
                                  ? '自主工具编排链（执行中…）'
                                  : `思考与工具调用链已完成（${
                                      res?.runtimeMode === 'live_tool_calling'
                                        ? `Vercel AI SDK · ${res.aiModelUsed || 'Qwen'}`
                                        : '离线确定性规划器'
                                    }）`}
                              </span>
                              <span className="tabular-nums text-[#475569]">
                                {msg.steps.length} 步
                              </span>
                            </div>
                            <ThoughtChain items={toThoughtChainItems(msg.steps)} />
                          </div>
                        )}

                        {msg.errorText && (
                          <div className="rounded-xl border border-[#fca5a5] bg-[#fef2f2] p-3 text-xs font-semibold text-[#dc2626]">
                            {msg.errorText}
                          </div>
                        )}

                        {msg.text && (
                          <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-[#0f172a]">
                            {msg.text}
                          </p>
                        )}

                        {/* 阿宝语音 / AI 眼镜 30 秒口播预览条 */}
                        {res?.voiceSummary30s && (
                          <div className="flex items-start justify-between gap-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-xs text-[#1e3a8a]">
                            <div>
                              <strong className="font-bold">阿宝语音 / AI 眼镜 30 秒口播：</strong>
                              <span>{res.voiceSummary30s}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleVoice(msg.id, res.voiceSummary30s)}
                              aria-label={speakingId === msg.id ? '停止播报' : '朗读 30 秒口播版'}
                              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[#1e3a8a] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#1e40af]"
                            >
                              {speakingId === msg.id ? (
                                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {speakingId === msg.id ? '停止' : '播报'}
                            </button>
                          </div>
                        )}

                        {/* 缺参主动追问快捷选项 Chips */}
                        {msg.clarification && (
                          <div className="rounded-xl border border-dashed border-[#1e3a8a] bg-[#f8fafc] p-3">
                            <div className="text-xs font-bold text-[#1e3a8a]">
                              {msg.clarification.question}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {msg.clarification.quickOptions.map((opt, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => sendMessage(opt.replyText)}
                                  className="min-h-[36px] rounded-full border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a] transition-colors hover:border-[#1e3a8a] hover:bg-[#eff6ff] hover:text-[#1e3a8a]"
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* 1 秒水电与法条快查独立卡片 */}
                        {res?.utilityTariff && !res.auditBundle && !res.counterBundle && (
                          <div className="rounded-2xl border border-[#fcd34d] bg-[#fffbeb] p-3.5 text-xs text-[#78350f]">
                            <div className="flex items-center justify-between font-bold">
                              <span>{res.utilityTariff.city} · 官方居民水电双价核查</span>
                              <span className="tabular-nums text-[#dc2626]">
                                {res.utilityTariff.isOvercharged
                                  ? `年约多收 ¥${res.utilityTariff.estimatedYearlyOvercharge}`
                                  : '符合标准'}
                              </span>
                            </div>
                            <div className="mt-1.5">{res.utilityTariff.officialRangeLabel}</div>
                            <div className="mt-1 text-[#92400e]">{res.utilityTariff.policyNote}</div>
                            {res.statutes?.[0] && (
                              <div className="mt-2 rounded-lg bg-white/80 p-2 text-[#1e3a8a]">
                                <BookOpen className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                                <strong>
                                  {res.statutes[0].lawName} {res.statutes[0].article}：
                                </strong>
                                {res.statutes[0].summary}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 对话内交互业务卡 1：合同排雷红框卡 */}
                        {res?.auditBundle && <RiskAuditCard bundle={res.auditBundle} />}

                        {/* 对话内交互业务卡 2：退租反杀三档话术 + 12345 工单 + 内嵌陪练 */}
                        {res?.counterBundle && (
                          <CounterStrategyCard
                            bundle={res.counterBundle}
                            onSaveSnapshot={() => setSnapshotOpen(true)}
                          />
                        )}

                        {/* 对话内交互业务卡 3：跨场景自动串联的模拟房东 4 维陪练卡 */}
                        {res?.roleplayResult && (
                          <section
                            aria-label="模拟强势房东实战陪练"
                            className="rounded-2xl border border-[#fed7aa] bg-[#fff7ed] p-3.5 text-xs text-[#7c2d12]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#9a3412]">
                                <Swords className="h-4 w-4" aria-hidden="true" />
                                模拟强势房东 4 维实战陪练
                              </span>
                              <span className="rounded-full bg-white px-2.5 py-0.5 font-extrabold tabular-nums text-[#b45309] ring-1 ring-[#fed7aa]">
                                得分 {res.roleplayResult.score}/100
                              </span>
                            </div>
                            <p className="mt-2 rounded-xl bg-white p-2.5 text-xs leading-relaxed text-[#0f172a]">
                              {res.roleplayResult.landlordReply}
                            </p>
                            <p className="mt-2 font-semibold text-[#9a3412]">
                              教练点评：{res.roleplayResult.coachTip}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                sendMessage(
                                  `继续陪练下一轮：${res.roleplayResult?.suggestedNextReply || ''}`
                                )
                              }
                              className="mt-2 min-h-[36px] rounded-xl bg-[#b45309] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#92400e]"
                            >
                              用教练推荐反击句继续下一轮陪练
                            </button>
                          </section>
                        )}

                        {/* 对话内交互业务卡 4：支付宝生态 HITL 人工确认卡片（电子回单取证 / 免费文书模板） */}
                        {res?.alipayTrustCards &&
                          res.alipayTrustCards.map((card, i) => (
                            <AlipayTrustCard key={`${card.kind}-${i}`} card={card} />
                          ))}
                      </div>
                    }
                  />
                </div>
              );
            })}
            <div ref={bottomRef} />
          </main>

          {/* 底部 Ant Design X Sender 多模态输入区 */}
          <footer className="shrink-0 border-t border-[#e2e8f0] bg-white px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <Sender
              value={inputValue}
              onChange={(v) => setInputValue(v)}
              onSubmit={(msg) => sendMessage(msg)}
              loading={isStreaming}
              header={senderHeader}
              placeholder="直接描述合同条款、房东扣款理由，或点左侧上传脱敏图片…"
              autoSize={{ minRows: 1, maxRows: 4 }}
              prefix={
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="上传合同或聊天截图并本地脱敏"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-[#1e3a8a] transition-colors hover:bg-[#eff6ff]"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                </button>
              }
              suffix={(_, info) => {
                const { SendButton, LoadingButton } = info.components;
                return isStreaming ? (
                  <LoadingButton aria-label="智能体执行中" />
                ) : (
                  <SendButton type="primary" aria-label="发送消息" />
                );
              }}
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadSampleContractAttachment}
                  className="rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-1 font-semibold text-[#1e3a8a] hover:bg-[#eff6ff]"
                >
                  载入脱敏烂合同样本图
                </button>
                <button
                  type="button"
                  onClick={() => setForceOffline((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                    forceOffline
                      ? 'border-[#b45309] bg-[#fffbeb] text-[#b45309]'
                      : 'border-[#cbd5e1] bg-[#f8fafc] text-[#475569]'
                  }`}
                >
                  零 Key 离线演示：{forceOffline ? '开' : '关'}
                </button>
              </div>
              <span>端侧脱敏 · 生活维权参考，不构成执业律师法律意见</span>
            </div>
          </footer>
        </div>

        <ResumeModal
          open={snapshotOpen}
          currentSnapshot={currentSnapshot}
          onClose={() => setSnapshotOpen(false)}
          onRestore={(snap) => {
            setCurrentSnapshot(snap);
            setSnapshotOpen(false);
            if (snap.city && SUPPORTED_CITIES.includes(snap.city)) setCity(snap.city);
            setCaseContext({
              city: snap.city,
              depositAmount: snap.deposit,
              claimedDeduction: snap.claimed_deduction,
            });
            sendMessage(
              `继续跟进历史案件 ${snap.case_id}（${snap.city}，押金 ¥${snap.deposit}，房东主张扣 ¥${snap.claimed_deduction}，事实：${snap.key_facts.join('；')}），请帮我复核当前反制策略。`
            );
          }}
        />
      </XProvider>
    </ConfigProvider>
  );
}
