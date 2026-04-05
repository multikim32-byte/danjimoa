/**
 * Supabase 테이블 타입 정의
 * supabase/schema.sql 과 동기화하여 유지하세요.
 */

export type ProductCategory = '청소' | '이사' | '코팅' | '인테리어';
export type OrderStatus     = 'pending' | 'confirmed' | 'done';
export type ReportStatus    = 'uploaded' | 'approved' | 'paid';

// ── 테이블 Row 타입 ────────────────────────────────────────────

export type PyeongType = {
  label:      string;   // e.g. "84타입 (34평)"
  area:       number;   // 전용면적 ㎡ e.g. 84
  multiplier: number;   // area / 84 로 자동 계산
};

export type ComplexRow = {
  id:           string;
  name:         string;
  city:         string;
  total_units:  number;
  move_in_date: string;
  pyeong_types: PyeongType[];
  created_at:   string;
};

export type ProductRow = {
  id:           string;
  complex_id:   string;
  name:         string;
  category:     ProductCategory;
  market_price: number;
  group_price:  number;
  vendor_id:    string | null;
  created_at:   string;
};

export type VendorRow = {
  id:         string;
  user_id:    string | null;
  name:       string;
  phone:      string;
  created_at: string;
};

export type ReferralRow = {
  id:              string;
  referrer_id:     string;
  code:            string;
  commission_rate: number;
  total_earned:    number;
  created_at:      string;
};

export type ReportRow = {
  id:               string;
  order_id:         string;
  before_photo_url: string;
  after_photo_url:  string;
  status:           ReportStatus;
  approved_at:      string | null;
  created_at:       string;
};

export type AsRequestStatus = 'open' | 'in_progress' | 'resolved';

export type AsRequestRow = {
  id:          string;
  order_id:    string;
  user_id:     string;
  description: string;
  photo_url:   string | null;
  status:      AsRequestStatus;
  created_at:  string;
};

export type OrderRow = {
  id:             string;
  complex_id:     string;
  user_id:        string;
  product_ids:    string[];
  total_price:    number;
  status:         OrderStatus;
  payment_key:    string | null;
  referral_code:  string | null;
  customer_name:  string;
  customer_phone: string;
  customer_unit:  string;
  created_at:     string;
  updated_at:     string;
};

// ── Supabase 제네릭 Database 타입 ──────────────────────────────

export type Database = {
  public: {
    Tables: {
      complexes:   { Row: ComplexRow;    Insert: Omit<ComplexRow, 'created_at'>; Update: Partial<Omit<ComplexRow, 'id'>> };
      products:    { Row: ProductRow;    Insert: Omit<ProductRow, 'id' | 'created_at'>; Update: Partial<Omit<ProductRow, 'id'>> };
      orders:      { Row: OrderRow;      Insert: Omit<OrderRow, 'id' | 'created_at' | 'updated_at' | 'payment_key'>; Update: Partial<Pick<OrderRow, 'status' | 'payment_key'>> };
      referrals:   { Row: ReferralRow;   Insert: Omit<ReferralRow, 'id' | 'created_at' | 'total_earned'>; Update: Partial<Pick<ReferralRow, 'total_earned'>> };
      reports:     { Row: ReportRow;     Insert: Omit<ReportRow, 'id' | 'created_at' | 'approved_at'>; Update: Partial<Pick<ReportRow, 'status' | 'approved_at'>> };
      as_requests: { Row: AsRequestRow;  Insert: Omit<AsRequestRow, 'id' | 'created_at'>; Update: Partial<Pick<AsRequestRow, 'status'>> };
      vendors:     { Row: VendorRow;     Insert: Omit<VendorRow, 'id' | 'created_at'>; Update: Partial<Omit<VendorRow, 'id'>> };
    };
    Enums: {
      product_category: ProductCategory;
      order_status:     OrderStatus;
      report_status:    ReportStatus;
    };
  };
};
