'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// ── 회원가입 ────────────────────────────────────────────────────
export async function signUp(formData: FormData) {
  const email    = formData.get('email')    as string;
  const password = formData.get('password') as string;

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password });

  if (error) return { error: error.message };

  // Supabase 기본 설정: 이메일 인증 필요
  // 대시보드 > Auth > Providers > Email > "Confirm email" OFF 시 바로 로그인
  redirect('/auth/confirm');
}

// ── 로그인 ──────────────────────────────────────────────────────
export async function signIn(formData: FormData) {
  const email    = formData.get('email')    as string;
  const password = formData.get('password') as string;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: error.message };

  redirect('/');
}

// ── 로그아웃 ────────────────────────────────────────────────────
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}
