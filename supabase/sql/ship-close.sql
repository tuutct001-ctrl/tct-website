-- ปิดงานส่งของ: จดขนส่ง เลขพัสดุ และเวลาที่ปิดงาน เปลี่ยนเป็น "ส่งแล้ว" ไม่ได้ถ้ายังไม่มีขนส่งและเลขพัสดุ (ยกเว้นส่งเอง / รับเอง)
begin;
alter table public.orders add column if not exists carrier text not null default '' check (char_length(carrier) <= 40);
alter table public.orders add column if not exists shipped_at timestamptz;
grant update (carrier) on public.orders to authenticated;

create or replace function public.order_close() returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.tracking := btrim(new.tracking); new.carrier := btrim(new.carrier);
  if new.status <> 'ส่งแล้ว' then new.shipped_at := null; return new; end if;
  if old.status <> 'ส่งแล้ว' or old.tracking <> new.tracking or old.carrier <> new.carrier then
    if new.carrier = '' then raise exception 'เลือกขนส่งก่อนปิดงาน'; end if;
    if new.tracking = '' and new.carrier <> 'ส่งเอง / รับเอง' then raise exception 'ใส่เลขพัสดุก่อนปิดงาน'; end if;
  end if;
  if old.status <> 'ส่งแล้ว' then new.shipped_at := now(); end if;
  return new;
end $$;
revoke all on function public.order_close() from public, anon, authenticated;
drop trigger if exists order_close on public.orders;
create trigger order_close before update of status, tracking, carrier on public.orders for each row execute function public.order_close();

-- หน้าสมาชิกเห็นชื่อขนส่งด้วย
do $do$
declare f regprocedure := to_regprocedure('public.my_history()'); d text; a text := '''tracking'',o.tracking,';
begin
  if f is null then return; end if;
  d := pg_get_functiondef(f);
  if position('o.carrier' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) <> length(a) then raise exception 'my_history เปลี่ยนไปจากเดิม'; end if;
  execute replace(d, a, a || '''carrier'',o.carrier,');
end $do$;
notify pgrst, 'reload schema';
commit;
