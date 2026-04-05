import Link from 'next/link';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '단지 목록 — 단지모아' };

export default async function ComplexListPage() {
  const supabase = await createClient();
  const { data: complexes } = await supabase
    .from('complexes')
    .select('*')
    .order('move_in_date', { ascending: true });

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">참여 단지 목록</h1>

      {(complexes ?? []).length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-20">등록된 단지가 없습니다.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(complexes ?? []).map((c) => (
            <li key={c.id}>
              <Link
                href={`/complex/${c.id}`}
                className="block rounded-2xl border border-gray-200 bg-white p-5 shadow-sm hover:shadow-md hover:border-blue-300 transition-all"
              >
                <p className="text-xs text-gray-400 mb-1">{c.city}</p>
                <p className="font-semibold text-gray-900 mb-3">{c.name}</p>
                <div className="flex gap-2 text-xs text-gray-500">
                  <span>{c.total_units.toLocaleString()}세대</span>
                  <span>·</span>
                  <span>입주 {c.move_in_date?.slice(0, 7)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
