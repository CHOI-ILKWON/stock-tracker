import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '주식 트래커',
  description: '국내 ETF 및 종목 포트폴리오 추적',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  );
}
