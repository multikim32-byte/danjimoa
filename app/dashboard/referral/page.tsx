import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import ReferralDashboard from '@/components/dashboard/ReferralDashboard';

export const metadata: Metadata = { title: '레퍼럴 대시보드' };

export default async function ReferralPage() {
  const supabase = await createClient();

  // 로그인 확인
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  // 내 referral 정보
  const { data: referral } = await supabase
    .from('referrals')
    .select('code, commission_rate, total_earned')
    .eq('referrer_id', user.id)
    .single();

  // 내 코드로 연결된 주문 목록
  const { data: orders } = referral?.code
    ? await supabase
        .from('orders')
        .select('id, total_price, status, created_at, referral_code')
        .eq('referral_code', referral.code)
        .order('created_at', { ascending: false })
        .limit(50)
    : { data: [] };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">레퍼럴 대시보드</h1>
        <p className="text-sm text-gray-500 mt-1">
          추천 코드를 공유하고 수수료를 받으세요 (기본 3%)
        </p>
      </div>

      {/* 서버에서 초기 데이터 fetch → 클라이언트에서 Realtime 구독 */}
      <ReferralDashboard
        userId={user.id}
        initialCode={referral?.code ?? null}
        initialEarned={referral?.total_earned ?? 0}
        initialOrders={(orders ?? []) as Parameters<typeof ReferralDashboard>[0]['initialOrders']}
      />
    </div>
  );
}
