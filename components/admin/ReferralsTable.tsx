'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateCommissionRate,
  deleteReferral,
  createReferralForUser,
} from '@/app/actions/admin';
import type { ReferralRow, OrderRow } from '@/types/database';

type ReferralWithOrders = ReferralRow & { orders: Pick<OrderRow, 'id' | 'total_price' | 'status' | 'created_at'>[] };

function formatKRW(n: number) {
  if (n >= 10000) {
    const man = Math.floor(n / 10000);
    const rem = n % 10000;
    return rem > 0 ? `${man}만 ${rem.toLocaleString()}원` : `${man}만원`;
  }
  return n.toLocaleString() + '원';
}

// ── 커미션율 인라인 수정 ─────────────────────────────────────────
function CommissionCell({ referral }: { referral: ReferralRow }) {
  const [editing, setEditing]   = useState(false);
  const [input, setInput]       = useState((referral.commission_rate * 100).toFixed(1));
  const [saving, startSave]     = useTransition();
  const router = useRouter();

  function save() {
    const pct = parseFloat(input);
    if (isNaN(pct) || pct < 0 || pct > 100) { setEditing(false); return; }
    startSave(async () => {
      await updateCommissionRate(referral.id, pct / 100);
      router.refresh();
      setEditing(false);
    });
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          autoFocus type="number" step="0.1" min="0" max="100"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
          disabled={saving}
          className="w-16 rounded border border-blue-400 px-2 py-0.5 text-sm text-center focus:outline-none"
        />
        <span className="text-sm text-gray-500">%</span>
      </div>
    );
  }

  return (
    <button onClick={() => setEditing(true)}
      className="text-sm text-gray-700 hover:text-blue-600 hover:underline"
      title="클릭하여 수정">
      {(referral.commission_rate * 100).toFixed(1)}%
    </button>
  );
}

// ── 연결 주문 상세 모달 ──────────────────────────────────────────
function OrdersModal({
  referral,
  orders,
  onClose,
}: {
  referral: ReferralRow;
  orders: Pick<OrderRow, 'id' | 'total_price' | 'status' | 'created_at'>[];
  onClose: () => void;
}) {
  const STATUS_LABELS = { pending: '대기', confirmed: '확정', done: '완료' };
  const STATUS_COLORS = {
    pending:   'bg-yellow-100 text-yellow-700',
    confirmed: 'bg-blue-100 text-blue-700',
    done:      'bg-green-100 text-green-700',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="font-bold text-gray-900">연결 주문 목록</h2>
            <p className="text-xs text-gray-400 mt-0.5">코드: <span className="font-mono font-semibold">{referral.code}</span></p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
        </div>
        <div className="px-6 py-4 max-h-96 overflow-y-auto">
          {orders.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">연결된 주문 없음</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 border-b border-gray-100">
                  <th className="pb-2 text-left">주문 ID</th>
                  <th className="pb-2 text-left">금액</th>
                  <th className="pb-2 text-left">커미션</th>
                  <th className="pb-2 text-left">상태</th>
                  <th className="pb-2 text-left">날짜</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 font-mono text-xs text-gray-500">{o.id.slice(0, 8)}</td>
                    <td className="py-2 text-gray-700">{formatKRW(o.total_price)}</td>
                    <td className="py-2 text-green-600 font-medium">
                      {formatKRW(Math.round(o.total_price * referral.commission_rate))}
                    </td>
                    <td className="py-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[o.status as keyof typeof STATUS_COLORS]}`}>
                        {STATUS_LABELS[o.status as keyof typeof STATUS_LABELS]}
                      </span>
                    </td>
                    <td className="py-2 text-xs text-gray-400">
                      {new Date(o.created_at).toLocaleDateString('ko-KR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="px-6 py-3 border-t border-gray-100 bg-gray-50 flex justify-between text-sm">
          <span className="text-gray-500">총 {orders.length}건</span>
          <span className="font-bold text-green-600">
            누적 커미션: {formatKRW(referral.total_earned ?? 0)}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── 코드 생성 모달 ───────────────────────────────────────────────
function CreateModal({ onClose }: { onClose: () => void }) {
  const [pending, startCreate] = useTransition();
  const [error, setError]      = useState<string | null>(null);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const referrerId    = (fd.get('referrer_id') as string).trim();
    const code          = (fd.get('code') as string).trim().toUpperCase();
    const commissionPct = parseFloat(fd.get('commission_rate') as string);

    if (!referrerId || !code || isNaN(commissionPct)) {
      setError('모든 항목을 입력해주세요.');
      return;
    }

    startCreate(async () => {
      const result = await createReferralForUser(referrerId, code, commissionPct / 100);
      if (result.ok) { router.refresh(); onClose(); }
      else setError(result.error ?? '오류');
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6">
        <h2 className="font-bold text-gray-900 mb-4">레퍼럴 코드 생성</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="사용자 ID (UUID)" name="referrer_id" placeholder="auth.users의 id" />
          <Field label="코드" name="code" placeholder="예: AGENT01" />
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">커미션율 (%)</label>
            <input name="commission_rate" type="number" step="0.1" defaultValue="3"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={pending}
              className="flex-1 rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {pending ? '생성 중...' : '생성'}
            </button>
            <button type="button" onClick={onClose}
              className="flex-1 rounded-xl border border-gray-300 py-2 text-sm text-gray-600 hover:bg-gray-50">
              취소
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, name, placeholder }: { label: string; name: string; placeholder?: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input name={name} placeholder={placeholder} required
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
    </div>
  );
}

// ── 메인 컴포넌트 ────────────────────────────────────────────────
export default function ReferralsTable({
  referrals,
}: {
  referrals: ReferralWithOrders[];
}) {
  const [detailReferral, setDetailReferral] = useState<ReferralWithOrders | null>(null);
  const [showCreate, setShowCreate]         = useState(false);
  const [deletePending, startDelete]        = useTransition();
  const router = useRouter();

  const totalEarned = referrals.reduce((s, r) => s + (r.total_earned ?? 0), 0);
  const totalOrders = referrals.reduce((s, r) => s + r.orders.length, 0);

  return (
    <>
      {detailReferral && (
        <OrdersModal
          referral={detailReferral}
          orders={detailReferral.orders}
          onClose={() => setDetailReferral(null)}
        />
      )}
      {showCreate && <CreateModal onClose={() => setShowCreate(false)} />}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">레퍼럴 관리</h1>
          <p className="text-sm text-gray-400 mt-1">추천인별 코드·커미션·주문 현황</p>
        </div>
        <button onClick={() => setShowCreate(true)}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          + 코드 생성
        </button>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: '전체 추천인', value: `${referrals.length}명` },
          { label: '총 지급 커미션', value: formatKRW(totalEarned) },
          { label: '총 추천 주문', value: `${totalOrders}건` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
          </div>
        ))}
      </div>

      {/* 테이블 */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['추천인 ID', '코드', '커미션율', '누적 수익', '주문수', '등록일', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {referrals.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-gray-400">레퍼럴 없음</td>
              </tr>
            )}
            {referrals.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.referrer_id.slice(0, 8)}</td>
                <td className="px-4 py-3">
                  <span className="rounded-md bg-gray-100 px-2 py-0.5 font-mono text-xs font-semibold text-gray-700">
                    {r.code}
                  </span>
                </td>
                <td className="px-4 py-3"><CommissionCell referral={r} /></td>
                <td className="px-4 py-3 font-semibold text-gray-900">{formatKRW(r.total_earned ?? 0)}</td>
                <td className="px-4 py-3">
                  <button onClick={() => setDetailReferral(r)}
                    className="text-blue-600 hover:underline text-sm">
                    {r.orders.length}건 보기
                  </button>
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(r.created_at).toLocaleDateString('ko-KR')}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => {
                      if (!confirm(`"${r.code}" 코드를 삭제하시겠습니까?`)) return;
                      startDelete(async () => { await deleteReferral(r.id); router.refresh(); });
                    }}
                    disabled={deletePending}
                    className="text-xs text-red-500 hover:underline disabled:opacity-50">
                    삭제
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
