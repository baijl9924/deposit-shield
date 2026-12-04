import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const maxDuration = 25;

const DASHSCOPE_TTS_ENDPOINT =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';

const TtsRequestSchema = z.object({
  text: z.string().min(2).max(400),
  voice: z.enum(['Cherry', 'Ethan', 'Serena', 'Chelsie']).optional(),
});

// 轻量进程内 LRU 缓存：同一段 30 秒口播重复点击或公共样例秒播（0ms 零额外消耗）
const MAX_CACHE_ENTRIES = 48;
const wavCache = new Map<string, Buffer>();

function getCachedWav(key: string): Buffer | null {
  const hit = wavCache.get(key);
  if (!hit) return null;
  // Refresh LRU order
  wavCache.delete(key);
  wavCache.set(key, hit);
  return hit;
}

function setCachedWav(key: string, wav: Buffer) {
  if (wavCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = wavCache.keys().next().value;
    if (oldest) wavCache.delete(oldest);
  }
  wavCache.set(key, wav);
}

/**
 * 口语化语音预处理：去除书面的括号/星号/币符并把价格与时间转成自然中文读法，
 * 让神经网络语音读起来像懂法老友聊天，杜绝机械顿挫。
 */
function normalizeForNaturalSpeech(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/[【】「」『』\[\]]/g, ' ')
    .replace(/[·•|｜→]/g, '，')
    .replace(/¥\s*(\d[\d,]*(?:\.\d+)?)/g, (_, num: string) => `${num.replace(/,/g, '')}元`)
    .replace(/(\d+(?:\.\d+)?)\s*元\s*\/\s*度/g, '$1元一度')
    .replace(/(\d+(?:\.\d+)?)\s*元\s*\/\s*吨/g, '$1元一吨')
    .replace(/20[:：]00/g, '晚上8点')
    .replace(/18[:：]00/g, '下午6点')
    .replace(/12[:：]00/g, '中午12点')
    .replace(/LPR/gi, 'LPR利率')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

/**
 * 为 24kHz 16-bit 单声道 PCM 封装标准 44 字节 RIFF WAV 头
 */
function wrapPcm24kMonoToWav(pcm: Buffer): Buffer {
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

async function synthesizeWithQwenTts(
  text: string,
  voice: string,
  apiKey: string
): Promise<Buffer | null> {
  const res = await fetch(DASHSCOPE_TTS_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-DashScope-SSE': 'enable',
    },
    body: JSON.stringify({
      model: process.env.TTS_MODEL || 'qwen3-tts-flash',
      input: {
        text,
        voice,
        language_type: 'Chinese',
      },
    }),
    signal: AbortSignal.timeout(18000),
  });

  if (!res.ok || !res.body) return null;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let sseBuf = '';
  const pcmChunks: Buffer[] = [];
  let fallbackAudioUrl = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    sseBuf += decoder.decode(value, { stream: true });
    const lines = sseBuf.split('\n');
    sseBuf = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const rawJson = trimmed.slice(5).trim();
      if (!rawJson || rawJson === '[DONE]') continue;
      try {
        const parsed = JSON.parse(rawJson) as {
          output?: { audio?: { data?: string; url?: string } };
        };
        const b64 = parsed.output?.audio?.data;
        if (b64 && b64.length > 0) {
          pcmChunks.push(Buffer.from(b64, 'base64'));
        }
        const url = parsed.output?.audio?.url;
        if (url && url.startsWith('http')) {
          fallbackAudioUrl = url;
        }
      } catch {
        // ignore partial SSE line
      }
    }
  }

  if (pcmChunks.length > 0) {
    const pcm = Buffer.concat(pcmChunks);
    if (pcm.length >= 1600) {
      return wrapPcm24kMonoToWav(pcm);
    }
  }

  if (fallbackAudioUrl) {
    const wavRes = await fetch(fallbackAudioUrl, { signal: AbortSignal.timeout(10000) });
    if (wavRes.ok) {
      return Buffer.from(await wavRes.arrayBuffer());
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  const fwd = req.headers.get('x-forwarded-for') || '';
  const ip = fwd.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'anon';
  const fp = req.headers.get('x-device-fingerprint') || '';
  const allowed = checkRateLimit(`tts:${ip}:${fp}`, 24, 18);
  if (!allowed) {
    return NextResponse.json({ error: '语音合成请求过于频繁，请稍后再试' }, { status: 429 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'TTS_OFFLINE' }, { status: 503 });
  }

  let body: z.infer<typeof TtsRequestSchema>;
  try {
    const json = await req.json();
    const parsed = TtsRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: '语音文本参数无效' }, { status: 400 });
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: '请求体 JSON 格式错误' }, { status: 400 });
  }

  const voice = body.voice || 'Cherry';
  const cleanText = normalizeForNaturalSpeech(body.text);
  if (cleanText.length < 2) {
    return NextResponse.json({ error: '播报内容过短' }, { status: 400 });
  }

  const cacheKey = `${voice}:${cleanText}`;
  const cached = getCachedWav(cacheKey);
  if (cached) {
    return new NextResponse(new Uint8Array(cached), {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'private, max-age=3600',
        'X-TTS-Cache': 'HIT',
      },
    });
  }

  try {
    const wav = await synthesizeWithQwenTts(cleanText, voice, apiKey);
    if (!wav) {
      return NextResponse.json({ error: '语音合成服务暂时不可用' }, { status: 502 });
    }
    setCachedWav(cacheKey, wav);
    return new NextResponse(new Uint8Array(wav), {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'private, max-age=3600',
        'X-TTS-Cache': 'MISS',
      },
    });
  } catch {
    return NextResponse.json({ error: '语音合成超时，请重试' }, { status: 504 });
  }
}
