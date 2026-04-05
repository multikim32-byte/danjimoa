import type { PyeongType } from './database';

/** supabase/schema.sql 의 complexes 테이블과 1:1 대응 */
export type Complex = {
  id: string;
  name: string;
  city: string;
  total_units: number;
  move_in_date: string;
  pyeong_types: PyeongType[];
  created_at: string;
};
