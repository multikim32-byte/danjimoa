'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { updateOrderStatus } from '@/app/actions/admin';
import type { OrderRow, OrderStatus } from '@/types/database';

const STATUS_TABS: { value: 'all' | OrderStatus; label: string }[] = [
  { value: 'all',       label: '전체' },
  { value: 'pending',   label: '대기' },
  { value: 'confirmed', label: '확정' },
  { value: 'done',      label: '완료' },
];

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending:   '대기',
  confirmed: '확정',
  done:      '완료',
};

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending:   'bg-yellow-100 text-yellow-700',
  confirmed: 'bg-blue-100 text-blue-700',
  done:      'bg-green-100 text-green-700',
};

type OrderWithComplex = OrderRow & { complex_name: string };
type ProductSummary = { id: string; name: string; group_price: number };

function formatKRW(n: number) {
  if (n >= 10000) {
    const man = Math.floor(n / 10000);
    const rem = n % 10000;
    return rem > 0 ? `${man}만 ${rem.toLocaleString()}원` : `${man}만원`;
  }
  return n.toLocaleString() + '원';
}

function OrderDetailModal({
  order,
  products,
  onClose,
}: {
  order: OrderWithComplex;
  products: ProductSummary[];
  onClose: () => void;
}) {
  const orderedProducts = order.product_ids
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as ProductSummary[];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 overflow-hidden">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-bold text-gray-900">주문 상세</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
        </div>

        {/* 기본 정보 */}
        <div className="px-6 py-4 space-y-2 text-sm border-b border-gray-100">
          <Row label="주문 ID"    value={<span className="font-mono text-xs">{order.id}</span>} />
          <Row label="단지"       value={order.complex_name} />
          <Row label="사용자 ID"  value={<span className="font-mono text-xs">{order.user_id}</span>} />
          <Row label="상태"       value={
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[order.status]}`}>
              {STATUS_LABELS[order.status]}
            </span>
          } />
          <Row label="추천 코드"  value={order.referral_code ?? '—'} />
          <Row label="결제 키"    value={order.payment_key
            ? <span className="font-mono text-xs">{order.payment_key.slice(0, 20)}…</span>
            : '—'} />
          <Row label="주문일"     value={new Date(order.created_at).toLocaleString('ko-KR')} />
        </div>

        {/* 주문 품목 */}
        <div className="px-6 py-4">
          <p className="text-xs font-semibold text-gray-500 uppercase mb-3">주문 품목</p>
          {orderedProducts.length === 0 ? (
            <p className="text-sm text-gray-400">품목 정보 없음</p>
          ) : (
            <ul className="space-y-2">
              {orderedProducts.map((p) => (
                <li key={p.id} className="flex justify-between text-sm">
                  <span className="text-gray-700">{p.name}</span>
                  <span className="text-gray-500">{formatKRW(p.group_price)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between font-bold text-base">
            <span className="text-gray-900">합계</span>
            <span className="text-blue-600">{formatKRW(order.total_price)}</span>
          </div>
        </div>

        {/* 시공보고서 바로가기 */}
        <div className="px-6 pb-5">
          <Link
            href={`/report/${order.id}`}
            target="_blank"
            className="block w-full text-center rounded-xl bg-gray-900 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 transition-colors"
          >
            시공 보고서 보기 →
          </Link>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-gray-400 shrink-0">{label}</span>
      <span className="text-gray-800 text-right">{value}</span>
    </div>
  );
}

function StatusSelect({ order }: { order: OrderWithComplex }) {
  const [pending, startTransition] = useTransition();

  return (
    <select
      value={order.status}
      disabled={pending}
      onChange={(e) => {
        startTransition(async () => {
          await updateOrderStatus(order.id, e.target.value as OrderStatus);
        });
      }}
      className={`rounded-full px-2 py-0.5 text-xs font-semibold border-0 cursor-pointer disabled:opacity-50 ${STATUS_COLORS[order.status]}`}
    >
      {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
      ))}
    </select>
  );
}

export default function OrdersTable({
  orders,
  products,
  currentStatus,
}: {
  orders: OrderWithComplex[];
  products: ProductSummary[];
  currentStatus: string;
}) {
  const router = useRouter();
  const [detailOrder, setDetailOrder] = useState<OrderWithComplex | null>(null);

  return (
    <>
      {detailOrder && (
        <OrderDetailModal
          order={detailOrder}
          products={products}
          onClose={() => setDetailOrder(null)}
        />
      )}

      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">주문 현황</h1>
        <p className="text-sm text-gray-400">총 {orders.length}건</p>
      </div>

      {/* 상태 필터 탭 */}
      <div className="flex gap-1 mb-4">
        {STATUS_TABS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => router.push(`/admin/orders?status=${value}`)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
              currentStatus === value
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['주문 ID', '단지', '사용자', '금액', '추천코드', '상태', '주문일', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {orders.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-gray-400">주문 없음</td>
              </tr>
            )}
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{o.id.slice(0, 8)}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{o.complex_name}</td>
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{o.user_id.slice(0, 8)}</td>
                <td className="px-4 py-3 text-gray-800">{formatKRW(o.total_price)}</td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{o.referral_code ?? '—'}</td>
                <td className="px-4 py-3"><StatusSelect order={o} /></td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(o.created_at).toLocaleDateString('ko-KR')}
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => setDetailOrder(o)}
                    className="text-xs text-blue-600 hover:underline whitespace-nowrap"
                  >
                    상세 보기
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
