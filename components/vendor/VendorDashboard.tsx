'use client';

import type { OrderRow, ProductRow, VendorRow } from '@/types/database';

const STATUS_LABEL: Record<string, string> = {
  pending:   '대기',
  confirmed: '확정',
  done:      '완료',
};

const STATUS_COLOR: Record<string, string> = {
  pending:   'bg-yellow-100 text-yellow-700',
  confirmed: 'bg-blue-100 text-blue-700',
  done:      'bg-green-100 text-green-700',
};

function formatKRW(n: number) {
  if (n <= 1) return '현장 특가';
  if (n >= 10000) {
    const man = Math.floor(n / 10000);
    const rem = n % 10000;
    return rem > 0 ? `${man}만 ${rem.toLocaleString()}원` : `${man}만원`;
  }
  return n.toLocaleString() + '원';
}

export default function VendorDashboard({
  vendor,
  vendorProducts,
  orders,
}: {
  vendor: VendorRow;
  vendorProducts: ProductRow[];
  orders: OrderRow[];
}) {
  const productMap = new Map(vendorProducts.map((p) => [p.id, p]));
  const productIdSet = new Set(vendorProducts.map((p) => p.id));

  // 각 주문에서 이 업체 담당 품목만 추출
  function getMyProducts(order: OrderRow) {
    return order.product_ids.filter((id) => productIdSet.has(id)).map((id) => productMap.get(id)!);
  }

  const pending   = orders.filter((o) => o.status === 'pending').length;
  const confirmed = orders.filter((o) => o.status === 'confirmed').length;
  const done      = orders.filter((o) => o.status === 'done').length;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{vendor.name}</h1>
        <p className="text-sm text-gray-500 mt-1">담당 품목 {vendorProducts.length}개 · 연락처 {vendor.phone}</p>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: '대기', value: pending,   color: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
          { label: '확정', value: confirmed, color: 'bg-blue-50 border-blue-200 text-blue-700' },
          { label: '완료', value: done,      color: 'bg-green-50 border-green-200 text-green-700' },
        ].map(({ label, value, color }) => (
          <div key={label} className={`rounded-2xl border p-5 ${color}`}>
            <p className="text-3xl font-bold">{value}</p>
            <p className="text-sm mt-1">{label} 주문</p>
          </div>
        ))}
      </div>

      {/* 담당 품목 목록 */}
      <div className="mb-8">
        <h2 className="text-base font-semibold text-gray-800 mb-3">담당 품목</h2>
        <div className="flex flex-wrap gap-2">
          {vendorProducts.length === 0 && (
            <p className="text-sm text-gray-400">배정된 품목이 없습니다.</p>
          )}
          {vendorProducts.map((p) => (
            <span key={p.id}
              className="rounded-full bg-gray-100 text-gray-700 text-xs px-3 py-1 font-medium">
              {p.name}
            </span>
          ))}
        </div>
      </div>

      {/* 주문 목록 */}
      <h2 className="text-base font-semibold text-gray-800 mb-3">주문 목록 ({orders.length}건)</h2>
      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-400 text-sm">
          담당 주문이 없습니다.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const myProducts = getMyProducts(order);
            return (
              <div key={order.id}
                className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-xs text-gray-400 font-mono">{order.id}</p>
                    <p className="text-sm font-semibold text-gray-900 mt-0.5">
                      {order.customer_name} · {order.customer_unit}호 · {order.customer_phone}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOR[order.status] ?? ''}`}>
                    {STATUS_LABEL[order.status] ?? order.status}
                  </span>
                </div>

                {/* 이 업체 담당 품목 */}
                <div className="flex flex-wrap gap-2 mb-2">
                  {myProducts.map((p) => (
                    <span key={p.id}
                      className="rounded-full bg-blue-50 text-blue-700 text-xs px-2.5 py-0.5">
                      {p.name} · {formatKRW(p.group_price)}
                    </span>
                  ))}
                </div>

                <p className="text-xs text-gray-400">
                  주문일: {new Date(order.created_at).toLocaleDateString('ko-KR')}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
