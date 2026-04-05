'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export type OrderActionInput = {
  complexId: string;
  productIds: string[];
  totalPrice: number;
  referralCode?: string; // 추천인 코드 (선택)
  contact: {
    name: string;
    phone: string;
    unit: string;
  };
};

export type OrderActionResult =
  | { ok: true; orderId: string }
  | { ok: false; error: string };

export async function submitOrder(input: OrderActionInput): Promise<OrderActionResult> {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: '로그인이 필요합니다.' };
  }

  if (input.productIds.length === 0) {
    return { ok: false, error: '품목을 1개 이상 선택해주세요.' };
  }

  const { data, error } = await supabase
    .from('orders')
    .insert({
      complex_id:     input.complexId,
      user_id:        user.id,
      product_ids:    input.productIds,
      total_price:    input.totalPrice,
      status:         'pending',
      referral_code:  input.referralCode ?? null,
      customer_name:  input.contact.name,
      customer_phone: input.contact.phone,
      customer_unit:  input.contact.unit,
    })
    .select('id')
    .single();

  if (error || !data) {
    console.error('[submitOrder]', error);
    return { ok: false, error: '주문 저장 중 오류가 발생했습니다.' };
  }

  revalidatePath(`/complex/${input.complexId}`);
  return { ok: true, orderId: data.id };
}
