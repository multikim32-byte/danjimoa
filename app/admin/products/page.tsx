import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import ProductsTable from '@/components/admin/ProductsTable';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: '관리자 - 품목 가격 관리' };

export default async function AdminProductsPage() {
  const supabase = await createClient();
  const [{ data: complexes }, { data: products }, { data: vendors }] = await Promise.all([
    supabase.from('complexes').select('*').order('name'),
    supabase.from('products').select('*').order('category'),
    supabase.from('vendors').select('*').order('name'),
  ]);

  return <ProductsTable complexes={complexes ?? []} products={products ?? []} vendors={vendors ?? []} />;
}
