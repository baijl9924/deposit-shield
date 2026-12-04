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
  themeColor: '#F7F2E9',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;700&family=Noto+Serif+SC:wght@500;700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-paper text-ink antialiased selection:bg-[#E05A2B]/15 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
