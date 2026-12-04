-- ============================================================
-- CTS CRM — Cập nhật 50: Tăng tốc kiểm tra quyền xem khách / nhật ký / lịch sử chăm sóc
-- Chạy 1 lần trong Supabase SQL Editor (chạy lại nhiều lần cũng an toàn). Không sửa / xoá dữ liệu nào.
-- ============================================================
-- Đo ngày 04/12 (tài khoản leader): đọc lịch sử chăm sóc 6,6 giây, nhật ký 2,4 giây, khách 1,7 giây.
-- Lý do: quyền kiểm tra lại "có phải admin / leader không, có được xem sale này không" cho TỪNG DÒNG,
-- và nhật ký / chăm sóc còn kiểm tra lại quyền xem khách cho từng dòng.
--
-- Sửa: KHÔNG đổi ai được xem gì — vẫn dùng đúng các hàm is_admin(), la_leader(), xem_duoc_nhan_su(),
-- la_khach_chung() đang có, chỉ đổi cách hỏi:
--   * (select is_admin()), (select la_leader()), (select auth.uid()) → database hỏi 1 lần cho cả lượt tải.
--   * xem_duoc_nhan_su(sale_id) từng dòng → tính sẵn danh sách nhân sự được xem 1 lần (ds_nhan_su_xem_duoc),
--     rồi so sale_id với danh sách đó. sale_id luôn là mã nhân sự có thật (khoá ngoại tới profiles);
--     khách chưa có sale (sale_id trống) giữ đúng như cũ bằng (select xem_duoc_nhan_su(null)).
--   * exists (khách của dòng này xem được không) từng dòng → customer_id in (danh sách khách xem được),
--     database lấy danh sách khách 1 lần rồi tra nhanh.
-- Dùng ALTER POLICY: chỉ thay điều kiện, giữ nguyên tên, loại lệnh và nhóm người áp dụng của từng quyền.

-- 1) Danh sách nhân sự người đang đăng nhập được xem (theo đúng hàm xem_duoc_nhan_su)
create or replace function ds_nhan_su_xem_duoc()
returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(p.id), '{}') from profiles p where xem_duoc_nhan_su(p.id)
$$;
revoke all on function ds_nhan_su_xem_duoc() from public, anon;
grant execute on function ds_nhan_su_xem_duoc() to authenticated, service_role;

-- 2) Khách hàng
alter policy "customers_select" on customers
  using (
    (select is_admin())
    or sale_id = (select auth.uid())
    or sale_id is null
    or la_khach_chung(trang_thai_cham_soc, ngay_lien_he_gan_nhat, created_at)
  );

alter policy "customers_leader_select" on customers
  using (
    (select la_leader())
    and (sale_id in (select unnest(ds_nhan_su_xem_duoc()))
         or (sale_id is null and coalesce((select xem_duoc_nhan_su(null::uuid)), false)))
  );

-- 3) Nhật ký khách: xem được nếu xem được khách đó (như cũ)
alter policy "logs_select" on customer_logs
  using (customer_id in (select c.id from customers c));

-- 4) Lịch sử chăm sóc
alter policy "interactions_select" on customer_interactions
  using (
    (select is_admin())
    or customer_id in (select c.id from customers c where c.sale_id = (select auth.uid()))
  );

alter policy "interactions_leader_select" on customer_interactions
  using (
    (select la_leader())
    and customer_id in (
      select c.id from customers c
      where c.sale_id in (select unnest(ds_nhan_su_xem_duoc()))
         or (c.sale_id is null and coalesce((select xem_duoc_nhan_su(null::uuid)), false))
    )
  );

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- HOÀN TÁC (chỉ khi cần quay lại đúng như trước 04/12): bỏ dấu "--" ở các dòng dưới rồi chạy.
-- alter policy "customers_select" on customers using (is_admin() or (sale_id = auth.uid()) or (sale_id is null) or la_khach_chung(trang_thai_cham_soc, ngay_lien_he_gan_nhat, created_at));
-- alter policy "customers_leader_select" on customers using (la_leader() and xem_duoc_nhan_su(sale_id));
-- alter policy "logs_select" on customer_logs using (exists (select 1 from customers c where c.id = customer_logs.customer_id));
-- alter policy "interactions_select" on customer_interactions using (is_admin() or exists (select 1 from customers c where c.id = customer_interactions.customer_id and c.sale_id = auth.uid()));
-- alter policy "interactions_leader_select" on customer_interactions using (la_leader() and exists (select 1 from customers c where c.id = customer_interactions.customer_id and xem_duoc_nhan_su(c.sale_id)));
