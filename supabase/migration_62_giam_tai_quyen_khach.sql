-- ============================================================
-- CTS CRM — Cập nhật 62: Giảm tải khi kiểm tra quyền xem khách (sự cố treo CRM 28/12)
-- Chạy trong Supabase SQL Editor (chạy lại nhiều lần cũng an toàn). Không sửa / xoá dữ liệu nào.
-- ============================================================
-- Quyền xem khách gọi hàm la_khach_chung() cho TỪNG khách (~19.700 lần mỗi lượt tải), dù hiện không trạng thái nào
-- cài "thành khách chung sau X ngày" nên hàm luôn trả về "không". Đo 28/12 lúc database quá tải: 1.286 ms → 9 ms.
--
-- Sửa: chỉ gọi la_khach_chung() với khách có trạng thái ĐANG cài số ngày thành khách chung.
-- KHÔNG đổi ai được xem gì: trạng thái chưa cài số ngày thì hàm vốn đã trả "không"; sau này cài thì chạy như cũ.

set lock_timeout = '5s';   -- không chờ khoá lâu làm kẹt người đang dùng; báo lỗi lock timeout thì chạy lại

alter policy "customers_select" on public.customers
  using (
    (select is_admin())
    or sale_id = (select auth.uid())
    or sale_id is null
    or (
      trang_thai_cham_soc in (select s.ma from public.customer_statuses s where s.chung_sau_ngay is not null)
      and la_khach_chung(trang_thai_cham_soc, ngay_lien_he_gan_nhat, created_at)
    )
  );

reset lock_timeout;

-- ------------------------------------------------------------
-- HOÀN TÁC (chỉ khi cần): bỏ dấu "--" ở dòng dưới rồi chạy.
-- alter policy "customers_select" on public.customers using ((select is_admin()) or sale_id = (select auth.uid()) or sale_id is null or la_khach_chung(trang_thai_cham_soc, ngay_lien_he_gan_nhat, created_at));
