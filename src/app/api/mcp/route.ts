import { NextRequest, NextResponse } from 'next/server';
import { runContractAuditPipeline, runDepositCounterPipeline } from '@/lib/agentEngine';
import { lookupLocalUtilityTariff } from '@/lib/tools/utilityTariff';
import { retrieveHousingStatute } from '@/lib/tools/statuteDiff';
import { sanitizeUserText } from '@/lib/security';

export const runtime = 'nodejs';

const MCP_TOOLS = [
  {
    name: 'audit_rental_contract',
    description:
      '审查租房合同照片或文本，自动比对住建部示范合同、核查甲方企业与长收短付风险及当地25城官方水电双价，输出原图红框风险点、大白话解读、缺失条款补充协议及适配阿宝语音端的精简口播版。',
    inputSchema: {
      type: 'object',
      properties: {
        user_query: {
          type: 'string',
          description: '用户自然语言诉求（含城市、房屋性质等背景）',
        },
        contract_text_or_image_url: {
          type: 'string',
          description: '已脱敏的合同原文或图片 URL（可选，支持无图口语求助）',
        },
        city: {
          type: 'string',
          description: '租房所在城市（如杭州、上海、北京，缺失时默认全国通用标准）',
        },
      },
      required: ['user_query'],
    },
  },
  {
    name: 'counter_deposit_dispute',
    description:
      '针对退租提灯定损或押金克扣争议，动态拆解12类房东扣款理由，结合2025国务院812号令与民法典生成三档反制回复、支付宝电子回单取证指引、12345/12315标准化投诉工单，以及适配语音/AI眼镜端的30秒口播版。',
    inputSchema: {
      type: 'object',
      properties: {
        dispute_context: {
          type: 'string',
          description: '房东扣款理由、聊天截图转写或争议经过',
        },
        deposit_amount: {
          type: 'number',
          description: '合同约定押金金额（元，可选）',
        },
        claimed_deduction: {
          type: 'number',
          description: '房东主张扣款金额（元，可选）',
        },
        city: {
          type: 'string',
          description: '租房所在城市（可选，用于匹配水电价与投诉渠道）',
        },
      },
      required: ['dispute_context'],
    },
  },
  {
    name: 'quick_tariff_and_statute_check',
    description:
      '专为支付宝阿宝语音与 AI 眼镜设计的 1 秒极速查询工具：口语询问某城市水电价是否违规加价，或单句核实某项租房规定/法条底线。',
    inputSchema: {
      type: 'object',
      properties: {
        question: {
          type: 'string',
          description: '用户的口语问题，如“杭州电费1.5元一度违法吗”或“空调滤网脏能扣押金吗”',
        },
        city: {
          type: 'string',
          description: '所在城市（可选）',
        },
        reported_electricity_rate: {
          type: 'number',
          description: '房东收取的电费单价（元/度，可选）',
        },
        reported_water_rate: {
          type: 'number',
          description: '房东收取的水费单价（元/吨，可选）',
        },
      },
      required: ['question'],
    },
  },
];

const MCP_RESOURCES = [
  {
    uri: 'deposit-shield://statutes/decree-812-2025',
    name: '2025《住房租赁条例》（国务院令第812号）核心维权法条',
    description: '涵盖押金返还（第10条）、安全健康与隔断房（第7条）、禁止暴力腾退（第12条）及企业开业备案（第15条）',
    mimeType: 'text/plain',
  },
  {
    uri: 'deposit-shield://templates/supplement-agreement',
    name: '租房签约防坑《缺失条款补充协议》标准手写模板',
    description: '自然损耗免赔 + 3工作日退押金 + 非人为故障48小时房东维修',
    mimeType: 'text/plain',
  },
];

const MCP_PROMPTS = [
  {
    name: 'pre_sign_3min_check',
    description: '签约前 3 分钟极速排雷标准引导提示词',
    arguments: [{ name: 'city', description: '租房所在城市', required: false }],
  },
  {
    name: 'move_out_counter_attack',
    description: '退租遭遇提灯定损时的一键反杀引导提示词',
    arguments: [{ name: 'dispute_summary', description: '房东扣款理由简述', required: true }],
  },
];

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function GET() {
  return NextResponse.json({
    name: 'deposit-shield-v5.0',
    version: '5.0.0',
    protocolVersion: '2024-11-05',
    protocol: 'MCP / JSON-RPC 2.0 (Alipay Abao & AHA Compatible)',
    capabilities: { tools: {}, resources: {}, prompts: {} },
    tools: MCP_TOOLS,
    resources: MCP_RESOURCES,
  });
}

export async function POST(req: NextRequest) {
  let id: string | number | null = null;
  try {
    const body = await req.json();
    id = body?.id ?? null;
    const method: string = body?.method || '';
    const params = body?.params || {};

    // MCP 规范：notifications/* 无需响应体，返回 202 Accepted
    if (method.startsWith('notifications/')) {
      return new NextResponse(null, { status: 202 });
    }

    if (method === 'initialize') {
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {}, resources: {}, prompts: {} },
          serverInfo: {
            name: 'deposit-shield-v5.0',
            version: '5.0.0',
          },
        },
      });
    }

    if (method === 'ping') {
      return NextResponse.json({ jsonrpc: '2.0', id, result: {} });
    }

    if (method === 'tools/list') {
      return NextResponse.json({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } });
    }

    if (method === 'resources/list') {
      return NextResponse.json({ jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } });
    }

    if (method === 'resources/read') {
      const uri = String(params?.uri || '');
      if (uri === 'deposit-shield://statutes/decree-812-2025') {
        const items = retrieveHousingStatute('押金 损耗 维修 甲醛 断水断电');
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'text/plain',
                text: items.map((s) => `${s.lawName} ${s.article}：${s.fullText}（溯源：${s.sourceUrl}）`).join('\n\n'),
              },
            ],
          },
        });
      }
      if (uri === 'deposit-shield://templates/supplement-agreement') {
        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'text/plain',
                text: '1. 正常损耗免赔（《民法典》第710条）；2. 退租结清水电后3个工作日内原路全额退还押金；3. 非人为家电故障由甲方48小时内维修。',
              },
            ],
          },
        });
      }
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Resource not found: ${uri}` },
      });
    }

    if (method === 'prompts/list') {
      return NextResponse.json({ jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } });
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const args = params?.arguments || {};

      if (toolName === 'audit_rental_contract') {
        const { cleaned: userQuery } = sanitizeUserText(args.user_query || '审查租房合同');
        const { cleaned: rawTextOrUrl } = sanitizeUserText(args.contract_text_or_image_url || '', 8000);
        const isUrl = /^https?:\/\//i.test(rawTextOrUrl);
        const result = await runContractAuditPipeline({
          userQuery,
          contractText: isUrl ? userQuery : rawTextOrUrl || userQuery,
          imageUrl: isUrl ? rawTextOrUrl : undefined,
          city: args.city ? String(args.city) : undefined,
        });

        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: result.voiceSummary }],
            structuredContent: {
              voice_summary: result.voiceSummary,
              a2ui_cards: result,
            },
          },
        });
      }

      if (toolName === 'counter_deposit_dispute') {
        const { cleaned: disputeContext } = sanitizeUserText(args.dispute_context || '');
        const result = await runDepositCounterPipeline({
          disputeContext,
          depositAmount: typeof args.deposit_amount === 'number' ? args.deposit_amount : undefined,
          claimedDeduction:
            typeof args.claimed_deduction === 'number' ? args.claimed_deduction : undefined,
          city: args.city ? String(args.city) : undefined,
        });

        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: result.voiceSummary }],
            structuredContent: {
              voice_summary: result.voiceSummary,
              a2ui_cards: result,
            },
          },
        });
      }

      if (toolName === 'quick_tariff_and_statute_check') {
        const { cleaned: question } = sanitizeUserText(args.question || '');
        const powerMatch = question.match(/(\d+(?:\.\d+)?)\s*元\/度/);
        const waterMatch = question.match(/(\d+(?:\.\d+)?)\s*元\/吨/);
        const tariff = lookupLocalUtilityTariff({
          city: args.city ? String(args.city) : question,
          reportedRate:
            typeof args.reported_electricity_rate === 'number'
              ? args.reported_electricity_rate
              : powerMatch
              ? parseFloat(powerMatch[1])
              : undefined,
          reportedWaterRate:
            typeof args.reported_water_rate === 'number'
              ? args.reported_water_rate
              : waterMatch
              ? parseFloat(waterMatch[1])
              : undefined,
        });
        const statutes = retrieveHousingStatute(question);

        const voiceText = tariff.isOvercharged
          ? `${tariff.city}官方${tariff.officialRangeLabel}。房东存在违规加价（预计一年多收约 ${tariff.estimatedYearlyOvercharge} 元），违反《电力法》第44条，可直接在支付宝生活缴费核对账单并通过 12315 举报。`
          : `依据${statutes[0].lawName}${statutes[0].article}：${statutes[0].summary}（${tariff.city}参考标准：${tariff.officialRangeLabel}）。`;

        return NextResponse.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: voiceText }],
            structuredContent: {
              voice_summary: voiceText,
              utility_tariff: tariff,
              statutes,
            },
          },
        });
      }

      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown tool: ${String(toolName)}` },
      });
    }

    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : 'Internal MCP error',
        },
      },
      { status: 200 }
    );
  }
}
