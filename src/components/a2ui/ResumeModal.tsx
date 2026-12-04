'use client';

import React, { useEffect, useState } from 'react';
import { X, Copy, Check, RefreshCw, Trash2 } from 'lucide-react';
import { ResumeSnapshot } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';
import {
  decodeResumeCode,
  deleteSnapshotLocal,
  encodeResumeCode,
  loadAllSnapshotsLocal,
} from '@/lib/session/resumeSnapshot';
import { DEFAULT_CHECKLIST_TASKS } from '@/lib/session/caseChecklist';

interface ResumeModalProps {
  open: boolean;
  currentSnapshot: ResumeSnapshot | null;
  checkedIds: string[];
  onToggleChecklist: (id: string) => void;
  onClose: () => void;
  onRestore: (snapshot: ResumeSnapshot) => void;
}

/**
 * 案件夹与取证清单抽屉（Persimmon Edition 档案夹抽屉）
 */
export function ResumeModal({
  open,
  currentSnapshot,
  checkedIds,
  onToggleChecklist,
  onClose,
  onRestore,
}: ResumeModalProps) {
  const [inputCode, setInputCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedList, setSavedList] = useState<ResumeSnapshot[]>([]);

  useEffect(() => {
    if (open) {
      setSavedList(loadAllSnapshotsLocal());
      setError('');
    }
  }, [open, currentSnapshot]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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
      setError('备份码校验未通过，请确认完整复制了 DS51- 开头的整段字符。');
      return;
    }
    setError('');
    setInputCode('');
    onRestore(decoded);
    onClose();
  };

  const handleDelete = (caseId: string) => {
    deleteSnapshotLocal(caseId);
    setSavedList(loadAllSnapshotsLocal());
  };

  return (
    <div
      data-open={open ? 'true' : 'false'}
      aria-hidden={!open}
      role="dialog"
      aria-modal="true"
      aria-label="我的租房案件夹与取证清单"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="ds-sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4"
    >
      <div className="ds-sheet-panel max-h-[86dvh] w-full max-w-md overflow-y-auto border border-line-strong bg-card">
        <div className="flex items-center justify-between gap-2 border-b border-dashed border-line-strong bg-paper-deep px-4 py-3.5">
          <div>
            <h2 className="font-serif text-[18px] font-bold text-ink">案件夹与取证清单</h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              保存在本机浏览器，免注册，换手机可用备份码接着谈。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭案件夹"
            className="ds-pressable flex h-8 w-8 items-center justify-center border border-line-strong bg-card text-ink-soft"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 1. 取证与行动清单 */}
        <div className="px-4 py-3.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="ds-panel-title text-sm">取证与行动清单</span>
            <span className="font-mono font-medium tabular-nums text-ink-soft">
              {checkedIds.length}/{DEFAULT_CHECKLIST_TASKS.length}
            </span>
          </div>
          <div className="mt-2 divide-y divide-dotted divide-line-strong border-t border-dotted border-line-strong">
            {DEFAULT_CHECKLIST_TASKS.map((task) => {
              const checked = checkedIds.includes(task.id);
              return (
                <label
                  key={task.id}
                  className="flex cursor-pointer items-start gap-2.5 py-2.5 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleChecklist(task.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#155EEF]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-medium ${checked ? 'text-ink-faint' : 'text-ink'}`}>
                      {task.label}
                      {checked && <span className="ml-1.5 font-mono text-[10px] text-forest">已完成</span>}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-ink-soft">{task.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 2. 当前记录备份码 */}
        {currentSnapshot && (
          <div className="border-t border-dashed border-line-strong px-4 py-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold tabular-nums text-ink">
                当前卷宗：{currentSnapshot.city} · 扣 ¥{currentSnapshot.claimed_deduction}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="ds-btn-primary inline-flex min-h-[30px] items-center gap-1 px-2.5 py-1 font-bold"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" aria-hidden="true" /> 已复制备份码
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" /> 复制备份码
                  </>
                )}
              </button>
            </div>
            {currentSnapshot.timeline && currentSnapshot.timeline.length > 0 && (
              <div className="mt-2 space-y-1 font-mono text-[11px] text-ink-soft">
                {currentSnapshot.timeline.map((t, i) => (
                  <div key={i}>
                    {t.date} · {t.action}
                  </div>
                ))}
              </div>
            )}
            <div className="mt-2 break-all border border-dashed border-line-strong bg-paper p-2.5 font-mono text-[11px] leading-relaxed text-ink-soft select-all">
              {encoded}
            </div>
          </div>
        )}

        {/* 3. 本机历史记录 */}
        {savedList.length > 0 && (
          <div className="border-t border-dashed border-line-strong px-4 py-3.5">
            <div className="font-serif text-xs font-bold text-ink">本机存档（点击恢复）</div>
            <div className="mt-1.5 divide-y divide-dotted divide-line-strong">
              {savedList.map((item) => (
                <div key={item.case_id} className="flex items-center justify-between py-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onRestore(item);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="font-medium tabular-nums text-ink">
                      {item.city} · 押金 ¥{item.deposit}（扣 ¥{item.claimed_deduction}）
                    </div>
                    <div className="truncate text-[11px] text-ink-soft">
                      {item.key_facts.join(' / ')}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.case_id)}
                    className="ds-pressable ml-2 p-1.5 text-ink-faint hover:text-seal"
                    aria-label="删除这条记录"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. 换手机粘贴恢复 */}
        <div className="border-t border-dashed border-line-strong px-4 py-3.5">
          <label htmlFor="resumeModalCodeTextarea" className="block text-xs font-semibold text-ink">
            粘贴备份码恢复历史谈判
          </label>
          <textarea
            id="resumeModalCodeTextarea"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            rows={2}
            placeholder="粘贴以 DS51- 开头的备份码"
            className="mt-1.5 w-full border border-line-strong bg-paper p-2.5 font-mono text-xs text-ink outline-none focus:border-persimmon focus:bg-card"
          />
          {error && <p className="mt-1 text-xs font-medium text-seal">{error}</p>}
          <button
            type="button"
            onClick={handleRestore}
            disabled={!inputCode.trim()}
            className="ds-btn-ink mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 text-xs font-semibold disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            恢复这起记录
          </button>
        </div>
      </div>
    </div>
  );
}
