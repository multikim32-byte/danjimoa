import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import VendorDashboard from '@/components/vendor/VendorDashboard';
import type { OrderRow } from '@/types/database';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: '업체 대시보드' };

export default async function VendorDashboardPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');

  // 로그인한 유저와 연결된 업체 조회
  const { data: vendor } = await supabase
    .from('vendors')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (!vendor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-500 text-sm">연결된 업체 정보가 없습니다.</p>
          <p className="text-gray-400 text-xs mt-1">관리자에게 문의해 주세요.</p>
        </div>
      </div>
    );
  }

  // 이 업체가 담당하는 품목
  const { data: vendorProducts } = await supabase
    .from('products')
    .select('*')
    .eq('vendor_id', vendor.id);

  const myProductIds = (vendorProducts ?? []).map((p) => p.id);

  // 담당 품목이 포함된 주문 조회 (overlaps)
  let orders: OrderRow[] = [];
  if (myProductIds.length > 0) {
    const { data } = await supabase
      .from('orders')
      .select('*')
      .overlaps('product_ids', myProductIds)
      .order('created_at', { ascending: false });
    orders = (data ?? []) as OrderRow[];
  }

  return (
    <VendorDashboard
      vendor={vendor}
      vendorProducts={vendorProducts ?? []}
      orders={orders}
    />
  );
}
