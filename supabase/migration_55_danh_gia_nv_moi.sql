-- ============================================================
-- CTS CRM — Cập nhật 55: Báo cáo "Đánh giá nhân viên mới" (SRS.2, CRM-15)
-- Chạy 1 lần trong Supabase SQL Editor của dự án CTS CRM (chạy lại nhiều lần cũng an toàn). Không sửa / xoá dữ liệu cũ.
-- ============================================================

-- 1) Sản lượng KG / M3 nhập tay cho từng kỳ đánh giá (1, 2, 3) của từng nhân viên. Để trống (null) = chưa nhập, khác 0.
create table if not exists san_luong_nv_moi (
  user_id uuid not null references profiles(id) on delete cascade,
  ky smallint not null check (ky between 1 and 3),
  kg numeric(12, 2) check (kg >= 0),
  m3 numeric(12, 2) check (m3 >= 0),
  nguoi_sua uuid references profiles(id),
  updated_at timestamptz not null default now(),
  primary key (user_id, ky)
);
alter table san_luong_nv_moi enable row level security;

-- Ai được nhập: quản trị, hoặc leader của phòng nhân viên đó (không tự nhập cho chính mình)
create or replace function nhap_duoc_san_luong(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select uid is not null and (
    is_admin()
    or (
      uid <> auth.uid()
      and exists (select 1 from profiles me where me.id = auth.uid() and me.role = 'leader' and coalesce(me.active, true))
      and xem_duoc_nhan_su(uid)
    )
  );
$$;
revoke all on function nhap_duoc_san_luong(uuid) from public, anon;
grant execute on function nhap_duoc_san_luong(uuid) to authenticated, service_role;

drop policy if exists san_luong_xem on san_luong_nv_moi;
create policy san_luong_xem on san_luong_nv_moi for select using (xem_duoc_nhan_su(user_id));
drop policy if exists san_luong_them on san_luong_nv_moi;
create policy san_luong_them on san_luong_nv_moi for insert with check (nhap_duoc_san_luong(user_id));
drop policy if exists san_luong_sua on san_luong_nv_moi;
create policy san_luong_sua on san_luong_nv_moi for update
  using (nhap_duoc_san_luong(user_id)) with check (nhap_duoc_san_luong(user_id));
drop policy if exists san_luong_xoa on san_luong_nv_moi;
create policy san_luong_xoa on san_luong_nv_moi for delete using (nhap_duoc_san_luong(user_id));

revoke all on san_luong_nv_moi from anon;
grant select, insert, update, delete on san_luong_nv_moi to authenticated;

-- Người sửa + giờ sửa do database tự ghi (trình duyệt không gửi giả được)
create or replace function ghi_nguoi_sua_san_luong()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.nguoi_sua := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function ghi_nguoi_sua_san_luong() from public, anon;
drop trigger if exists trg_ghi_nguoi_sua_san_luong on san_luong_nv_moi;
create trigger trg_ghi_nguoi_sua_san_luong before insert or update on san_luong_nv_moi
  for each row execute procedure ghi_nguoi_sua_san_luong();

-- 2) Số liệu thô để tính đánh giá của 1 nhân viên trong khoảng [p_tu, p_den):
--    logs     = mọi nhật ký "Đổi trạng thái" (của bất kỳ ai, trước p_den) của những khách mà nhân viên này
--               đã đổi trạng thái trong khoảng — cần cả lịch sử cũ để biết trạng thái tại cuối mỗi kỳ.
--               Mỗi dòng: [mã khách, người đổi, "cũ → mới", thời điểm, mã nhật ký]. Không có tên / SĐT khách.
--    muc_tieu = mục tiêu Checklist của nhân viên: [ngày, loại, số]. 'kh_nghe_may' = số sale tự gõ (muc_tieu_so);
--               'lien_he_lai' = số khách đã chọn cần liên hệ lại trong ngày (muc_tieu_ngay) — đúng như màn Checklist hiện.
-- Kiểm tra quyền xem nhân viên bằng xem_duoc_nhan_su (admin: tất cả, leader: phòng quản lý, sale: chính mình).
create or replace function danh_gia_nv_moi(p_user uuid, p_tu timestamptz, p_den timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
$$;
revoke all on function danh_gia_nv_moi(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function danh_gia_nv_moi(uuid, timestamptz, timestamptz) to authenticated, service_role;

create index if not exists customer_logs_user_hanh_dong_idx on customer_logs (user_id, hanh_dong, created_at);

notify pgrst, 'reload schema';

-- Kiểm tra: cả 3 dòng phải ra 1
select 'Bảng sản lượng' as hang_muc, count(*)::text as ket_qua from pg_tables where tablename = 'san_luong_nv_moi'
union all
select 'Hàm danh_gia_nv_moi', count(*)::text from pg_proc where proname = 'danh_gia_nv_moi'
union all
select 'Trigger người sửa', count(*)::text from pg_trigger where tgname = 'trg_ghi_nguoi_sua_san_luong';

-- ------------------------------------------------------------
-- HOÀN TÁC (chỉ khi cần — XOÁ luôn số sản lượng đã nhập): bỏ dấu "--" ở các dòng dưới rồi chạy.
-- drop function if exists danh_gia_nv_moi(uuid, timestamptz, timestamptz);
-- drop table if exists san_luong_nv_moi;
-- drop function if exists ghi_nguoi_sua_san_luong();
-- drop function if exists nhap_duoc_san_luong(uuid);
