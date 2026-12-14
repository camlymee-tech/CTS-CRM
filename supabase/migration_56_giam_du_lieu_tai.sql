-- ============================================================
-- CTS CRM — Cập nhật 56: giảm dữ liệu tải về (Egress của gói Supabase miễn phí)
-- Chạy 1 lần trong Supabase SQL Editor của dự án CTS CRM (chạy lại nhiều lần cũng an toàn). Không sửa / xoá dữ liệu.
-- Chỉ THÊM hàm / chỉ mục mới; hàm cũ tom_tat_khach() giữ nguyên (trình duyệt còn bản web cũ vẫn chạy được).
-- Cả 2 hàm chạy bằng quyền người gọi (không security definer) → vẫn chịu đúng RLS như khi đọc thẳng bảng.
-- ============================================================

-- 1) Ngày đổi trạng thái gần nhất của từng khách đang ở các trạng thái truyền vào (p_ma).
--    Dùng cho "Cảnh báo quá hạn" (Checklist) và số đỏ trên menu: trước đây tải cả ~7.000 dòng nhật ký "Đổi trạng thái"
--    chỉ để lấy ngày mới nhất của vài chục khách đang ở trạng thái báo giá / hẹn đi đơn.
create or replace function public.moc_doi_trang_thai(p_ma text[])
returns table (customer_id uuid, hanh_dong text, created_at timestamptz)
language sql stable set search_path = public as $$
  select l.customer_id, 'Đổi trạng thái'::text, max(l.created_at)
  from customer_logs l
  join customers c on c.id = l.customer_id
  where l.hanh_dong = 'Đổi trạng thái'
    and c.trang_thai_cham_soc = any(p_ma)
  group by l.customer_id
$$;
revoke all on function public.moc_doi_trang_thai(text[]) from public, anon;
grant execute on function public.moc_doi_trang_thai(text[]) to authenticated, service_role;

-- 2) Tóm tắt khách cho trang Khách hàng (như tom_tat_khach, migration 49), nhưng chỉ cho khách có nhật ký / lượt chăm sóc
--    tạo từ p_tu trở đi (p_tu null = tất cả). Trả về { luc, tong_cs, ds }:
--      luc     = giờ của database lúc chạy (lần sau gửi lại làm p_tu, trình duyệt tự lùi vài phút cho chắc),
--      tong_cs = tổng số lượt chăm sóc người gọi xem được (trình duyệt so với số đang nhớ để biết có lượt bị xoá → tải lại hết),
--      ds      = mảng giống hệt tom_tat_khach(): [mã khách, nk hành động, nk người, nk thời gian, td loại, td sale, td nội dung, td thời gian, số lượt CS]
create or replace function public.tom_tat_khach_tu(p_tu timestamptz default null)
returns jsonb
language sql stable set search_path = public as $$
  with doi as (
    select l.customer_id from customer_logs l where p_tu is null or l.created_at >= p_tu
    union
    select i.customer_id from customer_interactions i where p_tu is null or i.created_at >= p_tu
  ),
  nk as (
    select distinct on (l.customer_id)
      l.customer_id, l.hanh_dong, l.user_id, to_json(l.created_at) #>> '{}' as created_at
    from customer_logs l
    where l.customer_id in (select doi.customer_id from doi)
    order by l.customer_id, l.created_at desc, l.id
  ),
  cs as (
    select i.*,
      coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') as tg
    from customer_interactions i
    where i.customer_id in (select doi.customer_id from doi)
  ),
  td as (
    select distinct on (cs.customer_id)
      cs.customer_id, coalesce(nullif(cs.loai, ''), 'khac') as loai, cs.sale_id, cs.noi_dung, cs.tg
    from cs
    order by cs.customer_id, cs.tg collate "C" desc, cs.ngay_thuc_hien desc, cs.id
  ),
  dem as (
    select cs.customer_id, count(*)::int as so from cs group by cs.customer_id
  ),
  ids as (
    select nk.customer_id from nk union select td.customer_id from td
  )
  select jsonb_build_object(
    'luc', to_json(now()) #>> '{}',
    'tong_cs', (select count(*) from customer_interactions),
    'ds', coalesce((
      select jsonb_agg(jsonb_build_array(
        ids.customer_id,
        nk.hanh_dong, nk.user_id, nk.created_at,
        td.loai, td.sale_id, td.noi_dung, td.tg,
        coalesce(dem.so, 0)
      ))
      from ids
      left join nk on nk.customer_id = ids.customer_id
      left join td on td.customer_id = ids.customer_id
      left join dem on dem.customer_id = ids.customer_id
    ), '[]'::jsonb)
  )
$$;
revoke all on function public.tom_tat_khach_tu(timestamptz) from public, anon;
grant execute on function public.tom_tat_khach_tu(timestamptz) to authenticated, service_role;

-- 3) "Dấu vân tay" danh sách khách người gọi xem được: số khách + mã băm SHA-256 của các mã khách (xếp theo mã, nối bằng dấu phẩy).
--    Trình duyệt tự tính lại trên danh sách đang nhớ: khớp → không cần tải lại cả danh sách ~9.000 mã khách (~160 KB) để biết
--    khách nào đã bị xoá / chuyển đi / mới được xem; lệch → mới tải danh sách mã để đối chiếu.
create or replace function public.van_tay_khach()
returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'so', count(*),
    'bam', encode(sha256(convert_to(coalesce(string_agg(c.id::text, ',' order by c.id), ''), 'UTF8')), 'hex')
  )
  from customers c
$$;
revoke all on function public.van_tay_khach() from public, anon;
grant execute on function public.van_tay_khach() to authenticated, service_role;

-- 4) Chỉ mục cho việc "chỉ tải khách thêm / sửa từ lần trước" (lọc theo updated_at; database tự ghi updated_at
--    mỗi lần thêm / sửa khách qua trigger trg_gen_ma_khach).
create index if not exists idx_customers_updated_at on public.customers (updated_at);
