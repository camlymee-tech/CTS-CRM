-- ============================================================
-- CTS CRM — Cập nhật 63: Tra trùng số điện thoại nhanh hơn
-- Chạy trong Supabase SQL Editor (chạy lại nhiều lần cũng an toàn). Không sửa / xoá dữ liệu nào.
-- ============================================================
-- Mỗi lần mở hồ sơ khách, gõ số điện thoại để tìm / thêm khách, database phải chuẩn hoá lại số của cả ~19.700 khách
-- (đo 28/12: 47 ms mỗi lần, ~2.800 lần mở hồ sơ / ngày). Chỉ mục này lưu sẵn số đã chuẩn hoá để tra thẳng.
-- Dùng cho: ho_so_trung_sdt, tim_khach_theo_sdt, sdt_da_co, chan_trung_sdt. Kết quả tra không đổi.

set lock_timeout = '5s';   -- không chờ khoá lâu làm kẹt người đang dùng; báo lỗi lock timeout thì chạy lại

create index if not exists idx_customers_sdt_chuan on public.customers (public.chuan_hoa_sdt(sdt));
analyze public.customers;

reset lock_timeout;

-- HOÀN TÁC (chỉ khi cần): drop index if exists public.idx_customers_sdt_chuan;
