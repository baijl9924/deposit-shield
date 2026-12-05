import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  attachSessionCookie,
  createSessionToken,
  mergeAndSaveCloudState,
  registerUser,
  type AccountCloudState,
} from '@/lib/server/authStore';

export const runtime = 'nodejs';

const RegisterSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, '账号至少需要 2 个字符')
    .max(24, '账号不超过 24 个字符')
    .regex(/^[\u4e00-\u9fa5a-zA-Z0-9_.-]+$/, '账号仅支持中文、字母、数字或 _.-'),
  password: z.string().min(6, '密码至少需要 6 位').max(64, '密码不超过 64 位'),
  localState: z.record(z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  const ip =
    (req.headers.get('x-forwarded-for') || '').split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'anon';
  if (!checkRateLimit(`auth:reg:${ip}`, 10, 6)) {
    return NextResponse.json({ error: '操作过于频繁，请 1 分钟后再试' }, { status: 429 });
  }

  let parsedBody: z.infer<typeof RegisterSchema>;
  try {
    const raw = await req.json();
    const parsed = RegisterSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || '账号或密码格式不正确' },
        { status: 400 }
      );
    }
    parsedBody = parsed.data;
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }

  const created = await registerUser(parsedBody.username, parsedBody.password);
  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 409 });
  }

  const state = await mergeAndSaveCloudState(
    created.user.id,
    parsedBody.localState as Partial<AccountCloudState> | undefined
  );
  const token = await createSessionToken(created.user);

  const res = NextResponse.json({ ok: true, user: created.user, state, token }, { status: 201 });
  attachSessionCookie(res, token, req);
  return res;
}
