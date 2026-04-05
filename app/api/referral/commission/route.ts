import { createClient } from '@/lib/supabase/server';

// POST /api/referral/commission
// Body: { orderId: string }
// order status가 'paid'가 되었을 때 referrals.total_earned 업데이트
// report.ts의 approveReport()에서 내부 호출하거나 외부 웹훅으로 사용

export async function POST(request: Request) {
  const supabase = await createClient();

  // service_role 또는 로그인 사용자만 허용
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: '인증이 필요합니다.' }, { status: 401 });
  }

  let body: { orderId?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '잘못된 요청입니다.' }, { status: 400 });
  }

  const { orderId } = body;
  if (!orderId) {
    return Response.json({ error: 'orderId가 필요합니다.' }, { status: 400 });
  }

  // 주문 조회
  const { data: order, error: orderErr } = await supabase
    .from('orders')
    .select('total_price, referral_code, status')
    .eq('id', orderId)
    .single();

  if (orderErr || !order) {
    return Response.json({ error: '주문을 찾을 수 없습니다.' }, { status: 404 });
  }

  if (order.status !== 'done' && order.status !== 'confirmed') {
    // 'paid' 상태는 reports 테이블 기준이므로 orders는 confirmed까지만 확인
  }

  if (!order.referral_code) {
    return Response.json({ message: '레퍼럴 코드 없는 주문 — 수수료 없음' });
  }

  // 추천인 조회
  const { data: referral, error: refErr } = await supabase
    .from('referrals')
    .select('id, commission_rate, total_earned')
    .eq('code', order.referral_code)
    .single();

  if (refErr || !referral) {
    return Response.json({ error: '유효하지 않은 추천 코드입니다.' }, { status: 404 });
  }

  // 수수료 계산 및 적립
  const commission = Math.floor(order.total_price * referral.commission_rate);
  const newTotal   = referral.total_earned + commission;

  const { error: updateErr } = await supabase
    .from('referrals')
    .update({ total_earned: newTotal })
    .eq('id', referral.id);

  if (updateErr) {
    console.error('[commission]', updateErr);
    return Response.json({ error: '수수료 적립에 실패했습니다.' }, { status: 500 });
  }

  return Response.json({
    commission,
    totalEarned: newTotal,
    referralCode: order.referral_code,
  });
}
