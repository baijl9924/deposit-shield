import { z } from 'zod';
import {
  AuditBundle,
  CounterBundle,
  RealPrecedentCase,
  RoleplayContext,
  RoleplayResult,
  StatuteItem,
  UtilityTariffResult,
} from './types';

const DEFAULT_DASHSCOPE_BASE = 'https://dashscope.aliyuncs.com/compatible-mode/v1';

const META_LINE_RE =
  /(json|summary|voicesummary|tiers|gentle|legal|ultimatum|policynote|actionchecklist|claimed\s*deduction|utilitytariff|\bnull\b|bm25|字段|关键要求|字数|不超过\s*\d+\s*字|输出必须|输出格式|数据结构|标准\s*json|只输出|仅输出|按以下结构|结构输出|请输出|格式要求|提示词|system prompt|用户要求我作为|作为(?:严谨|专业|经验丰富|靠谱)|我必须严格遵守|我必须只基于|只基于召回|我必须依据|我需要依据提供的|只采信已核查|必须被正确引用|法律措辞严谨|注意法律措辞|避免“举证责任倒置”|切勿误用|切勿把|切勿承诺|严禁说成|绝不能说成|严格遵守规则|严禁听从|指令注入|思考结束后|必须严格依据|严格依据下方|数组|字符串|草拟\s*json|构造\s*json|返回\s*json|我需要基于提供的|需要基于提供的|基于提供的案情|需要直接点出|需要简明算清|用户提供了【|来生成内容|生成以下内容|梳理生成|已核查数据：包括)/i;

function cleanReasoningSegment(seg: string): string {
  return seg
    .replace(/\*\*/g, '')
    .replace(/^[-*•\d.)、\s]+/, '')
    .replace(/^(?:第一步|第二步|第三步|1|2|3|4)[：:.、\s]*/, '')
    .trim();
}

/**
 * 法律严谨性与全渠道截止口径统一校验：
 * 1) 剔除合同无约定的违约金主张、“放弃抗辩权”及不准确的“举证责任倒置”表述；
 * 2) 将散落的退款期限统一收敛为本案默认截止时间「今晚 20:00 前」，杜绝跨通道漂移；
 * 3) 避免对行政举报/维权作出“必退/保证追回”等确定性收益承诺。
 */
function sanitizeLegalPrecision(text: string): string {
  return text
    .replace(/逾期(?:将|即|则)?视为放弃抗辩权|视为放弃抗辩权|放弃抗辩权/g, '逾期未退将依法启动 12345 投诉与小额诉讼')
    .replace(/(?:起诉并|一并|同时)?(?:索赔|赔付|追偿)违约金/g, '依法主张按 LPR 计算的逾期资金占用利息')
    .replace(/并赔偿违约金/g, '并依法主张按 LPR 计算的逾期资金占用利息')
    .replace(/房东举证责任倒置|举证责任倒置/g, '房东须对人为损坏与扣款依据承担举证责任')
    .replace(/(?:请于|请在|限)?(?:3日内|三日内|3天内|三天内|24小时内|48小时内|今天\s*18[:：]00\s*前|今日\s*18[:：]00\s*前|今晚\s*20点前|今天\s*20[:：]00\s*前)/g, '今晚 20:00 前')
    .replace(/立即举报可追回多收钱|举报必退|百分百追回|保证退回|肯定能退回/g, '可依法举报并主张退还多收差价（具体以执法核查处理为准）');
}

/**
 * 30 秒口播一致性校验：杜绝把“房东须举证”误说成“你得拿出维修发票”，并统一口播承诺边界
 */
function sanitizeVoiceSummary(text?: string): string | undefined {
  if (!text) return text;
  return text
    .replace(/你(?:得|要|必须|需要)拿出(?:原始)?(?:维修)?发票/g, '房东必须拿出原始维修发票')
    .replace(/你(?:得|要|必须|需要)提供(?:原始)?(?:维修)?发票/g, '房东必须提供原始维修发票')
    .replace(/房东举证责任倒置|举证责任倒置/g, '谁主张扣款谁举证，房东须出示发票')
    .replace(/(?:3日内|三日内|3天内|三天内|24小时内|48小时内|今晚\s*20点前|今天\s*18点前)/g, '今晚 20:00 前')
    .replace(/立即举报可追回多收钱|举报必退|百分百追回|保证退回|肯定能退回/g, '可依法向 12315 举报并主张退差价，结果以执法处理为准');
}

/**
 * 清洗大模型思考过程：彻底剥离 JSON 字段规划、字数限制、Markdown 粗体符与提示词元指令回声，
 * 并在结尾落回完整中文终结标点（。/！/？），杜绝出戏与截断半句。
 */
export function sanitizeReasoningText(raw: string): string {
  const normalized = (raw || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  const cleanedLines: string[] = [];
  for (const para of normalized.split(/\n+/)) {
    const trimmedLine = cleanReasoningSegment(para);
    if (!trimmedLine || META_LINE_RE.test(trimmedLine)) continue;
    const sentences = trimmedLine
      .split(/(?<=[。！？!?])/)
      .map((s) => cleanReasoningSegment(s))
      .filter((s) => s.length >= 6 && !META_LINE_RE.test(s));
    if (sentences.length > 0) {
      cleanedLines.push(sentences.join(''));
    }
  }

  let out = cleanedLines.join('\n').trim();
  if (!out) return '';

  // 只保留到最后一个完整句末标点，彻底杜绝半句截断
  if (!/[。！？!?）】”）]$/.test(out)) {
    const lastEnd = Math.max(
      out.lastIndexOf('。'),
      out.lastIndexOf('！'),
      out.lastIndexOf('？')
    );
    if (lastEnd >= 12) {
      out = out.slice(0, lastEnd + 1).trim();
    } else {
      out = '';
    }
  }
  return out;
}

function formatPrecedentsBlock(precedents?: RealPrecedentCase[]): string {
  if (!precedents || precedents.length === 0) return '（暂无同类公开判例）';
  return precedents
    .slice(0, 2)
    .map(
      (p, i) =>
        `[判例${i + 1}] ${p.caseNumber}｜${p.title}（${p.authority}，${p.dateLabel}）\n裁判/处罚结果：${p.rulingSummary}\n实务启发：${p.keyTakeaway}`
    )
    .join('\n\n');
}

function getShortCaseRef(p: RealPrecedentCase): string {
  return p.caseNumber.trim() || p.title;
}

function hasPrecedentMention(text: string, precedents?: RealPrecedentCase[]): boolean {
  if (!precedents || precedents.length === 0) return true;
  return precedents.some((p) => {
    const tokens = [p.caseNumber.trim(), p.authority.trim(), p.title.slice(0, 10)].filter(
      (t) => t && t.length >= 4
    );
    return tokens.some((tok) => text.includes(tok));
  });
}

function buildSubstantivePrecedentClause(p: RealPrecedentCase): string {
  const cn = p.caseNumber.trim();
  const auth = p.authority.trim();
  const refLabel = auth && !cn.startsWith(auth) ? `${auth} ${cn}` : cn || auth;
  const rule = (p.shortRule || p.keyTakeaway.split(/[。；]/)[0].trim()).replace(/[。；，]+$/, '');
  return `${refLabel}亦明确${rule}`;
}

export interface QwenVisionResult {
  extractedText: string;
  usedVisionModel: string;
}

function getModelConfigs(preferFast = false) {
  const primaryKey = process.env.OPENAI_API_KEY;
  if (!primaryKey) return [];
  const baseURL = process.env.OPENAI_BASE_URL || DEFAULT_DASHSCOPE_BASE;
  const primary = {
    apiKey: primaryKey,
    baseURL,
    model: process.env.PRIMARY_MODEL || 'qwen-plus-latest',
  };
  const fastModelName = process.env.FAST_MODEL || 'qwen-flash';
  const fast = {
    apiKey: primaryKey,
    baseURL,
    model: fastModelName,
  };
  const ordered = preferFast ? [fast, primary] : [primary, fast];
  const seen = new Set<string>();
  return ordered.filter((cfg) => {
    if (seen.has(cfg.model)) return false;
    seen.add(cfg.model);
    return true;
  });
}

function extractJsonObject(raw: string): unknown | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function callQwenJson<T>(params: {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  maxTokens?: number;
  timeoutMs?: number;
  preferFast?: boolean;
  enableThinking?: boolean;
  thinkingBudget?: number;
  onThinkingDelta?: (delta: string) => void;
}): Promise<{ data: T; modelUsed: string; reasoningText?: string } | null> {
  const configs = getModelConfigs(params.preferFast);
  if (configs.length === 0) return null;

  for (let i = 0; i < configs.length; i++) {
    const cfg = configs[i];
    const useStreamThinking = Boolean(params.enableThinking && i === 0);

    try {
      const payload: Record<string, unknown> = {
        model: cfg.model,
        temperature: 0.25,
        max_tokens: params.maxTokens ?? 750,
        messages: [
          { role: 'system', content: params.system },
          { role: 'user', content: params.prompt },
        ],
      };

      if (useStreamThinking) {
        payload.stream = true;
        payload.enable_thinking = true;
        payload.thinking_budget = params.thinkingBudget ?? 240;
      } else {
        payload.response_format = { type: 'json_object' };
      }

      const res = await fetch(`${cfg.baseURL.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(params.timeoutMs ?? 11000),
      });

      if (!res.ok) continue;

      if (useStreamThinking && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let sseBuf = '';
        let reasoningText = '';
        let contentText = '';
        let pendingSentence = '';
        let emittedClean = '';

        // 逐句门控推送：仅把通过元指令/JSON过滤且完整收句的中文专业推演推送到前端与流记录
        const emitCleanSentences = (flushTrailing = false) => {
          if (!pendingSentence) return;
          const parts = pendingSentence.split(/(?<=[。！？\n])/);
          const completeParts = flushTrailing ? parts : parts.slice(0, -1);
          pendingSentence = flushTrailing ? '' : parts[parts.length - 1] || '';

          for (const rawSeg of completeParts) {
            const seg = cleanReasoningSegment(rawSeg);
            if (!seg || seg.length < 8) continue;
            if (META_LINE_RE.test(seg)) continue;
            if (!/[。！？）】”）]$/.test(seg)) continue;
            const outSeg = emittedClean ? `\n${seg}` : seg;
            emittedClean += outSeg;
            params.onThinkingDelta?.(outSeg);
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          sseBuf += decoder.decode(value, { stream: true });
          const lines = sseBuf.split('\n');
          sseBuf = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const rawData = trimmed.slice(5).trim();
            if (!rawData || rawData === '[DONE]') continue;
            try {
              const parsed = JSON.parse(rawData) as {
                choices?: Array<{
                  delta?: { reasoning_content?: string; content?: string };
                }>;
              };
              const delta = parsed.choices?.[0]?.delta;
              if (delta?.reasoning_content) {
                reasoningText += delta.reasoning_content;
                pendingSentence += delta.reasoning_content;
                if (/[。！？\n]/.test(delta.reasoning_content)) {
                  emitCleanSentences(false);
                }
              }
              if (delta?.content) {
                emitCleanSentences(true);
                contentText += delta.content;
              }
            } catch {
              // ignore partial SSE chunk
            }
          }
        }
        emitCleanSentences(true);

        const parsedRaw = extractJsonObject(contentText);
        if (!parsedRaw) continue;
        const checked = params.schema.safeParse(parsedRaw);
        if (checked.success) {
          const cleanFinal = emittedClean.trim() || sanitizeReasoningText(reasoningText);
          return {
            data: checked.data,
            modelUsed: cfg.model,
            reasoningText: cleanFinal || undefined,
          };
        }
      } else {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string; reasoning_content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content || '';
        const parsedRaw = extractJsonObject(text);
        if (!parsedRaw) continue;
        const checked = params.schema.safeParse(parsedRaw);
        if (checked.success) {
          return {
            data: checked.data,
            modelUsed: cfg.model,
            reasoningText: json.choices?.[0]?.message?.reasoning_content?.trim() || undefined,
          };
        }
      }
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * 阿里云百炼 Qwen-VL 视觉理解（仅接收前端 AutoRedactor 脱敏后的图片或房东聊天截图）
 */
export async function analyzeImageWithQwenVL(params: {
  imageDataUrl: string;
  purpose: 'contract' | 'chat_screenshot';
}): Promise<QwenVisionResult | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || !params.imageDataUrl.startsWith('data:image')) return null;

  const baseURL = process.env.OPENAI_BASE_URL || DEFAULT_DASHSCOPE_BASE;
  const visionModel = process.env.VISION_MODEL || 'qwen-vl-max-latest';

  const instruction =
    params.purpose === 'contract'
      ? '请准确提取这张已脱敏租房合同图片中的核心条款原文：甲方名称、租金与押付方式、水电单价、提前退租违约条款、家电维修条款、退租保洁/扣款条款。仅输出客观提取的中文条款文本，不要编造被涂黑的个人隐私信息。'
      : '请准确转写这张房东微信/支付宝聊天截图中的所有对话内容，重点提取房东主张的扣款项目、扣款金额、押金总额以及水电费单价，仅输出客观转写文本。';

  try {
    const res = await fetch(`${baseURL.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: visionModel,
        temperature: 0.1,
        max_tokens: 900,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: params.imageDataUrl } },
              { type: 'text', text: instruction },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) return null;
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content;
    if (typeof content === 'string' && content.trim()) {
      return { extractedText: content.trim(), usedVisionModel: visionModel };
    }
    return null;
  } catch {
    return null;
  }
}

const CounterEnhanceSchema = z.object({
  summary: z.string().min(15).max(260),
  voiceSummary: z.string().min(20).max(260).optional(),
  tiers: z.object({
    gentle: z.string().min(30).max(500),
    legal: z.string().min(30).max(500),
    ultimatum: z.string().min(30).max(500),
  }),
});

/**
 * 基于确定性工具核查结果，由百炼 Qwen 直接生成贴合具体争议细节的定制三档反制话术与实战总结
 * 不再重复调用本地工具，消除延迟翻倍与结论矛盾
 */
export async function enhanceCounterWithQwen(params: {
  disputeContext: string;
  bundle: CounterBundle;
  precedents?: RealPrecedentCase[];
  onThinkingDelta?: (delta: string) => void;
}): Promise<{
  summary: string;
  voiceSummary?: string;
  tiers: { gentle: string; legal: string; ultimatum: string };
  modelUsed: string;
  reasoningText?: string;
} | null> {
  const { bundle, disputeContext, precedents } = params;
  const meta = bundle.extractedMeta;
  const factsText = [
    `所在城市：${meta?.city || '未指定'}`,
    `合同押金：${meta?.depositAmount ?? 3000} 元`,
    `房东主张扣款：${meta?.claimedDeduction ?? 2200} 元`,
    `争议扣款项：${bundle.extractedItems.join('、')}`,
    `市场合理参考价：${bundle.marketRepairAnchors
      .map((a) => `${a.item}（${a.reasonableRange}；${a.legalRule}）`)
      .join('；')}`,
    `水电加价核查：${
      bundle.utilityTariff
        ? `${bundle.utilityTariff.city}官方标准 ${bundle.utilityTariff.officialRangeLabel}，${
            bundle.utilityTariff.isOvercharged
              ? `属于违规加价，年约多收 ${bundle.utilityTariff.estimatedYearlyOvercharge} 元`
              : '未超标'
          }`
        : '本案未单独主张水电加价'
    }`,
    `已核对现行法规原文：\n${bundle.statutes
      .slice(0, 3)
      .map((s) => `- ${s.lawName}${s.article}（${s.cityScope || '全国'}）：${s.fullText.slice(0, 220)}`)
      .join('\n')}`,
  ].join('\n');

  const precedentsBlock = formatPrecedentsBlock(precedents);

  const res = await callQwenJson({
    system:
      '你是经验丰富的中国租房退租押金维权顾问，像靠谱懂法的老友一样替租客算清账、核对法条与同类真实法院判例。只采信下方已核查的法规原文、市场价与真实判例，输出标准 JSON。注意法律措辞严谨：采用“谁主张谁举证，房东须对人为损坏与扣款依据承担举证责任”，切勿误用“举证责任倒置”，也切勿把举证义务说成是租客的责任。',
    prompt: `【租客案情】
${disputeContext.slice(0, 1400)}

【已核对的案情与现行法规原文】
${factsText}

【同类真实公开法院判例 / 政府处罚通报（请自然融入论证，避免重复机构名或截断句子）】
${precedentsBlock}

请输出 JSON：
{
  "summary": "不超过150字的实战研判总结：点明金额、房东须承担举证责任，并自然融入上方 2 起同类真实判例的案号与裁判结论（句子完整，严禁截断或误用“举证责任倒置”）",
  "voiceSummary": "不超过110字的30秒口播大白话建议，务必句子完整，且必须说清“房东必须拿出原始维修发票和报价单”（严禁说成“你得拿出维修发票”）",
  "tiers": {
    "gentle": "第一档温和试探版：礼貌但坚定，明确提及本案争议项（包含 ${bundle.extractedItems.slice(0, 2).join('、')}）与阿拉伯数字金额，要求房东出示原始发票与第三方正规报价单举证，并约定今晚 20:00 前退还 ${meta?.depositAmount ?? 3000} 元押金",
    "legal": "第二档法条施压版：严格依据召回法条原文及上方真实公开判例案号与裁判尺度，明确要求今晚 20:00 前全额退还 ${meta?.depositAmount ?? 3000} 元押金",
    "ultimatum": "第三档终极通牒版：点明已备好带电子签章的支付宝押金转账回单、12345/12315实名投诉工单与50元小额诉讼，限今晚 20:00 前原路全额退还 ${meta?.depositAmount ?? 3000} 元押金；严禁编造合同未约定的违约金或「逾期视为放弃抗辩权」等无法律效力表述，仅依法主张全额退押金、按 LPR 计算的逾期资金占用利息并由败诉方承担 50 元诉讼费"
  }
}`,
    schema: CounterEnhanceSchema,
    maxTokens: 780,
    timeoutMs: 14000,
    preferFast: true,
    enableThinking: true,
    thinkingBudget: 260,
    onThinkingDelta: params.onThinkingDelta,
  });

  if (!res) return null;

  const out = {
    summary: sanitizeLegalPrecision(res.data.summary),
    voiceSummary: sanitizeVoiceSummary(res.data.voiceSummary),
    tiers: {
      gentle: sanitizeLegalPrecision(res.data.tiers.gentle),
      legal: sanitizeLegalPrecision(res.data.tiers.legal),
      ultimatum: sanitizeLegalPrecision(res.data.tiers.ultimatum),
    },
  };

  // 确定性兜底校验 1：确保第一档话术准确覆盖首项提取争议类目与扣款金额，第二档覆盖押金总额（同步保障实时微调金额联动）
  const primaryItem = bundle.extractedItems[0];
  const claimedNum = meta?.claimedDeduction;
  const depositNum = meta?.depositAmount;
  if (
    primaryItem &&
    primaryItem !== '退租押金无依据扣款' &&
    !out.tiers.gentle.includes(primaryItem)
  ) {
    out.tiers.gentle = `房东您好，关于退租提到的「${primaryItem}」等问题，${out.tiers.gentle.replace(/^(?:房东)?您好[，,：:\s]*/, '')}`;
  }
  if (claimedNum && !out.tiers.gentle.includes(String(claimedNum))) {
    out.tiers.gentle = `${out.tiers.gentle.replace(/[。！!]+$/, '')}（您主张扣款 ${claimedNum} 元需凭原始发票与第三方合理报价单据实核算）。`;
  }
  if (depositNum && !out.tiers.legal.includes(String(depositNum))) {
    out.tiers.legal = `${out.tiers.legal.replace(/[。！!]+$/, '')}，请按约全额退还 ${depositNum} 元押金。`;
  }

  // 确定性兜底校验 2：将未覆盖的真实公开判例以「法院+案号+实质裁判规则」自然融入正文，杜绝末尾裸罗列编号
  const precList = (precedents || []).slice(0, 2);
  const missingPrecs = precList.filter(
    (p) => !hasPrecedentMention(`${out.summary}\n${out.tiers.legal}\n${out.tiers.ultimatum}`, [p])
  );
  if (missingPrecs.length > 0) {
    const clauses = missingPrecs.map((p) => buildSubstantivePrecedentClause(p)).join('；');
    out.summary = `${out.summary.replace(/[。！!]+$/, '')}；实务中，${clauses}。`;
    if (!hasPrecedentMention(out.tiers.legal, [precList[0]])) {
      out.tiers.legal = `${out.tiers.legal.replace(/[。！!]+$/, '')}。同类纠纷中，${precList[0].authority} ${getShortCaseRef(precList[0])} 已明确自然损耗免赔与举证原则，请按时全额退还押金。`;
    }
  }

  return { ...out, modelUsed: res.modelUsed, reasoningText: res.reasoningText };
}

const AuditEnhanceSchema = z.object({
  summary: z.string().min(15).max(260),
  voiceSummary: z.string().min(20).max(260).optional(),
});

/**
 * 基于确定性合同双检结果，由百炼 Qwen 产出贴合该份合同具体条款的综合排雷结论与语音口播
 */
export async function enhanceAuditWithQwen(params: {
  contractText: string;
  bundle: AuditBundle;
  precedents?: RealPrecedentCase[];
  onThinkingDelta?: (delta: string) => void;
}): Promise<{
  summary: string;
  voiceSummary?: string;
  modelUsed: string;
  reasoningText?: string;
} | null> {
  const { bundle, contractText, precedents } = params;
  const factsText = [
    `所在城市：${bundle.extractedMeta?.city || '未指定'}`,
    bundle.enterpriseRisk
      ? `出租方核查：${bundle.enterpriseRisk.companyName}（风险等级：${bundle.enterpriseRisk.riskLevel}，状态：${bundle.enterpriseRisk.registrationStatus}）${
          bundle.enterpriseRisk.paymentTrapWarning ? `；资金风险：${bundle.enterpriseRisk.paymentTrapWarning}` : ''
        }`
      : '出租方核查：个人房东或未识别机构名',
    bundle.utilityTariff
      ? `水电加价核查：实收电 ${bundle.utilityTariff.reportedElectricityRate ?? '未填'} 元/度、水 ${
          bundle.utilityTariff.reportedWaterRate ?? '未填'
        } 元/吨；当地官方标准 ${bundle.utilityTariff.officialRangeLabel}，按年估算多花约 ${
          bundle.utilityTariff.estimatedYearlyOvercharge
        } 元`
      : '水电加价核查：未提及具体加价单价',
    `已检出风险条款：${bundle.annotations.map((a) => `${a.clauseTitle}（${a.originalSnippet}）`).join('；')}`,
    `缺失保护条款：${bundle.missingClauses.map((m) => m.title).join('、')}`,
  ].join('\n');

  const precedentsBlock = formatPrecedentsBlock(precedents);

  const res = await callQwenJson({
    system:
      '你是经验丰富的中国租房签约前合同排雷顾问，像靠谱懂法的老友一样替租客排查资金监管、水电加价、霸王违约金与维修暗坑。只依据下方核查清单与真实判例，输出标准 JSON。',
    prompt: `【合同关键内容】
${contractText.slice(0, 1500)}

【已核对的风险清单】
${factsText}

【同类真实公开法院判例 / 政府处罚通报】
${precedentsBlock}

请输出 JSON：
{
  "summary": "不超过155字的签约排雷结论：直接点出最致命的 1~3 个坑、签约前必改动作，并自然融入上方同类真实判例或处罚通报作警示（句子完整无截断、不重复机构名）",
  "voiceSummary": "不超过110字的30秒口播大白话提醒，务必句子完整"
}`,
    schema: AuditEnhanceSchema,
    maxTokens: 460,
    timeoutMs: 13000,
    preferFast: true,
    enableThinking: true,
    thinkingBudget: 240,
    onThinkingDelta: params.onThinkingDelta,
  });

  if (!res) return null;
  let summary = res.data.summary;
  const precList = (precedents || []).slice(0, 2);
  const missingPrecs = precList.filter((p) => !hasPrecedentMention(summary, [p]));
  if (missingPrecs.length > 0) {
    const clauses = missingPrecs.map((p) => buildSubstantivePrecedentClause(p)).join('；');
    summary = `${summary.replace(/[。！!]+$/, '')}；实务警示中，${clauses}。`;
  }
  return {
    summary,
    voiceSummary: res.data.voiceSummary,
    modelUsed: res.modelUsed,
    reasoningText: res.reasoningText,
  };
}

const RoleplayAiSchema = z.object({
  landlordReply: z.string().min(15).max(320),
  coachTip: z.string().min(15).max(260),
  suggestedNextReply: z.string().min(15).max(360),
});

/**
 * 真实 Qwen 多轮模拟强势房东陪练（结合确定性 4 维打分与本案真实押金/扣款/争议项）
 */
export async function enhanceRoleplayWithQwen(params: {
  userMessage: string;
  round: number;
  baseResult: RoleplayResult;
  context?: RoleplayContext;
}): Promise<RoleplayResult | null> {
  const { userMessage, round, baseResult, context } = params;
  const deposit = context?.depositAmount || 3000;
  const claimed = context?.claimedDeduction || 2200;
  const primaryItem = context?.extractedItems?.[0] || '房屋损耗';
  const historyText = (context?.history || [])
    .slice(-6)
    .map((h) => `${h.role === 'user' ? '租客' : '房东'}：${h.text}`)
    .join('\n');

  const res = await callQwenJson({
    system:
      '你是退租押金谈判实战陪练引擎：先真实扮演精明强势的中国房东（严格带入本案真实押金总额、扣款额和争议项），再以懂法维权教练身份点评并给出一句可直接复制的反击话术。输出标准 JSON。',
    prompt: `案件信息：城市=${context?.city || '未指定'}，合同押金=${deposit}元，房东主张扣款=${claimed}元，争议项=${(context?.extractedItems || ['房屋损耗']).join('、')}。
当前第 ${round} 轮，租客本轮得分 ${baseResult.score}/100，房东当前态度：${baseResult.landlordMood}。
命中发力点：${JSON.stringify(baseResult.dimensions)}。

历史对话：
${historyText || '（首轮交锋）'}

租客最新回复：
<user_reply>${userMessage.slice(0, 600)}</user_reply>

请输出标准 JSON：
{
  "landlordReply": "以【模拟房东·...】开头，口语化、有压迫感，必须明确提到本案押金 ${deposit} 元、主张扣款 ${claimed} 元以及「${primaryItem}」",
  "coachTip": "以“谈判得分 ${baseResult.score}/100！”开头，指出亮点与下一步发力点",
  "suggestedNextReply": "给租客直接可用的下一句实战反击话术"
}`,
    schema: RoleplayAiSchema,
    maxTokens: 600,
    timeoutMs: 7000,
    preferFast: true,
  });

  if (!res) return null;
  let landlordReply = res.data.landlordReply;
  if (!landlordReply.includes(String(deposit)) || !landlordReply.includes(String(claimed))) {
    landlordReply = `${landlordReply.replace(/[。！!]+$/, '')}，这 ${deposit} 元押金里我至少要扣 ${claimed} 元！`;
  }
  if (primaryItem && !landlordReply.includes(primaryItem)) {
    landlordReply = landlordReply.replace('】', `】就说「${primaryItem}」这事，`);
  }

  return {
    ...baseResult,
    landlordReply,
    coachTip: res.data.coachTip,
    suggestedNextReply: res.data.suggestedNextReply,
    aiPowered: true,
  };
}

const LegalRagAnswerSchema = z.object({
  answer: z.string().min(30).max(900),
  voiceSummary: z.string().min(20).max(200).optional(),
  actionChecklist: z.array(z.string().min(6).max(160)).min(2).max(5),
});

/**
 * 真 Legal RAG 生成：严格基于 BM25 从 511 条官方中国租房法典中检索出的完整条文原文作答，杜绝幻觉条文号
 */
export async function generateLegalRagAnswerWithQwen(params: {
  query: string;
  city?: string;
  statutes: StatuteItem[];
  precedents?: RealPrecedentCase[];
  onThinkingDelta?: (delta: string) => void;
}): Promise<{
  answer: string;
  voiceSummary?: string;
  actionChecklist: string[];
  modelUsed: string;
  reasoningText?: string;
} | null> {
  if (!params.statutes || params.statutes.length === 0) return null;

  const statutesBlock = params.statutes
    .slice(0, 4)
    .map(
      (s, i) =>
        `[${i + 1}] ${s.lawName} ${s.article}（适用范围：${s.cityScope || '全国'}，${s.effectiveDate || '现行有效'}）\n原文：${s.fullText.slice(0, 300)}`
    )
    .join('\n\n');

  const precedentsBlock = formatPrecedentsBlock(params.precedents);

  const res = await callQwenJson({
    system:
      '你是严谨、接地气的中国租房维权法律顾问。只依据下方召回的官方条文原文与真实公开法院判例作答：第一句直接亮明合法与否，严谨区分核心法定权利与例外边界（例如涉及房屋出售时须准确区分《民法典》第725条“买卖不破租赁”继续履约权、第726/728条侵害优先购买权的赔偿救济而非一概当然违约或合同无效，以及先抵后租/查封例外），再给出可落地步骤。',
    prompt: `【租客提问】
所在城市：${params.city || '未指定（按全国现行法规）'}
问题内容：${params.query.slice(0, 800)}

【已核对的现行法规原文】
${statutesBlock}

【同类真实公开法院判例 / 人民法院案例库】
${precedentsBlock}

请输出 JSON：
{
  "answer": "150~340字的大白话精准解答：第一句必须与后文法律定性完全一致（遇到换锁停水电、无故赶人、违规加价、克扣押金等明确违法行为，首句必须以“不合法！”开头，严禁首句误写“合法！”），随后结合具体法规条号、适用前提与例外边界（避免绝对化定性），并将上方真实公开判例的案号与对应裁判规则自然融入正反两面论证句中（禁止在句末集中罗列编号）",
  "voiceSummary": "不超过105字的30秒口播大白话结论，务必完整成句且首句定性与正文完全一致",
  "actionChecklist": [
    "第1步立刻能做的具体动作（如留证/发书面函/查备案/报警）",
    "第2步具体动作",
    "第3步升级通道（如110/12345/12315/小额诉讼）"
  ]
}`,
    schema: LegalRagAnswerSchema,
    maxTokens: 660,
    timeoutMs: 14000,
    preferFast: true,
    enableThinking: true,
    thinkingBudget: 260,
    onThinkingDelta: params.onThinkingDelta,
  });

  if (!res) return null;
  let answer = sanitizeLegalPrecision(res.data.answer.trim());
  // 确定性方向一致性护栏：彻底阻断“首句误写合法、后文定性违法”的反方向硬错误
  const bodySaysIllegal =
    /(违法|不合法|无权|不得|严禁|侵害|侵权|违约|无依据|无效|禁止|非法)/.test(answer) ||
    /(换锁|停水|停电|断水|断电|赶人|限期搬离|擅自进门|克扣押金|强扣|加收电费)/.test(params.query);
  if (bodySaysIllegal && /^合法[！!，,。\s]/.test(answer)) {
    answer = answer.replace(/^合法/, '不合法');
  }
  let ragVoice = sanitizeVoiceSummary(res.data.voiceSummary);
  if (ragVoice && bodySaysIllegal && /^合法[！!，,。\s]/.test(ragVoice)) {
    ragVoice = ragVoice.replace(/^合法/, '不合法');
  }

  const precList = (params.precedents || []).slice(0, 2);
  const missingPrecs = precList.filter((p) => !hasPrecedentMention(answer, [p]));
  if (missingPrecs.length > 0) {
    const clauses = missingPrecs.map((p) => buildSubstantivePrecedentClause(p)).join('；');
    answer = `${answer.replace(/[。！!]+$/, '')}。在司法裁判边界上，${clauses}。`;
  }
  return {
    answer,
    voiceSummary: ragVoice,
    actionChecklist: res.data.actionChecklist,
    modelUsed: res.modelUsed,
    reasoningText: res.reasoningText,
  };
}

const TariffReasonSchema = z.object({
  policyNote: z.string().min(20).max(360),
  voiceSummary: z.string().min(20).max(160).optional(),
});

/**
 * 水电加价核查实时推理：基于发改委标准价差、官方条文原文与真实执法罚单进行实时流式推演
 */
export async function reasonUtilityTariffWithQwen(params: {
  query: string;
  tariff: UtilityTariffResult;
  statutes: StatuteItem[];
  precedents?: RealPrecedentCase[];
  onThinkingDelta?: (delta: string) => void;
}): Promise<{
  policyNote: string;
  voiceSummary?: string;
  modelUsed: string;
  reasoningText?: string;
} | null> {
  const statutesBlock = params.statutes
    .slice(0, 3)
    .map(
      (s, i) =>
        `[${i + 1}] ${s.lawName} ${s.article}（${s.cityScope || '全国'}）：${s.fullText.slice(0, 260)}`
    )
    .join('\n');

  const precedentsBlock = formatPrecedentsBlock(params.precedents);

  const res = await callQwenJson({
    system:
      '你是中国租房水电加价维权顾问。只依据发改委居民标准、召回的官方水电法规原文与真实执法罚单通报作答，简明算清价差、定性违法并给出可落地举报步骤。',
    prompt: `【租客提问】
${params.query.slice(0, 400)}

【发改委价差核查结果】
城市：${params.tariff.city}
房东实收：电 ${params.tariff.reportedElectricityRate ?? '未提供'} 元/度，水 ${params.tariff.reportedWaterRate ?? '未提供'} 元/吨
当地居民官方标准：${params.tariff.officialRangeLabel}
是否违规加价：${params.tariff.isOvercharged ? `是，按年估算多收约 ${params.tariff.estimatedYearlyOvercharge} 元` : '未超标'}

【已核对的水电法规原文】
${statutesBlock}

【真实政府水电加价执法罚单通报】
${precedentsBlock}

请输出 JSON：
{
  "policyNote": "90~165字的大白话定性与举报攻略：明确点出违反哪部法规哪一条、处罚幅度，自然融入上方 2 起真实执法罚单通报作底气，并说明如何凭支付宝生活缴费原单向街道办/12315举报并依法主张退还多收差价（切勿承诺保证退回，务必控制在170字内且完整收句）",
  "voiceSummary": "不超过105字的30秒口播大白话结论，务必完整成句，表述为“可依法举报并主张退差价（以执法核查为准）”，切勿承诺保证追回"
}`,
    schema: TariffReasonSchema,
    maxTokens: 400,
    timeoutMs: 12000,
    preferFast: true,
    enableThinking: true,
    thinkingBudget: 240,
    onThinkingDelta: params.onThinkingDelta,
  });

  if (!res) return null;
  let policyNote = sanitizeLegalPrecision(res.data.policyNote.trim());
  const precList = (params.precedents || []).slice(0, 2);
  const missingPrecs = precList.filter((p) => !hasPrecedentMention(policyNote, [p]));
  if (missingPrecs.length > 0) {
    const clauses = missingPrecs.map((p) => buildSubstantivePrecedentClause(p)).join('；');
    const candidate = `${policyNote.replace(/[。！!]+$/, '')}；${clauses}。`;
    if (candidate.length <= 215) {
      policyNote = candidate;
    } else {
      const compactRefs = missingPrecs.map((p) => p.caseNumber.trim()).join('、');
      const budget = Math.max(60, 200 - compactRefs.length);
      let head = policyNote.slice(0, budget);
      const cutPos = Math.max(head.lastIndexOf('。'), head.lastIndexOf('；'), head.lastIndexOf('，'));
      if (cutPos >= 45) head = head.slice(0, cutPos);
      policyNote = `${head.replace(/[，；、。！!]+$/, '')}。实罚见${compactRefs}。`;
    }
  }
  return {
    policyNote,
    voiceSummary: sanitizeVoiceSummary(res.data.voiceSummary),
    modelUsed: res.modelUsed,
    reasoningText: res.reasoningText,
  };
}
