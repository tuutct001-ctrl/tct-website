-- ราคาชุด: ซื้อสินค้าเดียวกันหลายชิ้นได้ราคารวมถูกลง คละไซส์และสีได้
-- sets = {"2": 1190, "4": 2190} คือราคารวมของ 2 และ 4 ชิ้น มีช่วงวันของตัวเอง (นับตามเวลาไทย รวมวันแรกและวันสุดท้าย)
-- ในคำสั่งซื้อ p ยังเป็นราคาต่อชิ้น ส่วน d = ส่วนลดชุดทั้งบรรทัด ยอดของบรรทัด = p * q - d
begin;
create or replace function public.sets_ok(s jsonb, price integer) returns boolean language sql immutable set search_path to '' as $$
  select s is null or coalesce(jsonb_typeof(s) = 'object' and s <> '{}'::jsonb and price > 0 and not exists (
    select 1 from jsonb_each_text(case when jsonb_typeof(s) = 'object' then s else '{}'::jsonb end) e
    where case when e.key ~ '^([2-9]|[1-9][0-9])$' and e.value ~ '^[1-9][0-9]{0,6}$' then e.value::int >= price * e.key::int else true end), false);
$$;
grant execute on function public.sets_ok(jsonb, integer) to authenticated, service_role;
alter table public.products add column if not exists sets jsonb, add column if not exists sets_from date, add column if not exists sets_to date;
alter table public.products drop constraint if exists products_sets_ok;
alter table public.products add constraint products_sets_ok check (public.sets_ok(sets, price) and (sets_from is null or sets_to is null or sets_from <= sets_to));
grant select (sets, sets_from, sets_to) on public.products to anon, authenticated;
grant insert (sets, sets_from, sets_to), update (sets, sets_from, sets_to) on public.products to authenticated;

-- ราคาชุดที่ใช้ได้วันนี้ ว่าง = ไม่มี หน้าเว็บอ่านเป็นคอลัมน์ sets_now
create or replace function public.sets_now(p public.products) returns jsonb language sql stable set search_path to 'public' as $$
  select case when (now() at time zone 'Asia/Bangkok')::date between coalesce(p.sets_from, '-infinity'::date) and coalesce(p.sets_to, 'infinity'::date) then p.sets end;
$$;
revoke all on function public.sets_now(public.products) from public;
grant execute on function public.sets_now(public.products) to anon, authenticated;

-- ราคารวมที่ถูกที่สุดของ n ชิ้น เมื่อชิ้นเดี่ยวราคา unit ต้องคิดเหมือน best ใน shop.js
create or replace function public.set_total(s jsonb, unit integer, n integer) returns integer language plpgsql immutable set search_path to '' as $$
declare d int[] := array[0]; i int; m int; e record;
begin
  if s is null then return unit * n; end if;
  for i in 1..n loop
    m := d[i] + unit;
    for e in select key::int k, value::int v from jsonb_each_text(s) loop
      if e.k <= i then m := least(m, d[i - e.k + 1] + e.v); end if;
    end loop;
    d := d || m;
  end loop;
  return d[n + 1];
end $$;
revoke all on function public.set_total(jsonb, integer, integer) from public, anon, authenticated;

-- ใส่ส่วนลดชุดลงในรายการ แบ่งตามจำนวนชิ้น เศษอยู่บรรทัดสุดท้ายของสินค้านั้น
create or replace function public.add_set_off(its jsonb) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare g record; r record; o int; rest int; x int;
begin
  for g in select t.id, public.sets_now(t) s, sum((i->>'q')::int)::int n, max((i->>'p')::int) u, max(ord) last
      from jsonb_array_elements(its) with ordinality a(i, ord) join public.products t on t.id = i->>'id' where t.sets is not null group by t.id loop
    o := g.u * g.n - public.set_total(g.s, g.u, g.n); rest := o;
    if o <= 0 then continue; end if;
    for r in select i, ord from jsonb_array_elements(its) with ordinality a(i, ord) where i->>'id' = g.id order by ord loop
      x := case when r.ord = g.last then rest else o * (r.i->>'q')::int / g.n end; rest := rest - x;
      if x > 0 then its := jsonb_set(its, array[(r.ord - 1)::text], r.i || jsonb_build_object('d', x)); end if;
    end loop;
  end loop;
  return its;
end $$;
revoke all on function public.add_set_off(jsonb) from public, anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure); a text := '    if (p->''expect''->>s.id)::int is distinct from sub + sh then';
begin
  if position('add_set_off' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) <> length(a) then raise exception 'place_order เปลี่ยนไปจากเดิม'; end if;
  execute replace(d, a, '    its := public.add_set_off(its);
    sub := sub - (select coalesce(sum((x->>''d'')::int), 0)::int from jsonb_array_elements(its) x);
' || a);
end $do$;
notify pgrst, 'reload schema';
commit;
