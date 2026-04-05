'use client';

import { useState, useTransition } from 'react';
import { approveReport } from '@/app/actions/report';
import type { ReportStatus } from '@/types/database';

type Props = {
  orderId: string;
  status: ReportStatus;
  beforeUrl: string;
  afterUrl: string;
};

export default function ResidentApprovalPanel({ orderId, status, beforeUrl, afterUrl }: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  function handleApprove() {
    setError(null);
    startTransition(async () => {
      const res = await approveReport(orderId);
      if (!res.ok) {
        setError(res.error);
      } else {
        setResult(res.data?.paymentResult ?? '정산 완료');
      }
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-5">
      <h3 className="font-semibold text-gray-800">시공 결과 확인</h3>

      {/* 전·후 사진 비교 */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: '시공 전', url: beforeUrl },
          { label: '시공 후', url: afterUrl },
        ].map(({ label, url }) => (
          <div key={label}>
            <p className="text-xs font-medium text-gray-500 mb-2">{label}</p>
            <div className="aspect-video rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={label}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        ))}
      </div>

      {/* 상태별 UI */}
      {status === 'uploaded' && !result && (
        <div className="space-y-3">
          <div className="rounded-xl bg-yellow-50 border border-yellow-200 px-4 py-3 text-sm text-yellow-800">
            ⚠️ 시공 결과를 꼼꼼히 확인 후 승인해주세요.
            승인 즉시 에스크로 자동 정산이 진행됩니다.
          </div>
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-600">
              {error}
            </div>
          )}
          <button
            type="button"
            onClick={handleApprove}
            disabled={isPending}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {isPending ? '처리 중...' : '✅ 시공 결과 승인 및 정산'}
          </button>
          <p className="text-center text-xs text-gray-400">
            방문판매법 제8조에 따라 계약일로부터 14일 이내 청약철회 가능
          </p>
        </div>
      )}

      {(status === 'approved' || result) && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 text-center">
          <p className="font-semibold text-blue-700">승인 완료 — 정산 처리 중</p>
          {result && <p className="text-sm text-blue-600 mt-1">{result}</p>}
        </div>
      )}

      {status === 'paid' && (
        <div className="rounded-xl bg-green-50 border border-green-200 p-4 text-center">
          <p className="text-2xl mb-1">🎉</p>
          <p className="font-semibold text-green-700">정산 완료</p>
          <p className="text-sm text-green-600 mt-1">모든 절차가 완료되었습니다.</p>
        </div>
      )}
    </div>
  );
}
