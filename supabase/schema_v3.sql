-- ============================================================
-- 단지모아 Schema v3 — 레퍼럴 시스템 확장
-- SQL Editor에서 실행하세요 (멱등 설계)
-- ============================================================

-- orders 테이블에 referral_code 컬럼 추가
do $$ begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'orders' and column_name = 'referral_code'
  ) then
    alter table orders add column referral_code text;
  end if;
end $$;

-- referral_code 인덱스 (조회 성능)
create index if not exists orders_referral_code_idx on orders(referral_code);

-- referrals 코드 인덱스 (코드로 referrer 빠르게 찾기)
create index if not exists referrals_code_idx on referrals(code);
