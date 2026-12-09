-- ============================================================
-- CTS CRM — Cập nhật 51: Admin đổi được tên từng ngày trong Đào tạo sale mới
-- Chạy 1 lần trong Supabase SQL Editor. Ai đăng nhập cũng xem được; chỉ admin được sửa.
-- ============================================================
create table if not exists dao_tao_ngay (
  ngay int primary key,
  ten text not null
);
alter table dao_tao_ngay enable row level security;
drop policy if exists dao_tao_ngay_xem on dao_tao_ngay;
create policy dao_tao_ngay_xem on dao_tao_ngay for select using (auth.uid() is not null);
drop policy if exists dao_tao_ngay_admin on dao_tao_ngay;
create policy dao_tao_ngay_admin on dao_tao_ngay for all using (is_admin()) with check (is_admin());
notify pgrst, 'reload schema';
