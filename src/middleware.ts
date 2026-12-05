import { NextRequest, NextResponse } from 'next/server';
import { isAllowedCorsOrigin } from '@/lib/server/cors';

/**
 * 严格跨域白名单中间件：
 * - 允许本站 https://yajindun.cc.cd 与支付宝官方托管域名（*.app.qmuse.pub / *.qmuse.pub / *.alipay.com / *.alipayobjects.com）安全调用 /api/*；
 * - 其他陌生外部来源携带 Origin 跨域调用一律 403 拦截；
 * - /api/mcp 维持开放标准 MCP 协议头不受限。
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith('/api/') || pathname.startsWith('/api/mcp')) {
    return NextResponse.next();
  }

  const origin = req.headers.get('origin');
  const host = req.headers.get('host');

  // 无 Origin 请求（同源导航、服务端直连或自动化验收脚本）正常放行
  if (!origin) {
    return NextResponse.next();
  }

  // 同源 Origin 自动放行
  const isSameHost =
    Boolean(host) && (origin === `https://${host}` || origin === `http://${host}`);

  if (!isSameHost && !isAllowedCorsOrigin(origin)) {
    return NextResponse.json(
      { error: 'Origin not allowed' },
      { status: 403, headers: { Vary: 'Origin' } }
    );
  }

  const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Device-Fingerprint',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };

  if (req.method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const res = NextResponse.next();
  for (const [k, v] of Object.entries(corsHeaders)) {
    res.headers.set(k, v);
  }
  return res;
}

export const config = {
  matcher: ['/api/:path*'],
};
