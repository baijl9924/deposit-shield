import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '押金盾 V4.5 · 租房防坑与退租反杀实战 Agent',
  description:
    '面向中国租房人群的即时破局型维权 Agent：签约前 3 分钟极速扫雷 + 退租“提灯定损”当场反杀。兼容支付宝阿宝与 AHA 协议底座。',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#1677ff',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
