/**
 * 서버 전용 Supabase 단순 클라이언트
 *
 * - Server Component / Route Handler / Server Action에서 import해서 사용
 * - 브라우저(Client Component)에서는 @/lib/supabase/client 를 사용하세요
 * - 쿠키 기반 Auth가 필요한 경우 @/lib/supabase/server 를 사용하세요
 */
import { createClient as _createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** 싱글턴 — 서버 번들에서 클라이언트를 재생성하지 않도록 캐싱 */
let _client: ReturnType<typeof _createClient<Database>> | null = null;

export function getSupabase() {
  if (!_client) {
    _client = _createClient<Database>(supabaseUrl, supabaseAnonKey);
  }
  return _client;
}

/** 간결하게 쓰고 싶을 때: const sb = supabase */
export const supabase = getSupabase();
