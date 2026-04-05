import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import ComplexHeader from '@/components/complex/ComplexHeader';
import EstimateCalculator from '@/components/EstimateCalculator';
import { createClient } from '@/lib/supabase/server';
import type { Complex } from '@/types/complex';
import type { ProductRow } from '@/types/database';

// ── 데이터 패치 ────────────────────────────────────────────────

async function getComplex(id: string): Promise<Complex | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('complexes')
    .select('*')
    .eq('id', id)
    .single();
  if (error || !data) return null;
  return data as Complex;
}

async function getProducts(complexId: string): Promise<ProductRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('complex_id', complexId)
    .order('category');
  if (error || !data) return [];
  return data as ProductRow[];
}

// ── 메타데이터 ─────────────────────────────────────────────────

type Props = {
  params: Promise<{ complex_id: string }>; // Next.js 16: Promise
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { complex_id } = await params;
  const complex = await getComplex(complex_id);
  if (!complex) return { title: '단지를 찾을 수 없음' };
  return { title: `${complex.name} 공동구매` };
}

// ── 페이지 ─────────────────────────────────────────────────────

export default async function ComplexPage({ params }: Props) {
  const { complex_id } = await params;

  // 병렬 패치로 속도 최적화
  const [complex, products, cookieStore] = await Promise.all([
    getComplex(complex_id),
    getProducts(complex_id),
    cookies(),
  ]);

  if (!complex) notFound();

  // 쿠키에 저장된 추천인 코드 (proxy.ts에서 ?ref= 파라미터로 설정됨)
  const refCode = cookieStore.get('ref_code')?.value ?? '';

  return (
    <>
      <ComplexHeader complex={complex} />

      <div className="max-w-2xl mx-auto px-4 py-8">
        <h2 className="text-lg font-bold text-gray-800 mb-6">공동구매 견적 계산기</h2>

        {/* Server Component에서 fetch → Client Component에 props 전달 */}
        <EstimateCalculator
          complexId={complex_id}
          products={products}
          pyeongTypes={complex.pyeong_types ?? []}
          initialRefCode={refCode}
        />
      </div>
    </>
  );
}
