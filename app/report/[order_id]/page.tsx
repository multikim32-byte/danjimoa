import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import EscrowStepper from '@/components/report/EscrowStepper';
import VendorUploadPanel from '@/components/report/VendorUploadPanel';
import ResidentApprovalPanel from '@/components/report/ResidentApprovalPanel';
import AsRequestForm from '@/components/report/AsRequestForm';
import type { ReportRow, OrderRow } from '@/types/database';

export const metadata: Metadata = { title: '시공 보고서' };

// ── 서명 URL 생성 (비공개 버킷) ────────────────────────────────
async function getSignedUrl(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string,
): Promise<string> {
  const { data } = await supabase.storage
    .from('reports')
    .createSignedUrl(path, 60 * 60); // 1시간 유효
  return data?.signedUrl ?? '';
}

// ── 데이터 패치 ────────────────────────────────────────────────
async function getPageData(orderId: string) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { notLoggedIn: true as const };

  // 주문 조회 (RLS: 본인 주문만 가능)
  const { data: order } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (!order) return { notFound: true as const };

  const isResident = (order as OrderRow).user_id === user.id;

  // 보고서 조회
  const { data: report } = await supabase
    .from('reports')
    .select('*')
    .eq('order_id', orderId)
    .single();

  // 서명 URL 생성 (보고서가 있을 때만)
  let beforeUrl = '';
  let afterUrl  = '';
  if (report) {
    [beforeUrl, afterUrl] = await Promise.all([
      getSignedUrl(supabase, (report as ReportRow).before_photo_url),
      getSignedUrl(supabase, (report as ReportRow).after_photo_url),
    ]);
  }

  return {
    user,
    order: order as OrderRow,
    report: report as ReportRow | null,
    isResident,
    beforeUrl,
    afterUrl,
  };
}

// ── 에스크로 현재 상태 계산 ────────────────────────────────────
function resolveStatus(report: ReportRow | null): 'pending' | ReportRow['status'] {
  if (!report) return 'pending';
  return report.status;
}

// ── 페이지 ─────────────────────────────────────────────────────
type Props = {
  params: Promise<{ order_id: string }>; // Next.js 16
};

export default async function ReportPage({ params }: Props) {
  const { order_id } = await params;
  const data = await getPageData(order_id);

  if ('notLoggedIn' in data) redirect('/auth/login');
  if ('notFound'    in data) notFound();

  const { order, report, isResident, beforeUrl, afterUrl } = data;
  const escrowStatus = resolveStatus(report);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      {/* 헤더 */}
      <div>
        <p className="text-xs text-gray-400 mb-1">주문 #{order.id.slice(0, 8)}</p>
        <h1 className="text-xl font-bold text-gray-900">시공 보고서</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {isResident ? '입주민' : '시공 업체'} 화면
        </p>
      </div>

      {/* 에스크로 진행 단계 */}
      <EscrowStepper status={escrowStatus} />

      {/* ── 상태별 조건부 렌더링 ─────────────────────────────── */}

      {/* pending: 사진 없음 */}
      {escrowStatus === 'pending' && (
        isResident ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-400">
            업체가 시공 후 사진을 업로드하면 이곳에 표시됩니다.
          </div>
        ) : (
          <VendorUploadPanel orderId={order.id} />
        )
      )}

      {/* uploaded: 입주민은 승인, 업체는 대기 */}
      {escrowStatus === 'uploaded' && report && (
        isResident ? (
          <ResidentApprovalPanel
            orderId={order.id}
            status={report.status}
            beforeUrl={beforeUrl}
            afterUrl={afterUrl}
          />
        ) : (
          <div className="rounded-2xl bg-yellow-50 border border-yellow-200 p-6 text-center text-sm text-yellow-800">
            📋 사진이 업로드되었습니다. 입주민의 승인을 기다리고 있습니다.
          </div>
        )
      )}

      {/* approved / paid: 두 역할 모두 결과 표시 */}
      {(escrowStatus === 'approved' || escrowStatus === 'paid') && report && (
        <ResidentApprovalPanel
          orderId={order.id}
          status={report.status}
          beforeUrl={beforeUrl}
          afterUrl={afterUrl}
        />
      )}

      {/* A/S 접수: 보고서가 있고 입주민인 경우에만 표시 */}
      {report && isResident && (
        <AsRequestForm orderId={order.id} />
      )}
    </div>
  );
}
