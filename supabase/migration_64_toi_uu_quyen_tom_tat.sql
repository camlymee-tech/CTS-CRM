-- ============================================================
-- CTS CRM — Cập nhật 64: làm nhẹ việc kiểm tra quyền + tóm tắt khách (tiếp theo sự cố chậm 28/12/2026)
-- Chạy trong Supabase SQL Editor của dự án CTS CRM (chạy lại nhiều lần cũng an toàn). KHÔNG sửa / xoá dữ liệu.
-- Ai xem được gì GIỮ NGUYÊN như trước, chỉ đổi cách tính.
--
-- Vì sao chậm: quyền xem nhật ký / chăm sóc / đơn / hợp đồng / báo giá / báo cáo ADS viết bằng câu hỏi lồng vào bảng khách
-- (rồi quyền của bảng khách lại lồng tiếp). Bảng ads_bao_cao đang trống mà database mất ~200 ms chỉ để lập kế hoạch.
-- Cách mới: hỏi một hàm trả "danh sách mã khách / mã đơn được xem", mỗi lệnh chỉ tính 1 lần.
-- ============================================================

begin;
set local lock_timeout = '5s';   -- không xếp hàng chờ khoá lâu làm kẹt người đang dùng: quá 5 giây thì thôi, chạy lại sau

-- 1) Nhân sự người gọi xem được: như cũ (đúng luật của xem_duoc_nhan_su) nhưng tính 1 lần, không gọi hàm cho từng người
create or replace function public.ds_nhan_su_xem_duoc()
returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(t.id), '{}')
  from profiles t
  where (select is_admin())
     or t.id = (select auth.uid())
     or ((select la_leader()) and t.phong_ban is not null and (
           t.phong_ban = (select me.phong_ban from profiles me where me.id = auth.uid())
           or t.phong_ban in (select l.phong_ban from leader_phong_ban l where l.leader_id = auth.uid())))
$$;

-- 2) Mã các khách người gọi XEM ĐƯỢC — phải luôn khớp các policy SELECT của bảng customers
--    (customers_select, customers_leader_select, customers_mkt_select, customers_chan_mkt). Sửa policy đó thì sửa cả hàm này.
create or replace function public.ds_khach_xem_duoc()
returns setof uuid
language plpgsql stable security definer set search_path = public as $$
declare
  v_xem uuid[];
begin
  if is_admin() then
    return query select c.id from customers c;
  elsif la_marketing() then
    return query select c.id from customers c where c.phan_loai = 'marketing';
  else
    v_xem := ds_nhan_su_xem_duoc() || auth.uid();
    return query
      select c.id from customers c where c.sale_id = any(v_xem)
      union all
      select c.id from customers c where c.sale_id is null
      union all
      -- khách chung: cùng điều kiện với hàm la_khach_chung, viết thẳng để không gọi hàm cho từng khách
      select c.id from customers c join customer_statuses s on s.ma = c.trang_thai_cham_soc
      where s.chung_sau_ngay is not null
        and coalesce(c.ngay_lien_he_gan_nhat, c.created_at::date) <= current_date - s.chung_sau_ngay
        and c.sale_id is not null and c.sale_id <> all(v_xem);
  end if;
end $$;

-- 3) Mã các khách người gọi PHỤ TRÁCH (của mình; leader: của phòng mình; marketing: khách Marketing) — dùng cho lượt chăm sóc
create or replace function public.ds_khach_phu_trach()
returns setof uuid
language plpgsql stable security definer set search_path = public as $$
declare
  v_xem uuid[];
begin
  if is_admin() then
    return query select c.id from customers c;
  elsif la_marketing() then
    return query select c.id from customers c where c.phan_loai = 'marketing';
  else
    v_xem := ds_nhan_su_xem_duoc() || auth.uid();
    return query select c.id from customers c where c.sale_id = any(v_xem);
  end if;
end $$;

-- 4) Mã các đơn của chính người gọi / các đơn người gọi xem được
create or replace function public.ds_don_cua_toi()
returns setof uuid
language sql stable security definer set search_path = public as $$
  select o.id from orders o where o.sale_id = auth.uid()
$$;

create or replace function public.ds_don_xem_duoc()
returns setof uuid
language plpgsql stable security definer set search_path = public as $$
declare
  v_xem uuid[];
begin
  if is_admin() then
    return query select o.id from orders o;
  elsif la_marketing() then
    return query select o.id from orders o
      where o.sale_id = auth.uid()
         or o.customer_id in (select c.id from customers c where c.phan_loai = 'marketing');
  else
    v_xem := ds_nhan_su_xem_duoc() || auth.uid();
    return query select o.id from orders o where o.sale_id = any(v_xem);
  end if;
end $$;

revoke all on function public.ds_nhan_su_xem_duoc(), public.ds_khach_xem_duoc(), public.ds_khach_phu_trach(),
  public.ds_don_cua_toi(), public.ds_don_xem_duoc() from public, anon;
grant execute on function public.ds_nhan_su_xem_duoc(), public.ds_khach_xem_duoc(), public.ds_khach_phu_trach(),
  public.ds_don_cua_toi(), public.ds_don_xem_duoc() to authenticated, service_role;

-- 5) Quyền XEM các bảng con: cùng người xem được như cũ
drop policy if exists logs_select on public.customer_logs;
create policy logs_select on public.customer_logs for select
  using ((select is_admin()) or customer_id in (select ds_khach_xem_duoc()));

drop policy if exists interactions_select on public.customer_interactions;
drop policy if exists interactions_leader_select on public.customer_interactions;
drop policy if exists interactions_mkt_select on public.customer_interactions;
create policy interactions_select on public.customer_interactions for select
  using ((select is_admin()) or customer_id in (select ds_khach_phu_trach()));

drop policy if exists issues_select on public.customer_issues;
create policy issues_select on public.customer_issues for select
  using ((select is_admin()) or customer_id in (select ds_khach_xem_duoc()));

drop policy if exists bao_gia_select on public.bao_gia;
create policy bao_gia_select on public.bao_gia for select to authenticated
  using ((select is_admin()) or customer_id in (select ds_khach_xem_duoc()));

drop policy if exists cuoc_goi_select on public.cuoc_goi;
create policy cuoc_goi_select on public.cuoc_goi for select
  using (customer_id in (select ds_khach_xem_duoc()));

drop policy if exists orders_select on public.orders;
drop policy if exists orders_leader_select on public.orders;
drop policy if exists orders_mkt_select on public.orders;
create policy orders_select on public.orders for select
  using (
    (select is_admin()) or sale_id = (select auth.uid())
    or ((select la_leader()) and sale_id in (select unnest(ds_nhan_su_xem_duoc())))
    or ((select la_marketing()) and customer_id in (select ds_khach_xem_duoc()))
  );
drop policy if exists orders_write on public.orders;
create policy orders_write on public.orders for all
  using ((select is_admin()) or sale_id = (select auth.uid()));

drop policy if exists order_items_select on public.order_items;
drop policy if exists order_items_leader_select on public.order_items;
drop policy if exists order_items_mkt_select on public.order_items;
create policy order_items_select on public.order_items for select
  using ((select is_admin()) or order_id in (select ds_don_xem_duoc()));
drop policy if exists order_items_write on public.order_items;
create policy order_items_write on public.order_items for all
  using ((select is_admin()) or order_id in (select ds_don_cua_toi()))
  with check ((select is_admin()) or order_id in (select ds_don_cua_toi()));

drop policy if exists contracts_select on public.contracts;
create policy contracts_select on public.contracts for select
  using ((select is_admin()) or customer_id in (select ds_khach_xem_duoc()));
drop policy if exists contracts_write on public.contracts;
create policy contracts_write on public.contracts for all
  using ((select is_admin()) or order_id in (select ds_don_cua_toi()))
  with check ((select is_admin()) or order_id in (select ds_don_cua_toi()));

drop policy if exists ads_bao_cao_select on public.ads_bao_cao;
create policy ads_bao_cao_select on public.ads_bao_cao for select
  using ((select is_admin()) or customer_id in (select ds_khach_xem_duoc()));
drop policy if exists ads_bao_cao_write on public.ads_bao_cao;
create policy ads_bao_cao_write on public.ads_bao_cao for all
  using ((select is_admin()) or contract_id in (select h.id from contracts h where h.order_id in (select ds_don_cua_toi())))
  with check ((select is_admin()) or contract_id in (select h.id from contracts h where h.order_id in (select ds_don_cua_toi())));

-- Thông báo: hỏi "tôi là ai, phòng nào" 1 lần thay vì từng dòng (cùng luật với hàm thay_pham_vi)
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select
  using (
    target_user_id = (select auth.uid())
    or created_by = (select auth.uid())
    or (target_user_id is null and (
          phong_ban is null or cardinality(phong_ban) = 0
          or (select is_admin())
          or (select phong_ban_cua_toi()) = any(phong_ban)))
  );

-- 6) Chỉ mục: lấy phần mới theo thời gian, và tải khách theo từng trang không phải xếp lại cả bảng mỗi trang
create index if not exists idx_logs_tao on public.customer_logs (created_at);
create index if not exists idx_interactions_tao on public.customer_interactions (created_at);
create index if not exists idx_customers_tao on public.customers (created_at desc, id);
drop index if exists public.customer_logs_customer_id_idx;   -- thừa: idx_logs_customer (customer_id, created_at) đã bao gồm

-- 7) Ngày đổi trạng thái gần nhất: đi từ vài chục khách cần xem → nhật ký của họ, thay vì đọc mọi nhật ký
create or replace function public.moc_doi_trang_thai(p_ma text[])
returns table (customer_id uuid, hanh_dong text, created_at timestamptz)
language sql stable set search_path = public as $$
  select c.id, 'Đổi trạng thái'::text, m.luc
  from customers c
  cross join lateral (
    select l.created_at as luc from customer_logs l
    where l.customer_id = c.id and l.hanh_dong = 'Đổi trạng thái' and l.created_at is not null
    order by l.created_at desc limit 1
  ) m
  where c.trang_thai_cham_soc = any(p_ma)
$$;

-- 8) Tóm tắt khách: cùng kết quả như migration 56. Có p_tu → chỉ đọc nhật ký / chăm sóc của các khách có hoạt động mới.
create or replace function public.tom_tat_khach_tu(p_tu timestamptz default null)
returns jsonb
language plpgsql stable set search_path = public as $$
declare
  v_ma uuid[];
  v_ds jsonb;
  v_tong bigint;
begin
  select count(*) into v_tong from customer_interactions;

  if p_tu is not null then
    select coalesce(array_agg(d.customer_id), '{}') into v_ma from (
      select l.customer_id from customer_logs l where l.created_at >= p_tu
      union
      select i.customer_id from customer_interactions i where i.created_at >= p_tu
    ) d;

    select jsonb_agg(jsonb_build_array(
        k.ma, nk.hanh_dong, nk.user_id, to_json(nk.created_at) #>> '{}',
        td.loai, td.sale_id, td.noi_dung, td.tg, coalesce(dem.so, 0)))
      into v_ds
    from unnest(v_ma) as k(ma)
    left join lateral (
      select l.hanh_dong, l.user_id, l.created_at from customer_logs l
      where l.customer_id = k.ma order by l.created_at desc, l.id limit 1
    ) nk on true
    left join lateral (
      select coalesce(nullif(i.loai, ''), 'khac') as loai, i.sale_id, i.noi_dung,
        coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') as tg
      from customer_interactions i where i.customer_id = k.ma
      order by coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') collate "C" desc,
        i.ngay_thuc_hien desc, i.id
      limit 1
    ) td on true
    left join lateral (
      select count(*)::int as so from customer_interactions i where i.customer_id = k.ma
    ) dem on true;
  else
    with nk as (
      select distinct on (l.customer_id) l.customer_id, l.hanh_dong, l.user_id, l.created_at
      from customer_logs l
      order by l.customer_id, l.created_at desc, l.id
    ),
    cs as (
      select i.customer_id, i.id, i.loai, i.sale_id, i.noi_dung, i.ngay_thuc_hien,
        coalesce(to_json(i.ngay_thuc_hien) #>> '{}', to_json(i.created_at) #>> '{}', '') as tg
      from customer_interactions i
    ),
    td as (
      select distinct on (cs.customer_id)
        cs.customer_id, coalesce(nullif(cs.loai, ''), 'khac') as loai, cs.sale_id, cs.noi_dung, cs.tg,
        count(*) over (partition by cs.customer_id)::int as so
      from cs
      order by cs.customer_id, cs.tg collate "C" desc, cs.ngay_thuc_hien desc, cs.id
    )
    select jsonb_agg(jsonb_build_array(
        coalesce(nk.customer_id, td.customer_id), nk.hanh_dong, nk.user_id, to_json(nk.created_at) #>> '{}',
        td.loai, td.sale_id, td.noi_dung, td.tg, coalesce(td.so, 0)))
      into v_ds
    from nk full join td on td.customer_id = nk.customer_id;
  end if;

  return jsonb_build_object('luc', to_json(now()) #>> '{}', 'tong_cs', v_tong, 'ds', coalesce(v_ds, '[]'::jsonb));
end $$;

revoke all on function public.moc_doi_trang_thai(text[]), public.tom_tat_khach_tu(timestamptz) from public, anon;
grant execute on function public.moc_doi_trang_thai(text[]), public.tom_tat_khach_tu(timestamptz) to authenticated, service_role;

commit;
