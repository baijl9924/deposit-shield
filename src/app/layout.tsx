import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '押金盾 V6.0 · 租房防坑与退租反杀自主智能体',
  description:
    '支付宝智能体涌现奖作品：Ant Design X 对话式自主 Agent、25 城水电双价核查、2025 国务院 812 号令法条锚定、SEP-1865 MCP Apps 与阿宝 30 秒语音快查。',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1E3A8A',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#e9eef5] antialiased">{children}</body>
    </html>
  );
}
