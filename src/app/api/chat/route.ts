import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  runContractAuditPipeline,
  runDepositCounterPipeline,
  runLandlordRoleplay,
} from '@/lib/agentEngine';
import { analyzeImageWithQwenVL, runQwenReActAgent } from '@/lib/dashscopeClient';
import { checkRateLimit } from '@/lib/rateLimit';
import { sanitizeUserText } from '@/lib/security';
import { StreamEvent, ToolTraceStep } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 45;

const OcrBoxSchema = z.object({
  lineId: z.string(),
  text: z.string(),
  bbox: z.object({
    x: z.number(),
    y: z.number(),
    w: z.number(),
    h: z.number(),
  }),
});

const ChatRequestSchema = z.object({
  mode: z.enum(['contract_audit', 'deposit_counter', 'roleplay']),
  stream: z.boolean().optional(),
  query: z.string().optional(),
  contractText: z.string().optional(),
  city: z.string().max(30).optional(),
  companyName: z.string().max(60).optional(),
  depositAmount: z.number().min(0).max(500000).optional(),
  claimedDeduction: z.number().min(0).max(500000).optional(),
  imageUrl: z.string().max(1_500_000).optional(),
  ocrLines: z.array(OcrBoxSchema).max(200).optional(),
  roleplayRound: z.number().int().min(1).max(20).optional(),
  resumeContext: z.string().max(1000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const rawJson = await req.json();
    const parsed = ChatRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: '请求参数格式不合法', issues: parsed.error.issues.slice(0, 3) },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const fp = req.headers.get('x-device-fingerprint') || 'anon';
    const allowed = checkRateLimit(`${ip}:${fp}`, 30, 15);

    const { cleaned: cleanQuery } = sanitizeUserText(body.query || '');
    const { cleaned: cleanContract } = sanitizeUserText(body.contractText || '', 8000);
    const { cleaned: cleanResume } = sanitizeUserText(body.resumeContext || '', 1000);

    if (body.mode === 'roleplay') {
      const reply = runLandlordRoleplay(cleanQuery, body.roleplayRound || 1);
      return NextResponse.json({ ok: true, mode: 'roleplay', ...reply });
    }

    const executeRequest = async (
      emit?: (ev: StreamEvent) => void
    ) => {
      let visionExtracted = '';
      let visionTrace: ToolTraceStep | null = null;

      // 若用户上传了自拍脱敏合同或房东聊天截图（data:image），且配置了百炼 Key，自动调用 Qwen-VL-Max 识图
      if (allowed && body.imageUrl?.startsWith('data:image') && process.env.OPENAI_API_KEY) {
        const t0 = Date.now();
        const step: ToolTraceStep = {
          tool: 'qwen_vl_vision',
          label: '正在调用千问百炼 Qwen-VL-Max 解析已脱敏图片…',
          status: 'running',
        };
        emit?.({ type: 'step_start', step });
        const visionRes = await analyzeImageWithQwenVL({
          imageDataUrl: body.imageUrl,
          purpose: body.mode === 'contract_audit' ? 'contract' : 'chat_screenshot',
        });
        if (visionRes) {
          visionExtracted = visionRes.extractedText;
          visionTrace = {
            ...step,
            status: 'done',
            durationMs: Date.now() - t0,
            summary: `${visionRes.usedVisionModel} 提取 ${visionExtracted.length} 字关键内容`,
          };
          emit?.({ type: 'step_done', step: visionTrace });
        }
      }

      if (body.mode === 'contract_audit') {
        const mergedContract = [cleanContract, visionExtracted].filter(Boolean).join('\n');
        const bundle = await runContractAuditPipeline(
          {
            userQuery: cleanQuery || '请帮我审查这份租房合同',
            contractText: mergedContract || cleanQuery,
            city: body.city,
            companyName: body.companyName,
            imageUrl: body.imageUrl,
            ocrLines: body.ocrLines,
          },
          emit
            ? {
                onStepStart: (step) => emit({ type: 'step_start', step }),
                onStepDone: (step) => emit({ type: 'step_done', step }),
              }
            : undefined
        );

        if (visionTrace) bundle.traces.unshift(visionTrace);

        if (allowed && process.env.OPENAI_API_KEY) {
          const tAi = Date.now();
          const aiStep: ToolTraceStep = {
            tool: 'qwen_react_agent',
            label: '正在由千问百炼 ReAct Agent 综合研判并生成实战建议…',
            status: 'running',
          };
          emit?.({ type: 'step_start', step: aiStep });
          const aiRes = await runQwenReActAgent(
            `城市：${body.city || '未指定'}\n合同摘要与条款：${mergedContract.slice(0, 1200)}\n初筛摘要：${bundle.summary}`
          );
          if (aiRes) {
            bundle.summary = aiRes.text;
            const doneAi: ToolTraceStep = {
              ...aiStep,
              status: 'done',
              durationMs: Date.now() - tAi,
              summary: `${aiRes.modelUsed} 完成研判（自主调用工具 ${aiRes.toolCallsCount} 次）`,
            };
            bundle.traces.push(doneAi);
            emit?.({ type: 'step_done', step: doneAi });
          }
        }
        return bundle;
      }

      // 退租反杀
      const fullContext = [cleanResume, cleanQuery, visionExtracted].filter(Boolean).join('\n');
      const bundle = await runDepositCounterPipeline(
        {
          disputeContext: fullContext,
          city: body.city,
          depositAmount: body.depositAmount,
          claimedDeduction: body.claimedDeduction,
        },
        emit
          ? {
              onStepStart: (step) => emit({ type: 'step_start', step }),
              onStepDone: (step) => emit({ type: 'step_done', step }),
            }
          : undefined
      );

      if (visionTrace) bundle.traces.unshift(visionTrace);

      if (allowed && process.env.OPENAI_API_KEY) {
        const tAi = Date.now();
        const aiStep: ToolTraceStep = {
          tool: 'qwen_react_agent',
          label: '正在由千问百炼 ReAct Agent 综合研判并定制反杀策略…',
          status: 'running',
        };
        emit?.({ type: 'step_start', step: aiStep });
        const aiRes = await runQwenReActAgent(
          `所在城市：${body.city || '未指定'}\n退租押金克扣争议：${fullContext}\n已识别争议项：${bundle.extractedItems.join('、')}`
        );
        if (aiRes) {
          bundle.summary = aiRes.text;
          const doneAi: ToolTraceStep = {
            ...aiStep,
            status: 'done',
            durationMs: Date.now() - tAi,
            summary: `${aiRes.modelUsed} 完成研判（自主调用工具 ${aiRes.toolCallsCount} 次）`,
          };
          bundle.traces.push(doneAi);
          emit?.({ type: 'step_done', step: doneAi });
        }
      }
      return bundle;
    };

    if (body.stream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const emit = (ev: StreamEvent) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(ev)}\n`));
          };
          try {
            const bundle = await executeRequest(emit);
            emit({ type: 'result', degraded: !allowed, data: bundle });
          } catch (e) {
            emit({
              type: 'error',
              message: e instanceof Error ? e.message : '流式分析发生异常',
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    const bundle = await executeRequest();
    return NextResponse.json({ ok: true, degraded: !allowed, data: bundle });
  } catch (err) {
    const fallback = await runDepositCounterPipeline({
      disputeContext: '退租押金克扣争议，需要通用防坑与维权指引',
    });
    return NextResponse.json({
      ok: true,
      degraded: true,
      notice: err instanceof Error ? err.message : '已自动启用本地应急诊断模式',
      data: fallback,
    });
  }
}
