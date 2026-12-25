-- ต้นทุนและกำไรเห็นเฉพาะเจ้าของ กับพาร์ทเนอร์ที่เห็นของร้านตัวเอง แอดมินไม่เห็น (เจ้าของสั่ง 2026-12-25)
-- ต้นทุนที่จดไว้ตอนขายเคยอยู่ใน orders (items[].cost, ship_cost) ซึ่งแอดมินต้องอ่านเพื่อส่งของ จึงย้ายไปตาราง order_costs
begin;
create or replace function public.can_cost(s text) returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce(public.is_owner(), false) or coalesce(s = public.my_shop(), false);
$$;
revoke all on function public.can_cost(text) from public, anon;
grant execute on function public.can_cost(text) to authenticated;

drop policy if exists "shop sees its costs" on public.product_costs;
create policy "shop sees its costs" on public.product_costs for select to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and public.can_cost(p.shop_id)));

-- costs = {"รหัสสินค้า": ต้นทุนต่อชิ้นตอนขาย}
create table if not exists public.order_costs(
  order_id bigint primary key references public.orders(id) on delete cascade,
  shop_id text not null references public.shops(id),
  costs jsonb not null default '{}',
  ship_cost numeric(10,2) check (ship_cost between 0 and 10000));
alter table public.order_costs enable row level security;
revoke all on public.order_costs from public, anon, authenticated;
grant select on public.order_costs to authenticated;
drop policy if exists "owner and shop see order costs" on public.order_costs;
create policy "owner and shop see order costs" on public.order_costs for select to authenticated using (public.can_cost(shop_id));

-- จดต้นทุนตอนสั่งซื้อ (แทน place_order)
create or replace function public.order_cost_snap() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  insert into public.order_costs(order_id, shop_id, costs, ship_cost) values (new.id, new.shop_id,
    coalesce((select jsonb_object_agg(c.product_id, c.cost) from public.product_costs c where c.product_id in (select x->>'id' from jsonb_array_elements(new.items) x)), '{}'),
    (select h.ship_cost from public.shops h where h.id = new.shop_id));
  return null;
end $$;
revoke all on function public.order_cost_snap() from public, anon, authenticated;
drop trigger if exists order_cost_snap on public.orders;
create trigger order_cost_snap after insert on public.orders for each row execute function public.order_cost_snap();

do $do$
declare d text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure); r text[]; pairs text[][] := array[
  ['''w'',pr.pre_note) else ''{}''::jsonb end
        || coalesce((select jsonb_build_object(''cost'', c.cost) from public.product_costs c where c.product_id = pr.id), ''{}''::jsonb));', '''w'',pr.pre_note) else ''{}''::jsonb end);'],
  ['zip,items,ship,total,slip_path,ship_cost)', 'zip,items,ship,total,slip_path)'],
  ['its, sh, sub+sh, path, s.ship_cost);', 'its, sh, sub+sh, path);']];
begin
  if position('product_costs' in d) = 0 then return; end if;
  foreach r slice 1 in array pairs loop
    if (length(d) - length(replace(d, r[1], ''))) <> length(r[1]) then raise exception 'place_order เปลี่ยนไปจากเดิม: %', r[1]; end if;
    d := replace(d, r[1], r[2]);
  end loop;
  execute d;
end $do$;

-- ย้ายของเดิม แล้วเอาออกจาก orders
insert into public.order_costs(order_id, shop_id, costs, ship_cost)
  select o.id, o.shop_id, coalesce((select jsonb_object_agg(x->>'id', x->'cost') from jsonb_array_elements(o.items) x where x ? 'cost'), '{}'), o.ship_cost
  from public.orders o on conflict (order_id) do nothing;
update public.orders o set ship_cost = null, items = (select jsonb_agg(x - 'cost' order by n) from jsonb_array_elements(o.items) with ordinality t(x, n))
  where o.ship_cost is not null or exists (select 1 from jsonb_array_elements(o.items) x where x ? 'cost');

-- p เหมือนเดิม: {"costs":{"รหัสสินค้า":120.5 หรือ null},"ship":{"รหัสร้าน":45 หรือ null},"old":true ถ้าให้แก้คำสั่งซื้อที่ผ่านมาด้วย}
create or replace function public.save_costs(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare r record; sid text; redo boolean := coalesce((p->>'old')::boolean, false); was numeric; put numeric;
begin
  for r in select key, value from jsonb_each_text(coalesce(p->'costs', '{}')) loop
    select shop_id into sid from public.products where id = r.key;
    if sid is null or not coalesce(public.can_cost(sid), false) then raise exception 'not allowed'; end if;
    select cost into was from public.product_costs where product_id = r.key;
    if r.value is null then delete from public.product_costs where product_id = r.key;
    else insert into public.product_costs values (r.key, r.value::numeric) on conflict (product_id) do update set cost = excluded.cost; end if;
    -- คำสั่งซื้อเก่าที่ยังไม่มีต้นทุน จดด้วยต้นทุนเดิม (หรือตัวแรกที่ใส่) กำไรเก่าจะได้ไม่ขยับ ถ้าสั่ง old ให้แก้ทุกรายการ
    put := round(case when redo then r.value::numeric else coalesce(was, r.value::numeric) end, 2);
    if redo or put is not null then
      update public.order_costs c set costs = (c.costs - r.key) || case when put is null then '{}'::jsonb else jsonb_build_object(r.key, put) end
      from public.orders o where o.id = c.order_id and c.shop_id = sid and (redo or not c.costs ? r.key)
        and o.items @> jsonb_build_array(jsonb_build_object('id', r.key));
    end if;
  end loop;
  for r in select key, value from jsonb_each_text(coalesce(p->'ship', '{}')) loop
    if not coalesce(public.can_cost(r.key), false) then raise exception 'not allowed'; end if;
    select ship_cost into was from public.shops where id = r.key;
    update public.shops set ship_cost = r.value::numeric where id = r.key;
    if redo then update public.order_costs set ship_cost = r.value::numeric where shop_id = r.key;
    else update public.order_costs set ship_cost = coalesce(was, r.value::numeric) where shop_id = r.key and ship_cost is null; end if;
  end loop;
end $$;

-- แอดมินยังตั้งค่าร้านได้ แต่ไม่เห็นค่าส่งจริงของร้าน
create or replace function public.my_shops() returns setof public.shops language sql stable security definer set search_path to 'public' as $$
  select r.* from public.shops s, lateral jsonb_populate_record(s, case when public.can_cost(s.id) then '{}'::jsonb else '{"ship_cost":null}'::jsonb end) r
  where public.can_shop(s.id) order by s.sort, s.id;
$$;
notify pgrst, 'reload schema';
commit;
