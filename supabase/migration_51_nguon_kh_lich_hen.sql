-- ============================================================
-- CTS CRM — Cập nhật 51: Nguồn khách hàng (Facebook / Shopee / Tiktok / Website) + bắt buộc ngày hẹn khi chuyển
-- sang "KH đã gửi báo giá" / "KH hẹn đi đơn" (SRS CRM-02, CRM-04)
-- Chạy 1 lần trong Supabase SQL Editor (chạy lại nhiều lần cũng an toàn). Không sửa / xoá dữ liệu cũ nào.
-- ============================================================

-- 1) Cột mới "Nguồn khách hàng" — khác cột nguon_khach cũ (Giới thiệu / Tự tìm / Marketing / Khác), cột cũ giữ nguyên.
--    Khách cũ để trống (null), không tự điền.
alter table customers add column if not exists kenh_nguon text;

alter table customers drop constraint if exists customers_kenh_nguon_check;
alter table customers add constraint customers_kenh_nguon_check
  check (kenh_nguon is null or kenh_nguon in ('facebook', 'shopee', 'tiktok', 'website'));

-- 2) Chuyển khách sang trạng thái "đã gửi báo giá" hoặc "hẹn đi đơn" thì phải có ngày Chăm sóc tiếp theo.
--    Chỉ kiểm tra khi trạng thái THỰC SỰ đổi — sửa thông tin khác của khách cũ (đang ở trạng thái này mà chưa có ngày)
--    vẫn lưu được bình thường. Nhận diện trạng thái theo tên giống app (lib/nhacViec.js → maCanGoiLai).
create or replace function kiem_tra_ngay_hen_khi_doi_trang_thai()
returns trigger language plpgsql set search_path = public as $$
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
$$;
revoke all on function kiem_tra_ngay_hen_khi_doi_trang_thai() from public, anon;

drop trigger if exists trg_kiem_tra_ngay_hen on customers;
create trigger trg_kiem_tra_ngay_hen before update on customers
  for each row execute procedure kiem_tra_ngay_hen_khi_doi_trang_thai();

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- HOÀN TÁC (chỉ khi cần): bỏ dấu "--" ở các dòng dưới rồi chạy. Cột kenh_nguon giữ lại để không mất dữ liệu đã nhập.
-- drop trigger if exists trg_kiem_tra_ngay_hen on customers;
-- drop function if exists kiem_tra_ngay_hen_khi_doi_trang_thai();
