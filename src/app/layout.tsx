import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '押金盾 · 租房合同核查与退租押金维权',
  description:
    '签前查租房合同条款与当地水电价，退租核对 12 类维修市价与 18 部法典 511 条官方原文，直接生成沟通话术、支付宝电子回单指引和 12345 投诉正文。本地涂黑隐私，免费即用。',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ECEFF2',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-paper text-ink antialiased selection:bg-[#155EEF]/15 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
