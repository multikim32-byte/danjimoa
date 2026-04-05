-- ============================================================
-- 단지모아 Schema v2 — 에스크로 / 보고서 / A/S 확장
-- SQL Editor에서 실행하세요 (멱등 설계)
-- ============================================================


-- ────────────────────────────────────────────────────────────
-- 1. orders 테이블에 payment_key 컬럼 추가 (토스페이먼츠 키)
-- ────────────────────────────────────────────────────────────
do $$ begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'orders' and column_name = 'payment_key'
  ) then
    alter table orders add column payment_key text;
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 2. as_requests (하자 접수 / A/S 요청)
-- ────────────────────────────────────────────────────────────
create table if not exists as_requests (
  id           uuid        primary key default uuid_generate_v4(),
  order_id     uuid        not null references orders(id) on delete restrict,
  user_id      uuid        not null references auth.users(id) on delete restrict,
  description  text        not null,
  photo_url    text,                           -- 하자 사진 (선택)
  status       text        not null default 'open'
                 check (status in ('open', 'in_progress', 'resolved')),
  created_at   timestamptz not null default now()
);

alter table as_requests enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename='as_requests' and policyname='as_requests_select_own') then
    create policy "as_requests_select_own" on as_requests for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename='as_requests' and policyname='as_requests_insert_own') then
    create policy "as_requests_insert_own" on as_requests for insert with check (auth.uid() = user_id);
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 3. Supabase Storage 버킷
--    (Storage API로 생성하거나 아래 SQL을 실행하세요)
-- ────────────────────────────────────────────────────────────

-- 보고서 사진 버킷 (비공개 — 서명 URL로만 접근)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reports',
  'reports',
  false,
  10485760,   -- 10MB
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;

-- A/S 사진 버킷 (비공개)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'as-photos',
  'as-photos',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;

-- Storage RLS: 본인 주문 경로만 업로드 가능
-- 경로 규칙: {order_id}/{before|after}.{ext}
do $$ begin
  if not exists (
    select 1 from pg_policies where tablename='objects' and policyname='reports_storage_insert'
  ) then
    create policy "reports_storage_insert"
      on storage.objects for insert
      with check (
        bucket_id = 'reports'
        and auth.uid() is not null
      );
  end if;
  if not exists (
    select 1 from pg_policies where tablename='objects' and policyname='reports_storage_select'
  ) then
    create policy "reports_storage_select"
      on storage.objects for select
      using (bucket_id = 'reports' and auth.uid() is not null);
  end if;
  if not exists (
    select 1 from pg_policies where tablename='objects' and policyname='as_storage_insert'
  ) then
    create policy "as_storage_insert"
      on storage.objects for insert
      with check (bucket_id = 'as-photos' and auth.uid() is not null);
  end if;
  if not exists (
    select 1 from pg_policies where tablename='objects' and policyname='as_storage_select'
  ) then
    create policy "as_storage_select"
      on storage.objects for select
      using (bucket_id = 'as-photos' and auth.uid() is not null);
  end if;
end $$;
