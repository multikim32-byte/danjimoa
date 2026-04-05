import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import VendorsTable from '@/components/admin/VendorsTable';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: '관리자 - 업체 관리' };

export default async function AdminVendorsPage() {
  const supabase = await createClient();
  const { data: vendors } = await supabase.from('vendors').select('*').order('name');

  return <VendorsTable vendors={vendors ?? []} />;
}
