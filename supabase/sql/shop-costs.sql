-- ต้นทุนสินค้าและค่าส่งจริง สำหรับหน้ายอดขายและกำไร (เห็นเฉพาะร้านนั้น เจ้าของ และแอดมิน)
-- ต้นทุนแยกตารางเพราะตาราง products ใครก็อ่านได้
-- ตอนสั่งซื้อจดต้นทุนไว้ในรายการ (items[].cost) และ orders.ship_cost เปลี่ยนต้นทุนทีหลังกำไรเก่าจึงไม่เปลี่ยน
begin;
create table if not exists public.product_costs(
  product_id text primary key references public.products(id) on delete cascade,
  cost numeric(10,2) not null check (cost between 0 and 1000000));
alter table public.product_costs enable row level security;
revoke all on public.product_costs from public, anon, authenticated;
grant select on public.product_costs to authenticated;
drop policy if exists "shop sees its costs" on public.product_costs;
create policy "shop sees its costs" on public.product_costs for select to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and public.can_shop(p.shop_id)));
-- คอลัมน์ใหม่ใน shops ไม่เปิดให้คนนอกอ่าน (สิทธิ์ให้เป็นรายคอลัมน์) ร้านอ่านผ่าน my_shops
alter table public.shops add column if not exists ship_cost numeric(10,2) check (ship_cost between 0 and 10000);
alter table public.orders add column if not exists ship_cost numeric(10,2) check (ship_cost between 0 and 10000);

-- p = {"costs":{"รหัสสินค้า":120.5 หรือ null},"ship":{"รหัสร้าน":45 หรือ null},"old":true ถ้าให้แก้คำสั่งซื้อที่ผ่านมาด้วย}
create or replace function public.save_costs(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare r record; sid text; redo boolean := coalesce((p->>'old')::boolean, false); was numeric; put numeric;
begin
  for r in select key, value from jsonb_each_text(coalesce(p->'costs', '{}')) loop
    select shop_id into sid from public.products where id = r.key;
    if sid is null or not coalesce(public.can_shop(sid), false) then raise exception 'not allowed'; end if;
    select cost into was from public.product_costs where product_id = r.key;
    if r.value is null then delete from public.product_costs where product_id = r.key;
    else insert into public.product_costs values (r.key, r.value::numeric) on conflict (product_id) do update set cost = excluded.cost; end if;
    -- คำสั่งซื้อเก่าที่ยังไม่มีต้นทุน จดด้วยต้นทุนเดิม (หรือตัวแรกที่ใส่) กำไรเก่าจะได้ไม่ขยับ ถ้าสั่ง old ให้แก้ทุกรายการ
    put := round(case when redo then r.value::numeric else coalesce(was, r.value::numeric) end, 2);
    if redo or put is not null then
      update public.orders o set items = (select jsonb_agg(case when x->>'id' <> r.key or (x ? 'cost' and not redo) then x
          else (x - 'cost') || case when put is null then '{}'::jsonb else jsonb_build_object('cost', put) end end order by n)
        from jsonb_array_elements(o.items) with ordinality t(x, n))
      where o.shop_id = sid and o.items @> jsonb_build_array(jsonb_build_object('id', r.key));
    end if;
  end loop;
  for r in select key, value from jsonb_each_text(coalesce(p->'ship', '{}')) loop
    if not coalesce(public.can_shop(r.key), false) then raise exception 'not allowed'; end if;
    select ship_cost into was from public.shops where id = r.key;
    update public.shops set ship_cost = r.value::numeric where id = r.key;
    if redo then update public.orders set ship_cost = r.value::numeric where shop_id = r.key;
    else update public.orders set ship_cost = coalesce(was, r.value::numeric) where shop_id = r.key and ship_cost is null; end if;
  end loop;
end $$;
revoke all on function public.save_costs(jsonb) from public, anon;
grant execute on function public.save_costs(jsonb) to authenticated;

do $do$
declare d text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure); r text[]; pairs text[][] := array[
  ['''w'',pr.pre_note) else ''{}''::jsonb end);', '''w'',pr.pre_note) else ''{}''::jsonb end
        || coalesce((select jsonb_build_object(''cost'', c.cost) from public.product_costs c where c.product_id = pr.id), ''{}''::jsonb));'],
  ['zip,items,ship,total,slip_path)', 'zip,items,ship,total,slip_path,ship_cost)'],
  ['its, sh, sub+sh, path);', 'its, sh, sub+sh, path, s.ship_cost);']];
begin
  if position('product_costs' in d) > 0 then return; end if;
  foreach r slice 1 in array pairs loop
    if (length(d) - length(replace(d, r[1], ''))) <> length(r[1]) then raise exception 'place_order เปลี่ยนไปจากเดิม: %', r[1]; end if;
    d := replace(d, r[1], r[2]);
  end loop;
  execute d;
end $do$;
notify pgrst, 'reload schema';
commit;
