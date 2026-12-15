-- Migration 59 — SRS.3 đợt 2: Báo cáo Marketing (CRM-22, CRM-23.01), Đánh giá NV mới chỉ đo khách Tự tìm (CRM-21.02),
-- số liệu team của sale có thêm phân loại khách (để Tổng quan / Báo cáo mục tiêu lọc được — CRM-20.01, CRM-21.01).
-- Cần chạy SAU migration 57. Chạy lại nhiều lần vẫn an toàn.

-- ===== 1. Báo cáo Marketing =====
-- Trả số liệu GỌN (đã gom nhóm), không trả từng khách → ít dữ liệu tải (Egress gói miễn phí).
--   p_tu, p_den: ngày tạo khách (giờ Việt Nam), tính cả 2 đầu; null = không giới hạn ("Tất cả").
--   Nhóm khách (cohort) = khách Marketing TẠO trong khoảng [đầu ngày p_tu, hết ngày p_den).
--   Cuối kỳ = hết ngày p_den, nhưng kỳ đang chạy thì = lúc xem (now()). Trạng thái của khách lấy TẠI cuối kỳ,
--   dựng lại từ nhật ký "Đổi trạng thái" (chi_tiet "mã cũ → mã mới"), không lấy trạng thái hiện tại.
--   Thời gian xử lý = lần ĐẦU TIÊN rời "Chưa liên hệ" − lúc tạo khách; chỉ tính khi lần đó ≤ cuối kỳ (không có → không tính, không coi là 0).
--   Số lần thu hồi = số dòng nhật ký "Chuyển sale phụ trách" do tài khoản Marketing làm, trên khách Marketing, trong kỳ
--   (từ đầu ngày p_tu đến cuối kỳ), đếm cho sale BỊ thu hồi (sale_cu) — kể cả khi người đó không còn khách nào.
-- Phạm vi: Quản trị + Marketing = toàn bộ khách Marketing; Leader = khách của nhân sự mình xem được; Sale / khác = bị chặn.
-- Kết quả: { cuoi_ky, nhom: [[sale_id, nguon_mkt, khu_vuc, trang_thai_cuoi_ky, so_khach, tong_giay, so_khach_co_giay], …],
--            thu_hoi: [[sale_cu, so_lan], …] }
create or replace function public.bao_cao_marketing(p_tu date, p_den date)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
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

revoke all on function public.bao_cao_marketing(date, date) from public, anon;
grant execute on function public.bao_cao_marketing(date, date) to authenticated, service_role;

-- ===== 2. Đánh giá NV mới: bỏ khách Marketing khỏi các chỉ số về khách (CRM-21.02) =====
-- Giữ nguyên mọi thứ khác của migration 55 (kỳ, mốc cắt, quyền, mục tiêu nhập tay). Dùng "không phải khách Marketing"
-- (thay vì "là khách Tự tìm") để nhật ký của khách đã xoá vẫn tính như trước → kết quả cũ không đổi.
create or replace function public.danh_gia_nv_moi(p_user uuid, p_tu timestamp with time zone, p_den timestamp with time zone)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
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

revoke all on function public.danh_gia_nv_moi(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.danh_gia_nv_moi(uuid, timestamptz, timestamptz) to authenticated, service_role;

-- ===== 3. Số liệu team của sale: thêm phân loại khách =====
-- Đổi kiểu kết quả nên phải xoá rồi tạo lại (web cũ gọi hàm này vẫn chạy: chỉ có thêm cột cuối).
drop function if exists public.team_khach();
create function public.team_khach()
 returns table(id uuid, sale_id uuid, trang_thai_cham_soc text, created_at timestamp with time zone, ngay_lien_he_gan_nhat text, phan_loai text)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select c.id, c.sale_id, c.trang_thai_cham_soc::text, c.created_at, c.ngay_lien_he_gan_nhat::text, c.phan_loai
  from customers c
  join profiles t on t.id = c.sale_id
  join profiles me on me.id = auth.uid() and coalesce(me.active, true)
    and me.phong_ban is not null and t.phong_ban = me.phong_ban
  order by c.id;
$function$;

revoke all on function public.team_khach() from public, anon;
grant execute on function public.team_khach() to authenticated, service_role;
