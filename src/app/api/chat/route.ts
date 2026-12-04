import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  runContractAuditPipeline,
  runDepositCounterPipeline,
  runLandlordRoleplay,
} from '@/lib/agentEngine';
import { runAutonomousDepositAgent } from '@/lib/autonomousAgent';
import {
  analyzeImageWithQwenVL,
  enhanceAuditWithQwen,
  enhanceCounterWithQwen,
  enhanceRoleplayWithQwen,
} from '@/lib/dashscopeClient';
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

const RoleplayContextSchema = z.object({
  city: z.string().max(30).optional(),
  depositAmount: z.number().min(0).max(500000).optional(),
  claimedDeduction: z.number().min(0).max(500000).optional(),
  extractedItems: z.array(z.string().max(40)).max(12).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'landlord']),
        text: z.string().max(1000),
      })
    )
    .max(12)
    .optional(),
});

const ChatRequestSchema = z.object({
  mode: z.enum(['auto', 'contract_audit', 'deposit_counter', 'roleplay']).default('auto'),
  stream: z.boolean().optional(),
  forceOffline: z.boolean().optional(),
  query: z.string().optional(),
  contractText: z.string().optional(),
  city: z.string().max(30).optional(),
  companyName: z.string().max(60).optional(),
  depositAmount: z.number().min(0).max(500000).optional(),
  claimedDeduction: z.number().min(0).max(500000).optional(),
  reportedElectricityRate: z.number().min(0).max(20).optional(),
  reportedWaterRate: z.number().min(0).max(50).optional(),
  imageUrl: z.string().max(1_500_000).optional(),
  ocrLines: z.array(OcrBoxSchema).max(200).optional(),
  roleplayRound: z.number().int().min(1).max(20).optional(),
  roleplayContext: RoleplayContextSchema.optional(),
  resumeContext: z.string().max(1000).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1500),
      })
    )
    .max(12)
    .optional(),
  caseContext: z
    .object({
      city: z.string().max(30).optional(),
      depositAmount: z.number().min(0).max(500000).optional(),
      claimedDeduction: z.number().min(0).max(500000).optional(),
      extractedItems: z.array(z.string().max(40)).max(12).optional(),
      roleplayRound: z.number().int().min(0).max(20).optional(),
    })
    .optional(),
});

function resolveClientRateLimitKey(req: NextRequest): string {
  const xff = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  const reqIp = (req as NextRequest & { ip?: string }).ip?.trim();
  const ip = xff || realIp || cfIp || reqIp || 'direct';

  const rawFp = (req.headers.get('x-device-fingerprint') || '').trim().slice(0, 64);
  const safeFp = rawFp.replace(/[^a-zA-Z0-9._-]/g, '');
  if (safeFp && safeFp !== 'alipay-webview-client') {
    return `${ip}:${safeFp}`;
  }
  const ua = (req.headers.get('user-agent') || 'unknown').slice(0, 40);
  return `${ip}:ua-${ua}`;
}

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
    const rateKey = resolveClientRateLimitKey(req);
    const allowed = checkRateLimit(rateKey, 30, 15);

    const { cleaned: cleanQuery } = sanitizeUserText(body.query || '');
    const { cleaned: cleanContract } = sanitizeUserText(body.contractText || '', 8000);
    const { cleaned: cleanResume } = sanitizeUserText(body.resumeContext || '', 1000);

    if (body.mode === 'roleplay') {
      const round = body.roleplayRound || 1;
      const baseReply = runLandlordRoleplay(cleanQuery, round, body.roleplayContext);
      if (allowed && process.env.OPENAI_API_KEY) {
        const aiReply = await enhanceRoleplayWithQwen({
          userMessage: cleanQuery,
          round,
          baseResult: baseReply,
          context: body.roleplayContext,
        });
        if (aiReply) {
          return NextResponse.json({ ok: true, mode: 'roleplay', ...aiReply });
        }
      }
      return NextResponse.json({ ok: true, mode: 'roleplay', ...baseReply });
    }

    const hasRealUploadedImage = Boolean(body.imageUrl?.startsWith('data:image'));
    const hasQwenKey = Boolean(process.env.OPENAI_API_KEY);
    const hasCloudOcr = Boolean(process.env.OCR_API_URL && process.env.OCR_API_APPCODE);

    const executeRequest = async (emit?: (ev: StreamEvent) => void) => {
      let visionExtracted = '';
      let visionTrace: ToolTraceStep | null = null;
      let visionUsed = false;

      // 若用户上传了自拍脱敏合同或房东聊天截图（data:image），且配置了百炼 Key，自动调用 Qwen-VL-Max 识图
      if (allowed && hasRealUploadedImage && hasQwenKey && body.imageUrl) {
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
          visionUsed = true;
          visionTrace = {
            ...step,
            status: 'done',
            durationMs: Date.now() - t0,
            summary: `${visionRes.usedVisionModel} 提取 ${visionExtracted.length} 字关键内容`,
          };
        } else {
          visionTrace = {
            ...step,
            status: 'done',
            durationMs: Date.now() - t0,
            summary: '视觉模型超时或暂不可用，已自动降级为文本条款解析',
          };
        }
        emit?.({ type: 'step_done', step: visionTrace });
      }

      if (body.mode === 'auto') {
        const mergedQuery = [cleanResume, cleanQuery, visionExtracted].filter(Boolean).join('\n');
        const autoRes = await runAutonomousDepositAgent({
          query: mergedQuery || cleanContract || '帮我租房维权',
          contractText: [cleanContract, visionExtracted].filter(Boolean).join('\n') || undefined,
          city: body.city,
          companyName: body.companyName,
          depositAmount: body.depositAmount,
          claimedDeduction: body.claimedDeduction,
          reportedElectricityRate: body.reportedElectricityRate,
          reportedWaterRate: body.reportedWaterRate,
          imageUrl: body.imageUrl,
          ocrLines: body.ocrLines,
          history: body.history,
          caseContext: body.caseContext,
          forceOffline: Boolean(body.forceOffline) || !allowed,
          onStepStart: emit ? (step) => emit({ type: 'step_start', step }) : undefined,
          onStepDone: emit ? (step) => emit({ type: 'step_done', step }) : undefined,
          onThoughtNote: emit ? (note) => emit({ type: 'thought_note', note }) : undefined,
          onThoughtDelta: emit ? (delta) => emit({ type: 'thought_delta', delta }) : undefined,
          onClarification: emit ? (clarification) => emit({ type: 'clarification', clarification }) : undefined,
        });
        if (visionTrace) autoRes.traces.unshift(visionTrace);
        if (autoRes.auditBundle) {
          autoRes.auditBundle.visionUsed = visionUsed || Boolean(body.ocrLines?.length);
          if (hasRealUploadedImage && !visionUsed && !hasCloudOcr && !body.ocrLines?.length) {
            autoRes.auditBundle.visionNotice =
              '当前服务器未配置云端视觉/OCR Key（离线规则模式），本次扫雷仅基于您输入的文字条款。';
          }
        }
        if (autoRes.counterBundle) {
          autoRes.counterBundle.visionUsed = visionUsed;
          if (hasRealUploadedImage && !visionUsed) {
            autoRes.counterBundle.visionNotice =
              '当前服务器未配置 Qwen-VL 视觉 Key（离线规则模式），已基于您的文字描述生成反杀策略。';
          }
        }
        return autoRes;
      }

      if (body.mode === 'contract_audit') {
        const mergedContract = [cleanContract, visionExtracted].filter(Boolean).join('\n');
        const bundle = await runContractAuditPipeline(
          {
            userQuery: cleanQuery || '请帮我审查这份租房合同',
            contractText: mergedContract || cleanQuery,
            city: body.city,
            companyName: body.companyName,
            reportedElectricityRate: body.reportedElectricityRate,
            reportedWaterRate: body.reportedWaterRate,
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
        bundle.visionUsed = visionUsed || Boolean(body.ocrLines?.length);
        if (hasRealUploadedImage && !visionUsed && !hasCloudOcr && !body.ocrLines?.length) {
          bundle.visionNotice =
            '当前服务器未配置云端视觉/OCR Key（离线规则模式），本次扫雷仅基于您输入的文字条款；如需自动识别自拍合同文字与精确红框坐标，请在 .env.local 配置 OPENAI_API_KEY 或 OCR_API_APPCODE。';
        }

        if (allowed && hasQwenKey) {
          const tAi = Date.now();
          const aiStep: ToolTraceStep = {
            tool: 'qwen_ai_enhance',
            label: '正在由千问百炼模型基于核查结果生成定制排雷结论…',
            status: 'running',
          };
          emit?.({ type: 'step_start', step: aiStep });
          const aiRes = await enhanceAuditWithQwen({
            contractText: mergedContract || cleanQuery,
            bundle,
          });
          const doneAi: ToolTraceStep = aiRes
            ? {
                ...aiStep,
                status: 'done',
                durationMs: Date.now() - tAi,
                summary: `${aiRes.modelUsed} 已结合合同原文完成定制研判`,
              }
            : {
                ...aiStep,
                status: 'done',
                durationMs: Date.now() - tAi,
                summary: '大模型响应超时，已平滑保持确定性规则排雷结果',
              };
          if (aiRes) {
            bundle.summary = aiRes.summary;
            if (aiRes.voiceSummary) bundle.voiceSummary = aiRes.voiceSummary;
            bundle.runtimeMode = 'live_ai';
            bundle.aiModelUsed = aiRes.modelUsed;
          }
          bundle.traces.push(doneAi);
          emit?.({ type: 'step_done', step: doneAi });
        }
        return bundle;
      }

      // 退租反杀
      const fullContext = [cleanResume, cleanQuery, visionExtracted].filter(Boolean).join('\n');
      const bundle = await runDepositCounterPipeline(
        {
          disputeContext: fullContext || '退租押金克扣争议，需要房东出示原始发票与第三方报价单',
          city: body.city,
          depositAmount: body.depositAmount,
          claimedDeduction: body.claimedDeduction,
          reportedElectricityRate: body.reportedElectricityRate,
          reportedWaterRate: body.reportedWaterRate,
        },
        emit
          ? {
              onStepStart: (step) => emit({ type: 'step_start', step }),
              onStepDone: (step) => emit({ type: 'step_done', step }),
            }
          : undefined
      );

      if (visionTrace) bundle.traces.unshift(visionTrace);
      bundle.visionUsed = visionUsed;
      if (hasRealUploadedImage && !visionUsed) {
        bundle.visionNotice =
          '当前服务器未配置 Qwen-VL 视觉 Key（离线规则模式），暂无法直接读取聊天截图中的文字；建议在上方补充一句房东扣款理由与金额，或使用下方“关键数值 2 秒确认条”快速校准金额。';
      }

      if (allowed && hasQwenKey) {
        const tAi = Date.now();
        const aiStep: ToolTraceStep = {
          tool: 'qwen_ai_enhance',
          label: '正在由千问百炼模型定制本案三档反杀话术与研判…',
          status: 'running',
        };
        emit?.({ type: 'step_start', step: aiStep });
        const aiRes = await enhanceCounterWithQwen({
          disputeContext: fullContext,
          bundle,
        });
        const doneAi: ToolTraceStep = aiRes
          ? {
              ...aiStep,
              status: 'done',
              durationMs: Date.now() - tAi,
              summary: `${aiRes.modelUsed} 已按本案细节定制三档反制话术`,
            }
          : {
              ...aiStep,
              status: 'done',
              durationMs: Date.now() - tAi,
              summary: '大模型响应超时，已平滑保留本地动态反制话术',
            };
        if (aiRes) {
          bundle.summary = aiRes.summary;
          if (aiRes.voiceSummary) bundle.voiceSummary = aiRes.voiceSummary;
          bundle.tiers = bundle.tiers.map((t) => ({
            ...t,
            message: aiRes.tiers[t.level] || t.message,
          }));
          bundle.runtimeMode = 'live_ai';
          bundle.aiModelUsed = aiRes.modelUsed;
        }
        bundle.traces.push(doneAi);
        emit?.({ type: 'step_done', step: doneAi });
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
          'X-Accel-Buffering': 'no',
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
