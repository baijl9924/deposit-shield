'use client';

import React, { useEffect, useState } from 'react';
import { X, Copy, Check, RefreshCw, Clock, Trash2 } from 'lucide-react';
import { ResumeSnapshot } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';
import {
  decodeResumeCode,
  deleteSnapshotLocal,
  encodeResumeCode,
  loadAllSnapshotsLocal,
} from '@/lib/session/resumeSnapshot';

interface ResumeModalProps {
  open: boolean;
  currentSnapshot: ResumeSnapshot | null;
  onClose: () => void;
  onRestore: (snapshot: ResumeSnapshot) => void;
}

export function ResumeModal({ open, currentSnapshot, onClose, onRestore }: ResumeModalProps) {
  const [inputCode, setInputCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedList, setSavedList] = useState<ResumeSnapshot[]>([]);

  useEffect(() => {
    if (open) {
      setSavedList(loadAllSnapshotsLocal());
    }
  }, [open, currentSnapshot]);

  if (!open) return null;

  const encoded = currentSnapshot ? encodeResumeCode(currentSnapshot) : '';

  const handleCopy = async () => {
    if (!encoded) return;
    const ok = await copyToClipboard(encoded);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleRestore = () => {
    const decoded = decodeResumeCode(inputCode);
    if (!decoded) {
      setError('恢复码校验失败，请确认完整复制了以 DS51- / DS50- / DS45- 开头的恢复码。');
      return;
    }
    setError('');
    onRestore(decoded);
    onClose();
  };

  const handleDelete = (caseId: string) => {
    deleteSnapshotLocal(caseId);
    setSavedList(loadAllSnapshotsLocal());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center">
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">多日谈判断点续办（零注册）</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          与房东拉扯 3~5 天时，复制带校验和的纯文本恢复码存在备忘录（零大图、零云端存储），换手机或清缓存也能随时续接。
        </p>

        {currentSnapshot && (
          <div className="mt-3 rounded-xl border border-blue-100 bg-alipay-50/60 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-alipay-700">
                当前案件：{currentSnapshot.case_id}（{currentSnapshot.city}）
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded bg-alipay-500 px-2 py-0.5 font-medium text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" /> 已复制
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> 复制恢复码
                  </>
                )}
              </button>
            </div>
            {currentSnapshot.timeline && currentSnapshot.timeline.length > 0 && (
              <div className="mt-2 space-y-1 text-[11px] text-slate-600">
                {currentSnapshot.timeline.map((t, i) => (
                  <div key={i} className="flex items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0 text-alipay-500" />
                    <span>
                      {t.date} · {t.action}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-2 break-all rounded bg-white p-2 font-mono text-[10px] text-slate-600">
              {encoded}
            </div>
          </div>
        )}

        {savedList.length > 0 && (
          <div className="mt-3">
            <div className="text-xs font-semibold text-slate-800">本机历史案件（点击一键切换）</div>
            <div className="mt-1.5 space-y-1.5">
              {savedList.map((item) => (
                <div
                  key={item.case_id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onRestore(item);
                      onClose();
                    }}
                    className="flex-1 text-left"
                  >
                    <div className="font-semibold text-slate-800">
                      {item.case_id} · {item.city}（扣 ¥{item.claimed_deduction}）
                    </div>
                    <div className="text-[11px] text-slate-500">{item.key_facts.join(' / ')}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.case_id)}
                    className="ml-2 p-1 text-slate-400 hover:text-rose-600"
                    aria-label="删除案件"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4">
          <label className="block text-xs font-semibold text-slate-800">
            粘贴外部恢复码（跨设备续办）
          </label>
          <textarea
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            rows={2}
            placeholder="粘贴以 DS51- / DS50- / DS45- 开头的恢复码..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 p-2.5 font-mono text-xs outline-none focus:border-alipay-500"
          />
          {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
          <button
            type="button"
            onClick={handleRestore}
            className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            校验并恢复谈判上下文
          </button>
        </div>
      </div>
    </div>
  );
}
