const ALLOWED_EXACT = new Set([
  'https://yajindun.cc.cd',
  'https://www.yajindun.cc.cd',
  'https://render.qmuse.pub',
  'https://qmuse.cn',
  'https://www.qmuse.cn',
]);

const ALLOWED_PATTERNS = [
  /^https:\/\/[a-z0-9-]+\.app\.qmuse\.pub$/i,
  /^https:\/\/[a-z0-9-]+\.qmuse\.pub$/i,
  /^https:\/\/[a-z0-9.-]+\.qmuse\.cn$/i,
  /^https:\/\/[a-z0-9.-]+\.alipay\.com$/i,
  /^https:\/\/[a-z0-9.-]+\.alipayobjects\.com$/i,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i,
];

export function isAllowedCorsOrigin(origin: string | null): boolean {
  if (!origin) return true;
  if (ALLOWED_EXACT.has(origin)) return true;
  return ALLOWED_PATTERNS.some((re) => re.test(origin));
}
