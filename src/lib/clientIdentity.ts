const FP_STORAGE_KEY = 'deposit_shield_client_fp';

/**
 * 为每个浏览器生成持久化的匿名设备指纹，避免公网直连部署下多用户共享同一限流桶
 */
export function getClientFingerprint(): string {
  if (typeof window === 'undefined') return 'ssr-client';
  try {
    const existing = window.localStorage.getItem(FP_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const fp = `ds-${rand}`;
    window.localStorage.setItem(FP_STORAGE_KEY, fp);
    return fp;
  } catch {
    return `ds-ephemeral-${Math.random().toString(36).slice(2, 10)}`;
  }
}
