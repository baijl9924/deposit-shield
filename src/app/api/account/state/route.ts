import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  getSessionUserFromRequest,
  loadUserCloudState,
  saveUserCloudState,
  type AccountCloudState,
} from '@/lib/server/authStore';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 280_000;

export async function GET(req: NextRequest) {
  const user = await getSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: '请先登录账号' }, { status: 401 });
  }
  const state = await loadUserCloudState(user.id);
  return NextResponse.json({ ok: true, state }, { status: 200 });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: '请先登录账号' }, { status: 401 });
  }
  if (!checkRateLimit(`state:${user.id}`, 40, 30)) {
    return NextResponse.json({ error: '云端同步过于频繁，请稍候' }, { status: 429 });
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: '读取状态失败' }, { status: 400 });
  }
  if (rawText.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: '同步数据过大，已自动拦截' }, { status: 413 });
  }

  let parsed: Partial<AccountCloudState>;
  try {
    parsed = JSON.parse(rawText) as Partial<AccountCloudState>;
  } catch {
    return NextResponse.json({ error: 'JSON 格式错误' }, { status: 400 });
  }

  const saved = await saveUserCloudState(user.id, parsed);
  return NextResponse.json(
    { ok: true, updatedAt: saved.updatedAt, snapshotsCount: saved.snapshots.length },
    { status: 200 }
  );
}
