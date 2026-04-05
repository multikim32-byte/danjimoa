import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import ComplexesTable from '@/components/admin/ComplexesTable';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: '관리자 - 단지 관리' };

export default async function AdminComplexesPage() {
  const supabase = await createClient();
  const { data: complexes } = await supabase
    .from('complexes')
    .select('*')
    .order('created_at', { ascending: false });

  return <ComplexesTable complexes={complexes ?? []} />;
}
