'use client';

import { useEffect, useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';

type Order = {
  id: string;
  total_price: number;
  status: string;
  created_at: string;
  referral_code: string;
};

type Props = {
  userId: string;
  initialCode: string | null;
  initialEarned: number;
  initialOrders: Order[];
};

function formatKRW(n: number) {
  if (n >= 10000) return `${Math.floor(n / 10000)}만원`;
  return `${n.toLocaleString()}원`;
}

function thisMonthEarned(orders: Order[], rate: number) {
  const now   = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return orders
    .filter((o) => o.status === 'done' || o.status === 'confirmed')
    .filter((o) => new Date(o.created_at) >= start)
    .reduce((s, o) => s + Math.floor(o.total_price * rate), 0);
}

export default function ReferralDashboard({ userId, initialCode, initialEarned, initialOrders }: Props) {
  const [code,        setCode]        = useState(initialCode);
  const [totalEarned, setTotalEarned] = useState(initialEarned);
  const [orders,      setOrders]      = useState<Order[]>(initialOrders);
  const [creating,    startCreate]    = useTransition();
  const [copied,      setCopied]      = useState(false);

  const COMMISSION_RATE = 0.03;

  // ── Supabase Realtime 구독 ──────────────────────────────────
  useEffect(() => {
    const supabase = createClient();

    // referrals.total_earned 실시간 갱신
    const referralChannel = supabase
      .channel('referral-earned')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'referrals',
        filter: `referrer_id=eq.${userId}`,
      }, (payload) => {
        const updated = payload.new as { total_earned: number };
        setTotalEarned(updated.total_earned);
      })
      .subscribe();

    // 내 코드로 연결된 새 주문 실시간 수신
    const ordersChannel = code
      ? supabase
          .channel('referral-orders')
          .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'orders',
            filter: `referral_code=eq.${code}`,
          }, (payload) => {
            setOrders((prev) => [payload.new as Order, ...prev]);
          })
          .on('postgres_changes', {
            event: 'UPDATE',
            schema: 'public',
            table: 'orders',
            filter: `referral_code=eq.${code}`,
          }, (payload) => {
            setOrders((prev) =>
              prev.map((o) => o.id === (payload.new as Order).id ? payload.new as Order : o),
            );
          })
          .subscribe()
      : null;

    return () => {
      supabase.removeChannel(referralChannel);
      if (ordersChannel) supabase.removeChannel(ordersChannel);
    };
  }, [userId, code]);

  // ── 코드 생성 ───────────────────────────────────────────────
  async function createCode() {
    startCreate(async () => {
      const res = await fetch('/api/referral/create', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setCode(data.code);
      }
    });
  }

  // ── 클립보드 복사 ────────────────────────────────────────────
  function copyLink() {
    if (!code) return;
    const url = `${window.location.origin}?ref=${code}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const monthEarned = thisMonthEarned(orders, COMMISSION_RATE);

  return (
    <div className="space-y-6">
      {/* ── 내 코드 카드 ──────────────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-500 mb-4">내 추천 코드</h2>
        {code ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl font-extrabold tracking-widest text-blue-600 font-mono">
                {code}
              </span>
              <span className="text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5 font-medium">
                활성
              </span>
            </div>
            <p className="text-xs text-gray-400">
              공유 링크: <span className="font-mono">{typeof window !== 'undefined' ? window.location.origin : ''}/complex/...?ref={code}</span>
            </p>
            <button onClick={copyLink}
              className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors">
              {copied ? '✅ 복사됨!' : '🔗 링크 복사'}
            </button>
          </div>
        ) : (
          <div className="text-center py-4">
            <p className="text-sm text-gray-500 mb-4">아직 추천 코드가 없습니다.</p>
            <button onClick={createCode} disabled={creating}
              className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {creating ? '생성 중...' : '추천 코드 발급받기'}
            </button>
          </div>
        )}
      </section>

      {/* ── 수익 요약 ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <p className="text-xs text-gray-500 mb-1">총 누적 수익</p>
          <p className="text-2xl font-extrabold text-gray-900">{formatKRW(totalEarned)}</p>
          <div className="flex items-center gap-1 mt-1">
            <span className="inline-block w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-gray-400">실시간</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <p className="text-xs text-gray-500 mb-1">이번 달 수익</p>
          <p className="text-2xl font-extrabold text-blue-600">{formatKRW(monthEarned)}</p>
          <p className="text-xs text-gray-400 mt-1">수수료율 {(COMMISSION_RATE * 100).toFixed(0)}%</p>
        </div>
      </div>

      {/* ── 연결된 주문 목록 ────────────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700">연결된 주문</h2>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-gray-400">실시간 업데이트</span>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-400">
            아직 연결된 주문이 없습니다.
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {orders.map((order) => (
              <li key={order.id} className="px-5 py-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-gray-400 font-mono">#{order.id.slice(0, 8)}</p>
                  <p className="text-sm font-medium text-gray-800 mt-0.5">
                    {formatKRW(order.total_price)}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {new Date(order.created_at).toLocaleDateString('ko-KR')}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    order.status === 'done'      ? 'bg-green-100 text-green-700' :
                    order.status === 'confirmed' ? 'bg-blue-100 text-blue-700' :
                                                   'bg-gray-100 text-gray-500'
                  }`}>
                    {order.status === 'pending'   ? '대기' :
                     order.status === 'confirmed' ? '확정' :
                     order.status === 'done'      ? '완료' : order.status}
                  </span>
                  {(order.status === 'done' || order.status === 'confirmed') && (
                    <p className="text-xs text-green-600 font-semibold mt-1">
                      +{formatKRW(Math.floor(order.total_price * COMMISSION_RATE))}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
