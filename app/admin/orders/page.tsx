import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import OrdersTable from '@/components/admin/OrdersTable';

export const dynamic = 'force-dynamic';
import type { OrderRow, OrderStatus } from '@/types/database';

export const metadata: Metadata = { title: '관리자 - 주문 현황' };

type Props = {
  searchParams: Promise<{ status?: string }>;
};

export default async function AdminOrdersPage({ searchParams }: Props) {
  const { status } = await searchParams;
  const supabase = await createClient();

  // 주문 + 단지명 조인
  let query = supabase
    .from('orders')
    .select('*, complexes(name)')
    .order('created_at', { ascending: false });

  const validStatuses: OrderStatus[] = ['pending', 'confirmed', 'done'];
  if (status && validStatuses.includes(status as OrderStatus)) {
    query = query.eq('status', status as OrderStatus);
  }

  const [{ data: rows }, { data: products }] = await Promise.all([
    query,
    supabase.from('products').select('id, name, group_price'),
  ]);

  // complexes(name) → complex_name 으로 평탄화
  const orders = (rows ?? []).map((r: OrderRow & { complexes: { name: string } | null }) => ({
    ...r,
    complex_name: r.complexes?.name ?? '—',
  }));

  return (
    <OrdersTable
      orders={orders}
      products={products ?? []}
      currentStatus={status ?? 'all'}
    />
  );
}
