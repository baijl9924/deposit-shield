import { ResumeSnapshot } from '../types';

const STORAGE_KEY = 'deposit_shield_v50_snapshots';
const PREFIX_V51 = 'DS51-';
const PREFIX_V5 = 'DS50-';
const PREFIX_V4 = 'DS45-';

/**
 * 轻量 FNV-1a 校验后缀，防止用户复制粘贴恢复码时少拷最后几位导致静默损坏
 */
function shortChecksum(str: string): string {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 4).padStart(4, '0');
}

export function encodeResumeCode(snapshot: ResumeSnapshot): string {
  const json = JSON.stringify({ ...snapshot, v: '5.1' });
  let base64: string;
  if (typeof window !== 'undefined') {
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    base64 = btoa(binary);
  } else {
    base64 = Buffer.from(json, 'utf-8').toString('base64');
  }
  const urlSafe = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const sig = shortChecksum(urlSafe);
  return `${PREFIX_V51}${urlSafe}.${sig}`;
}

export function decodeResumeCode(code: string): ResumeSnapshot | null {
  try {
    const trimmed = code.trim();
    let payload = '';

    if (trimmed.startsWith(PREFIX_V51) || trimmed.startsWith(PREFIX_V5)) {
      const prefixLen = trimmed.startsWith(PREFIX_V51) ? PREFIX_V51.length : PREFIX_V5.length;
      const body = trimmed.slice(prefixLen);
      const dotIdx = body.lastIndexOf('.');
      if (dotIdx <= 0) return null;
      payload = body.slice(0, dotIdx);
      const sig = body.slice(dotIdx + 1);
      if (shortChecksum(payload) !== sig) return null;
    } else if (trimmed.startsWith(PREFIX_V4)) {
      // 向后兼容 V4.5 恢复码
      payload = trimmed.slice(PREFIX_V4.length);
    } else {
      return null;
    }

    const raw = payload.replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
    let json: string;
    if (typeof window !== 'undefined') {
      const binary = atob(raw + pad);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    } else {
      json = Buffer.from(raw + pad, 'base64').toString('utf-8');
    }
    const parsed = JSON.parse(json) as ResumeSnapshot;
    if ((parsed.v !== '4.5' && parsed.v !== '5.0' && parsed.v !== '5.1') || !parsed.case_id) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadAllSnapshotsLocal(): ResumeSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveSnapshotLocal(snapshot: ResumeSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    const list = loadAllSnapshotsLocal().filter((s) => s.case_id !== snapshot.case_id);
    const next = [snapshot, ...list].slice(0, 8);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 忽略 WebView 隐身模式配额异常
  }
}

export function loadSnapshotLocal(): ResumeSnapshot | null {
  return loadAllSnapshotsLocal()[0] || null;
}

export function deleteSnapshotLocal(caseId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const list = loadAllSnapshotsLocal().filter((s) => s.case_id !== caseId);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function replaceAllSnapshotsLocal(snapshots: ResumeSnapshot[]): void {
  if (typeof window === 'undefined') return;
  try {
    const deduped: ResumeSnapshot[] = [];
    const seen = new Set<string>();
    for (const s of snapshots) {
      if (!s || !s.case_id || seen.has(s.case_id)) continue;
      seen.add(s.case_id);
      deduped.push(s);
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped.slice(0, 12)));
  } catch {
    // ignore
  }
}
