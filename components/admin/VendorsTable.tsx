'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createVendorAccount, updateVendor, deleteVendor } from '@/app/actions/admin';
import type { VendorRow } from '@/types/database';

function VendorRow_({ vendor, onEdit }: { vendor: VendorRow; onEdit: (v: VendorRow) => void }) {
  const [deletePending, startDelete] = useTransition();
  const router = useRouter();

  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3 font-medium text-gray-900">{vendor.name}</td>
      <td className="px-4 py-3 text-gray-600">{vendor.phone}</td>
      <td className="px-4 py-3 text-xs text-gray-400 font-mono">
        {vendor.user_id ?? <span className="text-gray-300">미연결</span>}
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex justify-end gap-3">
          <button
            onClick={() => onEdit(vendor)}
            className="text-xs text-blue-600 hover:underline"
          >
            수정
          </button>
          <button
            onClick={() => {
              if (!confirm(`"${vendor.name}" 업체를 삭제하시겠습니까?`)) return;
              startDelete(async () => { await deleteVendor(vendor.id); router.refresh(); });
            }}
            disabled={deletePending}
            className="text-xs text-red-500 hover:underline disabled:opacity-50"
          >
            삭제
          </button>
        </div>
      </td>
    </tr>
  );
}

function CreateVendorModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startSave(async () => {
      const result = await createVendorAccount(name.trim(), phone.trim(), email.trim(), password);
      if (result.ok) { onSaved(); }
      else { setError(result.error ?? '오류가 발생했습니다.'); }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-5">업체 계정 생성</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">업체명</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required
              placeholder="예) 청결클리닝"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} required
              placeholder="010-0000-0000"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">이메일 (로그인 ID)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
              placeholder="vendor@example.com"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">임시 비밀번호</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
              minLength={6} placeholder="6자리 이상"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm text-gray-500 hover:bg-gray-100">취소</button>
            <button type="submit" disabled={pending}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {pending ? '생성 중...' : '계정 생성'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditVendorModal({ vendor, onClose, onSaved }: { vendor: VendorRow; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(vendor.name);
  const [phone, setPhone] = useState(vendor.phone);
  const [pending, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startSave(async () => {
      const result = await updateVendor(vendor.id, name.trim(), phone.trim());
      if (result.ok) { onSaved(); }
      else { setError(result.error ?? '오류가 발생했습니다.'); }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-5">업체 수정</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">업체명</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} required
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm text-gray-500 hover:bg-gray-100">취소</button>
            <button type="submit" disabled={pending}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {pending ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function VendorsTable({ vendors }: { vendors: VendorRow[] }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<VendorRow | null>(null);
  const router = useRouter();

  function handleSaved() {
    router.refresh();
    setCreateOpen(false);
    setEditTarget(null);
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">업체 관리</h1>
        <button
          onClick={() => setCreateOpen(true)}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + 업체 계정 생성
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['업체명', '연락처', '연결 계정', ''].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {vendors.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-gray-400">등록된 업체 없음</td>
              </tr>
            )}
            {vendors.map((v) => (
              <VendorRow_
                key={v.id}
                vendor={v}
                onEdit={(vendor) => setEditTarget(vendor)}
              />
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-gray-400">
        업체 계정을 생성하면 해당 이메일/비밀번호로 /vendor/dashboard에 바로 로그인할 수 있습니다.
      </p>

      {createOpen && (
        <CreateVendorModal onClose={() => setCreateOpen(false)} onSaved={handleSaved} />
      )}
      {editTarget && (
        <EditVendorModal vendor={editTarget} onClose={() => setEditTarget(null)} onSaved={handleSaved} />
      )}
    </>
  );
}
