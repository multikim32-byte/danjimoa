'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateProductPrices,
  createProduct,
  deleteProduct,
  assignVendorToProduct,
} from '@/app/actions/admin';
import type { ProductRow, ComplexRow, VendorRow, ProductCategory, PyeongType } from '@/types/database';

const CATEGORIES: ProductCategory[] = ['청소', '이사', '코팅', '인테리어'];

function formatKRW(n: number) {
  if (n <= 1) return '현장 특가';
  if (n >= 10000) {
    const man = Math.floor(n / 10000);
    const rem = n % 10000;
    return rem > 0 ? `${man}만 ${rem.toLocaleString()}원` : `${man}만원`;
  }
  return n.toLocaleString() + '원';
}

// 평형 배수 적용 가격 → 표시용
function applyMultiplier(base: number, multiplier: number) {
  return Math.round(base * multiplier);
}
// 표시 가격 → 기준가 역산
function reverseMultiplier(displayed: number, multiplier: number) {
  return Math.round(displayed / multiplier);
}

function PriceCell({
  productId,
  field,
  baseValue,
  otherBaseValue,
  multiplier,
}: {
  productId: string;
  field: 'market' | 'group';
  baseValue: number;
  otherBaseValue: number;
  multiplier: number;
}) {
  const displayed = applyMultiplier(baseValue, multiplier);
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState(displayed.toString());
  const [saving, startSave] = useTransition();

  // baseValue 변경 시 input 동기화
  const displayedStr = displayed.toString();
  if (!editing && input !== displayedStr) setInput(displayedStr);

  function save() {
    const num = Number(input.replace(/,/g, ''));
    if (isNaN(num) || num <= 0) { setInput(displayedStr); setEditing(false); return; }
    // 역산해서 기준가로 저장
    const newBase  = reverseMultiplier(num, multiplier);
    const market   = field === 'market' ? newBase : otherBaseValue;
    const group    = field === 'group'  ? newBase : otherBaseValue;
    startSave(async () => {
      await updateProductPrices(productId, market, group);
      setEditing(false);
    });
  }

  if (baseValue <= 1) {
    return <span className="text-xs text-orange-500 font-semibold">현장 특가</span>;
  }

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
        disabled={saving}
        className="w-28 rounded border border-blue-400 px-2 py-1 text-sm focus:outline-none"
      />
    );
  }

  return (
    <button
      onClick={() => { setInput(displayed.toString()); setEditing(true); }}
      className="text-sm text-gray-800 hover:text-blue-600 hover:underline"
      title="클릭하여 수정"
    >
      {formatKRW(displayed)}
    </button>
  );
}

function VendorSelect({
  productId,
  currentVendorId,
  vendors,
}: {
  productId: string;
  currentVendorId: string | null;
  vendors: VendorRow[];
}) {
  const [pending, startAssign] = useTransition();
  const router = useRouter();

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value || null;
    startAssign(async () => {
      await assignVendorToProduct(productId, val);
      router.refresh();
    });
  }

  return (
    <select
      value={currentVendorId ?? ''}
      onChange={handleChange}
      disabled={pending}
      className="rounded border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 disabled:opacity-50 max-w-[140px]"
    >
      <option value="">미배정</option>
      {vendors.map((v) => (
        <option key={v.id} value={v.id}>{v.name}</option>
      ))}
    </select>
  );
}

function AddProductRow({
  complexId,
  multiplier,
  onDone,
}: {
  complexId: string;
  multiplier: number;
  onDone: () => void;
}) {
  const [pending, startAdd] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set('complex_id', complexId);
    // 입력값은 선택된 평형 기준 → 기준가로 역산
    const rawMarket = Number(fd.get('market_price'));
    const rawGroup  = Number(fd.get('group_price'));
    fd.set('market_price', reverseMultiplier(rawMarket, multiplier).toString());
    fd.set('group_price',  reverseMultiplier(rawGroup,  multiplier).toString());
    startAdd(async () => {
      const result = await createProduct(fd);
      if (result.ok) { router.refresh(); onDone(); }
      else { setError(result.error ?? '오류'); }
    });
  }

  return (
    <tr className="bg-blue-50">
      <form id="add-product-form" onSubmit={handleSubmit} />
      <td className="px-4 py-2">
        <input form="add-product-form" name="name" required placeholder="품목명"
          className="w-full rounded border border-gray-300 px-2 py-1 text-sm" />
      </td>
      <td className="px-4 py-2">
        <select form="add-product-form" name="category" required
          className="w-full rounded border border-gray-300 px-2 py-1 text-sm">
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </td>
      <td className="px-4 py-2">
        <input form="add-product-form" name="market_price" type="number" required placeholder="시중가"
          className="w-28 rounded border border-gray-300 px-2 py-1 text-sm" />
      </td>
      <td className="px-4 py-2">
        <input form="add-product-form" name="group_price" type="number" required placeholder="공구가"
          className="w-28 rounded border border-gray-300 px-2 py-1 text-sm" />
      </td>
      <td className="px-4 py-2">
        <div className="flex gap-2">
          <button form="add-product-form" type="submit" disabled={pending}
            className="text-xs text-white bg-blue-600 rounded px-2 py-1 disabled:opacity-50">
            저장
          </button>
          <button type="button" onClick={onDone}
            className="text-xs text-gray-500 hover:underline">
            취소
          </button>
        </div>
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </td>
    </tr>
  );
}

export default function ProductsTable({
  complexes,
  products,
  vendors,
}: {
  complexes: ComplexRow[];
  products: ProductRow[];
  vendors: VendorRow[];
}) {
  const [selectedComplexId, setSelectedComplexId] = useState(complexes[0]?.id ?? '');
  const [adding, setAdding] = useState(false);
  const [deletePending, startDelete] = useTransition();
  const router = useRouter();

  // 선택된 단지의 평형 목록
  const selectedComplex = complexes.find((c) => c.id === selectedComplexId);
  const pyeongOptions: PyeongType[] = selectedComplex?.pyeong_types?.length
    ? selectedComplex.pyeong_types
    : [{ label: '기본 (84㎡)', area: 84, multiplier: 1.0 }];

  const [pyeongIdx, setPyeongIdx] = useState(0);
  const currentMultiplier = pyeongOptions[pyeongIdx]?.multiplier ?? 1;

  const filtered = products.filter((p) => p.complex_id === selectedComplexId);

  function handleComplexChange(id: string) {
    setSelectedComplexId(id);
    setAdding(false);
    setPyeongIdx(0);
  }

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">품목 가격 관리</h1>
        <div className="flex items-center gap-3">
          <select
            value={selectedComplexId}
            onChange={(e) => handleComplexChange(e.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
          >
            {complexes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button
            onClick={() => setAdding(true)}
            disabled={!selectedComplexId || adding}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
          >
            + 품목 추가
          </button>
        </div>
      </div>

      {/* 평형 선택 탭 */}
      <div className="flex gap-2 mb-3">
        {pyeongOptions.map((p, i) => (
          <button
            key={i}
            onClick={() => setPyeongIdx(i)}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
              pyeongIdx === i
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-400 mb-3">
        가격 셀을 클릭하면 바로 수정됩니다. 입력값은 <strong>{pyeongOptions[pyeongIdx]?.label}</strong> 기준이며, 기준가로 자동 역산 저장됩니다.
      </p>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['품목명', '카테고리', '시중가', '공구가', '담당 업체', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.length === 0 && !adding && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-400">품목 없음</td>
              </tr>
            )}
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-gray-100 text-gray-600 text-xs px-2 py-0.5">{p.category}</span>
                </td>
                <td className="px-4 py-3">
                  <PriceCell
                    productId={p.id}
                    field="market"
                    baseValue={p.market_price}
                    otherBaseValue={p.group_price}
                    multiplier={currentMultiplier}
                  />
                </td>
                <td className="px-4 py-3">
                  <PriceCell
                    productId={p.id}
                    field="group"
                    baseValue={p.group_price}
                    otherBaseValue={p.market_price}
                    multiplier={currentMultiplier}
                  />
                </td>
                <td className="px-4 py-3">
                  <VendorSelect
                    productId={p.id}
                    currentVendorId={p.vendor_id}
                    vendors={vendors}
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => {
                      if (!confirm(`"${p.name}" 품목을 삭제하시겠습니까?`)) return;
                      startDelete(async () => { await deleteProduct(p.id); router.refresh(); });
                    }}
                    disabled={deletePending}
                    className="text-xs text-red-500 hover:underline disabled:opacity-50"
                  >
                    삭제
                  </button>
                </td>
              </tr>
            ))}
            {adding && (
              <AddProductRow
                complexId={selectedComplexId}
                multiplier={currentMultiplier}
                onDone={() => setAdding(false)}
              />
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
