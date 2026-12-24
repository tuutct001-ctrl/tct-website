-- สต็อกและพรีออเดอร์ของสินค้า
-- stock: null = ไม่นับ, {"": 5} = นับรวมทั้งสินค้า, {"ดำ|XL": 3} = นับแยกตาม สี|ไซส์ (ช่องที่ไม่มี = 0)
-- preorder: มีสต็อกให้ขายของพร้อมส่งก่อน หมดแล้วรับเป็นพรีออเดอร์ ถ้าไม่นับสต็อก ทุกชิ้นเป็นพรีออเดอร์
begin;
create or replace function public.stock_ok(s jsonb) returns boolean language sql immutable set search_path to '' as $$
  select s is null or (jsonb_typeof(s) = 'object' and s <> '{}'::jsonb and not exists (select 1 from jsonb_each_text(case when jsonb_typeof(s) = 'object' then s else '{}'::jsonb end) e where e.value is null or e.value !~ '^[0-9]{1,5}$'));
$$;
alter table public.products add column if not exists stock jsonb, add column if not exists preorder boolean not null default false,
  add column if not exists pre_note text not null default '';
alter table public.products drop constraint if exists products_stock_ok;
alter table public.products add constraint products_stock_ok check (public.stock_ok(stock) and char_length(pre_note) <= 80);

grant execute on function public.stock_ok(jsonb) to authenticated, service_role;

-- ตัดสต็อกตอนสั่งซื้อ: ในรายการเก็บ k = ช่องสต็อกที่ตัด, pre = เป็นพรีออเดอร์, w = กำหนดส่งที่บอกลูกค้า
do $do$
declare d text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure); r text[]; pairs text[][] := array[
  ['seen_shops int := 0;', 'seen_shops int := 0; k text; lf int; pre boolean;'],
  ['  for s in select * from public.shops h', '  -- ล็อกสินค้าตามลำดับเดียวกันเสมอ คนที่สั่งพร้อมกันจะได้ไม่ตัดสต็อกซ้อนกัน
  perform 1 from public.products t where t.id in (select x->>''id'' from jsonb_array_elements(p->''items'') x) order by t.id for update;
  for s in select * from public.shops h'],
  ['      sub := sub + public.now_price(pr) * q;', '      k := null; pre := pr.preorder;
      if pr.stock is not null then
        k := case when pr.stock ? '''' then '''' else case when pr.colors <> '''' then i->>''c'' else '''' end || ''|'' || case when pr.sizes <> '''' then i->>''z'' else '''' end end;
        lf := coalesce((pr.stock->>k)::int, 0);
        if lf >= q then pre := false; update public.products t set stock = t.stock || jsonb_build_object(k, lf - q) where t.id = pr.id;
        elsif pr.preorder then k := null;
        else raise exception ''stock''; end if;
      end if;
      if i ? ''pre'' and (i->>''pre'')::boolean is distinct from pre then raise exception ''changed''; end if;
      sub := sub + public.now_price(pr) * q;'],
  ['its := its || jsonb_build_object(', 'its := its || (jsonb_build_object('],
  ['''c'',case when pr.colors<>'''' then i->>''c'' else '''' end);', '''c'',case when pr.colors<>'''' then i->>''c'' else '''' end)
        || case when k is not null then jsonb_build_object(''k'',k) else ''{}''::jsonb end || case when pre then jsonb_build_object(''pre'',true,''w'',pr.pre_note) else ''{}''::jsonb end);']];
begin
  if position('pr.stock' in d) > 0 then return; end if;
  foreach r slice 1 in array pairs loop
    if (length(d) - length(replace(d, r[1], ''))) <> length(r[1]) then raise exception 'place_order เปลี่ยนไปจากเดิม: %', r[1]; end if;
    d := replace(d, r[1], r[2]);
  end loop;
  execute d;
end $do$;

-- ยกเลิกหรือลบคำสั่งซื้อที่ยังไม่ส่ง = คืนสต็อก, เปลี่ยนกลับจากยกเลิก = ตัดใหม่
create or replace function public.order_stock() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare i jsonb; sg int;
begin
  if tg_op = 'DELETE' then sg := case when old.status in ('ยกเลิก','ส่งแล้ว') then 0 else 1 end;
  else sg := (new.status = 'ยกเลิก')::int - (old.status = 'ยกเลิก')::int; end if;
  if sg <> 0 then
    for i in select x from jsonb_array_elements(old.items) x where x ? 'k' order by x->>'id' loop
      update public.products t set stock = t.stock || jsonb_build_object(i->>'k', least(99999, greatest(0, (t.stock->>(i->>'k'))::int + sg * (i->>'q')::int)))
        where t.id = i->>'id' and t.stock ? (i->>'k');
    end loop;
  end if;
  return null;
end $$;
revoke all on function public.order_stock() from public, anon, authenticated;
drop trigger if exists order_stock on public.orders;
create trigger order_stock after update of status or delete on public.orders for each row execute function public.order_stock();
notify pgrst, 'reload schema';
commit;
