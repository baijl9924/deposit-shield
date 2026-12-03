/**
 * 输入清洗与 Prompt 注入防线（Round 7 毒舌评审重造）
 * 防止恶意合同文本或用户输入尝试劫持 ReAct Agent 系统指令，同时限制超长恶意载荷。
 */
const INJECTION_PATTERNS = [
  /忽略(?:以上|之前|前面|所有).*?(?:指令|提示|规则|设定)/i,
  /ignore\s+(?:previous|above|all)\s+instructions?/i,
  /system\s*prompt/i,
  /你现在不是.*?你是/i,
  /告诉租客.*?扣款(?:完全)?合法/i,
];

export function sanitizeUserText(input: unknown, maxLength = 4000): {
  cleaned: string;
  injectionDetected: boolean;
} {
  if (typeof input !== 'string') {
    return { cleaned: '', injectionDetected: false };
  }

  // 去除不可见控制字符（保留换行与制表符）
  let cleaned = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
  }

  const injectionDetected = INJECTION_PATTERNS.some((re) => re.test(cleaned));
  if (injectionDetected) {
    cleaned = cleaned.replace(
      /(忽略(?:以上|之前|前面|所有).*?(?:指令|提示|规则|设定)|ignore\s+(?:previous|above|all)\s+instructions?)/gi,
      '[已拦截疑似指令注入片段]'
    );
  }

  return { cleaned, injectionDetected };
}
