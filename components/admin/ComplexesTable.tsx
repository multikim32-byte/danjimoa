'use client';

import { useState, useTransition, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  createComplex,
  updateComplex,
  deleteComplex,
} from '@/app/actions/admin';
import type { ComplexRow, PyeongType } from '@/types/database';

const DEFAULT_PYEONG: PyeongType[] = [
  { label: '59타입 (25평)', area: 59, multiplier: 59 / 84 },
  { label: '74타입 (30평)', area: 74, multiplier: 74 / 84 },
  { label: '84타입 (34평)', area: 84, multiplier: 1.00 },
  { label: '99타입 (40평)', area: 99, multiplier: 99 / 84 },
];

type ModalMode = 'create' | 'edit';

type ModalData = {
  mode: ModalMode;
  complex?: ComplexRow;
};

function ComplexModal({
  data,
  onSuccess,
  onCancel,
}: {
  data: ModalData;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const { mode, complex } = data;

  const initPyeong = complex?.pyeong_types?.length
    ? complex.pyeong_types
    : DEFAULT_PYEONG;
  const [pyeongs, setPyeongs] = useState<PyeongType[]>(initPyeong);

  function updatePyeong(i: number, field: 'label' | 'area', value: string) {
    setPyeongs((prev) => prev.map((p, idx) => {
      if (idx !== i) return p;
      if (field === 'area') {
        const area = Number(value) || 0;
        return { ...p, area, multiplier: area > 0 ? area / 84 : 1 };
      }
      return { ...p, label: value };
    }));
  }

  function addPyeong() {
    if (pyeongs.length >= 5) return;
    setPyeongs((prev) => [...prev, { label: '', area: 84, multiplier: 1.0 }]);
  }

  function removePyeong(i: number) {
    setPyeongs((prev) => prev.filter((_, idx) => idx !== i));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // 평형 데이터를 FormData에 추가
    pyeongs.forEach((p, i) => {
      fd.set(`pyeong_label_${i}`, p.label);
      fd.set(`pyeong_multiplier_${i}`, p.area.toString()); // area 값 전달
    });
    startTransition(async () => {
      const result =
        mode === 'create'
          ? await createComplex(fd)
          : await updateComplex(complex!.id, fd);
      if (result.ok) {
        onSuccess();
      } else {
        setError(result.error ?? '오류가 발생했습니다.');
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 overflow-y-auto py-8">
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md mx-4">
        <h2 className="text-lg font-bold mb-4">
          {mode === 'create' ? '단지 추가' : '단지 수정'}
        </h2>
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-3">
          <Field label="단지명" name="name" defaultValue={complex?.name} required />
          <Field label="도시" name="city" defaultValue={complex?.city} required />
          <Field label="세대수" name="total_units" type="number" defaultValue={complex?.total_units?.toString()} required />
          <Field label="입주일" name="move_in_date" type="date" defaultValue={complex?.move_in_date?.slice(0, 10)} required />

          {/* 평형 입력 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-gray-600">평형 정보 (최대 5개)</label>
              {pyeongs.length < 5 && (
                <button type="button" onClick={addPyeong}
                  className="text-xs text-blue-600 hover:underline">
                  + 추가
                </button>
              )}
            </div>
            <div className="space-y-2">
              {pyeongs.map((p, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input
                    value={p.label}
                    onChange={(e) => updatePyeong(i, 'label', e.target.value)}
                    placeholder="예: 84타입 (34평)"
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                  <div className="relative">
                    <input
                      type="number"
                      value={p.area || ''}
                      onChange={(e) => updatePyeong(i, 'area', e.target.value)}
                      placeholder="84"
                      className="w-20 rounded-lg border border-gray-300 pl-2 pr-6 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">㎡</span>
                  </div>
                  <button type="button" onClick={() => removePyeong(i)}
                    className="text-gray-400 hover:text-red-500 text-sm px-1">
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-1">전용면적 입력 시 가격 비율이 자동 계산됩니다 (기준: 84㎡)</p>
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={pending}
              className="flex-1 rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {pending ? '저장 중...' : '저장'}
            </button>
            <button type="button" onClick={onCancel}
              className="flex-1 rounded-xl border border-gray-300 py-2 text-sm text-gray-600 hover:bg-gray-50">
              취소
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  name,
  defaultValue,
  type = 'text',
  required,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
      />
    </div>
  );
}

export default function ComplexesTable({ complexes }: { complexes: ComplexRow[] }) {
  const [modal, setModal] = useState<ModalData | null>(null);
  const [deletePending, startDelete] = useTransition();
  const router = useRouter();

  // 모달 저장 성공: 부모(마운트 유지)에서 refresh → 닫기
  function handleSaveSuccess() {
    router.refresh();
    setModal(null);
  }

  function handleDelete(id: string, name: string) {
    if (!confirm(`"${name}" 단지를 삭제하시겠습니까? 연결된 품목·주문도 함께 삭제됩니다.`)) return;
    startDelete(async () => {
      await deleteComplex(id);
      router.refresh();
    });
  }

  return (
    <>
      {modal && (
        <ComplexModal
          data={modal}
          onSuccess={handleSaveSuccess}
          onCancel={() => setModal(null)}
        />
      )}

      <div className="flex justify-between items-center mb-4">
        <h1 className="text-xl font-bold text-gray-900">단지 관리</h1>
        <button
          onClick={() => setModal({ mode: 'create' })}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + 단지 추가
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['단지명', '도시', '세대수', '입주일', '등록일', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {complexes.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-400 text-sm">
                  단지 없음
                </td>
              </tr>
            )}
            {complexes.map((c) => (
              <tr key={c.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{c.name}</td>
                <td className="px-4 py-3 text-gray-600">{c.city}</td>
                <td className="px-4 py-3 text-gray-600">{c.total_units.toLocaleString()}세대</td>
                <td className="px-4 py-3 text-gray-600">{c.move_in_date?.slice(0, 7)}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">
                  {new Date(c.created_at).toLocaleDateString('ko-KR')}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => setModal({ mode: 'edit', complex: c })}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      수정
                    </button>
                    <button
                      onClick={() => handleDelete(c.id, c.name)}
                      disabled={deletePending}
                      className="text-xs text-red-500 hover:underline disabled:opacity-50"
                    >
                      삭제
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
