import { OcrLineBox } from '../types';

/**
 * 云端轻量行级 OCR 客户端（Round 2 毒舌评审重造）
 * 仅接收前端 AutoRedactor 打码后的脱敏图片（零接触明文 PII）
 * 返回带归一化坐标（0..1000）的行级文本，解决用户自拍真合同红框漂移或缺失问题。
 */
export async function extractOcrLinesFromRedactedImage(
  redactedDataUrl?: string
): Promise<{ fullText: string; lines: OcrLineBox[]; usedCloudOcr: boolean }> {
  const apiUrl = process.env.OCR_API_URL;
  const appCode = process.env.OCR_API_APPCODE;

  if (!redactedDataUrl || !apiUrl || !appCode) {
    return { fullText: '', lines: [], usedCloudOcr: false };
  }

  try {
    const base64Body = redactedDataUrl.replace(/^data:image\/\w+;base64,/, '');
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `APPCODE ${appCode}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ img: base64Body, prob: false, charInfo: false, table: false }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return { fullText: '', lines: [], usedCloudOcr: false };
    }

    const json = await res.json();
    const imgW = Number(json?.width || 1000);
    const imgH = Number(json?.height || 1000);
    const rawWords: Array<{
      word?: string;
      pos?: Array<{ x: number; y: number }>;
    }> = Array.isArray(json?.prism_wordsInfo) ? json.prism_wordsInfo : [];

    const lines: OcrLineBox[] = rawWords
      .filter((w) => w.word && Array.isArray(w.pos) && w.pos.length >= 4)
      .map((w, idx) => {
        const xs = w.pos!.map((p) => p.x);
        const ys = w.pos!.map((p) => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        return {
          lineId: `OCR-${idx + 1}`,
          text: w.word || '',
          bbox: {
            x: Math.round((minX / imgW) * 1000),
            y: Math.round((minY / imgH) * 1000),
            w: Math.max(40, Math.round(((maxX - minX) / imgW) * 1000)),
            h: Math.max(24, Math.round(((maxY - minY) / imgH) * 1000)),
          },
        };
      });

    return {
      fullText: lines.map((l) => l.text).join('\n'),
      lines,
      usedCloudOcr: lines.length > 0,
    };
  } catch {
    return { fullText: '', lines: [], usedCloudOcr: false };
  }
}
