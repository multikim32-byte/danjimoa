import type { Complex } from '@/types/complex';

type Props = {
  complex: Complex;
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

// Server Component — 'use client' 없음
export default function ComplexHeader({ complex }: Props) {
  return (
    <section className="bg-blue-600 text-white px-4 py-6 md:py-10">
      <div className="max-w-5xl mx-auto">
        <p className="text-sm text-blue-200 mb-1">{complex.city}</p>
        <h1 className="text-2xl md:text-3xl font-bold mb-3">{complex.name}</h1>
        <div className="flex flex-wrap gap-3 text-sm">
          <span className="bg-blue-500 rounded-full px-3 py-1">
            총 {complex.total_units.toLocaleString()}세대
          </span>
          <span className="bg-blue-500 rounded-full px-3 py-1">
            입주 예정: {formatDate(complex.move_in_date)}
          </span>
        </div>
        <p className="mt-3 text-sm text-blue-100">{complex.city}</p>
      </div>
    </section>
  );
}
