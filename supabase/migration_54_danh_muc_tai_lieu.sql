-- Danh mục Tài liệu tuỳ chỉnh: thêm / đổi tên / xoá. Chạy nhiều lần không lỗi.
create table if not exists document_categories (
  value text primary key,
  label text not null,
  thu_tu int not null default 0,
  created_at timestamptz default now()
);
alter table document_categories enable row level security;
drop policy if exists document_categories_doc on document_categories;
drop policy if exists document_categories_ghi on document_categories;
create policy document_categories_doc on document_categories for select using (auth.uid() is not null);
create policy document_categories_ghi on document_categories for all using (is_admin()) with check (is_admin());

insert into document_categories (value, label, thu_tu) values
  ('tai_lieu_cong_viec', 'Tài liệu công việc', 1),
  ('dao_tao_sale', 'Đào tạo sale mới', 2),
  ('quy_dinh', 'Quy định công ty', 3),
  ('chinh_sach', 'Chính sách', 4),
  ('kiem_tra', 'Kiểm tra', 5)
on conflict (value) do nothing;

-- Bỏ giới hạn cũ "chỉ 5 danh mục" trên bảng documents
do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.documents'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%danh_muc%'
  loop
    execute format('alter table public.documents drop constraint %I', r.conname);
  end loop;
end $$;

-- Thông báo tài liệu mới: danh mục mới lấy theo tên danh mục
create or replace function notify_new_document()
returns trigger as $$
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

  insert into notifications (loai, tieu_de, noi_dung, created_by)
  values (
    'tai_lieu',
    ten_danh_muc || ': ' || new.tieu_de,
    coalesce(new.mo_ta, 'Vào mục Tài liệu để xem chi tiết.'),
    new.created_by
  );
  return new;
end;
$$ language plpgsql security definer;
