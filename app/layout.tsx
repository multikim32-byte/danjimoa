import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import './globals.css';
import NavWrapper from '@/components/nav/NavWrapper';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });

export const metadata: Metadata = {
  title: { default: '단지모아', template: '%s | 단지모아' },
  description: '단지별 맞춤 공동구매 플랫폼 — 우리 단지만을 위한 공동구매',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${geist.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-gray-50 text-gray-900 antialiased">
        <NavWrapper />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-gray-200 bg-white py-6 text-center text-xs text-gray-400">
          © 2026 단지모아. All rights reserved.
        </footer>
      </body>
    </html>
  );
}
