import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import ReferralsTable from '@/components/admin/ReferralsTable';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '관리자 - 레퍼럴 관리' };

export default async function AdminReferralsPage() {
  const supabase = await createClient();

  const [{ data: referrals }, { data: orders }] = await Promise.all([
    supabase.from('referrals').select('*').order('total_earned', { ascending: false }),
    supabase.from('orders').select('id, referral_code, total_price, status, created_at').not('referral_code', 'is', null),
  ]);

  // 레퍼럴별로 연결된 주문 묶기
  const referralsWithOrders = (referrals ?? []).map((r) => ({
    ...r,
    orders: (orders ?? []).filter((o) => o.referral_code === r.code),
  }));

  return <ReferralsTable referrals={referralsWithOrders} />;
}
