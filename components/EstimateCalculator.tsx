'use client';

import { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ProductRow, PyeongType } from '@/types/database';
import { submitOrder, type OrderActionResult } from '@/app/actions/order';

// ── 기본 평형 옵션 (단지에 평형 정보가 없을 때 폴백) ────────────
const DEFAULT_PYEONG_OPTIONS: PyeongType[] = [
  { label: '59타입 (25평)', area: 59, multiplier: 59 / 84 },
  { label: '74타입 (30평)', area: 74, multiplier: 74 / 84 },
  { label: '84타입 (34평)', area: 84, multiplier: 1.00 },
  { label: '99타입 (40평)', area: 99, multiplier: 99 / 84 },
];

const REFERRAL_DISCOUNT = 0.03; // 3%

// ── Zod 유효성 스키마 ─────────────────────────────────────────
const consultSchema = z.object({
  name: z.string().min(2, '이름은 2자 이상 입력해주세요'),
  phone: z
    .string()
    .regex(/^01[016789]-?\d{3,4}-?\d{4}$/, '올바른 연락처를 입력해주세요 (예: 010-1234-5678)'),
  unit: z.string().min(1, '동호수를 입력해주세요 (예: 101동 1001호)'),
});
type ConsultForm = z.infer<typeof consultSchema>;

// ── 금액 포매터 ───────────────────────────────────────────────
function formatKRW(n: number) {
  if (n >= 10000) {
    const man = Math.floor(n / 10000);
    const rem = n % 10000;
    return rem > 0 ? `${man}만 ${rem.toLocaleString()}원` : `${man}만원`;
  }
  return `${n.toLocaleString()}원`;
}

// ── Props ────────────────────────────────────────────────────
type Props = {
  complexId: string;
  products: ProductRow[];
  pyeongTypes?: PyeongType[];
  initialRefCode?: string;
};

export default function EstimateCalculator({ complexId, products, pyeongTypes, initialRefCode = '' }: Props) {
  const PYEONG_OPTIONS = (pyeongTypes && pyeongTypes.length > 0)
    ? pyeongTypes
    : DEFAULT_PYEONG_OPTIONS;

  const [pyeongIdx, setPyeongIdx] = useState(0);
  const multiplier = PYEONG_OPTIONS[pyeongIdx]?.multiplier ?? 1;

  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  // 추천인 코드
  const [refCode, setRefCode]         = useState(initialRefCode);
  const [refInput, setRefInput]       = useState(initialRefCode);
  const [refStatus, setRefStatus]     = useState<'idle' | 'valid' | 'invalid'>(
    initialRefCode ? 'valid' : 'idle',
  );
  const [refChecking, setRefChecking] = useState(false);

  const [submitResult, setSubmitResult] = useState<OrderActionResult | null>(null);
  const [submitting, setSubmitting]     = useState(false);

  const refApplied = refStatus === 'valid' && refCode !== '';

  // ── 계산 ────────────────────────────────────────────────────
  const { totalMarket, totalGroup, totalFinal, savings, refSavings, checkedProducts, specialProducts } = useMemo(() => {
    const checked        = products.filter((p) => checkedIds.has(p.id));
    const normalChecked  = checked.filter((p) => p.group_price > 1);   // 현장특가 제외
    const specialChecked = checked.filter((p) => p.group_price === 1); // 현장특가만
    const market   = normalChecked.reduce((s, p) => s + Math.round(p.market_price * multiplier), 0);
    const group    = normalChecked.reduce((s, p) => s + Math.round(p.group_price  * multiplier), 0);
    const refDisc  = refApplied ? Math.floor(group * REFERRAL_DISCOUNT) : 0;
    const final    = group - refDisc;
    return {
      totalMarket:     market,
      totalGroup:      group,
      totalFinal:      final,
      savings:         market - group,
      refSavings:      refDisc,
      checkedProducts: normalChecked,
      specialProducts: specialChecked,
    };
  }, [checkedIds, multiplier, products, refApplied]);

  // ── 카테고리별 그룹 ─────────────────────────────────────────
  const grouped = useMemo(() => {
    return products.reduce<Record<string, ProductRow[]>>((acc, p) => {
      (acc[p.category] ??= []).push(p);
      return acc;
    }, {});
  }, [products]);

  // ── RHF ─────────────────────────────────────────────────────
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ConsultForm>({
    resolver: zodResolver(consultSchema),
  });

  // ── 체크박스 토글 ────────────────────────────────────────────
  function toggle(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  // ── 추천 코드 확인 ───────────────────────────────────────────
  async function checkRefCode() {
    const code = refInput.trim().toUpperCase();
    if (!code) return;
    setRefChecking(true);
    try {
      const res = await fetch(`/api/referral/validate?code=${encodeURIComponent(code)}`);
      if (res.ok) {
        setRefCode(code);
        setRefStatus('valid');
      } else {
        setRefCode('');
        setRefStatus('invalid');
      }
    } catch {
      setRefStatus('invalid');
    } finally {
      setRefChecking(false);
    }
  }

  // ── 폼 제출 ──────────────────────────────────────────────────
  async function onSubmit(form: ConsultForm) {
    if (checkedIds.size === 0) {
      alert('품목을 1개 이상 선택해주세요.');
      return;
    }
    setSubmitting(true);
    setSubmitResult(null);
    const result = await submitOrder({
      complexId,
      productIds: [...checkedIds],
      totalPrice: totalFinal,
      referralCode: refApplied ? refCode : undefined,
      contact: form,
    });
    setSubmitResult(result);
    if (result.ok) { reset(); setCheckedIds(new Set()); }
    setSubmitting(false);
  }

  return (
    <div className="space-y-8">
      {/* ── 1. 평형 선택 ──────────────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">1. 평형 선택</h3>
        <div className="flex flex-wrap gap-2">
          {PYEONG_OPTIONS.map((opt, i) => (
            <button key={opt.label} type="button" onClick={() => setPyeongIdx(i)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium border transition-colors ${
                pyeongIdx === i
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
              }`}>
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* ── 2. 품목 선택 ──────────────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">2. 시공 품목 선택</h3>

        {Object.entries(grouped).map(([category, items]) => (
          <div key={category} className="mb-5 last:mb-0">
            <p className="text-xs font-bold text-blue-600 uppercase tracking-wide mb-2">{category}</p>
            <ul className="space-y-2">
              {items.map((product) => {
                const checked    = checkedIds.has(product.id);
                const isSpecial  = product.group_price === 1;
                const adjMarket  = Math.round(product.market_price * multiplier);
                const adjGroup   = Math.round(product.group_price  * multiplier);
                return (
                  <li key={product.id}>
                    <label className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-colors ${
                      checked
                        ? isSpecial ? 'border-orange-400 bg-orange-50' : 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <input type="checkbox" checked={checked} onChange={() => toggle(product.id)}
                          className="w-4 h-4 accent-blue-600 shrink-0" />
                        <span className="text-sm font-medium text-gray-800 truncate">{product.name}</span>
                      </div>
                      {isSpecial ? (
                        <span className="shrink-0 rounded-full bg-orange-100 text-orange-600 text-xs font-bold px-3 py-1">
                          현장 특가
                        </span>
                      ) : (
                        <div className="text-right shrink-0">
                          <p className="text-xs text-gray-400 line-through">{formatKRW(adjMarket)}</p>
                          <p className="text-sm font-bold text-blue-600">{formatKRW(adjGroup)}</p>
                          <p className="text-xs text-green-600 font-medium">{formatKRW(adjMarket - adjGroup)} 절약</p>
                        </div>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {products.length === 0 && (
          <p className="text-center text-sm text-gray-400 py-6">등록된 품목이 없습니다.</p>
        )}
      </section>

      {/* ── 3. 추천인 코드 ────────────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">3. 추천인 코드 (선택)</h3>
        <div className="flex gap-2">
          <input
            value={refInput}
            onChange={(e) => { setRefInput(e.target.value.toUpperCase()); setRefStatus('idle'); }}
            placeholder="예: AGENT01"
            maxLength={20}
            className={`flex-1 rounded-xl border px-4 py-2.5 text-sm uppercase font-mono focus:outline-none focus:ring-2 transition-colors ${
              refStatus === 'valid'   ? 'border-green-400 ring-green-100 bg-green-50' :
              refStatus === 'invalid' ? 'border-red-400 ring-red-100' :
                                       'border-gray-300 focus:ring-blue-400'
            }`}
          />
          <button type="button" onClick={checkRefCode} disabled={refChecking || !refInput.trim()}
            className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-40 transition-colors whitespace-nowrap">
            {refChecking ? '확인 중...' : '코드 확인'}
          </button>
        </div>
        {refStatus === 'valid' && (
          <p className="mt-2 text-xs text-green-600 font-medium">
            ✅ 코드 적용 완료 — 총 견적의 3% 추가 할인
          </p>
        )}
        {refStatus === 'invalid' && (
          <p className="mt-2 text-xs text-red-500">유효하지 않은 추천 코드입니다.</p>
        )}
      </section>

      {/* ── 4. 견적 요약 ──────────────────────────────────────── */}
      <section className={`rounded-2xl border p-5 transition-colors ${
        checkedIds.size > 0 ? 'border-blue-300 bg-blue-50' : 'border-gray-200 bg-white'
      }`}>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">4. 예상 견적</h3>
        {checkedIds.size === 0 ? (
          <p className="text-sm text-gray-400">품목을 선택하면 견적이 계산됩니다.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-500">
              <span>시중가 합계</span>
              <span className="line-through">{formatKRW(totalMarket)}</span>
            </div>
            <div className="flex justify-between text-sm text-gray-700">
              <span>공구가 합계</span>
              <span>{formatKRW(totalGroup)}</span>
            </div>
            {refApplied && (
              <div className="flex justify-between text-sm text-green-600">
                <span>추천인 할인 (3%)</span>
                <span>-{formatKRW(refSavings)}</span>
              </div>
            )}
            <div className="border-t border-blue-200 pt-2 flex justify-between text-base font-bold text-blue-700">
              <span>최종 견적</span>
              <span>{formatKRW(totalFinal)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-green-600">
              <span>총 절감액</span>
              <span>{formatKRW(savings + refSavings)} 절약 🎉</span>
            </div>
            <ul className="mt-2 text-xs text-gray-500 space-y-0.5">
              {checkedProducts.map((p) => <li key={p.id}>· {p.name}</li>)}
            </ul>
            {specialProducts.length > 0 && (
              <div className="mt-3 rounded-xl bg-orange-50 border border-orange-200 px-3 py-2">
                <p className="text-xs font-bold text-orange-600 mb-1">현장 특가 (별도 상담)</p>
                <ul className="text-xs text-orange-700 space-y-0.5">
                  {specialProducts.map((p) => <li key={p.id}>· {p.name}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── 5. 상담 신청 폼 ───────────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">5. 상담 신청</h3>

        {submitResult?.ok ? (
          <div className="rounded-xl bg-green-50 border border-green-200 p-5 text-center">
            <p className="text-green-700 font-semibold mb-1">신청이 완료되었습니다!</p>
            <p className="text-sm text-green-600">담당자가 영업일 기준 1~2일 내 연락드립니다.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">이름</label>
              <input {...register('name')} placeholder="홍길동"
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
              {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">연락처</label>
              <input {...register('phone')} placeholder="010-1234-5678" type="tel"
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
              {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">아파트 동호수</label>
              <input {...register('unit')} placeholder="예: 101동 1001호"
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
              {errors.unit && <p className="mt-1 text-xs text-red-500">{errors.unit.message}</p>}
            </div>
            {submitResult?.ok === false && (
              <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-600">
                {submitResult.error}
              </p>
            )}
            <button type="submit" disabled={submitting}
              className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {submitting
                ? '신청 중...'
                : `상담 신청하기 ${checkedIds.size > 0 ? `(${formatKRW(totalFinal)})` : ''}`}
            </button>
            <p className="text-center text-xs text-gray-400">
              방문판매법 제8조에 따라 계약일로부터 14일 이내 청약철회 가능
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
