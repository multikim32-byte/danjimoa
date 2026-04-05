-- ============================================================
-- 단지모아 (Danji-moa) Database Schema
-- 멱등(idempotent) — 이미 존재해도 안전하게 재실행 가능
-- ============================================================


-- ────────────────────────────────────────────────────────────
-- 0. 확장 모듈
-- ────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";


-- ────────────────────────────────────────────────────────────
-- 1. complexes (단지)
-- ────────────────────────────────────────────────────────────
create table if not exists complexes (
  id            text        primary key,          -- e.g. 'okjeong-600'
  name          text        not null,
  city          text        not null,             -- e.g. '경기 양주시'
  total_units   integer     not null check (total_units > 0),
  move_in_date  date        not null,
  created_at    timestamptz not null default now()
);

-- 구 스키마(district, address) → 신 스키마(city) 마이그레이션
do $$ begin
  -- city 컬럼 추가
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'complexes' and column_name = 'city'
  ) then
    alter table complexes add column city text not null default '';
  end if;
  -- 더 이상 사용하지 않는 구 컬럼 제거
  if exists (
    select 1 from information_schema.columns
    where table_name = 'complexes' and column_name = 'district'
  ) then
    alter table complexes drop column district;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_name = 'complexes' and column_name = 'address'
  ) then
    alter table complexes drop column address;
  end if;
end $$;

alter table complexes enable row level security;

do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'complexes' and policyname = 'complexes_select_public'
  ) then
    create policy "complexes_select_public"
      on complexes for select using (true);
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 2. products (시공 품목)
-- ────────────────────────────────────────────────────────────
do $$ begin
  create type product_category as enum ('청소', '이사', '코팅', '인테리어');
exception when duplicate_object then null;
end $$;

create table if not exists products (
  id            uuid             primary key default uuid_generate_v4(),
  complex_id    text             not null references complexes(id) on delete cascade,
  name          text             not null,
  category      product_category not null,
  market_price  integer          not null check (market_price >= 0),
  group_price   integer          not null check (group_price >= 0),
  created_at    timestamptz      not null default now(),

  constraint group_price_lt_market check (group_price <= market_price)
);

alter table products enable row level security;

do $$ begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'products' and policyname = 'products_select_public'
  ) then
    create policy "products_select_public"
      on products for select using (true);
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 3. orders (주문/신청)
-- ────────────────────────────────────────────────────────────
do $$ begin
  create type order_status as enum ('pending', 'confirmed', 'done');
exception when duplicate_object then null;
end $$;

create table if not exists orders (
  id            uuid         primary key default uuid_generate_v4(),
  complex_id    text         not null references complexes(id) on delete restrict,
  user_id       uuid         not null references auth.users(id) on delete restrict,
  product_ids   uuid[]       not null,
  total_price   integer      not null check (total_price >= 0),
  status        order_status not null default 'pending',
  created_at    timestamptz  not null default now(),
  updated_at    timestamptz  not null default now()
);

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$ begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'orders_updated_at'
  ) then
    create trigger orders_updated_at
      before update on orders
      for each row execute function set_updated_at();
  end if;
end $$;

alter table orders enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'orders' and policyname = 'orders_select_own') then
    create policy "orders_select_own" on orders for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'orders' and policyname = 'orders_insert_own') then
    create policy "orders_insert_own" on orders for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'orders' and policyname = 'orders_update_own_pending') then
    create policy "orders_update_own_pending" on orders for update
      using (auth.uid() = user_id and status = 'pending')
      with check (auth.uid() = user_id);
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 4. referrals (추천인)
-- ────────────────────────────────────────────────────────────
create table if not exists referrals (
  id              uuid         primary key default uuid_generate_v4(),
  referrer_id     uuid         not null references auth.users(id) on delete cascade,
  code            text         not null unique,
  commission_rate numeric(5,4) not null default 0.03
                    check (commission_rate between 0 and 1),
  total_earned    integer      not null default 0
                    check (total_earned >= 0),
  created_at      timestamptz  not null default now()
);

alter table referrals enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'referrals' and policyname = 'referrals_select_own') then
    create policy "referrals_select_own" on referrals for select using (auth.uid() = referrer_id);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'referrals' and policyname = 'referrals_insert_own') then
    create policy "referrals_insert_own" on referrals for insert with check (auth.uid() = referrer_id);
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 5. reports (시공 보고서 — 에스크로용)
-- ────────────────────────────────────────────────────────────
do $$ begin
  create type report_status as enum ('uploaded', 'approved', 'paid');
exception when duplicate_object then null;
end $$;

create table if not exists reports (
  id                uuid          primary key default uuid_generate_v4(),
  order_id          uuid          not null references orders(id) on delete restrict,
  before_photo_url  text          not null,
  after_photo_url   text          not null,
  status            report_status not null default 'uploaded',
  approved_at       timestamptz,
  created_at        timestamptz   not null default now()
);

alter table reports enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'reports' and policyname = 'reports_select_own') then
    create policy "reports_select_own"
      on reports for select
      using (
        exists (
          select 1 from orders
          where orders.id = reports.order_id
            and orders.user_id = auth.uid()
        )
      );
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 샘플 데이터 (중복 삽입 방지)
-- ────────────────────────────────────────────────────────────
insert into complexes (id, name, city, total_units, move_in_date) values
  ('okjeong-600',  '양주 옥정 1단지', '경기 양주시', 600,  '2026-09-01'),
  ('okjeong-1200', '양주 옥정 2단지', '경기 양주시', 1200, '2027-03-01')
on conflict (id) do nothing;

insert into products (complex_id, name, category, market_price, group_price) values
  ('okjeong-600', '입주 청소 (기본형)',  '청소',    350000, 220000),
  ('okjeong-600', '발코니 확장 코팅',    '코팅',    180000, 120000),
  ('okjeong-600', '가정 이사 (5t 기준)', '이사',    600000, 420000),
  ('okjeong-600', '붙박이장 설치',       '인테리어', 900000, 680000)
on conflict do nothing;
