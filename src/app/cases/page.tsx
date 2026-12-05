import type { Metadata } from 'next';
import { AgentWorkspace } from '@/components/agent/AgentWorkspace';

export const metadata: Metadata = {
  title: '我的租房案件夹与云端取证清单 · 押金盾',
  description:
    '管理租房维权多日跟进案卷、12345 受理编号回流、4 项证据清单与 DS51 跨设备续办码，支持账号登录自动云端同步。',
};

export default function CasesPage() {
  return <AgentWorkspace initialPageMode="cases" />;
}
