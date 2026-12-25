-- ราคานักเรียน TCT ต่อสินค้า: ร้านเลือกลดเป็น % (tct_off) หรือกำหนดราคาเอง (tct_price) อย่างใดอย่างหนึ่ง
-- คนที่ได้ = ล็อกอินแล้ว และเป็นศิษย์เก่าที่ยืนยันแล้ว หรือนักเรียนที่มีรหัสนักเรียน
begin;
alter table public.products add column if not exists tct_off integer, add column if not exists tct_price integer;
alter table public.products drop constraint if exists products_tct_ok;
alter table public.products add constraint products_tct_ok check ((tct_off is null or tct_price is null) and (tct_off is null or tct_off between 1 and 90)
  and (tct_price is null or coalesce(tct_price > 0 and tct_price < price, false)));
grant select (tct_off, tct_price) on public.products to anon, authenticated;
grant insert (tct_off, tct_price), update (tct_off, tct_price) on public.products to authenticated;

-- ราคานักเรียนที่ใช้ได้ตอนนี้ ว่าง = ไม่มี หรือโปรโมชันถูกกว่าหรือเท่ากันอยู่แล้ว (ไม่ลดซ้อนกัน)
create or replace function public.student_price(p public.products) returns integer language sql stable set search_path to 'public' as $$
  select x from (select coalesce(p.tct_price, round(p.price * (100 - p.tct_off) / 100.0)::int) x) t where x > 0 and x < public.now_price(p);
$$;
revoke all on function public.student_price(public.products) from public;
grant execute on function public.student_price(public.products) to anon, authenticated;

-- รหัส TCT ของคนที่ล็อกอินอยู่ ว่าง = ยังไม่มีสิทธิ์
create or replace function public.my_tct_code() returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce((select a.code from public.alumni a where a.user_id = auth.uid() and a.status = 'ยืนยันแล้ว'),
    (select b.student_code from public.applications b where b.member_id = auth.uid() and b.student_code <> '' and b.status <> 'ยกเลิก' order by b.id desc limit 1));
$$;
revoke all on function public.my_tct_code() from public, anon;
grant execute on function public.my_tct_code() to authenticated;

-- รหัสของคนซื้อ เก็บเฉพาะคำสั่งซื้อที่มีสินค้าราคานักเรียน (ในรายการนั้นมี s = true)
alter table public.orders add column if not exists student_code text not null default '';

do $do$
declare d text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure); r text[]; pairs text[][] := array[
  ['pre boolean;', 'pre boolean; stu text := public.my_tct_code(); up int; used boolean;'],
  ['sub := 0; sh := 0;', 'sub := 0; sh := 0; used := false;'],
  ['sub := sub + public.now_price(pr) * q;', 'up := case when stu is not null then public.student_price(pr) end; used := used or up is not null;
      sub := sub + coalesce(up, public.now_price(pr)) * q;'],
  ['its := its || (jsonb_build_object(', 'its := its || (case when up is not null then jsonb_build_object(''s'',true) else ''{}''::jsonb end || jsonb_build_object('],
  ['''p'',public.now_price(pr),', '''p'',coalesce(up, public.now_price(pr)),'],
  ['insert into public.orders(code,', 'insert into public.orders(student_code,code,'],
  ['values (s.prefix||''-''||no, s.id,', 'values (case when used then stu else '''' end, s.prefix||''-''||no, s.id,']];
begin
  if position('my_tct_code' in d) > 0 then return; end if;
  foreach r slice 1 in array pairs loop
    if (length(d) - length(replace(d, r[1], ''))) <> length(r[1]) then raise exception 'place_order เปลี่ยนไปจากเดิม: %', r[1]; end if;
    d := replace(d, r[1], r[2]);
  end loop;
  execute d;
end $do$;
notify pgrst, 'reload schema';
commit;
