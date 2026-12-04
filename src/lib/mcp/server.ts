import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { runContractAuditPipeline, runDepositCounterPipeline } from '@/lib/agentEngine';
import { clampVoiceSummary30s } from '@/lib/autonomousAgent';
import { lookupLocalUtilityTariff } from '@/lib/tools/utilityTariff';
import { getDecree812AllArticles, retrieveHousingStatute } from '@/lib/tools/statuteDiff';
import { sanitizeUserText } from '@/lib/security';
import {
  CONTRACT_AUDIT_CARD_URI,
  COUNTER_STRATEGY_CARD_URI,
  EVIDENCE_CHECKLIST_CARD_URI,
  getContractAuditCardHtml,
  getCounterStrategyCardHtml,
  getEvidenceChecklistCardHtml,
} from './uiCards';

export const MCP_SERVER_NAME = 'deposit-shield-mcp-server';
export const MCP_SERVER_VERSION = '6.0.0';

export function createDepositShieldMcpServer() {
  const server = new McpServer({
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
  });

  // 1. 合同排雷工具 → 绑定 SEP-1865 合同风险标红卡
  server.registerTool(
    'audit_rental_contract',
    {
      title: '签约前 3 分钟合同排雷',
      description:
        '审查已脱敏租房合同照片或文本，自动比对住建部示范合同、核查甲方企业与长收短付风险及当地 25 城官方水电双价，输出原图红框风险点、大白话解读、缺失条款补充协议及 <=30 秒阿宝语音口播版。',
      inputSchema: {
        user_query: z.string().min(1).max(3000).describe('用户自然语言诉求（含城市、房屋性质等背景）'),
        contract_text_or_image_url: z
          .string()
          .max(8000)
          .optional()
          .describe('已脱敏的合同原文或图片 URL（可选，支持无图口语求助）'),
        city: z.string().max(30).optional().describe('租房所在城市（如杭州、上海、北京）'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
      _meta: {
        ui: { resourceUri: CONTRACT_AUDIT_CARD_URI },
        'ui/resourceUri': CONTRACT_AUDIT_CARD_URI,
      },
    },
    async ({ user_query, contract_text_or_image_url, city }) => {
      const { cleaned: userQuery } = sanitizeUserText(user_query || '审查租房合同');
      const { cleaned: rawTextOrUrl } = sanitizeUserText(contract_text_or_image_url || '', 8000);
      const isUrl = /^https?:\/\//i.test(rawTextOrUrl);
      const result = await runContractAuditPipeline({
        userQuery,
        contractText: isUrl ? userQuery : rawTextOrUrl || userQuery,
        imageUrl: isUrl ? rawTextOrUrl : undefined,
        city: city ? String(city) : undefined,
      });
      const voiceSummary30s = clampVoiceSummary30s(result.voiceSummary);

      return {
        content: [{ type: 'text', text: voiceSummary30s }],
        structuredContent: {
          voice_summary: result.voiceSummary,
          voice_summary_30s: voiceSummary30s,
          a2ui_cards: result,
        },
      };
    }
  );

  // 2. 退租反杀工具 → 绑定 SEP-1865 三档话术切换卡
  server.registerTool(
    'counter_deposit_dispute',
    {
      title: '退租提灯定损押金克扣反杀',
      description:
        '针对退租提灯定损或押金克扣争议，动态拆解 12 类房东扣款理由，结合 2025 国务院 812 号令与民法典生成三档反制回复、支付宝电子回单取证指引、12345/12315 标准化投诉工单，以及 <=30 秒口播版。',
      inputSchema: {
        dispute_context: z.string().min(1).max(4000).describe('房东扣款理由、聊天截图转写或争议经过'),
        deposit_amount: z.number().min(0).max(500000).optional().describe('合同约定押金金额（元，可选）'),
        claimed_deduction: z.number().min(0).max(500000).optional().describe('房东主张扣款金额（元，可选）'),
        city: z.string().max(30).optional().describe('租房所在城市（可选，用于匹配水电价与投诉渠道）'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: COUNTER_STRATEGY_CARD_URI },
        'ui/resourceUri': COUNTER_STRATEGY_CARD_URI,
      },
    },
    async ({ dispute_context, deposit_amount, claimed_deduction, city }) => {
      const { cleaned: disputeContext } = sanitizeUserText(dispute_context || '');
      const result = await runDepositCounterPipeline({
        disputeContext,
        depositAmount: deposit_amount,
        claimedDeduction: claimed_deduction,
        city: city ? String(city) : undefined,
      });
      const voiceSummary30s = clampVoiceSummary30s(result.voiceSummary);

      return {
        content: [{ type: 'text', text: voiceSummary30s }],
        structuredContent: {
          voice_summary: result.voiceSummary,
          voice_summary_30s: voiceSummary30s,
          a2ui_cards: result,
        },
      };
    }
  );

  // 3. 阿宝语音/AI 眼镜 1 秒快查工具 → 绑定 SEP-1865 维权取证清单卡
  server.registerTool(
    'quick_tariff_and_statute_check',
    {
      title: '阿宝语音 / AI 眼镜 1 秒水电价与法条快查',
      description:
        '专为支付宝阿宝语音与 AI 眼镜设计的 1 秒极速查询工具：口语询问某城市水电价是否违规加价，或单句核实某项租房规定/法条底线。',
      inputSchema: {
        question: z.string().min(1).max(1000).describe('用户的口语问题，如“杭州电费1.5元/度违法吗”'),
        city: z.string().max(30).optional().describe('所在城市（可选）'),
        reported_electricity_rate: z.number().min(0).max(20).optional().describe('房东收取的电费单价（元/度）'),
        reported_water_rate: z.number().min(0).max(50).optional().describe('房东收取的水费单价（元/吨）'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: EVIDENCE_CHECKLIST_CARD_URI },
        'ui/resourceUri': EVIDENCE_CHECKLIST_CARD_URI,
      },
    },
    async ({ question, city, reported_electricity_rate, reported_water_rate }) => {
      const { cleaned } = sanitizeUserText(question || '');
      const powerMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*元\/度/);
      const waterMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*元\/吨/);
      const tariff = lookupLocalUtilityTariff({
        city: city ? String(city) : cleaned,
        reportedRate:
          typeof reported_electricity_rate === 'number'
            ? reported_electricity_rate
            : powerMatch
            ? parseFloat(powerMatch[1])
            : undefined,
        reportedWaterRate:
          typeof reported_water_rate === 'number'
            ? reported_water_rate
            : waterMatch
            ? parseFloat(waterMatch[1])
            : undefined,
      });
      const statutes = retrieveHousingStatute(cleaned, { city: tariff.city, topK: 5 });

      const voiceText = tariff.isOvercharged
        ? `${tariff.city}官方${tariff.officialRangeLabel}。房东存在违规加价（预计一年多收约 ${tariff.estimatedYearlyOvercharge} 元），违反《电力法》第44条，可直接在支付宝生活缴费核对账单并通过 12315 举报。`
        : `依据${statutes[0].lawName}${statutes[0].article}：${statutes[0].summary}（${tariff.city}参考标准：${tariff.officialRangeLabel}）。`;
      const voiceSummary30s = clampVoiceSummary30s(voiceText);

      return {
        content: [{ type: 'text', text: voiceSummary30s }],
        structuredContent: {
          voice_summary: voiceText,
          voice_summary_30s: voiceSummary30s,
          utility_tariff: tariff,
          statutes,
        },
      };
    }
  );

  // 原有 2 个法条/协议文本资源
  server.registerResource(
    'decree-812-2025',
    'deposit-shield://statutes/decree-812-2025',
    {
      title: '2025《住房租赁条例》（国务院令第812号）核心维权法条',
      description: '涵盖押金返还（第10条）、安全健康与隔断房（第7条）、禁止暴力腾退（第12条）及企业开业备案（第15条）',
      mimeType: 'text/plain',
    },
    async () => {
      const items = getDecree812AllArticles();
      return {
        contents: [
          {
            uri: 'deposit-shield://statutes/decree-812-2025',
            mimeType: 'text/plain',
            text: items.map((s) => `${s.lawName} ${s.article}：${s.fullText}（溯源：${s.sourceUrl}）`).join('\n\n'),
          },
        ],
      };
    }
  );

  server.registerResource(
    'supplement-agreement-template',
    'deposit-shield://templates/supplement-agreement',
    {
      title: '租房签约防坑《缺失条款补充协议》标准手写模板',
      description: '自然损耗免赔 + 3工作日退押金 + 非人为故障48小时房东维修',
      mimeType: 'text/plain',
    },
    async () => ({
      contents: [
        {
          uri: 'deposit-shield://templates/supplement-agreement',
          mimeType: 'text/plain',
          text: '1. 正常损耗免赔（《民法典》第710条）；2. 退租结清水电后3个工作日内原路全额退还押金；3. 非人为家电故障由甲方48小时内维修。',
        },
      ],
    })
  );

  // SEP-1865 MCP Apps (ui://) 3 张交互卡片资源
  server.registerResource(
    'contract-audit-app',
    CONTRACT_AUDIT_CARD_URI,
    {
      title: '押金盾 · 合同风险标红交互卡',
      description: 'SEP-1865 MCP App 卡片：展示高危条款、修改话术与一键复制补充协议。',
      mimeType: 'text/html;profile=mcp-app',
      _meta: { ui: { prefersBorder: false } },
    },
    async () => ({
      contents: [{ uri: CONTRACT_AUDIT_CARD_URI, mimeType: 'text/html;profile=mcp-app', text: getContractAuditCardHtml() }],
    })
  );

  server.registerResource(
    'counter-strategy-app',
    COUNTER_STRATEGY_CARD_URI,
    {
      title: '押金盾 · 三档话术切换交互卡',
      description: 'SEP-1865 MCP App 卡片：支持切换温和试探/法条施压/终极通牒三档话术并一键复制。',
      mimeType: 'text/html;profile=mcp-app',
      _meta: { ui: { prefersBorder: false } },
    },
    async () => ({
      contents: [{ uri: COUNTER_STRATEGY_CARD_URI, mimeType: 'text/html;profile=mcp-app', text: getCounterStrategyCardHtml() }],
    })
  );

  server.registerResource(
    'evidence-checklist-app',
    EVIDENCE_CHECKLIST_CARD_URI,
    {
      title: '押金盾 · 维权取证清单交互卡',
      description: 'SEP-1865 MCP App 卡片：勾选合同、支付宝电子回单、交房视频与聊天记录清单。',
      mimeType: 'text/html;profile=mcp-app',
      _meta: { ui: { prefersBorder: false } },
    },
    async () => ({
      contents: [{ uri: EVIDENCE_CHECKLIST_CARD_URI, mimeType: 'text/html;profile=mcp-app', text: getEvidenceChecklistCardHtml() }],
    })
  );

  // Prompts（完整支持 prompts/list 与 prompts/get）
  server.registerPrompt(
    'pre_sign_3min_check',
    {
      title: '签约前 3 分钟极速排雷引导',
      description: '签约前快速审查合同条款、水电价与企业长收短付风险的引导提示词',
      argsSchema: {
        city: z.string().optional().describe('租房所在城市'),
      },
    },
    async ({ city = '所在城市' }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `请调用 audit_rental_contract 帮我审查这份${city}租房合同：重点核查甲方企业长收短付风险、当地官方水电双价及住建部示范合同缺失条款，并给出可直接附在合同后的《补充协议》。`,
          },
        },
      ],
    })
  );

  server.registerPrompt(
    'move_out_counter_attack',
    {
      title: '退租提灯定损一键反杀引导',
      description: '退租遭遇不合理扣押金时的三档反制话术与 12345 工单生成提示词',
      argsSchema: {
        dispute_summary: z.string().describe('房东扣款理由简述'),
      },
    },
    async ({ dispute_summary }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `请调用 counter_deposit_dispute 帮我拆解房东的退租扣款理由并生成三档反制话术、支付宝转账电子回单取证指引和 12345 投诉工单：${dispute_summary}`,
          },
        },
      ],
    })
  );

  return server;
}
