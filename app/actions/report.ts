'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

// ── 공통 결과 타입 ──────────────────────────────────────────────
export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

// ────────────────────────────────────────────────────────────────
// 1. 업체: 시공 사진 업로드 후 report 생성 (status = 'uploaded')
// ────────────────────────────────────────────────────────────────
export async function uploadReport(input: {
  orderId: string;
  beforePhotoPath: string; // Storage path
  afterPhotoPath: string;
}): Promise<ActionResult> {
  const supabase = await createClient();

  // 기존 report 있으면 UPDATE, 없으면 INSERT
  const { data: existing } = await supabase
    .from('reports')
    .select('id')
    .eq('order_id', input.orderId)
    .single();

  const payload = {
    order_id: input.orderId,
    before_photo_url: input.beforePhotoPath,
    after_photo_url: input.afterPhotoPath,
    status: 'uploaded' as const,
  };

  const { error } = existing
    ? await supabase.from('reports').update(payload).eq('id', existing.id)
    : await supabase.from('reports').insert(payload);

  if (error) {
    console.error('[uploadReport]', error);
    return { ok: false, error: '보고서 저장에 실패했습니다.' };
  }

  revalidatePath(`/report/${input.orderId}`);
  return { ok: true };
}

// ────────────────────────────────────────────────────────────────
// 2. 입주민: 시공 결과 승인 → status = 'approved' → 토스 정산
// ────────────────────────────────────────────────────────────────
export async function approveReport(
  orderId: string,
): Promise<ActionResult<{ paymentResult: string }>> {
  const supabase = await createClient();

  // 본인 확인
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: '로그인이 필요합니다.' };

  // 주문 + 결제키 조회
  const { data: order, error: orderErr } = await supabase
    .from('orders')
    .select('id, user_id, payment_key, total_price')
    .eq('id', orderId)
    .single();

  if (orderErr || !order) return { ok: false, error: '주문을 찾을 수 없습니다.' };
  if (order.user_id !== user.id) return { ok: false, error: '권한이 없습니다.' };

  // report 상태를 'approved'로 업데이트
  const { error: updateErr } = await supabase
    .from('reports')
    .update({ status: 'approved', approved_at: new Date().toISOString() })
    .eq('order_id', orderId);

  if (updateErr) {
    console.error('[approveReport] update:', updateErr);
    return { ok: false, error: '승인 처리에 실패했습니다.' };
  }

  // 토스페이먼츠 에스크로 정산 호출
  let paymentResult = '정산 처리 완료';
  if (order.payment_key) {
    const tossResult = await callTossEscrowConfirm(order.payment_key);
    if (!tossResult.ok) {
      // 정산 실패 시 상태 롤백
      await supabase
        .from('reports')
        .update({ status: 'uploaded', approved_at: null })
        .eq('order_id', orderId);
      return { ok: false, error: `토스 정산 실패: ${tossResult.error}` };
    }
    paymentResult = tossResult.message;
  }

  // 최종 상태를 'paid'로 업데이트
  await supabase
    .from('reports')
    .update({ status: 'paid' })
    .eq('order_id', orderId);

  // 레퍼럴 수수료 자동 적립 (fire-and-forget)
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  fetch(`${baseUrl}/api/referral/commission`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }),
  }).catch((e) => console.error('[commission fire]', e));

  revalidatePath(`/report/${orderId}`);
  return { ok: true, data: { paymentResult } };
}

// ────────────────────────────────────────────────────────────────
// 3. 입주민: A/S(하자) 접수
// ────────────────────────────────────────────────────────────────
export async function submitAsRequest(input: {
  orderId: string;
  description: string;
  photoPath?: string;
}): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: '로그인이 필요합니다.' };

  const { error } = await supabase.from('as_requests').insert({
    order_id: input.orderId,
    user_id: user.id,
    description: input.description,
    photo_url: input.photoPath ?? null,
  });

  if (error) {
    console.error('[submitAsRequest]', error);
    return { ok: false, error: 'A/S 접수에 실패했습니다.' };
  }

  revalidatePath(`/report/${input.orderId}`);
  return { ok: true };
}

// ────────────────────────────────────────────────────────────────
// 내부: 토스페이먼츠 에스크로 구매 확정 API 호출
// ────────────────────────────────────────────────────────────────
async function callTossEscrowConfirm(
  paymentKey: string,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const secretKey = process.env.TOSS_SECRET_KEY;
  if (!secretKey) {
    console.warn('[Toss] TOSS_SECRET_KEY not set — skipping settlement');
    return { ok: true, message: '정산 스킵 (키 미설정)' };
  }

  const encoded = Buffer.from(`${secretKey}:`).toString('base64');

  try {
    const res = await fetch(
      `https://api.tosspayments.com/v1/payments/${paymentKey}/confirm-escrow`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${encoded}`,
          'Content-Type': 'application/json',
        },
      },
    );

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: (body as { message?: string }).message ?? `HTTP ${res.status}`,
      };
    }

    return { ok: true, message: '토스페이먼츠 에스크로 정산 완료' };
  } catch (e) {
    console.error('[Toss API]', e);
    return { ok: false, error: '네트워크 오류' };
  }
}
