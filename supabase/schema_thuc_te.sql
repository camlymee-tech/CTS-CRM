-- ============================================================================
-- CẤU TRÚC DATABASE THẬT — CTS CRM (Supabase, dự án blfwakdshhevprrbmwuk)
-- Ảnh chụp ngày 16/12/2026 (sau migration 57, 58, 59, 60; 17/12 cập nhật hàm notify_new_document theo migration 61;
-- 28/12 cập nhật quyền customers_select và chỉ mục idx_customers_sdt_chuan theo migration 62, 63;
-- quyền xem các bảng con, hàm ds_…, tom_tat_khach_tu, moc_doi_trang_thai và 3 chỉ mục …_tao theo migration 64),
-- đọc thẳng từ database qua Supabase MCP.
-- Từng phần đã so mã md5 với database: khớp từng ký tự.
--
-- DÙNG ĐỂ: tra cứu bảng / cột / hàm / trigger / quyền (RLS) đang chạy thật.
--   Repo thiếu migration 19, 20, 26, 27, 36 (muc_tieu_ngay, muc_tieu_so), 37–40, 46
--   và supabase/schema.sql là bản khởi tạo cũ — file này mới là cấu trúc đúng.
-- KHÔNG chạy cả file này lên database đang dùng. Đổi database vẫn bằng file
--   migration_NN mới (xem CLAUDE.md). Sau khi chạy migration mới, nhờ Claude chụp lại file này.
--
-- Chỉ có cấu trúc, KHÔNG có dữ liệu (kể cả danh mục: customer_statuses, danh_muc,
--   document_categories, dao_tao_*, bảng giá...). Không chứa mật khẩu / khoá bí mật.
-- Bảng xếp theo ABC nên khoá ngoại có thể trỏ tới bảng nằm bên dưới: muốn dựng
--   database mới từ file này thì chạy phần BẢNG trước, phần còn lại sau.
--
-- Extension đang bật: plpgsql, pg_stat_statements, uuid-ossp, pgcrypto, supabase_vault, pg_cron
--
-- Quyền (GRANT):
--   - anon (chưa đăng nhập): không có quyền trên bảng nào.
--   - authenticated: có quyền trên cả 37 bảng; RLS bên dưới lọc từng dòng.
--   - Hàm: authenticated / service_role gọi được, trừ chuyen_khach_va_khoa
--     (chỉ service_role — Edge Function quan-ly-tai-khoa gọi).
--   - anon còn quyền execute 15 hàm trigger; hàm trigger không gọi thẳng qua API được nên vô hại.
--
-- Ghi chú khi đọc:
--   - Còn trong database nhưng app không dùng nữa: cuoc_goi (Callio không lưu DB),
--     ben_b_settings (đã gỡ hợp đồng / Bên B), ads_bao_cao, contracts (theo đơn cũ).
--   - Hàm notify_customer_assigned, notify_new_order có nhưng không gắn trigger nào.
--   - profiles có 2 trigger chặn tự đổi quyền (trg_bao_ve_quyen_profile, trg_chan_tu_nang_quyen).
--   - SRS.3 (Marketing): migration 57 thêm vai trò marketing, cột customers.phan_loai / nguon_mkt /
--     ly_do_bo / ghi_chu_bo, customer_logs.sale_cu / sale_moi / vai_tro, trigger trg_kiem_tra_khach_srs3,
--     9 policy *_mkt / customers_chan_mkt. Migration 59 thêm bao_cao_marketing, sửa danh_gia_nv_moi, team_khach.
--   - Migration 58 (16/12): kiem_tra_khach_srs3 bắt nhập lý do + ghi chú khi chuyển sang KH bỏ.
--   - Migration 60 (16/12): kiem_tra_khach_srs3 khoá Phân loại sau khi tạo (cả Quản trị), Nguồn data MKT chỉ
--     tài khoản Marketing đổi được, bỏ bắt buộc Dịch vụ quan tâm.
-- ============================================================================


-- ===== 1. SEQUENCE (đánh số mã khách KH-, mã đơn DH-, số hợp đồng HD-) =====
create sequence if not exists public.contract_code_seq start 1 increment 1;
create sequence if not exists public.customer_code_seq start 1 increment 1;
create sequence if not exists public.order_code_seq start 1 increment 1;


-- ===== 2. BẢNG (37 bảng, schema public) =====
create table if not exists public.ads_bao_cao (
  id uuid default gen_random_uuid() not null,
  contract_id uuid not null,
  customer_id uuid not null,
  ngay_bao_cao date default CURRENT_DATE not null,
  ghi_chu text,
  created_by uuid,
  created_at timestamp with time zone default now(),
  constraint ads_bao_cao_pkey PRIMARY KEY (id),
  constraint ads_bao_cao_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE,
  constraint ads_bao_cao_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id),
  constraint ads_bao_cao_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);
alter table public.ads_bao_cao enable row level security;

create table if not exists public.bao_gia (
  id uuid default gen_random_uuid() not null,
  customer_id uuid not null,
  loai text not null,
  ten text,
  du_lieu jsonb not null,
  tong_kg numeric,
  tong_m3 numeric,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  constraint bao_gia_pkey PRIMARY KEY (id),
  constraint bao_gia_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id),
  constraint bao_gia_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint bao_gia_loai_check CHECK ((loai = ANY (ARRAY['order'::text, 'mua_ban'::text, 'van_chuyen'::text, 'uy_thac'::text])))
);
alter table public.bao_gia enable row level security;

create table if not exists public.ben_b_settings (
  loai text not null,
  du_lieu jsonb default '{}'::jsonb not null,
  updated_at timestamp with time zone default now(),
  constraint ben_b_settings_pkey PRIMARY KEY (loai)
);
alter table public.ben_b_settings enable row level security;

create table if not exists public.checklist_done (
  task_id uuid not null,
  user_id uuid not null,
  ngay date default CURRENT_DATE not null,
  done_at timestamp with time zone default now(),
  constraint checklist_done_pkey PRIMARY KEY (task_id, user_id, ngay),
  constraint checklist_done_task_id_fkey FOREIGN KEY (task_id) REFERENCES checklist_tasks(id) ON DELETE CASCADE,
  constraint checklist_done_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
alter table public.checklist_done enable row level security;

create table if not exists public.checklist_tasks (
  id uuid default gen_random_uuid() not null,
  tieu_de text not null,
  mo_ta text,
  loai text default 'ca_nhan'::text not null,
  user_id uuid,
  ngay date,
  thu_tu integer default 0,
  active boolean default true,
  created_by uuid,
  created_at timestamp with time zone default now(),
  constraint checklist_tasks_pkey PRIMARY KEY (id),
  constraint checklist_tasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id),
  constraint checklist_tasks_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
  constraint checklist_tasks_loai_check CHECK ((loai = ANY (ARRAY['co_dinh'::text, 'ca_nhan'::text])))
);
alter table public.checklist_tasks enable row level security;

create table if not exists public.contracts (
  id uuid default gen_random_uuid() not null,
  so_hop_dong text,
  customer_id uuid,
  order_id uuid,
  gia_tri numeric default 0,
  ngay_ky date,
  thoi_han_thang integer,
  trang_thai text default 'hieu_luc'::text,
  file_url text,
  created_at timestamp with time zone default now(),
  ngay_het_han date,
  ghi_chu text,
  noi_dung_hd text,
  so_luong_gian_hang integer default 1,
  so_san_pham integer,
  ten_goi text,
  loai_dich_vu text,
  ngay_bat_dau date,
  constraint contracts_so_hop_dong_key UNIQUE (so_hop_dong),
  constraint contracts_pkey PRIMARY KEY (id),
  constraint contracts_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint contracts_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id),
  constraint contracts_trang_thai_check CHECK ((trang_thai = ANY (ARRAY['hieu_luc'::text, 'het_han'::text, 'da_huy'::text])))
);
alter table public.contracts enable row level security;

create table if not exists public.cuoc_goi (
  id uuid default gen_random_uuid() not null,
  customer_id uuid,
  sale_id uuid,
  so_dien_thoai text,
  huong text default 'di'::text not null,
  trang_thai text default 'nghe_may'::text not null,
  bat_dau timestamp with time zone default now() not null,
  thoi_luong_giay integer default 0 not null,
  link_ghi_am text,
  ghi_chu text,
  nguon text,
  ma_ngoai text,
  created_at timestamp with time zone default now(),
  constraint cuoc_goi_ma_ngoai_key UNIQUE (ma_ngoai),
  constraint cuoc_goi_pkey PRIMARY KEY (id),
  constraint cuoc_goi_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint cuoc_goi_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES profiles(id),
  constraint cuoc_goi_huong_check CHECK ((huong = ANY (ARRAY['di'::text, 'den'::text]))),
  constraint cuoc_goi_trang_thai_check CHECK ((trang_thai = ANY (ARRAY['nghe_may'::text, 'khong_nghe'::text, 'ban'::text, 'tu_choi'::text])))
);
alter table public.cuoc_goi enable row level security;

create table if not exists public.customer_interactions (
  id uuid default gen_random_uuid() not null,
  customer_id uuid not null,
  sale_id uuid,
  loai text default 'khac'::text,
  noi_dung text not null,
  ngay_thuc_hien timestamp with time zone default now(),
  created_at timestamp with time zone default now(),
  constraint customer_interactions_pkey PRIMARY KEY (id),
  constraint customer_interactions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint customer_interactions_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES profiles(id),
  constraint customer_interactions_loai_check CHECK ((loai = ANY (ARRAY['goi_dien'::text, 'nhan_tin'::text, 'gap_mat'::text, 'khac'::text])))
);
alter table public.customer_interactions enable row level security;

create table if not exists public.customer_issues (
  id uuid default gen_random_uuid() not null,
  customer_id uuid not null,
  van_de text not null,
  giai_phap text,
  trang_thai text default 'dang_xu_ly'::text not null,
  created_by uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  constraint customer_issues_pkey PRIMARY KEY (id),
  constraint customer_issues_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id),
  constraint customer_issues_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint customer_issues_trang_thai_check CHECK ((trang_thai = ANY (ARRAY['dang_xu_ly'::text, 'da_giai_quyet'::text])))
);
alter table public.customer_issues enable row level security;

create table if not exists public.customer_logs (
  id uuid default gen_random_uuid() not null,
  customer_id uuid not null,
  user_id uuid,
  hanh_dong text not null,
  chi_tiet text,
  created_at timestamp with time zone default now(),
  sale_cu uuid,
  sale_moi uuid,
  vai_tro text,
  constraint customer_logs_pkey PRIMARY KEY (id),
  constraint customer_logs_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint customer_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id)
);
alter table public.customer_logs enable row level security;

create table if not exists public.customer_statuses (
  ma text not null,
  ten text not null,
  mau text default 'slate'::text not null,
  thu_tu integer default 0 not null,
  active boolean default true not null,
  la_chot boolean default false not null,
  tao_don boolean default false not null,
  chung_sau_ngay integer,
  created_at timestamp with time zone default now(),
  la_hoan_huy boolean default false not null,
  constraint customer_statuses_pkey PRIMARY KEY (ma)
);
alter table public.customer_statuses enable row level security;

create table if not exists public.customers (
  id uuid default gen_random_uuid() not null,
  ma_khach text,
  ten_khach text not null,
  ten_shop text,
  sdt text,
  nen_tang text[] default '{}'::text[],
  nganh_hang text,
  loai_khach text default 'moi'::text not null,
  nguon_khach text,
  dich_vu text[] default '{}'::text[],
  trang_thai_cham_soc text default 'chua_lien_he'::text not null,
  sale_id uuid,
  ngay_lien_he_gan_nhat date,
  ngay_cham_soc_tiep_theo date,
  ghi_chu text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  link_fb text,
  link_shop text,
  created_by uuid,
  nguoi_chia uuid,
  van_de text,
  giai_phap text,
  goi_tu_van text,
  dia_chi text,
  mst text,
  nguoi_dai_dien text,
  chuc_vu text,
  email text,
  ten_viet_tat text,
  ten_tieu_de_bena text,
  so_tai_khoan text,
  khu_vuc text,
  kenh_nguon text,
  phan_loai text default 'tu_tim'::text not null,
  nguon_mkt text,
  ly_do_bo text,
  ghi_chu_bo text,
  constraint customers_ma_khach_key UNIQUE (ma_khach),
  constraint customers_pkey PRIMARY KEY (id),
  constraint customers_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id),
  constraint customers_nguoi_chia_fkey FOREIGN KEY (nguoi_chia) REFERENCES profiles(id),
  constraint customers_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES profiles(id),
  constraint customers_trang_thai_fk FOREIGN KEY (trang_thai_cham_soc) REFERENCES customer_statuses(ma),
  constraint customers_dich_vu_check CHECK (((dich_vu IS NULL) OR ((dich_vu <@ ARRAY['ky_gui'::text, 'order'::text]) AND (cardinality(dich_vu) <= 1)))),
  constraint customers_kenh_nguon_check CHECK (((kenh_nguon IS NULL) OR (kenh_nguon = ANY (ARRAY['facebook'::text, 'shopee'::text, 'tiktok'::text, 'website'::text])))),
  constraint customers_loai_khach_check CHECK ((loai_khach = ANY (ARRAY['moi'::text, 'cu'::text]))),
  constraint customers_ly_do_bo_check CHECK (((ly_do_bo IS NULL) OR (ly_do_bo = ANY (ARRAY['khong_tiem_nang'::text, 'ly_do_khac'::text])))),
  constraint customers_nguon_mkt_check CHECK (((nguon_mkt IS NULL) OR (nguon_mkt = ANY (ARRAY['facebook'::text, 'zalo'::text, 'hotline'::text, 'event'::text])))),
  constraint customers_nguon_theo_loai_check CHECK ((((phan_loai = 'marketing'::text) AND (kenh_nguon IS NULL)) OR ((phan_loai = 'tu_tim'::text) AND (nguon_mkt IS NULL)))),
  constraint customers_phan_loai_check CHECK ((phan_loai = ANY (ARRAY['marketing'::text, 'tu_tim'::text])))
);
alter table public.customers enable row level security;

create table if not exists public.danh_muc (
  loai text not null,
  value text not null,
  label text not null,
  active boolean default true not null,
  thu_tu integer default 0 not null,
  constraint danh_muc_pkey PRIMARY KEY (loai, value)
);
alter table public.danh_muc enable row level security;

create table if not exists public.dao_tao_bai (
  id uuid default gen_random_uuid() not null,
  ngay integer not null,
  thu_tu integer default 1 not null,
  tieu_de text not null,
  loai text default 'doc'::text not null,
  phut integer default 20 not null,
  noi_dung text,
  link text,
  created_at timestamp with time zone default now(),
  constraint dao_tao_bai_pkey PRIMARY KEY (id),
  constraint dao_tao_bai_loai_check CHECK ((loai = ANY (ARRAY['doc'::text, 'video'::text, 'thuc_hanh'::text]))),
  constraint dao_tao_bai_ngay_check CHECK (((ngay >= 1) AND (ngay <= 7)))
);
alter table public.dao_tao_bai enable row level security;

create table if not exists public.dao_tao_file (
  id uuid default gen_random_uuid() not null,
  bai_id uuid not null,
  ten_file text not null,
  duong_dan text not null,
  loai text,
  kich_thuoc bigint,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now(),
  constraint dao_tao_file_pkey PRIMARY KEY (id),
  constraint dao_tao_file_bai_id_fkey FOREIGN KEY (bai_id) REFERENCES dao_tao_bai(id) ON DELETE CASCADE,
  constraint dao_tao_file_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id)
);
alter table public.dao_tao_file enable row level security;

create table if not exists public.dao_tao_ngay (
  ngay integer not null,
  ten text not null,
  constraint dao_tao_ngay_pkey PRIMARY KEY (ngay)
);
alter table public.dao_tao_ngay enable row level security;

create table if not exists public.dao_tao_tien_do (
  user_id uuid not null,
  bai_id uuid not null,
  xong_luc timestamp with time zone default now(),
  constraint dao_tao_tien_do_pkey PRIMARY KEY (user_id, bai_id),
  constraint dao_tao_tien_do_bai_id_fkey FOREIGN KEY (bai_id) REFERENCES dao_tao_bai(id) ON DELETE CASCADE,
  constraint dao_tao_tien_do_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
alter table public.dao_tao_tien_do enable row level security;

create table if not exists public.document_categories (
  value text not null,
  label text not null,
  thu_tu integer default 0 not null,
  created_at timestamp with time zone default now(),
  constraint document_categories_pkey PRIMARY KEY (value)
);
alter table public.document_categories enable row level security;

create table if not exists public.document_files (
  id uuid default gen_random_uuid() not null,
  document_id uuid not null,
  ten_file text not null,
  duong_dan text not null,
  loai text,
  kich_thuoc bigint,
  created_by uuid,
  created_at timestamp with time zone default now(),
  constraint document_files_pkey PRIMARY KEY (id),
  constraint document_files_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id),
  constraint document_files_document_id_fkey FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);
alter table public.document_files enable row level security;

create table if not exists public.documents (
  id uuid default gen_random_uuid() not null,
  tieu_de text not null,
  danh_muc text default 'tai_lieu_cong_viec'::text not null,
  mo_ta text,
  noi_dung text,
  link_ngoai text,
  ghim boolean default false,
  created_by uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  phong_ban text[],
  constraint documents_pkey PRIMARY KEY (id),
  constraint documents_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id)
);
alter table public.documents enable row level security;

create table if not exists public.leader_phong_ban (
  leader_id uuid not null,
  phong_ban text not null,
  created_at timestamp with time zone default now() not null,
  constraint leader_phong_ban_pkey PRIMARY KEY (leader_id, phong_ban),
  constraint leader_phong_ban_leader_id_fkey FOREIGN KEY (leader_id) REFERENCES profiles(id) ON DELETE CASCADE
);
alter table public.leader_phong_ban enable row level security;

create table if not exists public.muc_tieu_ngay (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  customer_id uuid not null,
  ngay date not null,
  created_at timestamp with time zone default now(),
  constraint muc_tieu_ngay_user_id_customer_id_ngay_key UNIQUE (user_id, customer_id, ngay),
  constraint muc_tieu_ngay_pkey PRIMARY KEY (id),
  constraint muc_tieu_ngay_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint muc_tieu_ngay_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
alter table public.muc_tieu_ngay enable row level security;

create table if not exists public.muc_tieu_nhan_su (
  id uuid default gen_random_uuid() not null,
  thang text not null,
  sale_key text not null,
  du_lieu jsonb default '{}'::jsonb not null,
  updated_at timestamp with time zone default now() not null,
  constraint muc_tieu_nhan_su_thang_sale_key_key UNIQUE (thang, sale_key),
  constraint muc_tieu_nhan_su_pkey PRIMARY KEY (id)
);
alter table public.muc_tieu_nhan_su enable row level security;

create table if not exists public.muc_tieu_so (
  user_id uuid not null,
  ngay date not null,
  loai text not null,
  muc_tieu integer default 0 not null,
  constraint muc_tieu_so_pkey PRIMARY KEY (user_id, ngay, loai),
  constraint muc_tieu_so_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
alter table public.muc_tieu_so enable row level security;

create table if not exists public.nhom_dinh_gia (
  id uuid default gen_random_uuid() not null,
  ten text not null,
  ghi_chu text,
  du_lieu jsonb default '[]'::jsonb not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint nhom_dinh_gia_pkey PRIMARY KEY (id)
);
alter table public.nhom_dinh_gia enable row level security;

create table if not exists public.notification_dismissed (
  notification_id uuid not null,
  user_id uuid not null,
  constraint notification_dismissed_pkey PRIMARY KEY (notification_id, user_id),
  constraint notification_dismissed_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
  constraint notification_dismissed_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
alter table public.notification_dismissed enable row level security;

create table if not exists public.notification_reads (
  notification_id uuid not null,
  user_id uuid not null,
  read_at timestamp with time zone default now(),
  constraint notification_reads_pkey PRIMARY KEY (notification_id, user_id),
  constraint notification_reads_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
  constraint notification_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
alter table public.notification_reads enable row level security;

create table if not exists public.notifications (
  id uuid default gen_random_uuid() not null,
  loai text default 'chung'::text not null,
  tieu_de text not null,
  noi_dung text,
  target_user_id uuid,
  created_by uuid,
  created_at timestamp with time zone default now(),
  phong_ban text[],
  constraint notifications_pkey PRIMARY KEY (id),
  constraint notifications_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id),
  constraint notifications_target_user_id_fkey FOREIGN KEY (target_user_id) REFERENCES profiles(id),
  constraint notifications_loai_check CHECK ((loai = ANY (ARRAY['chung'::text, 'tai_lieu'::text, 'chia_khach'::text, 'don_hang'::text, 'sinh_nhat'::text])))
);
alter table public.notifications enable row level security;

create table if not exists public.order_items (
  id uuid default gen_random_uuid() not null,
  order_id uuid not null,
  service_id uuid,
  ten_dich_vu text not null,
  gia numeric default 0 not null,
  created_at timestamp with time zone default now(),
  package_id uuid,
  ten_goi text,
  so_thang integer,
  constraint order_items_pkey PRIMARY KEY (id),
  constraint order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  constraint order_items_package_id_fkey FOREIGN KEY (package_id) REFERENCES service_packages(id),
  constraint order_items_service_id_fkey FOREIGN KEY (service_id) REFERENCES services(id)
);
alter table public.order_items enable row level security;

create table if not exists public.orders (
  id uuid default gen_random_uuid() not null,
  ma_don text,
  customer_id uuid,
  sale_id uuid,
  gia_tri numeric default 0,
  trang_thai text default 'moi'::text,
  ngay_len_don date default CURRENT_DATE,
  ghi_chu text,
  created_at timestamp with time zone default now(),
  ngay_chot date default CURRENT_DATE,
  so_thang integer,
  loai_don text default 'moi'::text not null,
  tai_ky_hop_dong_id uuid,
  constraint orders_ma_don_key UNIQUE (ma_don),
  constraint orders_pkey PRIMARY KEY (id),
  constraint orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  constraint orders_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES profiles(id),
  constraint orders_tai_ky_hop_dong_id_fkey FOREIGN KEY (tai_ky_hop_dong_id) REFERENCES contracts(id),
  constraint orders_loai_don_check CHECK ((loai_don = ANY (ARRAY['moi'::text, 'tai_ky'::text]))),
  constraint orders_trang_thai_check CHECK ((trang_thai = ANY (ARRAY['moi'::text, 'dang_xu_ly'::text, 'hoan_thanh'::text, 'huy'::text])))
);
alter table public.orders enable row level security;

create table if not exists public.phong_ban (
  id uuid default gen_random_uuid() not null,
  ten text not null,
  created_at timestamp with time zone default now(),
  constraint phong_ban_ten_key UNIQUE (ten),
  constraint phong_ban_pkey PRIMARY KEY (id)
);
alter table public.phong_ban enable row level security;

create table if not exists public.profiles (
  id uuid not null,
  full_name text,
  ma_sale text,
  role text default 'sale'::text not null,
  created_at timestamp with time zone default now(),
  active boolean default true not null,
  email text,
  sdt text,
  sdt_lam_viec text,
  ngay_sinh date,
  ngay_vao_cty date,
  link_fb text,
  phong_ban text,
  constraint profiles_pkey PRIMARY KEY (id),
  constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE,
  constraint profiles_role_check CHECK ((role = ANY (ARRAY['sale'::text, 'leader'::text, 'admin'::text, 'marketing'::text])))
);
alter table public.profiles enable row level security;

create table if not exists public.san_luong_nv_moi (
  user_id uuid not null,
  ky smallint not null,
  kg numeric(12,2),
  m3 numeric(12,2),
  nguoi_sua uuid,
  updated_at timestamp with time zone default now() not null,
  constraint san_luong_nv_moi_pkey PRIMARY KEY (user_id, ky),
  constraint san_luong_nv_moi_nguoi_sua_fkey FOREIGN KEY (nguoi_sua) REFERENCES profiles(id),
  constraint san_luong_nv_moi_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
  constraint san_luong_nv_moi_kg_check CHECK ((kg >= (0)::numeric)),
  constraint san_luong_nv_moi_ky_check CHECK (((ky >= 1) AND (ky <= 3))),
  constraint san_luong_nv_moi_m3_check CHECK ((m3 >= (0)::numeric))
);
alter table public.san_luong_nv_moi enable row level security;

create table if not exists public.service_packages (
  id uuid default gen_random_uuid() not null,
  service_id uuid,
  ten_goi text not null,
  mo_ta text,
  gia numeric default 0 not null,
  so_thang integer,
  thu_tu integer default 0,
  active boolean default true,
  created_at timestamp with time zone default now(),
  so_san_pham integer,
  noi_dung_hd text,
  constraint service_packages_pkey PRIMARY KEY (id),
  constraint service_packages_service_id_fkey FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
);
alter table public.service_packages enable row level security;

create table if not exists public.services (
  id uuid default gen_random_uuid() not null,
  ten_dich_vu text not null,
  mo_ta text,
  gia_mac_dinh numeric default 0,
  active boolean default true,
  created_at timestamp with time zone default now(),
  constraint services_pkey PRIMARY KEY (id)
);
alter table public.services enable row level security;

create table if not exists public.shopee_fees (
  id uuid default gen_random_uuid() not null,
  nganh_1 text not null,
  nganh_2 text not null,
  phi_phan_tram numeric not null,
  phi_nguoi_ban_moi numeric,
  phi_min numeric,
  phi_max numeric,
  ap_dung_tu text,
  ghi_chu text,
  active boolean default true,
  created_at timestamp with time zone default now(),
  constraint shopee_fees_pkey PRIMARY KEY (id)
);
alter table public.shopee_fees enable row level security;

create table if not exists public.shopee_settings (
  id smallint default 1 not null,
  phi_xu_ly numeric default 6 not null,
  phi_ha_tang numeric default 3000 not null,
  voucher_xtra_pct numeric default 5.5 not null,
  voucher_xtra_cap numeric default 50000 not null,
  freeship_xtra_pct numeric default 6 not null,
  dong_tai_tro_pct numeric default 40 not null,
  dong_tai_tro_cap numeric default 50000 not null,
  piship_phi numeric default 2700 not null,
  thue_pct numeric default 1.5 not null,
  ghi_chu text,
  cap_nhat_luc timestamp with time zone default now(),
  constraint shopee_settings_pkey PRIMARY KEY (id),
  constraint chi_mot_dong CHECK ((id = 1))
);
alter table public.shopee_settings enable row level security;


-- ===== 3. CHỈ MỤC (ngoài khoá chính / unique đã có ở phần bảng) =====
CREATE INDEX IF NOT EXISTS idx_ads_bao_cao_hd ON public.ads_bao_cao USING btree (contract_id, ngay_bao_cao DESC);
CREATE INDEX IF NOT EXISTS bao_gia_customer_idx ON public.bao_gia USING btree (customer_id);
CREATE INDEX IF NOT EXISTS idx_done_user_ngay ON public.checklist_done USING btree (user_id, ngay);
CREATE INDEX IF NOT EXISTS idx_tasks_loai ON public.checklist_tasks USING btree (loai, active);
CREATE INDEX IF NOT EXISTS idx_tasks_user_ngay ON public.checklist_tasks USING btree (user_id, ngay);
CREATE INDEX IF NOT EXISTS idx_cuoc_goi_khach ON public.cuoc_goi USING btree (customer_id, bat_dau DESC);
CREATE INDEX IF NOT EXISTS idx_cuoc_goi_sale ON public.cuoc_goi USING btree (sale_id, bat_dau DESC);
CREATE INDEX IF NOT EXISTS idx_interactions_customer ON public.customer_interactions USING btree (customer_id);
CREATE INDEX IF NOT EXISTS idx_interactions_tao ON public.customer_interactions USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_issues_customer ON public.customer_issues USING btree (customer_id);
CREATE INDEX IF NOT EXISTS customer_logs_user_hanh_dong_idx ON public.customer_logs USING btree (user_id, hanh_dong, created_at);
CREATE INDEX IF NOT EXISTS idx_logs_customer ON public.customer_logs USING btree (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_hanh_dong_tao ON public.customer_logs USING btree (hanh_dong, created_at);
CREATE INDEX IF NOT EXISTS idx_logs_tao ON public.customer_logs USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_customers_loai ON public.customers USING btree (loai_khach);
CREATE INDEX IF NOT EXISTS idx_customers_phan_loai_tao ON public.customers USING btree (phan_loai, created_at);
CREATE INDEX IF NOT EXISTS idx_customers_sale ON public.customers USING btree (sale_id);
CREATE INDEX IF NOT EXISTS idx_customers_sdt_chuan ON public.customers USING btree (chuan_hoa_sdt(sdt));
CREATE INDEX IF NOT EXISTS idx_customers_tao ON public.customers USING btree (created_at DESC, id);
CREATE INDEX IF NOT EXISTS idx_customers_updated_at ON public.customers USING btree (updated_at);
CREATE INDEX IF NOT EXISTS idx_customers_trangthai ON public.customers USING btree (trang_thai_cham_soc);
CREATE INDEX IF NOT EXISTS idx_dao_tao_file_bai ON public.dao_tao_file USING btree (bai_id);
CREATE INDEX IF NOT EXISTS idx_document_files_doc ON public.document_files USING btree (document_id);
CREATE INDEX IF NOT EXISTS idx_documents_danh_muc ON public.documents USING btree (danh_muc);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_orders_ngay_chot ON public.orders USING btree (ngay_chot);
CREATE INDEX IF NOT EXISTS idx_orders_sale ON public.orders USING btree (sale_id);
CREATE INDEX IF NOT EXISTS idx_packages_service ON public.service_packages USING btree (service_id);
CREATE INDEX IF NOT EXISTS idx_fees_nganh ON public.shopee_fees USING btree (nganh_1);
CREATE UNIQUE INDEX IF NOT EXISTS uq_fees_nganh ON public.shopee_fees USING btree (nganh_1, nganh_2);


-- ===== 4. HÀM (50 hàm, schema public) =====
CREATE OR REPLACE FUNCTION public.bao_cao_marketing(p_tu date, p_den date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tz constant text := 'Asia/Ho_Chi_Minh';
  v_bd timestamptz := case when p_tu is null then '-infinity'::timestamptz else (p_tu::timestamp at time zone v_tz) end;
  v_het timestamptz := case when p_den is null then 'infinity'::timestamptz else ((p_den + 1)::timestamp at time zone v_tz) end;
  v_cuoi timestamptz := least(now(), v_het);
  v_tat_ca boolean := is_admin() or la_marketing();
  v_xem uuid[];
  v_chua text[];
begin
  if not (v_tat_ca or la_leader()) then
    raise exception 'KHONG_DUOC_XEM: Chỉ Quản trị, Marketing và Leader được xem Báo cáo Marketing';
  end if;
  if p_tu is not null and p_den is not null and p_den < p_tu then
    raise exception 'KHOANG_NGAY: Ngày kết thúc phải sau ngày bắt đầu';
  end if;
  v_xem := case when v_tat_ca then null else ds_nhan_su_xem_duoc() end;
  v_chua := array(select s.ma from customer_statuses s where lower(s.ten) ~ '^(chưa liên hệ|chua lien he)');

  return jsonb_build_object(
    'cuoi_ky', v_cuoi,
    'nhom', coalesce((
      with kh as (
        select c.id, c.sale_id, c.nguon_mkt, c.khu_vuc, c.created_at, c.trang_thai_cham_soc as tt_hien
        from customers c
        where c.phan_loai = 'marketing'
          and c.created_at >= v_bd and c.created_at < v_het
          and (v_tat_ca or c.sale_id = any(v_xem))
      ), lg as (
        select l.customer_id, l.created_at, l.id,
               split_part(l.chi_tiet, ' → ', 1) as cu, split_part(l.chi_tiet, ' → ', 2) as moi
        from customer_logs l
        where l.hanh_dong = 'Đổi trạng thái' and l.customer_id in (select id from kh)
      ), mot as (
        select kh.sale_id, kh.nguon_mkt, kh.khu_vuc,
          coalesce(
            (select lg.moi from lg where lg.customer_id = kh.id and lg.created_at <= v_cuoi
              order by lg.created_at desc, lg.id desc limit 1),
            (select lg.cu from lg where lg.customer_id = kh.id and lg.created_at > v_cuoi
              order by lg.created_at, lg.id limit 1),
            kh.tt_hien) as tt_cuoi,
          (select case when d.created_at <= v_cuoi and d.created_at >= kh.created_at
                       then extract(epoch from d.created_at - kh.created_at) end
             from lg d
             where d.customer_id = kh.id and d.cu = any(v_chua) and not (d.moi = any(v_chua))
             order by d.created_at, d.id limit 1) as giay
        from kh
      )
      select jsonb_agg(jsonb_build_array(g.sale_id, g.nguon_mkt, g.khu_vuc, g.tt_cuoi, g.so, g.tong_giay, g.so_giay))
      from (
        select sale_id, nguon_mkt, khu_vuc, tt_cuoi, count(*) as so,
               coalesce(sum(giay), 0) as tong_giay, count(giay) as so_giay
        from mot group by 1, 2, 3, 4
      ) g
    ), '[]'::jsonb),
    'thu_hoi', coalesce((
      select jsonb_agg(jsonb_build_array(t.sale_cu, t.so))
      from (
        select l.sale_cu, count(*) as so
        from customer_logs l
        join customers c on c.id = l.customer_id and c.phan_loai = 'marketing'
        where l.hanh_dong = 'Chuyển sale phụ trách' and l.vai_tro = 'marketing'
          and l.sale_cu is not null and l.sale_moi is distinct from l.sale_cu
          and l.created_at >= v_bd and l.created_at <= v_cuoi
          and (v_tat_ca or l.sale_cu = any(v_xem))
        group by l.sale_cu
      ) t
    ), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.bao_ve_quyen_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') or is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.phong_ban is distinct from old.phong_ban
     or new.active is distinct from old.active
     or new.email is distinct from old.email then
    raise exception 'KHONG_DU_QUYEN: Chỉ quản trị viên mới được đổi vai trò, phòng ban, email hoặc khoá / mở tài khoản.';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.chan_trung_sdt()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  ten_trung text;
  ma_trung text;
begin
  if chuan_hoa_sdt(new.sdt) is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and chuan_hoa_sdt(new.sdt) = chuan_hoa_sdt(old.sdt) then
    return new;
  end if;

  select c.ten_khach, c.ma_khach into ten_trung, ma_trung
  from customers c
  join customer_statuses s on s.ma = c.trang_thai_cham_soc and s.la_chot
  where c.id <> new.id
    and chuan_hoa_sdt(c.sdt) = chuan_hoa_sdt(new.sdt)
  limit 1;

  if ten_trung is not null then
    raise exception 'SDT_TRUNG: Số điện thoại này thuộc về khách đã chốt "%" (%)', ten_trung, ma_trung;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.chan_tu_nang_quyen()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is not null and not is_admin() then
    if new.role is distinct from old.role
       or new.phong_ban is distinct from old.phong_ban
       or new.active is distinct from old.active then
      raise exception 'Chỉ quản trị mới được đổi vai trò, phòng ban hoặc trạng thái nhân sự';
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.chan_ve_chua_lien_he()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.trang_thai_cham_soc is distinct from old.trang_thai_cham_soc
     and la_tt_chua_lien_he(new.trang_thai_cham_soc)
     and not la_tt_chua_lien_he(old.trang_thai_cham_soc)
     and exists (
       select 1 from customer_logs l
       where l.customer_id = new.id and l.hanh_dong = 'Đổi trạng thái'
         and la_tt_chua_lien_he(split_part(l.chi_tiet, ' → ', 1))
         and not la_tt_chua_lien_he(split_part(l.chi_tiet, ' → ', 2))
     ) then
    raise exception 'KHONG_VE_CHUA_LIEN_HE: Khách đã được chuyển khỏi "Chưa liên hệ" nên không chọn lại trạng thái này được';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.chan_xoa_khach_co_hop_dong()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  la_admin boolean;
  so_don int;
begin
  select exists(select 1 from profiles where id = auth.uid() and role = 'admin') into la_admin;
  if la_admin then
    return old;
  end if;

  select count(*) into so_don from orders where customer_id = old.id;
  if so_don > 0 then
    raise exception 'KHACH_CO_DON: Khách hàng đã có đơn dịch vụ, chỉ quản trị viên mới xoá được.';
  end if;
  return old;
end;
$function$;

CREATE OR REPLACE FUNCTION public.chuan_hoa_sdt(s text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select nullif(
    case
      when regexp_replace(coalesce(s, ''), '\D', '', 'g') ~ '^84[0-9]{9,10}$'
        then '0' || substr(regexp_replace(coalesce(s, ''), '\D', '', 'g'), 3)
      else regexp_replace(coalesce(s, ''), '\D', '', 'g')
    end, '');
$function$;

CREATE OR REPLACE FUNCTION public.chuyen_khach_va_khoa(p_nguoi uuid, p_nhan uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_so integer;
begin
  if p_nguoi is null or p_nhan is null or p_nguoi = p_nhan then
    raise exception 'NGUOI_NHAN: Cần chọn một người nhận khác với người bị xoá';
  end if;
  if not exists (select 1 from profiles where id = p_nhan and coalesce(active, true)) then
    raise exception 'NGUOI_NHAN: Người nhận khách không tồn tại hoặc đã bị khoá';
  end if;
  update customers set sale_id = p_nhan where sale_id = p_nguoi;
  get diagnostics v_so = row_count;
  update profiles set active = false where id = p_nguoi;
  return v_so;
end;
$function$;

CREATE OR REPLACE FUNCTION public.danh_gia_nv_moi(p_user uuid, p_tu timestamp with time zone, p_den timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tu text := to_char(p_tu at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD');
  v_den text := to_char(p_den at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD');
begin
  if not coalesce(xem_duoc_nhan_su(p_user), false) then
    raise exception 'KHONG_DUOC_XEM: Bạn không có quyền xem đánh giá của nhân viên này';
  end if;
  if p_tu is null or p_den is null or p_den <= p_tu or p_den - p_tu > interval '100 days' then
    raise exception 'KHOANG_NGAY: Khoảng ngày đánh giá không hợp lệ';
  end if;
  return jsonb_build_object(
    'logs', coalesce((
      select jsonb_agg(jsonb_build_array(l.customer_id, l.user_id, l.chi_tiet, l.created_at, l.id) order by l.created_at, l.id)
      from customer_logs l
      where l.hanh_dong = 'Đổi trạng thái' and l.created_at < p_den
        and not exists (select 1 from customers c where c.id = l.customer_id and c.phan_loai = 'marketing')
        and l.customer_id in (
          select x.customer_id from customer_logs x
          where x.user_id = p_user and x.hanh_dong = 'Đổi trạng thái'
            and x.created_at >= p_tu and x.created_at < p_den)
    ), '[]'::jsonb),
    'muc_tieu', coalesce((
      select jsonb_agg(jsonb_build_array(m.ngay, m.loai, m.so) order by m.ngay, m.loai)
      from (
        select s.ngay::text as ngay, s.loai::text as loai, s.muc_tieu::numeric as so
        from muc_tieu_so s
        where s.user_id = p_user and s.loai = 'kh_nghe_may' and s.ngay::text >= v_tu and s.ngay::text < v_den
        union all
        select n.ngay::text, 'lien_he_lai', count(*)::numeric
        from muc_tieu_ngay n
        where n.user_id = p_user and n.ngay::text >= v_tu and n.ngay::text < v_den
        group by n.ngay
      ) m
    ), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.dong_bo_hop_dong()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  update contracts
  set gia_tri = new.gia_tri,
      ngay_ky = new.ngay_chot,
      thoi_han_thang = new.so_thang,
      ngay_het_han = case
        when new.ngay_chot is not null and new.so_thang is not null
        then (new.ngay_chot + (new.so_thang || ' months')::interval)::date
        else ngay_het_han end,
      trang_thai = case when new.trang_thai = 'huy' then 'da_huy' else trang_thai end
  where order_id = new.id;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ds_don_cua_toi()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select o.id from orders o where o.sale_id = auth.uid()
$function$;

CREATE OR REPLACE FUNCTION public.ds_don_xem_duoc()
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_xem uuid[];
begin
  if is_admin() then
    return query select o.id from orders o;
  elsif la_marketing() then
    return query select o.id from orders o
      where o.sale_id = auth.uid()
         or o.customer_id in (select c.id from customers c where c.phan_loai = 'marketing');
  else
    v_xem := ds_nhan_su_xem_duoc() || auth.uid();
    return query select o.id from orders o where o.sale_id = any(v_xem);
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.ds_khach_phu_trach()
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_xem uuid[];
begin
  if is_admin() then
    return query select c.id from customers c;
  elsif la_marketing() then
    return query select c.id from customers c where c.phan_loai = 'marketing';
  else
    v_xem := ds_nhan_su_xem_duoc() || auth.uid();
    return query select c.id from customers c where c.sale_id = any(v_xem);
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.ds_khach_xem_duoc()
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_xem uuid[];
begin
  if is_admin() then
    return query select c.id from customers c;
  elsif la_marketing() then
    return query select c.id from customers c where c.phan_loai = 'marketing';
  else
    v_xem := ds_nhan_su_xem_duoc() || auth.uid();
    return query
      select c.id from customers c where c.sale_id = any(v_xem)
      union all
      select c.id from customers c where c.sale_id is null
      union all
      -- khách chung: cùng điều kiện với hàm la_khach_chung, viết thẳng để không gọi hàm cho từng khách
      select c.id from customers c join customer_statuses s on s.ma = c.trang_thai_cham_soc
      where s.chung_sau_ngay is not null
        and coalesce(c.ngay_lien_he_gan_nhat, c.created_at::date) <= current_date - s.chung_sau_ngay
        and c.sale_id is not null and c.sale_id <> all(v_xem);
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.ds_nhan_su_xem_duoc()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(array_agg(t.id), '{}')
  from profiles t
  where (select is_admin())
     or t.id = (select auth.uid())
     or ((select la_leader()) and t.phong_ban is not null and (
           t.phong_ban = (select me.phong_ban from profiles me where me.id = auth.uid())
           or t.phong_ban in (select l.phong_ban from leader_phong_ban l where l.leader_id = auth.uid())))
$function$;

CREATE OR REPLACE FUNCTION public.gen_ma_don()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.ma_don is null or new.ma_don = '' then
    new.ma_don := 'DH-' || to_char(coalesce(new.ngay_chot, current_date), 'YYYYMM')
                  || '-' || lpad(nextval('order_code_seq')::text, 3, '0');
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.gen_ma_khach()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.ma_khach is null or new.ma_khach = '' then
    new.ma_khach := 'KH-' || lpad(nextval('customer_code_seq')::text, 6, '0');
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.gen_so_hop_dong()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.so_hop_dong is null or new.so_hop_dong = '' then
    new.so_hop_dong := 'HD-' || to_char(coalesce(new.ngay_ky, current_date), 'YYYYMM')
                       || '-' || lpad(nextval('contract_code_seq')::text, 3, '0');
  end if;
  -- Tự tính ngày hết hạn từ thời hạn tháng
  if new.ngay_het_han is null and new.ngay_ky is not null and new.thoi_han_thang is not null then
    new.ngay_het_han := (new.ngay_ky + (new.thoi_han_thang || ' months')::interval)::date;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ghi_nguoi_sua_san_luong()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.nguoi_sua := auth.uid();
  new.updated_at := now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ghi_nguon_data()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if new.sale_id is not null and new.sale_id <> auth.uid() then
      new.nguoi_chia := auth.uid();
    else
      new.nguoi_chia := null;
    end if;
    return new;
  end if;

  if new.sale_id is distinct from old.sale_id then
    if new.sale_id is not null and new.sale_id <> auth.uid() then
      new.nguoi_chia := auth.uid();
    else
      new.nguoi_chia := null;
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ghi_nhat_ky_khach()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  ten_cu text;
  ten_moi text;
  v_vai_tro text;
begin
  select role into v_vai_tro from profiles where id = auth.uid();

  if tg_op = 'INSERT' then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Tạo khách hàng', new.ten_khach, v_vai_tro);
    return new;
  end if;

  if new.sale_id is distinct from old.sale_id then
    select full_name into ten_cu  from profiles where id = old.sale_id;
    select full_name into ten_moi from profiles where id = new.sale_id;
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, sale_cu, sale_moi, vai_tro)
    values (new.id, auth.uid(), 'Chuyển sale phụ trách',
            coalesce(ten_cu, 'Chưa gán') || ' → ' || coalesce(ten_moi, 'Chưa gán'),
            old.sale_id, new.sale_id, v_vai_tro);
  end if;

  if new.trang_thai_cham_soc is distinct from old.trang_thai_cham_soc then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Đổi trạng thái',
            old.trang_thai_cham_soc || ' → ' || new.trang_thai_cham_soc, v_vai_tro);
  end if;

  if new.phan_loai is distinct from old.phan_loai then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Đổi phân loại',
            case old.phan_loai when 'marketing' then 'Marketing' else 'Tự tìm' end || ' → ' ||
            case new.phan_loai when 'marketing' then 'Marketing' else 'Tự tìm' end, v_vai_tro);
  end if;

  if new.ly_do_bo is distinct from old.ly_do_bo or new.ghi_chu_bo is distinct from old.ghi_chu_bo then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Ghi lý do bỏ',
            coalesce(case new.ly_do_bo when 'khong_tiem_nang' then 'KH không tiềm năng'
                                       when 'ly_do_khac' then 'KH bỏ lý do khác' end, 'Trống')
            || coalesce(': ' || nullif(btrim(new.ghi_chu_bo), ''), ''), v_vai_tro);
  end if;

  if new.sdt is distinct from old.sdt then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Sửa số điện thoại',
            coalesce(old.sdt, 'trống') || ' → ' || coalesce(new.sdt, 'trống'), v_vai_tro);
  end if;

  if new.dich_vu is distinct from old.dich_vu then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Sửa dịch vụ quan tâm',
            coalesce(nullif(array_to_string(array(
              select case x when 'ky_gui' then 'Ký gửi' when 'order' then 'Order' else x end
              from unnest(coalesce(new.dich_vu, '{}')) x), ', '), ''), 'trống'), v_vai_tro);
  end if;

  if new.ten_khach is distinct from old.ten_khach then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Đổi tên khách', old.ten_khach || ' → ' || new.ten_khach, v_vai_tro);
  end if;

  if new.van_de is distinct from old.van_de then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Cập nhật vấn đề', null, v_vai_tro);
  end if;

  if new.giai_phap is distinct from old.giai_phap then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Cập nhật giải pháp', null, v_vai_tro);
  end if;

  if new.goi_tu_van is distinct from old.goi_tu_van then
    insert into customer_logs (customer_id, user_id, hanh_dong, chi_tiet, vai_tro)
    values (new.id, auth.uid(), 'Cập nhật gói tư vấn', null, v_vai_tro);
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  so_nguoi int;
begin
  select count(*) into so_nguoi from public.profiles;
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.email,
    case when so_nguoi = 0 then 'admin' else 'sale' end
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ho_so_trung_sdt(p_sdt text)
 RETURNS TABLE(id uuid, ten_khach text, sale_ten text, phong_ban text, trang_thai text, da_chot boolean, lien_he_gan_nhat date, ngay_tao timestamp with time zone, xem_duoc boolean)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with ds as (
    select c.*, coalesce(s.la_chot, false) as chot, la_marketing() as mkt,
      case when la_marketing() then c.phan_loai = 'marketing'
      else (is_admin() or c.sale_id = auth.uid() or c.sale_id is null
        or la_khach_chung(c.trang_thai_cham_soc, c.ngay_lien_he_gan_nhat, c.created_at)
        or (la_leader() and xem_duoc_nhan_su(c.sale_id))) end as xem
    from customers c
    left join customer_statuses s on s.ma = c.trang_thai_cham_soc
    where chuan_hoa_sdt(c.sdt) is not null and chuan_hoa_sdt(c.sdt) = chuan_hoa_sdt(p_sdt)
  ), d2 as (
    select ds.*, (ds.xem or (ds.chot and not ds.mkt)) as hien from ds
  )
  select d.id,
    case when d.hien then d.ten_khach end,
    case when d.hien then (select p.full_name from profiles p where p.id = d.sale_id) end,
    case when d.hien then (select p.phong_ban from profiles p where p.id = d.sale_id) end,
    case when d.hien then (select st.ten from customer_statuses st where st.ma = d.trang_thai_cham_soc) end,
    d.chot,
    case when d.hien then d.ngay_lien_he_gan_nhat end,
    case when d.hien then d.created_at end,
    d.xem
  from d2 d
  order by d.created_at;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and coalesce(active, true));
$function$;

CREATE OR REPLACE FUNCTION public.kiem_tra_khach_srs3()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_nguoi boolean := auth.uid() is not null;   -- null = máy chủ / service_role (migration, Edge Function)
begin
  if tg_op = 'INSERT' then
    if v_nguoi and la_marketing() and new.phan_loai <> 'marketing' then
      raise exception 'PHAN_LOAI: Tài khoản Marketing chỉ tạo được khách phân loại Marketing';
    end if;
    if v_nguoi and not la_marketing() and new.phan_loai <> 'tu_tim' then
      raise exception 'PHAN_LOAI: Chỉ tài khoản Marketing mới tạo được khách phân loại Marketing';
    end if;
    -- Khách Marketing luôn tạo qua form: bắt buộc nguồn MKT, sale phụ trách (dịch vụ quan tâm không bắt buộc — 16/12/2026)
    -- (khách Tự tìm không bắt ở đây vì file tải lên theo mẫu SRS.1 được để trống nguồn — form vẫn bắt nguồn)
    if new.phan_loai = 'marketing' then
      if new.nguon_mkt is null then raise exception 'THIEU_NGUON: Cần chọn Nguồn data MKT'; end if;
      if new.sale_id is null then raise exception 'THIEU_SALE: Cần chọn Sale phụ trách'; end if;
    end if;
    return new;
  end if;

  -- Sửa: phân loại chốt khi tạo, không ai đổi được (kể cả Quản trị — 16/12/2026, thay Q01)
  if new.phan_loai is distinct from old.phan_loai and v_nguoi then
    raise exception 'PHAN_LOAI: Phân loại khách đã chốt khi tạo, không đổi được';
  end if;
  if new.phan_loai = 'marketing' and new.nguon_mkt is null
     and (new.phan_loai is distinct from old.phan_loai or old.nguon_mkt is not null) then
    raise exception 'THIEU_NGUON: Khách Marketing cần có Nguồn data MKT';
  end if;

  -- Nguồn data MKT: chỉ tài khoản Marketing đổi được (16/12/2026). Nguồn tự tìm không khoá ở đây.
  if v_nguoi and new.nguon_mkt is distinct from old.nguon_mkt and not la_marketing() then
    raise exception 'KHOA_NGUON: Chỉ tài khoản Marketing mới đổi được Nguồn data MKT';
  end if;

  -- Chuyển mới sang "KH bỏ", hoặc sửa lý do khi đang bỏ: bắt buộc đủ lý do + ghi chú
  if la_tt_bo(new.trang_thai_cham_soc)
     and (not la_tt_bo(old.trang_thai_cham_soc)
          or new.ly_do_bo is distinct from old.ly_do_bo
          or new.ghi_chu_bo is distinct from old.ghi_chu_bo) then
    if new.ly_do_bo is null then raise exception 'THIEU_LY_DO_BO: Cần chọn Lý do bỏ'; end if;
    if nullif(btrim(coalesce(new.ghi_chu_bo, '')), '') is null then
      raise exception 'THIEU_LY_DO_BO: Cần nhập Ghi chú KH bỏ';
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.kiem_tra_ngay_hen_khi_doi_trang_thai()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_ten text;
begin
  if new.trang_thai_cham_soc is distinct from old.trang_thai_cham_soc
     and new.ngay_cham_soc_tiep_theo is null then
    select lower(ten) into v_ten from customer_statuses where ma = new.trang_thai_cham_soc;
    if v_ten ~ '(báo giá|bao gia|hẹn đi đơn|hen di don)' then
      raise exception 'CAN_NGAY_HEN: Chuyển sang trạng thái này cần có ngày Chăm sóc tiếp theo';
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.la_khach_chung(tt text, ngay_lien_he date, ngay_tao timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select case
    when s.chung_sau_ngay is null then false
    else coalesce(ngay_lien_he, ngay_tao::date) <= current_date - s.chung_sau_ngay
  end
  from customer_statuses s
  where s.ma = tt;
$function$;

CREATE OR REPLACE FUNCTION public.la_leader()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from profiles where id = auth.uid() and role = 'leader' and coalesce(active, true));
$function$;

CREATE OR REPLACE FUNCTION public.la_marketing()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from profiles where id = auth.uid() and role = 'marketing' and coalesce(active, true));
$function$;

CREATE OR REPLACE FUNCTION public.la_tt_bo(p text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p is not null and exists (
    select 1 from customer_statuses s
    where (s.ma = p or s.ten = p) and lower(s.ten) ~ '(^|\s)(bỏ|bo)(\s|$)'
  );
$function$;

CREATE OR REPLACE FUNCTION public.la_tt_chua_lien_he(p text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p is not null and exists (
    select 1 from customer_statuses s
    where (s.ma = p or s.ten = p) and lower(s.ten) ~ '^(chưa liên hệ|chua lien he)'
  );
$function$;

CREATE OR REPLACE FUNCTION public.moc_doi_trang_thai(p_ma text[])
 RETURNS TABLE(customer_id uuid, hanh_dong text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select c.id, 'Đổi trạng thái'::text, m.luc
  from customers c
  cross join lateral (
    select l.created_at as luc from customer_logs l
    where l.customer_id = c.id and l.hanh_dong = 'Đổi trạng thái' and l.created_at is not null
    order by l.created_at desc limit 1
  ) m
  where c.trang_thai_cham_soc = any(p_ma)
$function$;

CREATE OR REPLACE FUNCTION public.nhap_duoc_san_luong(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select uid is not null and (
    is_admin()
    or (
      uid <> auth.uid()
      and exists (select 1 from profiles me where me.id = auth.uid() and me.role = 'leader' and coalesce(me.active, true))
      and xem_duoc_nhan_su(uid)
    )
  );
$function$;

CREATE OR REPLACE FUNCTION public.notify_customer_assigned()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  if new.sale_id is not null
     and (tg_op = 'INSERT' or new.sale_id is distinct from old.sale_id)
     and new.sale_id <> auth.uid() then
    insert into notifications (loai, tieu_de, noi_dung, target_user_id, created_by)
    values (
      'chia_khach',
      'Bạn được giao khách hàng mới',
      'Khách hàng: ' || new.ten_khach || coalesce(' (' || new.ma_khach || ')', ''),
      new.sale_id,
      auth.uid()
    );
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_new_document()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  ten_danh_muc text;
begin
  ten_danh_muc := case new.danh_muc
    when 'quy_dinh' then 'Quy định mới'
    when 'chinh_sach' then 'Chính sách mới'
    when 'dao_tao_sale' then 'Tài liệu đào tạo mới'
    when 'kiem_tra' then 'Bài kiểm tra mới'
    when 'tai_lieu_cong_viec' then 'Tài liệu mới'
    else coalesce((select label from document_categories where value = new.danh_muc), 'Tài liệu mới') end;

  insert into notifications (loai, tieu_de, noi_dung, created_by, phong_ban)
  values (
    'tai_lieu',
    ten_danh_muc || ': ' || new.tieu_de,
    coalesce(new.mo_ta, 'Vào mục Tài liệu để xem chi tiết.'),
    new.created_by,
    nullif(new.phong_ban, '{}')
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_new_order()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  ten_khach_hang text;
  ten_sale text;
begin
  select ten_khach into ten_khach_hang from customers where id = new.customer_id;
  select full_name into ten_sale from profiles where id = new.sale_id;

  insert into notifications (loai, tieu_de, noi_dung, created_by)
  values (
    'don_hang',
    'Chốt đơn mới' || coalesce(' — ' || ten_sale, ''),
    'Khách hàng: ' || coalesce(ten_khach_hang, 'chưa rõ')
      || ' · Giá trị: ' || to_char(coalesce(new.gia_tri, 0), 'FM999,999,999,999') || ' đ',
    new.sale_id
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.phong_ban_cua_toi()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select phong_ban from profiles where id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.sdt_da_co(p_ds text[])
 RETURNS TABLE(so text, da_chot boolean)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select chuan_hoa_sdt(c.sdt) as so, bool_or(coalesce(s.la_chot, false)) as da_chot
  from customers c
  left join customer_statuses s on s.ma = c.trang_thai_cham_soc
  where length(chuan_hoa_sdt(c.sdt)) >= 8
    and chuan_hoa_sdt(c.sdt) in (
      select chuan_hoa_sdt(x) from unnest(p_ds) x
    )
  group by 1;
$function$;

CREATE OR REPLACE FUNCTION public.team_interactions()
 RETURNS TABLE(customer_id uuid, sale_id uuid, ngay_thuc_hien text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select i.customer_id, i.sale_id, i.ngay_thuc_hien::text, i.created_at
  from customer_interactions i
  join profiles t on t.id = i.sale_id
  join profiles me on me.id = auth.uid() and coalesce(me.active, true)
    and me.phong_ban is not null and t.phong_ban = me.phong_ban
  order by i.id;
$function$;

CREATE OR REPLACE FUNCTION public.team_khach()
 RETURNS TABLE(id uuid, sale_id uuid, trang_thai_cham_soc text, created_at timestamp with time zone, ngay_lien_he_gan_nhat text, phan_loai text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select c.id, c.sale_id, c.trang_thai_cham_soc::text, c.created_at, c.ngay_lien_he_gan_nhat::text, c.phan_loai
  from customers c
  join profiles t on t.id = c.sale_id
  join profiles me on me.id = auth.uid() and coalesce(me.active, true)
    and me.phong_ban is not null and t.phong_ban = me.phong_ban
  order by c.id;
$function$;

CREATE OR REPLACE FUNCTION public.team_logs()
 RETURNS TABLE(customer_id uuid, user_id uuid, hanh_dong text, chi_tiet text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select l.customer_id, l.user_id, l.hanh_dong::text, l.chi_tiet::text, l.created_at
  from customer_logs l
  join profiles t on t.id = l.user_id
  join profiles me on me.id = auth.uid() and coalesce(me.active, true)
    and me.phong_ban is not null and t.phong_ban = me.phong_ban
  where l.hanh_dong = 'Đổi trạng thái'
  order by l.created_at desc, l.id;
$function$;

CREATE OR REPLACE FUNCTION public.team_muc_tieu_ngay()
 RETURNS TABLE(user_id uuid, ngay text, customer_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select m.user_id, m.ngay::text, m.customer_id
  from muc_tieu_ngay m
  join profiles t on t.id = m.user_id
  join profiles me on me.id = auth.uid() and coalesce(me.active, true)
    and me.phong_ban is not null and t.phong_ban = me.phong_ban
  order by m.user_id, m.ngay, m.customer_id;
$function$;

CREATE OR REPLACE FUNCTION public.team_muc_tieu_so()
 RETURNS TABLE(user_id uuid, ngay text, loai text, muc_tieu numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select s.user_id, s.ngay::text, s.loai::text, s.muc_tieu::numeric
  from muc_tieu_so s
  join profiles t on t.id = s.user_id
  join profiles me on me.id = auth.uid() and coalesce(me.active, true)
    and me.phong_ban is not null and t.phong_ban = me.phong_ban
  order by s.user_id, s.ngay, s.loai;
$function$;

CREATE OR REPLACE FUNCTION public.thay_pham_vi(pb text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select pb is null or cardinality(pb) = 0 or is_admin()
    or exists (select 1 from profiles where id = auth.uid() and phong_ban = any(pb));
$function$;

CREATE OR REPLACE FUNCTION public.tim_khach_theo_sdt(p_sdt text)
 RETURNS TABLE(id uuid, da_chot boolean, xem_duoc boolean, thong_tin jsonb)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    c.id,
    coalesce(s.la_chot, false) as da_chot,
    v.xem as xem_duoc,
    case when v.xem or (coalesce(s.la_chot, false) and not v.mkt) then to_jsonb(c) else null end as thong_tin
  from customers c
  left join customer_statuses s on s.ma = c.trang_thai_cham_soc
  cross join lateral (select la_marketing() as mkt) m
  cross join lateral (
    select m.mkt,
      case when m.mkt then c.phan_loai = 'marketing'
      else (
        is_admin()
        or c.sale_id = auth.uid()
        or c.sale_id is null
        or la_khach_chung(c.trang_thai_cham_soc, c.ngay_lien_he_gan_nhat, c.created_at)
        or (la_leader() and xem_duoc_nhan_su(c.sale_id))
      ) end as xem
  ) v
  where length(coalesce(chuan_hoa_sdt(p_sdt), '')) >= 8
    and chuan_hoa_sdt(c.sdt) = chuan_hoa_sdt(p_sdt);
$function$;

CREATE OR REPLACE FUNCTION public.tom_tat_khach()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with nk as (
    select distinct on (l.customer_id)
      l.customer_id, l.hanh_dong, l.user_id, to_json(l.created_at) #>> '{}' as created_at
    from customer_logs l
    order by l.customer_id, l.created_at desc, l.id
  ),
  cs as (
    select i.*,
      coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') as tg
    from customer_interactions i
  ),
  td as (
    select distinct on (cs.customer_id)
      cs.customer_id, coalesce(nullif(cs.loai, ''), 'khac') as loai, cs.sale_id, cs.noi_dung, cs.tg
    from cs
    order by cs.customer_id, cs.tg collate "C" desc, cs.ngay_thuc_hien desc, cs.id
  ),
  dem as (
    select i.customer_id, count(*)::int as so from customer_interactions i group by i.customer_id
  ),
  ids as (
    select nk.customer_id from nk union select td.customer_id from td
  )
  select coalesce(jsonb_agg(jsonb_build_array(
    ids.customer_id,
    nk.hanh_dong, nk.user_id, nk.created_at,
    td.loai, td.sale_id, td.noi_dung, td.tg,
    coalesce(dem.so, 0)
  )), '[]'::jsonb)
  from ids
  left join nk on nk.customer_id = ids.customer_id
  left join td on td.customer_id = ids.customer_id
  left join dem on dem.customer_id = ids.customer_id
$function$;

CREATE OR REPLACE FUNCTION public.tom_tat_khach_tu(p_tu timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  v_ma uuid[];
  v_ds jsonb;
  v_tong bigint;
begin
  select count(*) into v_tong from customer_interactions;

  if p_tu is not null then
    select coalesce(array_agg(d.customer_id), '{}') into v_ma from (
      select l.customer_id from customer_logs l where l.created_at >= p_tu
      union
      select i.customer_id from customer_interactions i where i.created_at >= p_tu
    ) d;

    select jsonb_agg(jsonb_build_array(
        k.ma, nk.hanh_dong, nk.user_id, to_json(nk.created_at) #>> '{}',
        td.loai, td.sale_id, td.noi_dung, td.tg, coalesce(dem.so, 0)))
      into v_ds
    from unnest(v_ma) as k(ma)
    left join lateral (
      select l.hanh_dong, l.user_id, l.created_at from customer_logs l
      where l.customer_id = k.ma order by l.created_at desc, l.id limit 1
    ) nk on true
    left join lateral (
      select coalesce(nullif(i.loai, ''), 'khac') as loai, i.sale_id, i.noi_dung,
        coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') as tg
      from customer_interactions i where i.customer_id = k.ma
      order by coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') collate "C" desc,
        i.ngay_thuc_hien desc, i.id
      limit 1
    ) td on true
    left join lateral (
      select count(*)::int as so from customer_interactions i where i.customer_id = k.ma
    ) dem on true;
  else
    with nk as (
      select distinct on (l.customer_id) l.customer_id, l.hanh_dong, l.user_id, l.created_at
      from customer_logs l
      order by l.customer_id, l.created_at desc, l.id
    ),
    cs as (
      select i.customer_id, i.id, i.loai, i.sale_id, i.noi_dung, i.ngay_thuc_hien,
        coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') as tg
      from customer_interactions i
    ),
    td as (
      select distinct on (cs.customer_id)
        cs.customer_id, coalesce(nullif(cs.loai, ''), 'khac') as loai, cs.sale_id, cs.noi_dung, cs.tg,
        count(*) over (partition by cs.customer_id)::int as so
      from cs
      order by cs.customer_id, cs.tg collate "C" desc, cs.ngay_thuc_hien desc, cs.id
    )
    select jsonb_agg(jsonb_build_array(
        coalesce(nk.customer_id, td.customer_id), nk.hanh_dong, nk.user_id, to_json(nk.created_at) #>> '{}',
        td.loai, td.sale_id, td.noi_dung, td.tg, coalesce(td.so, 0)))
      into v_ds
    from nk full join td on td.customer_id = nk.customer_id;
  end if;

  return jsonb_build_object('luc', to_json(now()) #>> '{}', 'tong_cs', v_tong, 'ds', coalesce(v_ds, '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.tu_tao_hop_dong()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  if new.trang_thai = 'huy' then
    return new;
  end if;

  if new.loai_don = 'tai_ky' then
    -- Đơn tái ký: dùng lại hợp đồng đã có (tai_ky_hop_dong_id), không tạo hợp đồng mới
    return new;
  end if;

  insert into contracts (customer_id, order_id, gia_tri, ngay_ky, thoi_han_thang, trang_thai)
  values (new.customer_id, new.id, new.gia_tri, new.ngay_chot, new.so_thang, 'hieu_luc');

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.van_tay_khach()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'so', count(*),
    'bam', encode(sha256(convert_to(coalesce(string_agg(c.id::text, ',' order by c.id), ''), 'UTF8')), 'hex')
  )
  from customers c
$function$;

CREATE OR REPLACE FUNCTION public.xem_duoc_nhan_su(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select uid is not null and (
    is_admin()
    or uid = auth.uid()
    or exists (
      select 1 from profiles me, profiles t
      where me.id = auth.uid() and me.role = 'leader' and coalesce(me.active, true)
        and t.id = uid and t.phong_ban is not null
        and (
          t.phong_ban = me.phong_ban
          or exists (select 1 from leader_phong_ban l where l.leader_id = me.id and l.phong_ban = t.phong_ban)
        )
    )
  );
$function$;


-- ===== 5. TRIGGER =====
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER trg_gen_so_hop_dong BEFORE INSERT OR UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION gen_so_hop_dong();
CREATE TRIGGER trg_chan_trung_sdt BEFORE INSERT OR UPDATE OF sdt ON public.customers FOR EACH ROW EXECUTE FUNCTION chan_trung_sdt();
CREATE TRIGGER trg_chan_ve_chua_lien_he BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION chan_ve_chua_lien_he();
CREATE TRIGGER trg_chan_xoa_khach BEFORE DELETE ON public.customers FOR EACH ROW EXECUTE FUNCTION chan_xoa_khach_co_hop_dong();
CREATE TRIGGER trg_gen_ma_khach BEFORE INSERT OR UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION gen_ma_khach();
CREATE TRIGGER trg_ghi_nguon_data BEFORE INSERT OR UPDATE OF sale_id ON public.customers FOR EACH ROW EXECUTE FUNCTION ghi_nguon_data();
CREATE TRIGGER trg_ghi_nhat_ky_khach AFTER INSERT OR UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION ghi_nhat_ky_khach();
CREATE TRIGGER trg_kiem_tra_khach_srs3 BEFORE INSERT OR UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION kiem_tra_khach_srs3();
CREATE TRIGGER trg_kiem_tra_ngay_hen BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION kiem_tra_ngay_hen_khi_doi_trang_thai();
CREATE TRIGGER trg_notify_new_document AFTER INSERT ON public.documents FOR EACH ROW EXECUTE FUNCTION notify_new_document();
CREATE TRIGGER trg_dong_bo_hop_dong AFTER UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION dong_bo_hop_dong();
CREATE TRIGGER trg_gen_ma_don BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION gen_ma_don();
CREATE TRIGGER trg_tu_tao_hop_dong AFTER INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION tu_tao_hop_dong();
CREATE TRIGGER trg_bao_ve_quyen_profile BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION bao_ve_quyen_profile();
CREATE TRIGGER trg_chan_tu_nang_quyen BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION chan_tu_nang_quyen();
CREATE TRIGGER trg_ghi_nguoi_sua_san_luong BEFORE INSERT OR UPDATE ON public.san_luong_nv_moi FOR EACH ROW EXECUTE FUNCTION ghi_nguoi_sua_san_luong();


-- ===== 6. QUY TẮC PHÂN QUYỀN RLS (108 trên bảng public + 5 trên kho file storage.objects) =====
create policy ads_bao_cao_select on public.ads_bao_cao as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (customer_id IN ( SELECT ds_khach_xem_duoc() AS ds_khach_xem_duoc))));
create policy ads_bao_cao_write on public.ads_bao_cao as permissive for all to public
  using ((( SELECT is_admin() AS is_admin) OR (contract_id IN ( SELECT h.id
   FROM contracts h
  WHERE (h.order_id IN ( SELECT ds_don_cua_toi() AS ds_don_cua_toi))))))
  with check ((( SELECT is_admin() AS is_admin) OR (contract_id IN ( SELECT h.id
   FROM contracts h
  WHERE (h.order_id IN ( SELECT ds_don_cua_toi() AS ds_don_cua_toi))))));
create policy bao_gia_delete on public.bao_gia as permissive for delete to authenticated
  using (((created_by = auth.uid()) OR is_admin()));
create policy bao_gia_insert on public.bao_gia as permissive for insert to authenticated
  with check (((created_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM customers c
  WHERE (c.id = bao_gia.customer_id)))));
create policy bao_gia_select on public.bao_gia as permissive for select to authenticated
  using ((( SELECT is_admin() AS is_admin) OR (customer_id IN ( SELECT ds_khach_xem_duoc() AS ds_khach_xem_duoc))));
create policy bao_gia_update on public.bao_gia as permissive for update to authenticated
  using (((created_by = auth.uid()) OR is_admin()))
  with check (((created_by = auth.uid()) OR is_admin()));
create policy ben_b_select on public.ben_b_settings as permissive for select to public
  using ((auth.uid() IS NOT NULL));
create policy ben_b_write on public.ben_b_settings as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy done_delete on public.checklist_done as permissive for delete to public
  using ((user_id = auth.uid()));
create policy done_insert on public.checklist_done as permissive for insert to public
  with check ((user_id = auth.uid()));
create policy done_select on public.checklist_done as permissive for select to public
  using (((user_id = auth.uid()) OR is_admin()));
create policy tasks_delete on public.checklist_tasks as permissive for delete to public
  using ((((loai = 'co_dinh'::text) AND is_admin()) OR (user_id = auth.uid())));
create policy tasks_insert on public.checklist_tasks as permissive for insert to public
  with check ((((loai = 'co_dinh'::text) AND is_admin()) OR ((loai = 'ca_nhan'::text) AND (user_id = auth.uid()))));
create policy tasks_select on public.checklist_tasks as permissive for select to public
  using (((loai = 'co_dinh'::text) OR (user_id = auth.uid()) OR is_admin()));
create policy tasks_update on public.checklist_tasks as permissive for update to public
  using ((((loai = 'co_dinh'::text) AND is_admin()) OR (user_id = auth.uid())));
create policy contracts_select on public.contracts as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (customer_id IN ( SELECT ds_khach_xem_duoc() AS ds_khach_xem_duoc))));
create policy contracts_write on public.contracts as permissive for all to public
  using ((( SELECT is_admin() AS is_admin) OR (order_id IN ( SELECT ds_don_cua_toi() AS ds_don_cua_toi))))
  with check ((( SELECT is_admin() AS is_admin) OR (order_id IN ( SELECT ds_don_cua_toi() AS ds_don_cua_toi))));
create policy cuoc_goi_delete on public.cuoc_goi as permissive for delete to public
  using (is_admin());
create policy cuoc_goi_select on public.cuoc_goi as permissive for select to public
  using ((customer_id IN ( SELECT ds_khach_xem_duoc() AS ds_khach_xem_duoc)));
create policy cuoc_goi_update on public.cuoc_goi as permissive for update to public
  using ((is_admin() OR (sale_id = auth.uid())))
  with check ((is_admin() OR (sale_id = auth.uid())));
create policy interactions_delete on public.customer_interactions as permissive for delete to public
  using (((sale_id = auth.uid()) OR is_admin()));
create policy interactions_insert on public.customer_interactions as permissive for insert to public
  with check ((is_admin() OR (EXISTS ( SELECT 1
   FROM customers c
  WHERE ((c.id = customer_interactions.customer_id) AND (c.sale_id = auth.uid()))))));
create policy interactions_leader_insert on public.customer_interactions as permissive for insert to public
  with check ((la_leader() AND (EXISTS ( SELECT 1
   FROM customers c
  WHERE ((c.id = customer_interactions.customer_id) AND xem_duoc_nhan_su(c.sale_id))))));
create policy interactions_leader_update on public.customer_interactions as permissive for update to public
  using ((la_leader() AND xem_duoc_nhan_su(sale_id)));
create policy interactions_mkt_insert on public.customer_interactions as permissive for insert to public
  with check ((( SELECT la_marketing() AS la_marketing) AND (customer_id IN ( SELECT c.id
   FROM customers c
  WHERE (c.phan_loai = 'marketing'::text)))));
create policy interactions_select on public.customer_interactions as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (customer_id IN ( SELECT ds_khach_phu_trach() AS ds_khach_phu_trach))));
create policy interactions_update on public.customer_interactions as permissive for update to public
  using ((is_admin() OR (sale_id = auth.uid())));
create policy issues_delete on public.customer_issues as permissive for delete to public
  using (((created_by = auth.uid()) OR is_admin()));
create policy issues_insert on public.customer_issues as permissive for insert to public
  with check ((EXISTS ( SELECT 1
   FROM customers c
  WHERE (c.id = customer_issues.customer_id))));
create policy issues_select on public.customer_issues as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (customer_id IN ( SELECT ds_khach_xem_duoc() AS ds_khach_xem_duoc))));
create policy issues_update on public.customer_issues as permissive for update to public
  using ((EXISTS ( SELECT 1
   FROM customers c
  WHERE (c.id = customer_issues.customer_id))));
create policy logs_select on public.customer_logs as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (customer_id IN ( SELECT ds_khach_xem_duoc() AS ds_khach_xem_duoc))));
create policy statuses_select on public.customer_statuses as permissive for select to public
  using (true);
create policy statuses_write on public.customer_statuses as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy customers_chan_mkt on public.customers as restrictive for all to public
  using (((NOT ( SELECT la_marketing() AS la_marketing)) OR (phan_loai = 'marketing'::text)))
  with check (((NOT ( SELECT la_marketing() AS la_marketing)) OR (phan_loai = 'marketing'::text)));
create policy customers_delete on public.customers as permissive for delete to public
  using ((is_admin() OR (sale_id = auth.uid())));
create policy customers_insert on public.customers as permissive for insert to public
  with check ((is_admin() OR (sale_id = auth.uid())));
create policy customers_leader_insert on public.customers as permissive for insert to public
  with check ((la_leader() AND xem_duoc_nhan_su(sale_id)));
create policy customers_leader_select on public.customers as permissive for select to public
  using ((( SELECT la_leader() AS la_leader) AND ((sale_id IN ( SELECT unnest(ds_nhan_su_xem_duoc()) AS unnest)) OR ((sale_id IS NULL) AND COALESCE(( SELECT xem_duoc_nhan_su(NULL::uuid) AS xem_duoc_nhan_su), false)))));
create policy customers_leader_update on public.customers as permissive for update to public
  using ((la_leader() AND xem_duoc_nhan_su(sale_id)))
  with check ((la_leader() AND xem_duoc_nhan_su(sale_id)));
create policy customers_mkt_delete on public.customers as permissive for delete to public
  using ((( SELECT la_marketing() AS la_marketing) AND (phan_loai = 'marketing'::text)));
create policy customers_mkt_insert on public.customers as permissive for insert to public
  with check ((( SELECT la_marketing() AS la_marketing) AND (phan_loai = 'marketing'::text)));
create policy customers_mkt_select on public.customers as permissive for select to public
  using ((( SELECT la_marketing() AS la_marketing) AND (phan_loai = 'marketing'::text)));
create policy customers_mkt_update on public.customers as permissive for update to public
  using ((( SELECT la_marketing() AS la_marketing) AND (phan_loai = 'marketing'::text)))
  with check ((( SELECT la_marketing() AS la_marketing) AND (phan_loai = 'marketing'::text)));
create policy customers_select on public.customers as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (sale_id = ( SELECT auth.uid() AS uid)) OR (sale_id IS NULL) OR ((trang_thai_cham_soc IN ( SELECT s.ma
   FROM customer_statuses s
  WHERE (s.chung_sau_ngay IS NOT NULL))) AND la_khach_chung(trang_thai_cham_soc, ngay_lien_he_gan_nhat, created_at))));
create policy customers_update on public.customers as permissive for update to public
  using ((is_admin() OR (sale_id = auth.uid()) OR (sale_id IS NULL) OR la_khach_chung(trang_thai_cham_soc, ngay_lien_he_gan_nhat, created_at)))
  with check ((is_admin() OR (sale_id = auth.uid())));
create policy danh_muc_doc on public.danh_muc as permissive for select to public
  using ((auth.uid() IS NOT NULL));
create policy danh_muc_ghi on public.danh_muc as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy dao_tao_bai_admin on public.dao_tao_bai as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy dao_tao_bai_xem on public.dao_tao_bai as permissive for select to public
  using ((auth.uid() IS NOT NULL));
create policy dao_tao_file_admin on public.dao_tao_file as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy dao_tao_file_xem on public.dao_tao_file as permissive for select to public
  using ((auth.uid() IS NOT NULL));
create policy dao_tao_ngay_admin on public.dao_tao_ngay as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy dao_tao_ngay_xem on public.dao_tao_ngay as permissive for select to public
  using ((auth.uid() IS NOT NULL));
create policy dao_tao_td_them on public.dao_tao_tien_do as permissive for insert to public
  with check ((user_id = auth.uid()));
create policy dao_tao_td_xem on public.dao_tao_tien_do as permissive for select to public
  using (((user_id = auth.uid()) OR is_admin() OR (la_leader() AND xem_duoc_nhan_su(user_id))));
create policy dao_tao_td_xoa on public.dao_tao_tien_do as permissive for delete to public
  using ((user_id = auth.uid()));
create policy document_categories_doc on public.document_categories as permissive for select to public
  using ((auth.uid() IS NOT NULL));
create policy document_categories_ghi on public.document_categories as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy doc_files_leader on public.document_files as permissive for all to public
  using ((la_leader() AND (EXISTS ( SELECT 1
   FROM documents d
  WHERE ((d.id = document_files.document_id) AND (d.created_by = auth.uid()))))))
  with check ((la_leader() AND (EXISTS ( SELECT 1
   FROM documents d
  WHERE ((d.id = document_files.document_id) AND (d.created_by = auth.uid()))))));
create policy doc_files_select on public.document_files as permissive for select to public
  using ((EXISTS ( SELECT 1
   FROM documents d
  WHERE (d.id = document_files.document_id))));
create policy doc_files_write on public.document_files as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy documents_leader on public.documents as permissive for all to public
  using ((la_leader() AND (created_by = auth.uid())))
  with check ((la_leader() AND (created_by = auth.uid()) AND ((phong_ban IS NULL) OR (phong_ban = ARRAY[phong_ban_cua_toi()]))));
create policy documents_select on public.documents as permissive for select to public
  using (((created_by = auth.uid()) OR thay_pham_vi(phong_ban)));
create policy documents_write on public.documents as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy leader_pb_ghi on public.leader_phong_ban as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy leader_pb_xem on public.leader_phong_ban as permissive for select to public
  using ((auth.uid() IS NOT NULL));
create policy muc_tieu_ngay_leader on public.muc_tieu_ngay as permissive for all to public
  using ((la_leader() AND xem_duoc_nhan_su(user_id)))
  with check ((la_leader() AND xem_duoc_nhan_su(user_id)));
create policy muc_tieu_ngay_them on public.muc_tieu_ngay as permissive for insert to public
  with check (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text)))) OR ((user_id = auth.uid()) AND (ngay = ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::date) AND (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::time without time zone < '10:00:00'::time without time zone))));
create policy muc_tieu_ngay_xem on public.muc_tieu_ngay as permissive for select to public
  using (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text))))));
create policy muc_tieu_ngay_xoa on public.muc_tieu_ngay as permissive for delete to public
  using (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text)))) OR ((user_id = auth.uid()) AND (ngay = ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::date) AND (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::time without time zone < '10:00:00'::time without time zone))));
create policy muc_tieu_admin on public.muc_tieu_nhan_su as permissive for all to authenticated
  using (is_admin())
  with check (is_admin());
create policy muc_tieu_xem on public.muc_tieu_nhan_su as permissive for select to authenticated
  using (true);
create policy muc_tieu_so_leader on public.muc_tieu_so as permissive for all to public
  using ((la_leader() AND xem_duoc_nhan_su(user_id)))
  with check ((la_leader() AND xem_duoc_nhan_su(user_id)));
create policy muc_tieu_so_sua on public.muc_tieu_so as permissive for update to public
  using (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text)))) OR ((user_id = auth.uid()) AND (ngay = ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::date) AND (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::time without time zone < '10:00:00'::time without time zone))))
  with check (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text)))) OR ((user_id = auth.uid()) AND (ngay = ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::date) AND (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::time without time zone < '10:00:00'::time without time zone))));
create policy muc_tieu_so_them on public.muc_tieu_so as permissive for insert to public
  with check (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text)))) OR ((user_id = auth.uid()) AND (ngay = ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::date) AND (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::time without time zone < '10:00:00'::time without time zone))));
create policy muc_tieu_so_xem on public.muc_tieu_so as permissive for select to public
  using (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text))))));
create policy muc_tieu_so_xoa on public.muc_tieu_so as permissive for delete to public
  using (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::text)))) OR ((user_id = auth.uid()) AND (ngay = ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::date) AND (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::time without time zone < '10:00:00'::time without time zone))));
create policy nhom_dinh_gia_admin on public.nhom_dinh_gia as permissive for all to authenticated
  using (is_admin())
  with check (is_admin());
create policy nhom_dinh_gia_xem on public.nhom_dinh_gia as permissive for select to authenticated
  using (true);
create policy dismissed_own on public.notification_dismissed as permissive for all to public
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy reads_delete on public.notification_reads as permissive for delete to public
  using ((user_id = auth.uid()));
create policy reads_insert on public.notification_reads as permissive for insert to public
  with check ((user_id = auth.uid()));
create policy reads_select on public.notification_reads as permissive for select to public
  using ((user_id = auth.uid()));
create policy notifications_delete on public.notifications as permissive for delete to public
  using ((is_admin() OR (la_leader() AND (created_by = auth.uid()))));
create policy notifications_insert on public.notifications as permissive for insert to public
  with check ((is_admin() OR (la_leader() AND (created_by = auth.uid()) AND ((phong_ban IS NULL) OR (phong_ban = ARRAY[phong_ban_cua_toi()])) AND ((target_user_id IS NULL) OR xem_duoc_nhan_su(target_user_id)))));
create policy notifications_select on public.notifications as permissive for select to public
  using (((target_user_id = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid)) OR ((target_user_id IS NULL) AND ((phong_ban IS NULL) OR (cardinality(phong_ban) = 0) OR ( SELECT is_admin() AS is_admin) OR (( SELECT phong_ban_cua_toi() AS phong_ban_cua_toi) = ANY (phong_ban))))));
create policy order_items_select on public.order_items as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (order_id IN ( SELECT ds_don_xem_duoc() AS ds_don_xem_duoc))));
create policy order_items_write on public.order_items as permissive for all to public
  using ((( SELECT is_admin() AS is_admin) OR (order_id IN ( SELECT ds_don_cua_toi() AS ds_don_cua_toi))))
  with check ((( SELECT is_admin() AS is_admin) OR (order_id IN ( SELECT ds_don_cua_toi() AS ds_don_cua_toi))));
create policy orders_select on public.orders as permissive for select to public
  using ((( SELECT is_admin() AS is_admin) OR (sale_id = ( SELECT auth.uid() AS uid)) OR (( SELECT la_leader() AS la_leader) AND (sale_id IN ( SELECT unnest(ds_nhan_su_xem_duoc()) AS unnest))) OR (( SELECT la_marketing() AS la_marketing) AND (customer_id IN ( SELECT ds_khach_xem_duoc() AS ds_khach_xem_duoc)))));
create policy orders_write on public.orders as permissive for all to public
  using ((( SELECT is_admin() AS is_admin) OR (sale_id = ( SELECT auth.uid() AS uid))));
create policy phong_ban_admin on public.phong_ban as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy phong_ban_xem on public.phong_ban as permissive for select to public
  using (true);
create policy profiles_delete_admin on public.profiles as permissive for delete to public
  using (is_admin());
create policy profiles_select_all on public.profiles as permissive for select to public
  using (true);
create policy profiles_update_own on public.profiles as permissive for update to public
  using (((auth.uid() = id) OR is_admin()));
create policy san_luong_sua on public.san_luong_nv_moi as permissive for update to public
  using (nhap_duoc_san_luong(user_id))
  with check (nhap_duoc_san_luong(user_id));
create policy san_luong_them on public.san_luong_nv_moi as permissive for insert to public
  with check (nhap_duoc_san_luong(user_id));
create policy san_luong_xem on public.san_luong_nv_moi as permissive for select to public
  using (xem_duoc_nhan_su(user_id));
create policy san_luong_xoa on public.san_luong_nv_moi as permissive for delete to public
  using (nhap_duoc_san_luong(user_id));
create policy packages_select on public.service_packages as permissive for select to public
  using (true);
create policy packages_write on public.service_packages as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy services_select on public.services as permissive for select to public
  using (true);
create policy services_write on public.services as permissive for all to public
  using (is_admin());
create policy fees_select on public.shopee_fees as permissive for select to public
  using (true);
create policy fees_write on public.shopee_fees as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy settings_select on public.shopee_settings as permissive for select to public
  using (true);
create policy settings_write on public.shopee_settings as permissive for all to public
  using (is_admin())
  with check (is_admin());
create policy tai_lieu_doc on storage.objects as permissive for select to public
  using (((bucket_id = 'tai-lieu'::text) AND (auth.role() = 'authenticated'::text)));
create policy tai_lieu_leader_tai_len on storage.objects as permissive for insert to public
  with check (((bucket_id = 'tai-lieu'::text) AND la_leader()));
create policy tai_lieu_leader_xoa on storage.objects as permissive for delete to public
  using (((bucket_id = 'tai-lieu'::text) AND la_leader()));
create policy tai_lieu_tai_len on storage.objects as permissive for insert to public
  with check (((bucket_id = 'tai-lieu'::text) AND is_admin()));
create policy tai_lieu_xoa on storage.objects as permissive for delete to public
  using (((bucket_id = 'tai-lieu'::text) AND is_admin()));


-- ===== 7. KHO FILE (Storage) =====
-- bucket tai-lieu: không công khai (public=false), không giới hạn dung lượng / loại file.
--   Dùng cho file đính kèm Tài liệu và Đào tạo. Quyền ở các policy storage.objects phía trên.


-- ===== 8. LỊCH TỰ CHẠY (pg_cron) =====
-- thong_bao_muc_tieu_9h, lịch '0 2 * * *' giờ UTC = 9h sáng giờ Việt Nam:
-- select cron.schedule('thong_bao_muc_tieu_9h', '0 2 * * *', $cron$
--   insert into notifications (loai, tieu_de, noi_dung, target_user_id)
--   select 'chung',
--          'Đặt mục tiêu ngày hôm nay',
--          'Vào Checklist hôm nay để đặt mục tiêu trước 10h sáng. Sau 10h hệ thống khoá, chỉ quản lý đặt được.',
--          p.id
--   from profiles p
--   where p.role = 'sale'
--     and coalesce(p.active, true)
--     and not exists (
--       select 1 from muc_tieu_so m
--       where m.user_id = p.id and m.ngay = (now() at time zone 'Asia/Ho_Chi_Minh')::date
--     );
-- $cron$);
