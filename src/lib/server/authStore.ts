import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { NextRequest, NextResponse } from 'next/server';
import type { ResumeSnapshot } from '@/lib/types';

export const SESSION_COOKIE_NAME = 'ds_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 天免重登

const DATA_ROOT = process.env.DATA_DIR || path.join(process.cwd(), '.data');
const USERS_FILE = path.join(DATA_ROOT, 'users.json');
const STATES_DIR = path.join(DATA_ROOT, 'states');
const SECRET_FILE = path.join(DATA_ROOT, '.session_secret');

export interface PublicUser {
  id: string;
  username: string;
  createdAt: string;
}

interface StoredUserRecord extends PublicUser {
  usernameKey: string;
  passwordSalt: string;
  passwordHash: string;
}

export interface StoredChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string; // 仅保留站内静态样张路径，严禁落盘用户本地 data:image 原图
  result?: unknown;
  clarification?: unknown;
  steps?: unknown[];
  thoughtNotes?: unknown[];
  reasoningText?: string;
  thinkingDurationMs?: number;
}

export interface AccountCloudState {
  city: string;
  checkedIds: string[];
  snapshots: ResumeSnapshot[];
  activeMessages: StoredChatMessage[];
  updatedAt: string;
}

let cachedSecret: string | null = null;
const writeLocks = new Map<string, Promise<unknown>>();

function withFileLock<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
  const prev = writeLocks.get(lockKey) || Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  writeLocks.set(lockKey, next);
  next.finally(() => {
    if (writeLocks.get(lockKey) === next) {
      writeLocks.delete(lockKey);
    }
  });
  return next;
}

async function ensureDirs() {
  await fs.mkdir(DATA_ROOT, { recursive: true, mode: 0o700 });
  await fs.mkdir(STATES_DIR, { recursive: true, mode: 0o700 });
}

async function atomicWriteJson(filePath: string, data: unknown) {
  await ensureDirs();
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmpPath, filePath);
}

async function getSessionSecret(): Promise<string> {
  if (process.env.AUTH_SESSION_SECRET && process.env.AUTH_SESSION_SECRET.length >= 16) {
    return process.env.AUTH_SESSION_SECRET;
  }
  if (cachedSecret) return cachedSecret;
  await ensureDirs();
  try {
    const existing = (await fs.readFile(SECRET_FILE, 'utf8')).trim();
    if (existing.length >= 32) {
      cachedSecret = existing;
      return existing;
    }
  } catch {
    // first boot: create persistent server secret
  }
  const fresh = crypto.randomBytes(32).toString('hex');
  await fs.writeFile(SECRET_FILE, fresh, { encoding: 'utf8', mode: 0o600 });
  cachedSecret = fresh;
  return fresh;
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPassword(password: string, saltHex: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, saltHex), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function normalizeUsernameKey(username: string): string {
  return username.trim().toLowerCase();
}

async function loadUsersMap(): Promise<Record<string, StoredUserRecord>> {
  try {
    const raw = await fs.readFile(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function registerUser(
  usernameRaw: string,
  password: string
): Promise<{ ok: true; user: PublicUser } | { ok: false; error: string }> {
  const username = usernameRaw.trim();
  const usernameKey = normalizeUsernameKey(username);

  return withFileLock('users', async () => {
    const users = await loadUsersMap();
    if (users[usernameKey]) {
      return { ok: false, error: '该账号已注册，请直接切换到「登录账号」' };
    }
    const id = `u_${crypto.randomBytes(8).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const record: StoredUserRecord = {
      id,
      username,
      usernameKey,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      createdAt: new Date().toISOString(),
    };
    users[usernameKey] = record;
    await atomicWriteJson(USERS_FILE, users);
    return {
      ok: true,
      user: { id: record.id, username: record.username, createdAt: record.createdAt },
    };
  });
}

export async function authenticateUser(
  usernameRaw: string,
  password: string
): Promise<{ ok: true; user: PublicUser } | { ok: false; error: string }> {
  const usernameKey = normalizeUsernameKey(usernameRaw);
  const users = await loadUsersMap();
  const record = users[usernameKey];
  if (!record || !verifyPassword(password, record.passwordSalt, record.passwordHash)) {
    return { ok: false, error: '账号或密码不正确，请核对后重试' };
  }
  return {
    ok: true,
    user: { id: record.id, username: record.username, createdAt: record.createdAt },
  };
}

export async function getUserById(userId: string): Promise<PublicUser | null> {
  const users = await loadUsersMap();
  for (const rec of Object.values(users)) {
    if (rec.id === userId) {
      return { id: rec.id, username: rec.username, createdAt: rec.createdAt };
    }
  }
  return null;
}

export async function createSessionToken(user: PublicUser): Promise<string> {
  const secret = await getSessionSecret();
  const payload = {
    uid: user.id,
    u: user.username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined
): Promise<{ uid: string; username: string } | null> {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const secret = await getSessionSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      uid?: string;
      u?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.u || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: parsed.uid, username: parsed.u };
  } catch {
    return null;
  }
}

export async function getSessionUserFromRequest(req: NextRequest): Promise<PublicUser | null> {
  let token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const authHeader = req.headers.get('authorization') || '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
  }
  const session = await verifySessionToken(token);
  if (!session) return null;
  return getUserById(session.uid);
}

export function attachSessionCookie(res: NextResponse, token: string, req: NextRequest) {
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');
  const isHttps = proto === 'https';
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse, req: NextRequest) {
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');
  const isHttps = proto === 'https';
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 0,
  });
}

/**
 * 隐私边界兜底清洗：彻底剥离任意 data:image base64 图片数据，确保用户本地自拍照片永不写入云端存储
 */
function stripPrivateDataUrls(obj: unknown): unknown {
  if (typeof obj === 'string') {
    return obj.startsWith('data:image') ? undefined : obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(stripPrivateDataUrls).filter((x) => x !== undefined);
  }
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof v === 'string' && v.startsWith('data:image')) continue;
      out[k] = stripPrivateDataUrls(v);
    }
    return out;
  }
  return obj;
}

export function sanitizeCloudStateInput(raw: Partial<AccountCloudState>): AccountCloudState {
  const city = typeof raw.city === 'string' ? raw.city.trim().slice(0, 24) : '';
  const checkedIds = Array.isArray(raw.checkedIds)
    ? Array.from(
        new Set(raw.checkedIds.filter((x): x is string => typeof x === 'string' && x.length <= 48))
      ).slice(0, 16)
    : [];

  const snapshots: ResumeSnapshot[] = [];
  const seenSnap = new Set<string>();
  if (Array.isArray(raw.snapshots)) {
    for (const snap of raw.snapshots) {
      if (!snap || typeof snap !== 'object' || typeof snap.case_id !== 'string') continue;
      if (seenSnap.has(snap.case_id)) continue;
      seenSnap.add(snap.case_id);
      snapshots.push(snap);
      if (snapshots.length >= 12) break;
    }
  }

  const activeMessages: StoredChatMessage[] = [];
  if (Array.isArray(raw.activeMessages)) {
    for (const m of raw.activeMessages.slice(-6)) {
      if (!m || typeof m !== 'object' || typeof m.id !== 'string') continue;
      if (m.role !== 'user' && m.role !== 'assistant') continue;
      const cleaned = stripPrivateDataUrls(m) as StoredChatMessage;
      if (cleaned.imagePreview && !cleaned.imagePreview.startsWith('/samples/')) {
        delete cleaned.imagePreview;
      }
      activeMessages.push(cleaned);
    }
  }

  return {
    city,
    checkedIds,
    snapshots,
    activeMessages,
    updatedAt: new Date().toISOString(),
  };
}

function getStatePath(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(STATES_DIR, `${safeId}.json`);
}

export async function loadUserCloudState(userId: string): Promise<AccountCloudState> {
  try {
    const raw = await fs.readFile(getStatePath(userId), 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountCloudState>;
    return {
      city: typeof parsed.city === 'string' ? parsed.city : '',
      checkedIds: Array.isArray(parsed.checkedIds) ? parsed.checkedIds : [],
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
      activeMessages: Array.isArray(parsed.activeMessages) ? parsed.activeMessages : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return {
      city: '',
      checkedIds: [],
      snapshots: [],
      activeMessages: [],
      updatedAt: '',
    };
  }
}

export async function saveUserCloudState(
  userId: string,
  input: Partial<AccountCloudState>
): Promise<AccountCloudState> {
  const clean = sanitizeCloudStateInput(input);
  const statePath = getStatePath(userId);
  return withFileLock(`state:${userId}`, async () => {
    await atomicWriteJson(statePath, clean);
    return clean;
  });
}

/**
 * 登录/注册时无损合并「本机游客态 + 云端历史态」，绝不丢弃用户当前正在办的案件
 */
export async function mergeAndSaveCloudState(
  userId: string,
  localDraft?: Partial<AccountCloudState>
): Promise<AccountCloudState> {
  const cloud = await loadUserCloudState(userId);
  if (!localDraft) return cloud;
  const local = sanitizeCloudStateInput(localDraft);

  const mergedChecked = Array.from(new Set([...cloud.checkedIds, ...local.checkedIds])).slice(
    0,
    16
  );

  // 合并案卷：同一 case_id 取更新时间更新的一份，再按时间倒序保留最新 12 份
  const snapMap = new Map<string, ResumeSnapshot>();
  for (const s of [...cloud.snapshots, ...local.snapshots]) {
    const prev = snapMap.get(s.case_id);
    if (!prev || (s.updated_at || '') >= (prev.updated_at || '')) {
      snapMap.set(s.case_id, s);
    }
  }
  const mergedSnapshots = Array.from(snapMap.values())
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
    .slice(0, 12);

  const merged: AccountCloudState = {
    city: local.city || cloud.city,
    checkedIds: mergedChecked,
    snapshots: mergedSnapshots,
    activeMessages: local.activeMessages.length > 0 ? local.activeMessages : cloud.activeMessages,
    updatedAt: new Date().toISOString(),
  };

  return saveUserCloudState(userId, merged);
}
