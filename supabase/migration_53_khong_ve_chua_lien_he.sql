-- ============================================================
-- CTS CRM — Cập nhật 53: Không cho quay lại trạng thái "Chưa liên hệ" (SRS.1 CRM-04.7)
-- Chạy 1 lần trong Supabase SQL Editor của dự án CTS CRM (chạy lại nhiều lần cũng an toàn). Không sửa / xoá dữ liệu nào.
-- ============================================================
-- Cuộc gọi Callio không lưu trong database, nên database dựa vào NHẬT KÝ đổi trạng thái (customer_logs):
-- khách từng được chuyển "Chưa liên hệ → trạng thái khác" (bất kỳ lúc nào) thì không đổi về "Chưa liên hệ" được nữa.
-- Từ bản mới, muốn rời "Chưa liên hệ" phải có cuộc gọi nghe máy (hoặc quản lý mở khoá tay).
-- Chỉ kiểm tra khi trạng thái THỰC SỰ đổi về "Chưa liên hệ" — sửa thông tin khác vẫn lưu bình thường.
-- Bị chặn thì cả lần lưu bị huỷ (không lưu một phần).

-- Trạng thái "Chưa liên hệ": nhận theo tên giống app (lib/nhacViec.js → maChuaLienHe); nhận cả mã lẫn tên
create or replace function la_tt_chua_lien_he(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select p is not null and exists (
    select 1 from customer_statuses s
    where (s.ma = p or s.ten = p) and lower(s.ten) ~ '^(chưa liên hệ|chua lien he)'
  );
$$;
revoke all on function la_tt_chua_lien_he(text) from public, anon;
grant execute on function la_tt_chua_lien_he(text) to authenticated, service_role;

create or replace function chan_ve_chua_lien_he()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.trang_thai_cham_soc is distinct from old.trang_thai_cham_soc
     and la_tt_chua_lien_he(new.trang_thai_cham_soc)
     and not la_tt_chua_lien_he(old.trang_thai_cham_soc)
     and exists (
       select 1 from customer_logs l
       where l.customer_id = new.id and l.hanh_dong = 'Đổi trạng thái'
         and la_tt_chua_lien_he(split_part(l.chi_tiet, ' → ', 1))
         and not la_tt_chua_lien_he(split_part(l.chi_tiet, ' → ', 2))
     ) then
    raise exception 'KHONG_VE_CHUA_LIEN_HE: Khách đã được chuyển khỏi "Chưa liên hệ" nên không chọn lại trạng thái này được';
  end if;
  return new;
end;
$$;
revoke all on function chan_ve_chua_lien_he() from public, anon;

drop trigger if exists trg_chan_ve_chua_lien_he on customers;
create trigger trg_chan_ve_chua_lien_he before update on customers
  for each row execute procedure chan_ve_chua_lien_he();

create index if not exists customer_logs_customer_id_idx on customer_logs (customer_id);

notify pgrst, 'reload schema';

-- Kiểm tra: số khách đang bị chặn quay lại "Chưa liên hệ" (phải > 0 nếu đã có khách từng được chuyển đi)
select 'Trigger chặn quay lại' as hang_muc,
       (select count(*) from pg_trigger where tgname = 'trg_chan_ve_chua_lien_he')::text as ket_qua
union all
select 'Khách bị chặn quay lại Chưa liên hệ',
       (select count(distinct l.customer_id) from customer_logs l
        where l.hanh_dong = 'Đổi trạng thái'
          and la_tt_chua_lien_he(split_part(l.chi_tiet, ' → ', 1))
          and not la_tt_chua_lien_he(split_part(l.chi_tiet, ' → ', 2)))::text;

-- ------------------------------------------------------------
-- HOÀN TÁC (chỉ khi cần): bỏ dấu "--" ở các dòng dưới rồi chạy.
-- drop trigger if exists trg_chan_ve_chua_lien_he on customers;
-- drop function if exists chan_ve_chua_lien_he();
-- drop function if exists la_tt_chua_lien_he(text);
