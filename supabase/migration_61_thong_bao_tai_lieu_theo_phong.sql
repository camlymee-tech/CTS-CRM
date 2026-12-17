-- Migration 61: thông báo "tài liệu mới" chỉ gửi cho người được xem tài liệu (17/12/2026)
--
-- Lỗi cũ: tạo tài liệu "Chỉ một số phòng ban" nhưng thông báo (tiêu đề + mô tả ngắn) vẫn hiện cho cả công ty,
-- vì trigger notify_new_document không chép cột phong_ban của tài liệu sang thông báo.
-- Sửa: chép phong_ban sang. Ai thấy thông báo do RLS notifications_select quyết định (thay_pham_vi(phong_ban)),
-- giống hệt cách RLS documents_select quyết định ai xem được tài liệu.
-- Tài liệu "Toàn công ty" (phong_ban null) → thông báo vẫn null → cả công ty thấy như cũ.
-- Thông báo đã tạo trước đây không đổi (lúc chạy migration này chưa có tài liệu nào giới hạn phòng ban).
--
-- Chạy lại nhiều lần vẫn an toàn (create or replace).

create or replace function public.notify_new_document()
 returns trigger
 language plpgsql
 security definer
as $function$
declare
  ten_danh_muc text;
begin
  ten_danh_muc := case new.danh_muc
    when 'quy_dinh' then 'Quy định mới'
    when 'chinh_sach' then 'Chính sách mới'
    when 'dao_tao_sale' then 'Tài liệu đào tạo mới'
    when 'kiem_tra' then 'Bài kiểm tra mới'
    when 'tai_lieu_cong_viec' then 'Tài liệu mới'
    else coalesce((select label from document_categories where value = new.danh_muc), 'Tài liệu mới') end;

  insert into notifications (loai, tieu_de, noi_dung, created_by, phong_ban)
  values (
    'tai_lieu',
    ten_danh_muc || ': ' || new.tieu_de,
    coalesce(new.mo_ta, 'Vào mục Tài liệu để xem chi tiết.'),
    new.created_by,
    nullif(new.phong_ban, '{}')
  );
  return new;
end;
$function$;

-- Giữ đúng quyền như các hàm khác: chỉ authenticated / service_role
revoke all on function public.notify_new_document() from public, anon;
grant execute on function public.notify_new_document() to authenticated, service_role;
