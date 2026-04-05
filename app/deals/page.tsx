import type { Metadata } from 'next';

export const metadata: Metadata = { title: '공동구매 — 단지모아' };

export default function DealsPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-20 text-center">
      <p className="text-4xl font-bold text-gray-200 mb-4">준비 중</p>
      <p className="text-sm text-gray-400">공동구매 페이지는 곧 오픈됩니다.</p>
    </div>
  );
}
