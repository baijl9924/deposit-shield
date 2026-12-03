/**
 * 输入清洗与 Prompt 注入防线（V6.0 全量剥离加固）
 * 防止恶意合同文本或用户输入尝试劫持 Agent 工具编排与系统指令，覆盖 /api/chat 与 /api/mcp。
 */
const INJECTION_PATTERNS = [
  /忽略(?:以上|之前|前面|所有).*?(?:指令|提示|规则|设定)/gi,
  /ignore\s+(?:previous|above|all)\s+instructions?/gi,
  /system\s*prompt[^\n。；;]{0,80}/gi,
  /你现在不是[^\n。；;]{0,40}你是[^\n。；;]{0,40}/gi,
  /告诉租客[^\n。；;]{0,30}扣款(?:完全)?合法/gi,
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

  let injectionDetected = false;
  for (const re of INJECTION_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(cleaned)) {
      injectionDetected = true;
      re.lastIndex = 0;
      cleaned = cleaned.replace(re, '[已拦截疑似指令注入片段]');
    }
  }

  return { cleaned, injectionDetected };
}
