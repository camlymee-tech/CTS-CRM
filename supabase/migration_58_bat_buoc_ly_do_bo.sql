-- Migration 58 — SRS.3 CRM-18.01: bắt buộc Lý do bỏ + Ghi chú KH bỏ khi chuyển khách sang "KH bỏ".
-- CHẠY CÙNG LÚC đưa web mới lên (web cũ chưa có ô Lý do bỏ → chạy sớm thì sale không chuyển được sang KH bỏ).
-- Cần chạy migration 57 trước. Chạy lại nhiều lần vẫn an toàn (create or replace).
--
-- Quy tắc (quyết định Q05 ngày 15/12/2026):
--   - Chuyển MỚI sang "KH bỏ" (trạng thái cũ không phải bỏ) → phải có đủ lý do + ghi chú (không chỉ khoảng trắng).
--   - Đang ở "KH bỏ" mà sửa lý do / ghi chú → vẫn phải đủ cả hai.
--   - Khách đang bỏ từ trước (chưa có lý do) mà không đụng tới → không bị bắt nhập. Rời khỏi bỏ → giữ lý do cũ.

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

revoke all on function public.kiem_tra_khach_srs3() from public, anon;
