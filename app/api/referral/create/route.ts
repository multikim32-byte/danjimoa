import { createClient } from '@/lib/supabase/server';

// POST /api/referral/create
// 로그인한 사용자의 레퍼럴 코드 생성
export async function POST() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  // 이미 코드가 있으면 반환
  const { data: existing } = await supabase
    .from('referrals')
    .select('code')
    .eq('referrer_id', user.id)
    .single();

  if (existing) {
    return Response.json({ code: existing.code });
  }

  // 고유 코드 생성 (6자리 영대문자+숫자, 충돌 시 최대 5회 재시도)
  let code = '';
  for (let i = 0; i < 5; i++) {
    const candidate = Math.random().toString(36).slice(2, 8).toUpperCase();
    const { data: conflict } = await supabase
      .from('referrals')
      .select('id')
      .eq('code', candidate)
      .single();
    if (!conflict) { code = candidate; break; }
  }

  if (!code) {
    return Response.json({ error: '코드 생성에 실패했습니다. 다시 시도해주세요.' }, { status: 500 });
  }

  const { error } = await supabase.from('referrals').insert({
    referrer_id: user.id,
    code,
    commission_rate: 0.03,
  });

  if (error) {
    return Response.json({ error: '코드 저장에 실패했습니다.' }, { status: 500 });
  }

  return Response.json({ code }, { status: 201 });
}

// GET /api/referral/create — 내 코드 조회
export async function GET() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const { data } = await supabase
    .from('referrals')
    .select('code, commission_rate, total_earned, created_at')
    .eq('referrer_id', user.id)
    .single();

  if (!data) {
    return Response.json({ code: null });
  }

  return Response.json(data);
}
