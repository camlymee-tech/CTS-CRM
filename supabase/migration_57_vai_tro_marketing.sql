-- Migration 57 — SRS.3 đợt 1: vai trò Marketing, phân loại khách Marketing / Tự tìm, nguồn data MKT,
-- dịch vụ quan tâm (Ký gửi / Order), lý do bỏ, nhật ký chuyển sale có mã người + vai trò người làm.
-- Chạy lại nhiều lần vẫn an toàn (if not exists / drop … if exists / create or replace).
--
-- Quyết định đã chốt (15/12/2026): không có vai trò Trưởng bộ phận; chỉ Quản trị đổi được phân loại sau khi tạo;
-- khách cũ = Tự tìm, không tự điền nguồn / dịch vụ; Marketing chỉ thấy và thao tác khách Marketing.

-- ===== 1. Vai trò Marketing =====
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role = any (array['sale', 'leader', 'admin', 'marketing']));

create or replace function public.la_marketing()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (select 1 from profiles where id = auth.uid() and role = 'marketing' and coalesce(active, true));
$function$;

-- ===== 2. Cột mới trên khách hàng =====
-- Thêm cột kèm giá trị mặc định → mọi khách đang có thành 'tu_tim'. Chạy lại không đụng khách Marketing đã tạo.
alter table public.customers add column if not exists phan_loai text not null default 'tu_tim';
alter table public.customers add column if not exists nguon_mkt text;      -- Nguồn data MKT (chỉ khách Marketing)
alter table public.customers add column if not exists ly_do_bo text;       -- Lý do bỏ (khi chuyển sang KH bỏ)
alter table public.customers add column if not exists ghi_chu_bo text;     -- Ghi chú KH bỏ

alter table public.customers drop constraint if exists customers_phan_loai_check;
alter table public.customers add constraint customers_phan_loai_check check (phan_loai in ('marketing', 'tu_tim'));
alter table public.customers drop constraint if exists customers_nguon_mkt_check;
alter table public.customers add constraint customers_nguon_mkt_check
  check (nguon_mkt is null or nguon_mkt in ('facebook', 'zalo', 'hotline', 'event'));
-- Mỗi loại dùng ô nguồn riêng, không lẫn: khách Tự tìm không có nguồn MKT, khách Marketing không có nguồn tự tìm
alter table public.customers drop constraint if exists customers_nguon_theo_loai_check;
alter table public.customers add constraint customers_nguon_theo_loai_check
  check ((phan_loai = 'marketing' and kenh_nguon is null) or (phan_loai = 'tu_tim' and nguon_mkt is null));
alter table public.customers drop constraint if exists customers_ly_do_bo_check;
alter table public.customers add constraint customers_ly_do_bo_check
  check (ly_do_bo is null or ly_do_bo in ('khong_tiem_nang', 'ly_do_khac'));
-- Dịch vụ quan tâm: dùng lại cột dich_vu (mảng, đang trống ở mọi khách) — chỉ Ký gửi / Order, tối đa 1 giá trị
alter table public.customers drop constraint if exists customers_dich_vu_check;
alter table public.customers add constraint customers_dich_vu_check
  check (dich_vu is null or (dich_vu <@ array['ky_gui', 'order']::text[] and cardinality(dich_vu) <= 1));

create index if not exists idx_customers_phan_loai_tao on public.customers (phan_loai, created_at);

-- ===== 3. Trạng thái "KH bỏ" (nhận theo tên, như la_tt_chua_lien_he) =====
create or replace function public.la_tt_bo(p text)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select p is not null and exists (
    select 1 from customer_statuses s
    where (s.ma = p or s.ten = p) and lower(s.ten) ~ '(^|\s)(bỏ|bo)(\s|$)'
  );
$function$;

-- ===== 4. Kiểm tra khi tạo / sửa khách (database chặn, không chỉ giao diện) =====
create or replace function public.kiem_tra_khach_srs3()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
    -- Khách Marketing luôn tạo qua form: bắt buộc nguồn MKT, dịch vụ quan tâm, sale phụ trách
    -- (khách Tự tìm không bắt ở đây vì file tải lên theo mẫu SRS.1 không có cột dịch vụ — form vẫn bắt)
    if new.phan_loai = 'marketing' then
      if new.nguon_mkt is null then raise exception 'THIEU_NGUON: Cần chọn Nguồn data MKT'; end if;
      if coalesce(cardinality(new.dich_vu), 0) = 0 then raise exception 'THIEU_DICH_VU: Cần chọn Dịch vụ quan tâm'; end if;
      if new.sale_id is null then raise exception 'THIEU_SALE: Cần chọn Sale phụ trách'; end if;
    end if;
    return new;
  end if;

  -- Sửa: chỉ Quản trị đổi được phân loại
  if new.phan_loai is distinct from old.phan_loai and v_nguoi and not is_admin() then
    raise exception 'PHAN_LOAI: Chỉ Quản trị mới đổi được phân loại khách';
  end if;
  if new.phan_loai = 'marketing' and new.nguon_mkt is null
     and (new.phan_loai is distinct from old.phan_loai or old.nguon_mkt is not null) then
    raise exception 'THIEU_NGUON: Khách Marketing cần có Nguồn data MKT';
  end if;
  -- Bắt buộc lý do khi chuyển sang "KH bỏ": migration 58 thêm vào hàm này (chạy cùng lúc đưa web mới lên,
  -- vì web cũ chưa có ô Lý do bỏ)
  return new;
end;
$function$;

drop trigger if exists trg_kiem_tra_khach_srs3 on public.customers;
create trigger trg_kiem_tra_khach_srs3 before insert or update on public.customers
  for each row execute function kiem_tra_khach_srs3();

-- ===== 5. Nhật ký: lưu mã sale cũ / mới và vai trò người làm (để đếm "Số lần thu hồi KH") =====
alter table public.customer_logs add column if not exists sale_cu uuid;
alter table public.customer_logs add column if not exists sale_moi uuid;
alter table public.customer_logs add column if not exists vai_tro text;   -- vai trò người bấm tại thời điểm ghi
create index if not exists idx_logs_hanh_dong_tao on public.customer_logs (hanh_dong, created_at);

create or replace function public.ghi_nhat_ky_khach()
 returns trigger
 language plpgsql
 security definer
as $function$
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

-- ===== 6. Quyền (RLS) =====
-- 6a. Chặn cứng: tài khoản Marketing KHÔNG bao giờ thấy / sửa / tạo khách Tự tìm (kể cả khách chưa gán sale,
--     khách chung — các quy tắc cũ cho mọi người xem nhóm này). RESTRICTIVE = AND với mọi quy tắc khác.
drop policy if exists customers_chan_mkt on public.customers;
create policy customers_chan_mkt on public.customers as restrictive for all to public
  using (not (select la_marketing()) or phan_loai = 'marketing')
  with check (not (select la_marketing()) or phan_loai = 'marketing');

-- 6b. Marketing thao tác như quản trị trên khách Marketing (xem, tạo, sửa, giao sale, xoá)
drop policy if exists customers_mkt_select on public.customers;
create policy customers_mkt_select on public.customers as permissive for select to public
  using ((select la_marketing()) and phan_loai = 'marketing');
drop policy if exists customers_mkt_insert on public.customers;
create policy customers_mkt_insert on public.customers as permissive for insert to public
  with check ((select la_marketing()) and phan_loai = 'marketing');
drop policy if exists customers_mkt_update on public.customers;
create policy customers_mkt_update on public.customers as permissive for update to public
  using ((select la_marketing()) and phan_loai = 'marketing')
  with check ((select la_marketing()) and phan_loai = 'marketing');
drop policy if exists customers_mkt_delete on public.customers;
create policy customers_mkt_delete on public.customers as permissive for delete to public
  using ((select la_marketing()) and phan_loai = 'marketing');

-- 6c. Lượt chăm sóc, đơn dịch vụ của khách Marketing (bảng nhật ký, vấn đề, báo giá, cuộc gọi, hợp đồng
--     đã dựa vào quyền xem khách nên tự đúng)
drop policy if exists interactions_mkt_select on public.customer_interactions;
create policy interactions_mkt_select on public.customer_interactions as permissive for select to public
  using ((select la_marketing()) and customer_id in (select c.id from customers c where c.phan_loai = 'marketing'));
drop policy if exists interactions_mkt_insert on public.customer_interactions;
create policy interactions_mkt_insert on public.customer_interactions as permissive for insert to public
  with check ((select la_marketing()) and customer_id in (select c.id from customers c where c.phan_loai = 'marketing'));
drop policy if exists orders_mkt_select on public.orders;
create policy orders_mkt_select on public.orders as permissive for select to public
  using ((select la_marketing()) and customer_id in (select c.id from customers c where c.phan_loai = 'marketing'));
drop policy if exists order_items_mkt_select on public.order_items;
create policy order_items_mkt_select on public.order_items as permissive for select to public
  using ((select la_marketing()) and exists (
    select 1 from orders o join customers c on c.id = o.customer_id
    where o.id = order_items.order_id and c.phan_loai = 'marketing'));

-- ===== 7. Tra trùng số điện thoại: Marketing không thấy thông tin khách Tự tìm =====
-- (vẫn biết số đó thuộc khách đã chốt để không tạo trùng, nhưng không thấy tên / sale / trạng thái)
create or replace function public.tim_khach_theo_sdt(p_sdt text)
 returns table(id uuid, da_chot boolean, xem_duoc boolean, thong_tin jsonb)
 language sql
 security definer
 set search_path to 'public'
as $function$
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

create or replace function public.ho_so_trung_sdt(p_sdt text)
 returns table(id uuid, ten_khach text, sale_ten text, phong_ban text, trang_thai text, da_chot boolean, lien_he_gan_nhat date, ngay_tao timestamp with time zone, xem_duoc boolean)
 language sql
 security definer
 set search_path to 'public'
as $function$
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

-- ===== 8. Quyền gọi hàm (như các hàm khác: chỉ người đã đăng nhập / máy chủ) =====
revoke all on function public.la_marketing() from public, anon;
revoke all on function public.la_tt_bo(text) from public, anon;
revoke all on function public.kiem_tra_khach_srs3() from public, anon;
grant execute on function public.la_marketing() to authenticated, service_role;
grant execute on function public.la_tt_bo(text) to authenticated, service_role;
revoke all on function public.tim_khach_theo_sdt(text) from public, anon;
revoke all on function public.ho_so_trung_sdt(text) from public, anon;
grant execute on function public.tim_khach_theo_sdt(text) to authenticated, service_role;
grant execute on function public.ho_so_trung_sdt(text) to authenticated, service_role;
