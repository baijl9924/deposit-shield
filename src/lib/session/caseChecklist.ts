export interface ChecklistTask {
  id: string;
  label: string;
  hint: string;
  category: 'evidence' | 'action';
}

const CHECKLIST_STORAGE_KEY = 'deposit_shield_checklist_v1';

export const DEFAULT_CHECKLIST_TASKS: ChecklistTask[] = [
  {
    id: 'alipay_receipt',
    label: '导出支付宝《转账电子回单》PDF',
    hint: '支付宝 → 账单 → 申请电子回单，带官方签章',
    category: 'evidence',
  },
  {
    id: 'room_video',
    label: '拍一镜到底交房视频与水电表读数',
    hint: '拍清楚墙面、地面、家电通电状态及门锁交接',
    category: 'evidence',
  },
  {
    id: 'chat_backup',
    label: '留存房东扣款与拒绝给发票的聊天记录',
    hint: '不要删除对话，争议超 1500 元可做录屏存证',
    category: 'evidence',
  },
  {
    id: 'send_script_or_addendum',
    label: '发出第一档沟通话术或签好《补充协议》',
    hint: '把举证责任甩回给房东，明确退款截止时间',
    category: 'action',
  },
];

export function loadCheckedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCheckedIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // 忽略隐私模式配额限制
  }
}
