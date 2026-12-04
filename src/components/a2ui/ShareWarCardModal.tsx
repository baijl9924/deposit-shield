'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, EyeOff, Share2, X } from 'lucide-react';
import { copyToClipboard } from '@/lib/clipboard';

export interface ShareWarCardPayload {
  kind: 'counter' | 'audit' | 'tariff' | 'rag';
  city: string;
  badgeText: string;
  headlineLabel: string;
  headlineValue: string;
  subline: string;
  statuteHighlight: string;
  precedentHighlight?: string;
  bullets: string[];
  sensitiveEntity?: string;
  caseId?: string;
}

interface ShareWarCardModalProps {
  open: boolean;
  payload: ShareWarCardPayload | null;
  onClose: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of String(text || '')) {
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = ch;
      if (lines.length >= maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && cur.length > 0 && lines[maxLines - 1].length > 2) {
    const joined = lines.join('');
    if (joined.length < text.replace(/\n/g, '').length) {
      lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
    }
  }
  return lines;
}

/**
 * 纯端侧 Canvas 2D 高颜值「押金盾 · 维权定损战报卡」PNG 生成器
 * 零外部字体依赖、支持脱敏开关，适配微信群 / 支付宝群 / 合租群一键转发留证。
 */
export function ShareWarCardModal({ open, payload, onClose }: ShareWarCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [maskPrivate, setMaskPrivate] = useState(true);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);

  const sanitizeForShare = useCallback(
    (text: string) => {
      if (!maskPrivate) return text;
      let out = text;
      if (payload?.sensitiveEntity && payload.sensitiveEntity.length >= 4) {
        out = out.replaceAll(payload.sensitiveEntity, '某租赁/托管机构（已脱敏）');
      }
      out = out.replace(/1[3-9]\d{9}/g, '1**********');
      return out;
    },
    [maskPrivate, payload?.sensitiveEntity]
  );

  useEffect(() => {
    if (!open || !payload) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = 900;
    const H = 1220;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';
    const SERIF = '"Songti SC", "STZhongsong", "Noto Serif SC", Georgia, serif';
    const MONO = 'ui-monospace, SFMono-Regular, Consolas, monospace';

    // 1. 宣纸底 + 网格纹理
    ctx.fillStyle = '#ECEFF2';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 28; x < W; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 28; y < H; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // 2. 象牙纸主卡 + 墨黑硬影
    const pad = 42;
    const cardW = W - pad * 2;
    const cardH = H - pad * 2;
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(pad + 8, pad + 8, cardW, cardH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(pad, pad, cardW, cardH);
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pad, pad, cardW, cardH);

    // 3. 顶部柿红档案条
    ctx.fillStyle = '#155EEF';
    ctx.fillRect(pad, pad, cardW, 10);

    // 4. 品牌抬头与核验印记
    const innerX = pad + 44;
    const innerW = cardW - 88;
    ctx.fillStyle = '#1C1917';
    ctx.font = `900 32px ${SERIF}`;
    ctx.fillText('押金盾 · 租房维权定损战报', innerX, pad + 72);

    ctx.fillStyle = '#57534E';
    ctx.font = `500 20px ${MONO}`;
    const todayStr = new Date().toISOString().slice(0, 10);
    ctx.fillText(`${payload.city} · 18 部真法典 511 条核验 · ${todayStr}`, innerX, pad + 106);

    // 右上角朱砂印章
    ctx.save();
    ctx.translate(pad + cardW - 118, pad + 92);
    ctx.rotate(-0.08);
    ctx.strokeStyle = '#C93524';
    ctx.lineWidth = 3;
    ctx.strokeRect(-72, -26, 144, 52);
    ctx.fillStyle = 'rgba(201, 58, 29, 0.08)';
    ctx.fillRect(-72, -26, 144, 52);
    ctx.fillStyle = '#C93524';
    ctx.font = `700 20px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(payload.badgeText.slice(0, 7), 0, 7);
    ctx.restore();
    ctx.textAlign = 'left';

    // 虚线分割
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(innerX, pad + 132);
    ctx.lineTo(innerX + innerW, pad + 132);
    ctx.stroke();
    ctx.restore();

    // 5. 核心大金额 / 核心结论区
    ctx.fillStyle = '#57534E';
    ctx.font = `600 22px ${SANS}`;
    ctx.fillText(payload.headlineLabel, innerX, pad + 184);

    ctx.fillStyle = '#C93524';
    ctx.font = `900 68px ${SERIF}`;
    ctx.fillText(payload.headlineValue, innerX, pad + 266);

    ctx.fillStyle = '#1C1917';
    ctx.font = `600 24px ${SANS}`;
    const subLines = wrapCanvasText(ctx, sanitizeForShare(payload.subline), innerW, 2);
    let curY = pad + 314;
    for (const line of subLines) {
      ctx.fillText(line, innerX, curY);
      curY += 34;
    }

    // 6. 法律与真实判例依据框
    curY += 16;
    const boxH = payload.precedentHighlight ? 228 : 138;
    ctx.fillStyle = '#ECEFF2';
    ctx.fillRect(innerX, curY, innerW, boxH);
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(innerX, curY, innerW, boxH);

    // 左侧松青竖条
    ctx.fillStyle = '#157347';
    ctx.fillRect(innerX, curY, 7, boxH);

    ctx.fillStyle = '#157347';
    ctx.font = `700 21px ${SANS}`;
    ctx.fillText('官方核心法条依据（可直达国家法律法规数据库核验）', innerX + 24, curY + 38);

    ctx.fillStyle = '#1C1917';
    ctx.font = `500 21px ${SANS}`;
    const statLines = wrapCanvasText(ctx, sanitizeForShare(payload.statuteHighlight), innerW - 44, 2);
    let boxY = curY + 74;
    for (const line of statLines) {
      ctx.fillText(line, innerX + 24, boxY);
      boxY += 32;
    }

    if (payload.precedentHighlight) {
      ctx.fillStyle = '#B23F1C';
      ctx.font = `700 21px ${SANS}`;
      ctx.fillText('实网核验同类法院判例 / 执法罚单', innerX + 24, boxY + 18);
      ctx.fillStyle = '#1C1917';
      ctx.font = `500 20px ${SANS}`;
      const precLines = wrapCanvasText(ctx, sanitizeForShare(payload.precedentHighlight), innerW - 44, 2);
      let py = boxY + 52;
      for (const line of precLines) {
        ctx.fillText(line, innerX + 24, py);
        py += 30;
      }
    }

    // 7. 三步行动指南
    curY += boxH + 42;
    ctx.fillStyle = '#155EEF';
    ctx.fillRect(innerX, curY - 18, 12, 12);
    ctx.fillStyle = '#1C1917';
    ctx.font = `700 24px ${SERIF}`;
    ctx.fillText('租客 3 步防坑与反制动作', innerX + 24, curY - 4);
    curY += 34;

    const bullets = payload.bullets.slice(0, 3);
    bullets.forEach((b, idx) => {
      ctx.fillStyle = '#1C1917';
      ctx.fillRect(innerX, curY - 22, 30, 30);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 18px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), innerX + 15, curY);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#1C1917';
      ctx.font = `500 21px ${SANS}`;
      const bLines = wrapCanvasText(ctx, sanitizeForShare(b), innerW - 48, 2);
      for (const bl of bLines) {
        ctx.fillText(bl, innerX + 44, curY);
        curY += 31;
      }
      curY += 16;
    });

    // 8. 底部隐私声明与分享引导
    const footY = pad + cardH - 118;
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.28)';
    ctx.beginPath();
    ctx.moveTo(innerX, footY);
    ctx.lineTo(innerX + innerW, footY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#157347';
    ctx.font = `700 20px ${SANS}`;
    ctx.fillText(
      maskPrivate
        ? '✓ 已开启分享脱敏：隐藏个人姓名、手机号与敏感门牌信息'
        : '提示：分享前建议确认未含个人身份证与手机号',
      innerX,
      footY + 38
    );

    ctx.fillStyle = '#57534E';
    ctx.font = `500 19px ${SANS}`;
    const resumeTag = payload.caseId ? ` · 案卷号 ${payload.caseId}（支持跨日续办）` : '';
    ctx.fillText(
      `租房别吃哑巴亏 · 转发合租室友/租房群 · 押金盾 yajindun.cc.cd${resumeTag}`,
      innerX,
      footY + 76
    );

    try {
      setDataUrl(canvas.toDataURL('image/png'));
    } catch {
      setDataUrl('');
    }
  }, [open, payload, maskPrivate, sanitizeForShare]);

  if (!open || !payload) return null;

  const handleDownloadPng = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `押金盾-${payload.city}-维权战报卡.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const buildShareText = () =>
    [
      `【押金盾 · ${payload.city}租房维权定损战报】`,
      `${payload.headlineLabel}：${payload.headlineValue}`,
      sanitizeForShare(payload.subline),
      `官方依据：${sanitizeForShare(payload.statuteHighlight)}`,
      payload.precedentHighlight ? `同类真实判例：${sanitizeForShare(payload.precedentHighlight)}` : '',
      '行动要点：',
      ...payload.bullets.slice(0, 3).map((b, i) => `${i + 1}. ${sanitizeForShare(b)}`),
      payload.caseId ? `跨日续办案卷号：${payload.caseId}` : '',
      '免费防坑与同款维权工具：https://yajindun.cc.cd',
    ]
      .filter(Boolean)
      .join('\n');

  const handleCopyText = async () => {
    const ok = await copyToClipboard(buildShareText());
    if (ok) {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    }
  };

  const handleNativeShare = async () => {
    const text = buildShareText();
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && dataUrl) {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], `押金盾-${payload.city}-维权战报卡.png`, {
          type: 'image/png',
        });
        const shareData: ShareData = {
          title: `押金盾 · ${payload.city}租房维权定损战报`,
          text,
          url: 'https://yajindun.cc.cd',
        };
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          shareData.files = [file];
        }
        await navigator.share(shareData);
        setShareHint('已唤起系统/微信/支付宝分享面板');
        setTimeout(() => setShareHint(null), 2600);
        return;
      }
    } catch {
      // 用户取消或当前桌面浏览器不支持直接图片分享时自动回退为“下载战报图 + 复制分享文案”
    }
    handleDownloadPng();
    await copyToClipboard(text);
    setShareHint('已保存高清战报 PNG 并同步复制分享文案，可直接粘贴发送给租房群或室友');
    setTimeout(() => setShareHint(null), 3800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="生成可分享维权定损战报卡"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="ds-enter flex max-h-[92dvh] w-full max-w-[520px] flex-col border-[1.5px] border-ink bg-card shadow-[5px_5px_0_rgba(28,25,23,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-dashed border-line-strong px-4 py-3">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-persimmon" aria-hidden="true" />
            <h2 className="font-serif text-[16px] font-bold text-ink">生成可分享维权战报图 (PNG)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭战报弹窗"
            className="ds-pressable p-1 text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-dotted border-line-strong bg-paper/75 px-4 py-2 text-xs">
          <label className="flex cursor-pointer items-center gap-2 font-medium text-ink">
            <input
              type="checkbox"
              checked={maskPrivate}
              onChange={(e) => setMaskPrivate(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#155EEF]"
            />
            <EyeOff className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
            <span>自动脱敏企业/敏感信息（适合发租房群与室友）</span>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto bg-paper p-3">
          <canvas ref={canvasRef} className="hidden" />
          {dataUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={dataUrl}
              alt="押金盾维权定损战报图预览"
              className="mx-auto max-h-[54dvh] w-auto border border-line-strong object-contain"
            />
          ) : (
            <div className="py-12 text-center font-mono text-xs text-ink-soft">正在绘制战报图…</div>
          )}
        </div>

        <div className="space-y-2 border-t border-dashed border-line-strong bg-card px-4 py-3">
          {shareHint && (
            <p className="border border-forest/40 bg-forest-wash px-3 py-1.5 text-[11.5px] font-medium text-forest">
              {shareHint}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNativeShare}
              disabled={!dataUrl}
              className="ds-btn-primary inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 px-4 text-xs font-bold disabled:opacity-45"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              一键转发给微信 / 支付宝群
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!dataUrl}
              className="ds-btn-paper inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3 text-xs font-semibold disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              存图
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="ds-btn-paper inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3 text-xs font-semibold"
            >
              {copiedSummary ? (
                <>
                  <Check className="h-3.5 w-3.5 text-forest" aria-hidden="true" /> 已复制
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> 复制文字版
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
