import { ResumeSnapshot, TimelineEntry } from '@/lib/types';

export interface FollowupMilestone {
  id: string;
  offsetHours: number;
  label: string;
  title: string;
  detail: string;
}

export function buildFollowupMilestones(params: {
  city?: string;
  deposit?: number;
  claimed?: number;
  hasUtilityOvercharge?: boolean;
}): FollowupMilestone[] {
  const city = params.city || '当地';
  const deposit = params.deposit || 3000;
  const claimed = params.claimed || 2200;
  return [
    {
      id: 'ms-24h',
      offsetHours: 24,
      label: 'T+24 小时',
      title: `核对房东是否退还 ${city} 押金 ¥${claimed}`,
      detail: `若截至本节点房东仍未原路退还押金（总额 ¥${deposit}），立刻从押金盾切换至「法条施压 / 终极通牒」话术并固定拒不退款聊天录屏。`,
    },
    {
      id: 'ms-48h',
      offsetHours: 48,
      label: 'T+48 小时',
      title: `通过支付宝市民中心提交 ${city} 12345${params.hasUtilityOvercharge ? '/12315' : ''} 实名工单`,
      detail: `在支付宝账单导出带官方电子签章的《转账电子回单》PDF，与押金盾生成的标准化投诉正文一并提交，记录工单受理编号。`,
    },
    {
      id: 'ms-7d',
      offsetHours: 24 * 7,
      label: 'T+7 天',
      title: `复盘住建调解结果 · 必要时发起 50 元小额诉讼`,
      detail: `若 7 日内房东仍拒不履行退还义务，凭合同、电子回单与聊天录屏在「人民法院在线服务」提交起诉要素表（1 万元以下标的受理费 50 元，调解减半仅 25 元）。`,
    },
  ];
}

export function buildDefaultTimelineEntries(snapshot: ResumeSnapshot): TimelineEntry[] {
  const now = new Date();
  const fmt = (addHours: number) => {
    const d = new Date(now.getTime() + addHours * 3600 * 1000);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:00`;
  };
  return buildFollowupMilestones({
    city: snapshot.city,
    deposit: snapshot.deposit,
    claimed: snapshot.claimed_deduction,
  }).map((m) => ({
    date: `${m.label}（预计 ${fmt(m.offsetHours)}）`,
    action: m.title,
    note: m.detail,
  }));
}

function toIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(text: string): string {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * 生成 RFC-5545 标准 .ics 日历提醒文件（兼容 iOS / Android / 华为 / 支付宝日历导入）
 */
export function buildFollowupIcsContent(params: {
  caseId?: string;
  city?: string;
  deposit?: number;
  claimed?: number;
  hasUtilityOvercharge?: boolean;
}): string {
  const now = new Date();
  const stamp = toIcsUtc(now);
  const milestones = buildFollowupMilestones(params);
  const uidBase = (params.caseId || `ds-${now.getTime()}`).replace(/[^a-zA-Z0-9_-]/g, '');

  const events = milestones.map((m) => {
    const start = new Date(now.getTime() + m.offsetHours * 3600 * 1000);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    return [
      'BEGIN:VEVENT',
      `UID:${uidBase}-${m.id}@yajindun.cc.cd`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${toIcsUtc(start)}`,
      `DTEND:${toIcsUtc(end)}`,
      `SUMMARY:${escapeIcsText(`【押金盾提醒】${m.title}`)}`,
      `DESCRIPTION:${escapeIcsText(m.detail)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`提前 30 分钟提醒：${m.title}`)}`,
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DepositShield//AlipayAgent//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadFollowupIcs(params: {
  caseId?: string;
  city?: string;
  deposit?: number;
  claimed?: number;
  hasUtilityOvercharge?: boolean;
}): void {
  if (typeof window === 'undefined') return;
  const ics = buildFollowupIcsContent(params);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `押金盾-${params.city || '租房'}维权跟进提醒.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
