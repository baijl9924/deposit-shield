import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  attachSessionCookie,
  authenticateUser,
  createSessionToken,
  mergeAndSaveCloudState,
  type AccountCloudState,
} from '@/lib/server/authStore';

export const runtime = 'nodejs';

const LoginSchema = z.object({
  username: z.string().trim().min(2, '请输入账号').max(24),
  password: z.string().min(6, '请输入 6 位以上密码').max(64),
  localState: z.record(z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  const ip =
    (req.headers.get('x-forwarded-for') || '').split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'anon';
  if (!checkRateLimit(`auth:login:${ip}`, 15, 8)) {
    return NextResponse.json({ error: '登录尝试过于频繁，请稍后再试' }, { status: 429 });
  }

  let parsedBody: z.infer<typeof LoginSchema>;
  try {
    const raw = await req.json();
    const parsed = LoginSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || '请检查账号与密码' },
        { status: 400 }
      );
    }
    parsedBody = parsed.data;
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }

  const auth = await authenticateUser(parsedBody.username, parsedBody.password);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const state = await mergeAndSaveCloudState(
    auth.user.id,
    parsedBody.localState as Partial<AccountCloudState> | undefined
  );
  const token = await createSessionToken(auth.user);

  const res = NextResponse.json({ ok: true, user: auth.user, state, token }, { status: 200 });
  attachSessionCookie(res, token, req);
  return res;
}
