import { createClient } from '@/lib/supabase/server';
import type { NextRequest } from 'next/server';

// GET /api/referral/validate?code=AGENT01
// 추천 코드 유효성 확인 (EstimateCalculator에서 호출)
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')?.trim().toUpperCase();
  if (!code) {
    return Response.json({ error: '코드가 필요합니다.' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('referrals')
    .select('code, commission_rate')
    .eq('code', code)
    .single();

  if (error || !data) {
    return Response.json({ valid: false }, { status: 404 });
  }

  return Response.json({ valid: true, code: data.code, discountRate: data.commission_rate });
}
