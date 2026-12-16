-- Migration 60 — Khoá Phân loại + Nguồn data MKT (yêu cầu 16/12/2026, thay quyết định Q01 của SRS.3).
-- Phân loại (Marketing / Tự tìm) đặt theo tài khoản người tạo, sau đó KHÔNG AI đổi được, kể cả Quản trị.
-- Nguồn data MKT (nguon_mkt, khách Marketing): chỉ tài khoản Marketing đổi được.
-- Nguồn tự tìm (kenh_nguon, khách Tự tìm): giữ như cũ — ai sửa được khách (sale / leader / quản trị) thì đổi được.
-- Dịch vụ quan tâm (dich_vu) không còn bắt buộc khi tạo khách Marketing.
-- Máy chủ (SQL Editor / service_role, auth.uid() null) không bị chặn — để sửa dữ liệu nhập nhầm khi thật cần.
-- Thay hàm trigger kiem_tra_khach_srs3 (bản migration 58, sửa đoạn PHAN_LOAI, bỏ THIEU_DICH_VU, thêm đoạn KHOA_NGUON). Cần chạy 57, 58 trước.
-- Chạy lại nhiều lần vẫn an toàn (create or replace).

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

revoke all on function public.kiem_tra_khach_srs3() from public, anon;
