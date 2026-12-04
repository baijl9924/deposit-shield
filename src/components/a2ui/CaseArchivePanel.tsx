'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Check, Clock, Copy, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { ResumeSnapshot, TimelineEntry } from '@/lib/types';
import { copyToClipboard } from '@/lib/clipboard';
import {
  decodeResumeCode,
  deleteSnapshotLocal,
  encodeResumeCode,
  loadAllSnapshotsLocal,
  saveSnapshotLocal,
} from '@/lib/session/resumeSnapshot';
import { DEFAULT_CHECKLIST_TASKS } from '@/lib/session/caseChecklist';
import {
  buildDefaultTimelineEntries,
  downloadFollowupIcs,
} from '@/lib/session/followupCalendar';

interface CaseArchivePanelProps {
  currentSnapshot: ResumeSnapshot | null;
  checkedIds: string[];
  onToggleChecklist: (id: string) => void;
  onRestore: (snapshot: ResumeSnapshot) => void;
  onListChanged: (count: number) => void;
}

/**
 * 侧边栏「案件夹」完整卷宗页（Persimmon Edition 双栏纸面排版）
 * 支持取证打卡清单、多日维权跟进时间线、.ics 日历提醒导出与 DS51 跨设备无损接力。
 */
export function CaseArchivePanel({
  currentSnapshot,
  checkedIds,
  onToggleChecklist,
  onRestore,
  onListChanged,
}: CaseArchivePanelProps) {
  const [savedList, setSavedList] = useState<ResumeSnapshot[]>([]);
  const [inputCode, setInputCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [icsExported, setIcsExported] = useState(false);
  const [customNote, setCustomNote] = useState('');
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);

  useEffect(() => {
    const list = loadAllSnapshotsLocal();
    setSavedList(list);
    onListChanged(list.length);
  }, [currentSnapshot, onListChanged]);

  const activeCase = useMemo(
    () => currentSnapshot || savedList[0] || null,
    [currentSnapshot, savedList]
  );

  useEffect(() => {
    if (!activeCase) {
      setTimeline([]);
      return;
    }
    if (activeCase.timeline && activeCase.timeline.length > 0) {
      setTimeline(activeCase.timeline);
    } else {
      setTimeline(buildDefaultTimelineEntries(activeCase));
    }
  }, [activeCase]);

  const encoded = currentSnapshot ? encodeResumeCode(currentSnapshot) : '';
  const checklistRatio = checkedIds.length / DEFAULT_CHECKLIST_TASKS.length;

  const handleCopy = async () => {
    if (!encoded) return;
    const ok = await copyToClipboard(encoded);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDelete = (caseId: string) => {
    deleteSnapshotLocal(caseId);
    const next = loadAllSnapshotsLocal();
    setSavedList(next);
    onListChanged(next.length);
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
  };

  const handleDownloadCalendar = () => {
    downloadFollowupIcs({
      caseId: activeCase?.case_id,
      city: activeCase?.city || '杭州',
      deposit: activeCase?.deposit || 3000,
      claimed: activeCase?.claimed_deduction || 2200,
    });
    setIcsExported(true);
    setTimeout(() => setIcsExported(false), 2200);
  };

  const handleAddTimelineEntry = () => {
    const text = customNote.trim();
    if (!text) return;
    const now = new Date();
    const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const entry: TimelineEntry = {
      date: `已记录 · ${dateLabel}`,
      action: text,
    };
    const nextTimeline = [entry, ...timeline];
    setTimeline(nextTimeline);
    setCustomNote('');
    if (activeCase) {
      const updated: ResumeSnapshot = {
        ...activeCase,
        timeline: nextTimeline,
        updated_at: now.toISOString(),
      };
      saveSnapshotLocal(updated);
      setSavedList(loadAllSnapshotsLocal());
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      {/* 左栏：本案取证清单 + 多日跟进时间线与 .ics 日历提醒 */}
      <section className="space-y-6 border-b border-dashed border-line-strong p-4 sm:p-7 lg:border-b-0 lg:border-r">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="ds-panel-title text-[16px]">取证与行动清单</h2>
            <span className="font-mono text-xs tabular-nums text-ink-soft">
              {checkedIds.length} / {DEFAULT_CHECKLIST_TASKS.length} 已完成
            </span>
          </div>

          <div className="mt-3 h-1.5 w-full bg-paper-deep">
            <div
              className="h-full w-full origin-left bg-forest"
              style={{
                transform: `scaleX(${checklistRatio})`,
                transition: 'transform 200ms var(--ease-out)',
              }}
            />
          </div>

          <div className="mt-4 divide-y divide-dotted divide-line-strong border border-line-strong bg-card">
            {DEFAULT_CHECKLIST_TASKS.map((task) => {
              const checked = checkedIds.includes(task.id);
              return (
                <label
                  key={task.id}
                  className="flex cursor-pointer items-start gap-3 px-4 py-3.5 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleChecklist(task.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#155EEF]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13px] font-semibold ${checked ? 'text-ink-faint' : 'text-ink'}`}>
                      {task.label}
                      {checked && (
                        <span className="ml-2 font-mono text-[10px] font-semibold text-forest">
                          已完成
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block leading-relaxed text-ink-soft">{task.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 多日维权跟进时间线 & .ics 日历提醒 */}
        <div className="border-t border-dashed border-line-strong pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ds-panel-title text-[16px]">多日跟进时间线与日历提醒</h2>
            <button
              type="button"
              onClick={handleDownloadCalendar}
              className="ds-btn-primary inline-flex min-h-[34px] items-center gap-1.5 px-3 text-xs font-bold"
            >
              {icsExported ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已导出 .ics 日历提醒
                </>
              ) : (
                <>
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" /> 导出 24h/48h/7天日历 (.ics)
                </>
              )}
            </button>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
            避免拉扯拖延断档：一键导入手机系统日历（24 小时退款核对 → 48 小时 12345 工单 → 7 天小额诉讼复盘），也可随时记录谈判进展。
          </p>

          <div className="mt-3 divide-y divide-dotted divide-line-strong border border-line-strong bg-card">
            {(timeline.length > 0
              ? timeline
              : buildDefaultTimelineEntries({
                  v: '5.1',
                  case_id: 'default',
                  city: '杭州',
                  deposit: 3000,
                  claimed_deduction: 2200,
                  key_facts: [],
                  last_strategy: '',
                  next_action: '',
                  updated_at: new Date().toISOString(),
                })
            ).map((item, idx) => (
              <div key={idx} className="px-3.5 py-3 text-xs">
                <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-persimmon-deep">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{item.date}</span>
                </div>
                <div className="mt-1 font-semibold text-ink">{item.action}</div>
                {item.note && (
                  <p className="mt-0.5 leading-relaxed text-ink-soft">{item.note}</p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-2.5 flex gap-2">
            <input
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTimelineEntry();
                }
              }}
              placeholder="记一笔进展，如“已发二档话术，房东说明天中午前回复”…"
              className="min-h-[36px] flex-1 border border-line-strong bg-card px-2.5 text-xs text-ink outline-none focus:border-persimmon"
            />
            <button
              type="button"
              onClick={handleAddTimelineEntry}
              disabled={!customNote.trim()}
              className="ds-btn-ink inline-flex min-h-[36px] items-center gap-1 px-3 text-xs font-semibold disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> 记录
            </button>
          </div>
        </div>

        <p className="font-mono text-[11px] leading-relaxed text-ink-soft">
          所有勾选项、跟进时间线与案件快照仅保存在当前浏览器本地，免注册登录，不会同步到第三方服务器。
        </p>
      </section>

      {/* 右栏：本机存档与跨设备备份码 */}
      <section className="space-y-6 p-4 sm:p-7">
        {currentSnapshot && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="ds-panel-title text-[16px]">当前案件备份码</h2>
              <button
                type="button"
                onClick={handleCopy}
                className="ds-btn-primary inline-flex min-h-[34px] items-center gap-1.5 px-3 text-xs font-bold"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" /> 已复制备份码
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" /> 复制 DS51 备份码
                  </>
                )}
              </button>
            </div>
            <div className="mt-3 border border-line-strong bg-card p-3.5 text-xs">
              <div className="font-semibold tabular-nums text-ink">
                {currentSnapshot.city} · 押金 ¥{currentSnapshot.deposit} · 房东主张扣 ¥
                {currentSnapshot.claimed_deduction}
              </div>
              <div className="mt-2 select-all break-all border border-dashed border-line-strong bg-paper p-2.5 font-mono text-[11px] leading-relaxed text-ink-soft">
                {encoded}
              </div>
            </div>
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="ds-panel-title text-[16px]">本机存档卷宗</h2>
            <span className="font-mono text-[11px] text-ink-soft">{savedList.length} 份记录</span>
          </div>

          {savedList.length === 0 ? (
            <div className="mt-3 border border-dashed border-line-strong bg-card p-5 text-xs text-ink-soft">
              还没有已存档的退租争议记录。在「退租定损」生成一次反制方案后，卷宗与 24h/48h/7天跟进时间线会自动存到这里。
            </div>
          ) : (
            <div className="mt-3 divide-y divide-dotted divide-line-strong border border-line-strong bg-card">
              {savedList.map((item) => (
                <div
                  key={item.case_id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onRestore(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="font-serif text-[14px] font-bold tabular-nums text-ink">
                      {item.city} · 押金 ¥{item.deposit}
                      <span className="ml-2 font-mono text-xs text-seal">
                        扣 ¥{item.claimed_deduction}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-ink-soft">
                      {item.key_facts.join(' / ')}
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRestore(item)}
                      className="ds-btn-paper px-2.5 py-1 text-xs font-medium"
                    >
                      继续处理
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.case_id)}
                      aria-label="删除这条存档"
                      className="ds-pressable p-1.5 text-ink-faint hover:text-seal"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-dashed border-line-strong pt-5">
          <h2 className="ds-panel-title text-[16px]">换手机 / 跨设备恢复卷宗</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
            把之前存下来的 <span className="font-mono font-semibold text-ink">DS51-...</span> 备份码粘进来，立即恢复押金金额、争议项与跟进进度。
          </p>
          <textarea
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            rows={2}
            placeholder="粘贴 DS51- 开头的整段案件备份码…"
            className="mt-2.5 w-full border border-line-strong bg-card p-2.5 font-mono text-xs text-ink outline-none focus:border-persimmon"
          />
          {error && <p className="mt-1.5 text-xs font-medium text-seal">{error}</p>}
          <button
            type="button"
            onClick={handleRestore}
            disabled={!inputCode.trim()}
            className="ds-btn-ink mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> 恢复历史案卷
          </button>
        </div>
      </section>
    </div>
  );
}
