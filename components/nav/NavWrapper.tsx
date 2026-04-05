// Server Component — 유저 정보 fetch 후 GlobalNav(Client)에 전달
import { createClient } from '@/lib/supabase/server';
import GlobalNav from './GlobalNav';

export default async function NavWrapper() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return <GlobalNav user={user ?? null} />;
}
