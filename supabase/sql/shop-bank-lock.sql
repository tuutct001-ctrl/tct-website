-- ล็อกเลขบัญชีรับเงินของร้านให้เฉพาะทีม TCT (เจ้าของ/ผู้จัดการ) แก้ได้ พาร์ทเนอร์แก้ไม่ได้
-- และบันทึกทุกครั้งที่เลขบัญชีถูกแก้ (ใคร/เดิม/ใหม่/เมื่อไร) เพื่อแจ้งเตือนและตรวจย้อนหลัง
-- ขึ้นจริงบน Supabase แล้ว 2026-12-30 (เจ้าของเลือก "ล็อก + แจ้งเตือน" บนการ์ด)
-- เดิม save_shop เขียน bank/bank_no/bank_owner ให้ทุกคนที่ผ่าน can_shop (พาร์ทเนอร์ร้านตัวเองก็แก้ได้)
-- undo save_shop: เอา case when boss ... else <field> end ที่ bank/bank_no/bank_owner ออก ให้เป็น trim(coalesce(p->>'...','')) เหมือนเดิม
-- undo log: drop trigger log_shop_bank on public.shops; drop function public.log_shop_bank(); drop table public.shop_bank_log;
begin;

-- bank/bank_no/bank_owner แก้ได้เฉพาะ boss (เจ้าของ/ผู้จัดการ) ช่องอื่นพาร์ทเนอร์ยังแก้ร้านตัวเองได้
-- เช็คบัญชีครบก่อนเปิดร้าน: ใช้ค่าเดิมของร้านสำหรับพาร์ทเนอร์ (เขาแก้บัญชีไม่ได้แล้ว)
create or replace function public.save_shop(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $fn$
declare boss boolean := public.can_see_applications(); sid text := p->>'id'; ok boolean; eb text; en text; eo text;
begin
  if not coalesce(public.can_shop(sid), false) then raise exception 'not allowed'; end if;
  ok := coalesce((p->>'open')::boolean, false);
  select bank, bank_no, bank_owner into eb, en, eo from public.shops where id = sid;
  if boss then eb := trim(coalesce(p->>'bank','')); en := trim(coalesce(p->>'bank_no','')); eo := trim(coalesce(p->>'bank_owner','')); end if;
  if ok and (length(regexp_replace(coalesce(en,''),'\D','','g')) < 8 or coalesce(eb,'') = '' or coalesce(eo,'') = '') then raise exception 'ใส่บัญชีรับเงินให้ครบก่อนเปิดร้าน'; end if;
  if boss and not exists (select 1 from public.shops where id = sid) then insert into public.shops(id,prefix,name) values (sid, upper(trim(p->>'prefix')), trim(p->>'name')); end if;
  update public.shops set
    name = case when boss then trim(p->>'name') else name end,
    max_products = case when boss then coalesce(nullif(p->>'max_products','')::int, max_products) else max_products end,
    img = case when p ? 'img' then coalesce(p->>'img','') else img end,
    receipt_note = case when p ? 'receipt_note' then trim(coalesce(p->>'receipt_note','')) else receipt_note end,
    open = ok,
    ship = (p->>'ship')::int,
    bank = case when boss then trim(coalesce(p->>'bank','')) else bank end,
    bank_no = case when boss then trim(coalesce(p->>'bank_no','')) else bank_no end,
    bank_owner = case when boss then trim(coalesce(p->>'bank_owner','')) else bank_owner end,
    sender = trim(coalesce(p->>'sender','')),
    phone = trim(coalesce(p->>'phone','')),
    address = trim(coalesce(p->>'address',''))
  where id = sid;
end $fn$;

-- บันทึกการแก้เลขบัญชี อ่านได้เฉพาะเจ้าของ/ผู้จัดการ
create table if not exists public.shop_bank_log(
  id bigint generated always as identity primary key,
  shop_id text,
  old_bank text, old_bank_no text, old_bank_owner text,
  new_bank text, new_bank_no text, new_bank_owner text,
  changed_by uuid, at timestamptz not null default now());
alter table public.shop_bank_log enable row level security;
revoke all on public.shop_bank_log from anon, authenticated;
grant all on public.shop_bank_log to service_role;
grant select on public.shop_bank_log to authenticated;
drop policy if exists "admins read bank log" on public.shop_bank_log;
create policy "admins read bank log" on public.shop_bank_log for select to authenticated using (public.can_see_applications());

create or replace function public.log_shop_bank() returns trigger language plpgsql security definer set search_path to 'public' as $fn$
begin
  if coalesce(new.bank_no,'') is distinct from coalesce(old.bank_no,'')
     or coalesce(new.bank,'') is distinct from coalesce(old.bank,'')
     or coalesce(new.bank_owner,'') is distinct from coalesce(old.bank_owner,'') then
    insert into public.shop_bank_log(shop_id,old_bank,old_bank_no,old_bank_owner,new_bank,new_bank_no,new_bank_owner,changed_by)
      values (new.id, old.bank, old.bank_no, old.bank_owner, new.bank, new.bank_no, new.bank_owner, auth.uid());
  end if;
  return null;
end $fn$;
revoke all on function public.log_shop_bank() from public, anon, authenticated;
drop trigger if exists log_shop_bank on public.shops;
create trigger log_shop_bank after update of bank, bank_no, bank_owner on public.shops for each row execute function public.log_shop_bank();

commit;
