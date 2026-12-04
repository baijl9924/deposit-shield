'use client';

import React, { useState } from 'react';
import { Check, Cloud, Eye, EyeOff, LogOut, RefreshCw, ShieldCheck, User, X } from 'lucide-react';
import type { ResumeSnapshot } from '@/lib/types';

export interface AuthUserInfo {
  id: string;
  username: string;
  createdAt: string;
}

export interface ClientCloudState {
  city: string;
  checkedIds: string[];
  snapshots: ResumeSnapshot[];
  activeMessages: unknown[];
  updatedAt: string;
}

interface AuthModalProps {
  open: boolean;
  user: AuthUserInfo | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string;
  savedCaseCount: number;
  checkedCount: number;
  hasRestorableCloudCase: boolean;
  getLocalStatePayload: () => Partial<ClientCloudState>;
  onClose: () => void;
  onAuthenticated: (user: AuthUserInfo, state: ClientCloudState) => void;
  onLoggedOut: () => void;
  onManualSync: () => Promise<void>;
  onRestoreCloudCase: () => void;
}

/**
 * 轻量免短信账号登录与云端状态同步弹窗
 * 延续「暖石宣纸 × 素白单据 × 钢笔蓝黑」质感，零门槛支持跨设备续办案卷、取证进度与对话结论。
 */
export function AuthModal({
  open,
  user,
  syncStatus,
  lastSyncedAt,
  savedCaseCount,
  checkedCount,
  hasRestorableCloudCase,
  getLocalStatePayload,
  onClose,
  onAuthenticated,
  onLoggedOut,
  onManualSync,
  onRestoreCloudCase,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    const cleanName = username.trim();
    if (cleanName.length < 2) {
      setErrorMsg('账号至少需要 2 个字符（支持中文昵称、手机号或字母数字）');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('密码至少需要 6 位');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = tab === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanName,
          password,
          localState: getLocalStatePayload(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        user?: AuthUserInfo;
        state?: ClientCloudState;
      };
      if (!res.ok || !json.ok || !json.user || !json.state) {
        setErrorMsg(json.error || (tab === 'register' ? '注册失败，请重试' : '登录失败，请检查账号密码'));
        return;
      }
      setPassword('');
      onAuthenticated(json.user, json.state);
      onClose();
    } catch {
      setErrorMsg('网络连接异常，请稍后再试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setSubmitting(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      onLoggedOut();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={user ? '账号与云端同步状态' : '登录或注册押金盾账号'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
      onClick={onClose}
    >
      <div
        className="ds-enter w-full max-w-[420px] border-[1.5px] border-ink bg-card shadow-[6px_6px_0_rgba(28,25,23,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 bg-ink px-4 py-3 text-card">
          <div className="flex items-center gap-2">
            {user ? (
              <Cloud className="h-4 w-4 text-[#7FB3C7]" aria-hidden="true" />
            ) : (
              <User className="h-4 w-4 text-[#7FB3C7]" aria-hidden="true" />
            )}
            <h2 className="font-serif text-[15px] font-bold tracking-wide">
              {user ? '账号与云端案卷同步' : '登录账号 · 云端保存你的维权进度'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭账号弹窗"
            className="p-1 text-card/80 hover:text-card"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {user ? (
          <div className="space-y-4 p-5 text-xs">
            <div className="border border-line-strong bg-paper p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10.5px] text-ink-soft">当前已登录账号</div>
                  <div className="mt-0.5 font-serif text-[17px] font-bold text-ink">
                    {user.username}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 border border-forest/45 bg-forest-wash px-2 py-1 font-mono text-[10.5px] font-semibold text-forest">
                  {syncStatus === 'syncing' ? (
                    <>
                      <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" /> 同步中
                    </>
                  ) : (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" /> 云端已同步
                    </>
                  )}
                </span>
              </div>
              {formattedSyncTime && (
                <div className="mt-2 font-mono text-[10.5px] text-ink-soft">
                  最近同步：{formattedSyncTime}（退出浏览器或换手机登录自动找回）
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="border border-line-strong bg-card p-3">
                <div className="font-mono text-[10.5px] text-ink-soft">云端已存案卷</div>
                <div className="mt-1 font-serif text-[22px] font-black tabular-nums text-ink">
                  {savedCaseCount} <span className="text-xs font-normal text-ink-soft">份</span>
                </div>
              </div>
              <div className="border border-line-strong bg-card p-3">
                <div className="font-mono text-[10.5px] text-ink-soft">取证清单进度</div>
                <div className="mt-1 font-serif text-[22px] font-black tabular-nums text-forest">
                  {checkedCount}/4
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {hasRestorableCloudCase && (
                <button
                  type="button"
                  onClick={() => {
                    onRestoreCloudCase();
                    onClose();
                  }}
                  className="ds-btn-primary inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 text-xs font-bold"
                >
                  恢复上次云端办案现场 →
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={syncStatus === 'syncing'}
                  onClick={() => onManualSync()}
                  className="ds-btn-paper inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3 font-semibold"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-persimmon ${
                      syncStatus === 'syncing' ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  />
                  立即同步
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleLogout}
                  className="ds-btn-paper inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3 font-semibold text-seal"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  退出登录
                </button>
              </div>
            </div>

            <p className="border-t border-dotted border-line-strong pt-3 text-[11px] leading-relaxed text-ink-soft">
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-forest" aria-hidden="true" />
              仅同步案卷、取证进度、12345 受理号与文字结论；你本机拍摄涂黑的合同与聊天原图始终留在设备内，绝不上传云端。
            </p>
          </div>
        ) : (
          <div className="p-5 text-xs">
            <div className="grid grid-cols-2 gap-1.5 border border-line-strong bg-paper-deep p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg(null);
                }}
                className={`min-h-[34px] font-bold transition-colors ${
                  tab === 'login' ? 'bg-ink text-card' : 'text-ink-soft hover:text-ink'
                }`}
              >
                登录账号
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg(null);
                }}
                className={`min-h-[34px] font-bold transition-colors ${
                  tab === 'register' ? 'bg-ink text-card' : 'text-ink-soft hover:text-ink'
                }`}
              >
                3 秒注册（免短信）
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <label className="block">
                <span className="font-semibold text-ink">账号（昵称 / 手机号 / 自定义 ID）</span>
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="如：小陈租房 / 138xxxx0000"
                  className="mt-1 h-10 w-full border-[1.5px] border-ink bg-white px-3 text-sm text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-ink">密码（至少 6 位）</span>
                <div className="relative mt-1">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="输入 6 位以上密码"
                    className="h-10 w-full border-[1.5px] border-ink bg-white pl-3 pr-10 text-sm text-ink placeholder:text-ink-faint focus:border-persimmon focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? '隐藏密码' : '显示密码'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-soft hover:text-ink"
                  >
                    {showPwd ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              {errorMsg && (
                <p className="border border-seal bg-seal-wash px-3 py-2 text-xs font-medium text-seal">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="ds-btn-primary inline-flex min-h-[40px] w-full items-center justify-center text-sm font-bold disabled:opacity-55"
              >
                {submitting
                  ? '正在加密登录…'
                  : tab === 'register'
                  ? '创建账号并同步当前案卷'
                  : '登录并同步云端案卷'}
              </button>
            </form>

            <div className="mt-4 space-y-1.5 border-t border-dotted border-line-strong pt-3 text-[11px] leading-relaxed text-ink-soft">
              <p>
                <strong className="font-semibold text-ink">登录好处：</strong>
                自动合并保存你本机已办案件、取证清单、12345 受理号与聊天结论，清缓存或换手机都能一键接着办。
              </p>
              <p className="text-forest">
                <ShieldCheck className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                免手机号验证 · 密码经加盐 scrypt 加密存储 · 本地涂黑照片绝不上传云端。
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
