'use server';

import { createClient } from '@/lib/supabase/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import type { ProductCategory, OrderStatus } from '@/types/database';

// RLS를 우회하는 service role 클라이언트 (서버 전용)
function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

// ── 관리자 권한 확인 후 service role 클라이언트 반환 ────────────
async function requireAdmin() {
  // 권한 체크는 anon 클라이언트(세션 기반)로
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user || user.app_metadata?.role !== 'admin') {
    throw new Error('관리자 권한이 필요합니다.');
  }
  // 실제 DB 작업은 service role 클라이언트로 (RLS 우회)
  return createServiceClient();
}

// ── 단지 CRUD ───────────────────────────────────────────────────

function parsePyeongTypes(formData: FormData) {
  const types = [];
  for (let i = 0; i < 5; i++) {
    const label = (formData.get(`pyeong_label_${i}`) as string)?.trim();
    const area  = Number(formData.get(`pyeong_multiplier_${i}`)); // field reuse
    if (label && area > 0) {
      types.push({ label, area, multiplier: area / 84 });
    }
  }
  return types;
}

export async function createComplex(formData: FormData) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('complexes').insert({
    id:           crypto.randomUUID(),
    name:         formData.get('name') as string,
    city:         formData.get('city') as string,
    total_units:  Number(formData.get('total_units')),
    move_in_date: formData.get('move_in_date') as string,
    pyeong_types: parsePyeongTypes(formData),
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/complexes');
  return { ok: true };
}

export async function updateComplex(id: string, formData: FormData) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('complexes').update({
    name:         formData.get('name') as string,
    city:         formData.get('city') as string,
    total_units:  Number(formData.get('total_units')),
    move_in_date: formData.get('move_in_date') as string,
    pyeong_types: parsePyeongTypes(formData),
  }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/complexes');
  return { ok: true };
}

export async function deleteComplex(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('complexes').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/complexes');
  return { ok: true };
}

// ── 품목 CRUD ───────────────────────────────────────────────────

export async function createProduct(formData: FormData) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('products').insert({
    id:           crypto.randomUUID(),
    complex_id:   formData.get('complex_id') as string,
    name:         formData.get('name') as string,
    category:     formData.get('category') as ProductCategory,
    market_price: Number(formData.get('market_price')),
    group_price:  Number(formData.get('group_price')),
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/products');
  return { ok: true };
}

export async function updateProductPrices(
  id: string,
  marketPrice: number,
  groupPrice: number,
) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('products').update({
    market_price: marketPrice,
    group_price:  groupPrice,
  }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/products');
  return { ok: true };
}

export async function deleteProduct(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/products');
  return { ok: true };
}

// ── 주문 상태 변경 ──────────────────────────────────────────────

export async function updateOrderStatus(id: string, status: OrderStatus) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('orders').update({ status }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/orders');
  return { ok: true };
}

// ── 레퍼럴 관리 ────────────────────────────────────────────────

export async function updateCommissionRate(id: string, rate: number) {
  if (rate < 0 || rate > 1) return { ok: false, error: '커미션율은 0~100% 사이여야 합니다.' };
  const supabase = await requireAdmin();
  const { error } = await supabase.from('referrals').update({ commission_rate: rate }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/referrals');
  return { ok: true };
}

export async function deleteReferral(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('referrals').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/referrals');
  return { ok: true };
}

export async function createReferralForUser(referrerId: string, code: string, commissionRate: number) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('referrals').insert({
    id:              crypto.randomUUID(),
    referrer_id:     referrerId,
    code:            code.toUpperCase(),
    commission_rate: commissionRate,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/referrals');
  return { ok: true };
}

// ── 업체 CRUD ────────────────────────────────────────────────────

export async function createVendorAccount(name: string, phone: string, email: string, password: string) {
  const supabase = await requireAdmin();

  // 1. auth 유저 생성 (이메일 인증 없이, role=vendor 즉시 부여)
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    app_metadata: { role: 'vendor' },
    email_confirm: true,
  });

  if (authError || !authData.user) {
    return { ok: false, error: authError?.message ?? '계정 생성에 실패했습니다.' };
  }

  // 2. vendors 레코드 생성
  const { error: vendorError } = await supabase.from('vendors').insert({
    id:      crypto.randomUUID(),
    name,
    phone,
    user_id: authData.user.id,
  });

  if (vendorError) {
    // 롤백: 생성한 auth 유저 삭제
    await supabase.auth.admin.deleteUser(authData.user.id);
    return { ok: false, error: vendorError.message };
  }

  revalidatePath('/admin/vendors');
  return { ok: true };
}

export async function updateVendor(id: string, name: string, phone: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('vendors').update({ name, phone }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/vendors');
  return { ok: true };
}

export async function deleteVendor(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('vendors').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/vendors');
  return { ok: true };
}

export async function assignVendorToProduct(productId: string, vendorId: string | null) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from('products').update({ vendor_id: vendorId }).eq('id', productId);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/products');
  return { ok: true };
}
