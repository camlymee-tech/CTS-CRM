-- ============================================================
-- CTS CRM — Cập nhật 52: Leader quản lý nhiều phòng (SRS CRM-05) + chuyển khách rồi khoá tài khoản khi xoá nhân sự (CRM-13)
-- Chạy 1 lần trong Supabase SQL Editor (chạy lại nhiều lần cũng an toàn). Không xoá dữ liệu nào.
-- Chạy SAU migration 51. Sau khi chạy nhớ dán lại Edge Function quan-ly-tai-khoa (bản mới trong repo).
-- ============================================================

-- 1) Bảng "leader – các phòng quản lý". profiles.phong_ban của leader vẫn giữ (= phòng đầu tiên trong danh sách)
--    để các chức năng cũ (Tài liệu, Thông báo, báo cáo của sale) chạy như trước.
create table if not exists leader_phong_ban (
  leader_id uuid not null references profiles(id) on delete cascade,
  phong_ban text not null,
  created_at timestamptz not null default now(),
  primary key (leader_id, phong_ban)
);
alter table leader_phong_ban enable row level security;

drop policy if exists leader_pb_xem on leader_phong_ban;
create policy leader_pb_xem on leader_phong_ban for select using (auth.uid() is not null);
drop policy if exists leader_pb_ghi on leader_phong_ban;
create policy leader_pb_ghi on leader_phong_ban for all using (is_admin()) with check (is_admin());

revoke all on leader_phong_ban from anon;
grant select, insert, update, delete on leader_phong_ban to authenticated;

-- Leader hiện có: phòng ban đang ghi trên hồ sơ = phòng quản lý đầu tiên (không đổi gì quyền đang có)
insert into leader_phong_ban (leader_id, phong_ban)
select id, phong_ban from profiles where role = 'leader' and phong_ban is not null
on conflict do nothing;

-- 2) Quyền "leader xem nhân sự": thêm các phòng trong leader_phong_ban. Mọi quyền khác (khách, chăm sóc, đơn, mục tiêu…)
--    đều gọi hàm này nên tự áp dụng theo. Phần còn lại giữ NGUYÊN như bản đang chạy (đã xuất từ database ngày 08/12).
create or replace function xem_duoc_nhan_su(uid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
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
$$;

-- 3) Chuyển toàn bộ khách của một nhân sự cho người nhận rồi khoá tài khoản — trong MỘT giao dịch
--    (lỗi giữa chừng thì không đổi gì). Chỉ đổi người phụ trách khách; trạng thái, nguồn, tỉnh, ngày hẹn, báo giá,
--    lịch sử chăm sóc, cuộc gọi, nhật ký giữ nguyên. Ai được chọn ai làm người nhận: kiểm tra ở Edge Function.
create or replace function chuyen_khach_va_khoa(p_nguoi uuid, p_nhan uuid)
returns integer
language plpgsql security definer set search_path = public as $$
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
$$;
-- Chỉ Edge Function (service_role) được gọi — trình duyệt không gọi thẳng được
revoke all on function chuyen_khach_va_khoa(uuid, uuid) from public, anon, authenticated;
grant execute on function chuyen_khach_va_khoa(uuid, uuid) to service_role;

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- HOÀN TÁC (chỉ khi cần): bỏ dấu "--" ở các dòng dưới rồi chạy — quyền leader quay về đúng 1 phòng như trước.
-- create or replace function xem_duoc_nhan_su(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
--   select uid is not null and (is_admin() or uid = auth.uid() or exists (select 1 from profiles me, profiles t
--     where me.id = auth.uid() and me.role = 'leader' and coalesce(me.active, true) and me.phong_ban is not null and t.id = uid and t.phong_ban = me.phong_ban));
-- $$;
