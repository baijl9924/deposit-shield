import type { Metadata } from 'next';
import { AgentWorkspace } from '@/components/agent/AgentWorkspace';

export const metadata: Metadata = {
  title: '511 条中国租房现行法典与 12 起真实判例库 · 押金盾',
  description:
    '覆盖民法典、2025 住房租赁条例、最高法司法解释及北上广深杭等 18 部现行法典 511 条原文，全部附国家法律法规数据库详情直链与真实法院判例。',
};

export default function StatutesPage() {
  return <AgentWorkspace initialPageMode="statutes" />;
}
