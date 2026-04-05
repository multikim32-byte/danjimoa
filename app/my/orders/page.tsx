import { redirect } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '내 주문 — 단지모아' };

const STATUS_LABELS = { pending: '대기', confirmed: '확정', done: '완료' } as const;
const STATUS_COLORS = {
  pending:   'bg-yellow-100 text-yellow-700',
  confirmed: 'bg-blue-100 text-blue-700',
  done:      'bg-green-100 text-green-700',
} as const;

function formatKRW(n: number) {
  if (n >= 10000) {
    const man = Math.floor(n / 10000);
    const rem = n % 10000;
    return rem > 0 ? `${man}만 ${rem.toLocaleString()}원` : `${man}만원`;
  }
  return n.toLocaleString() + '원';
}

export default async function MyOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: orders } = await supabase
    .from('orders')
    .select('*, complexes(name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">내 주문 목록</h1>

      {(orders ?? []).length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg mb-2">주문 내역이 없습니다.</p>
          <Link href="/" className="text-sm text-blue-600 hover:underline">단지 둘러보기</Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {(orders ?? []).map((o: any) => (
            <li key={o.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 mb-1">{o.complexes?.name ?? '—'}</p>
                  <p className="text-xs text-gray-400 font-mono mb-3">{o.id.slice(0, 16)}…</p>
                  <div className="flex items-center gap-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[o.status as keyof typeof STATUS_COLORS]}`}>
                      {STATUS_LABELS[o.status as keyof typeof STATUS_LABELS]}
                    </span>
                    <span className="text-sm font-bold text-blue-600">{formatKRW(o.total_price)}</span>
                    <span className="text-xs text-gray-400">{new Date(o.created_at).toLocaleDateString('ko-KR')}</span>
                  </div>
                </div>
                <Link
                  href={`/report/${o.id}`}
                  className="shrink-0 rounded-xl border border-gray-300 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors whitespace-nowrap"
                >
                  시공 보고서
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
