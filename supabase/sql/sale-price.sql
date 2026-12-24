-- ราคาโปรโมชันของสินค้า: ราคาพิเศษ + ช่วงวันที่ (นับตามเวลาไทย รวมวันแรกและวันสุดท้าย)
alter table public.products add column if not exists sale_price integer, add column if not exists sale_from date, add column if not exists sale_to date;
alter table public.products drop constraint if exists products_sale_ok;
alter table public.products add constraint products_sale_ok check ((sale_price is null or coalesce(sale_price > 0 and sale_price < price, false)) and (sale_from is null or sale_to is null or sale_from <= sale_to));
-- ราคาที่ใช้ขายตอนนี้ หน้าเว็บอ่านเป็นคอลัมน์ now_price และ place_order ใช้ตัวเดียวกัน
create or replace function public.now_price(p public.products) returns integer language sql stable set search_path to 'public' as $$
  select case when p.sale_price is not null and (now() at time zone 'Asia/Bangkok')::date between coalesce(p.sale_from, '-infinity'::date) and coalesce(p.sale_to, 'infinity'::date) then p.sale_price else p.price end;
$$;
revoke all on function public.now_price(public.products) from public;
grant execute on function public.now_price(public.products) to anon, authenticated;
-- แก้ place_order ให้คิดเงินด้วย now_price และเก็บราคาปกติไว้ใน f
do $do$
declare d text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure);
begin
  if position('now_price' in d) > 0 then return; end if;
  if position('sub := sub + pr.price * q;' in d) = 0 or position('''p'',pr.price,''q'',q,' in d) = 0 then raise exception 'place_order เปลี่ยนไปจากเดิม'; end if;
  d := replace(d, 'sub := sub + pr.price * q;', 'sub := sub + public.now_price(pr) * q;');
  d := replace(d, '''p'',pr.price,''q'',q,', '''p'',public.now_price(pr),''q'',q,''f'',pr.price,');
  execute d;
end $do$;
notify pgrst, 'reload schema';
