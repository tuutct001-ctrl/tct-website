-- กันสแปม: จำกัดจำนวนครั้งต่อเครือข่าย ต่อสมาชิก และรวมทั้งเว็บ (แอดมินที่ล็อกอินอยู่ไม่ถูกจำกัด)
-- ปิดชั่วคราว: alter table public.applications disable trigger b_guard; alter table public.orders disable trigger b_guard;
-- เปิดบังคับใช้ผลตรวจคนจริง (หลังตั้ง Turnstile แล้ว): update private.guard set human_on = true;
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.guard(one boolean primary key default true check (one), salt text not null default gen_random_uuid()::text, human_on boolean not null default false);
insert into private.guard default values;
-- บัตรคิว 1 ใบต่อ 1 ไฟล์ หรือ 1 ใบสมัคร เก็บแค่ 2 วัน และไม่เก็บเลข IP จริง
create table private.tickets(id uuid primary key default gen_random_uuid(), batch uuid not null, who text, human boolean not null default false, at timestamptz not null default now());
create index on private.tickets(who, at);
create index on private.tickets(batch);
create table private.hits(id bigint generated always as identity primary key, kind text not null, who text, guest boolean not null, human boolean not null, at timestamptz not null default now());
create index on private.hits(kind, at);
alter table private.guard enable row level security;
alter table private.tickets enable row level security;
alter table private.hits enable row level security;

-- ผู้ส่งมาจากเครือข่ายไหน (cf-connecting-ip ผู้ส่งปลอมไม่ได้ ต่างจาก x-forwarded-for) ถ้าไม่รู้คืน null แล้วใช้เพดานรวมแทน
create function private.who() returns text language plpgsql stable security definer set search_path to '' as $$
declare ip inet;
begin
  ip := (nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip')::inet;
  if ip is null then return null; end if;
  if family(ip) = 6 then ip := network(set_masklen(ip, 64)); end if;
  return md5((select salt from private.guard) || ip::text);
exception when others then return null;
end $$;

create function private.good_ticket(t text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from private.tickets k where k.id::text = t and k.at > now() - interval '1 day' and (k.human or not (select human_on from private.guard)));
$$;
create function private.file_ticket(f text) returns text language sql immutable set search_path to '' as $$ select substring(f from '^[0-9]{8}-([a-z0-9-]{36})[.]'); $$;

-- หน้าเว็บขอบัตรคิวก่อนส่งฟอร์ม
create function public.open_form(n integer default 1) returns uuid[] language plpgsql security definer set search_path to '' as $$
declare w text := private.who(); b uuid := gen_random_uuid(); r uuid[];
begin
  if n is null or n not between 1 and 20 then raise exception 'bad request'; end if;
  delete from private.tickets where at < now() - interval '2 days';
  delete from private.hits where at < now() - interval '2 days';
  if w is not null and (select count(*) from private.tickets where who = w and at > now() - interval '1 hour') + n > 90
    or (select count(*) from private.tickets where at > now() - interval '1 hour') + n > 1000 then raise exception 'busy'; end if;
  with x as (insert into private.tickets(batch, who) select b, w from generate_series(1, n) returning id) select array_agg(id) into r from x;
  return r;
end $$;
-- ฟังก์ชัน human-check เรียกหลัง Cloudflare ยืนยันว่าเป็นคนจริง
create function public.mark_human(ticket uuid) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  update private.tickets set human = true where batch = (select batch from private.tickets where id = ticket and at > now() - interval '1 hour');
  return found;
end $$;

-- อัปโหลดสลิปและรูปผู้เรียน: 1 บัตร 1 ไฟล์ ไม่มีบัตรได้รวมกันชั่วโมงละ 10 ไฟล์ และทั้งเว็บไม่เกิน 300 MB ต่อวัน
create function public.upload_ok(b text, f text) returns boolean language plpgsql stable security definer set search_path to '' as $$
declare t text := private.file_ticket(f);
begin
  if coalesce(public.can_see_applications(), false) then return true; end if;
  if (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o where o.bucket_id in ('slips','photos') and o.created_at > now() - interval '1 day') > 300000000 then return false; end if;
  if private.good_ticket(t) and not exists (select 1 from storage.objects o where o.bucket_id in ('slips','photos') and o.created_at > now() - interval '2 days' and o.name <> f and private.file_ticket(o.name) = t) then return true; end if;
  return (select count(*) from storage.objects o where o.bucket_id in ('slips','photos') and o.created_at > now() - interval '1 hour' and not private.good_ticket(private.file_ticket(o.name))) < 10;
end $$;
alter policy "website can upload slips" on storage.objects with check (bucket_id = 'slips' and name ~ '^[0-9]{8}-[a-z0-9-]{36}[.](jpg|png|webp|pdf)$' and public.upload_ok(bucket_id, name));
alter policy "website can upload photos" on storage.objects with check (bucket_id = 'photos' and name ~ '^[0-9]{8}-[a-z0-9-]{36}[.](jpg|png|webp)$' and public.upload_ok(bucket_id, name));

-- ใบสมัครและคำสั่งซื้อ: 20 ครั้งต่อชั่วโมง 40 ครั้งต่อวัน ต่อเครือข่ายหรือต่อสมาชิก และมีเพดานรวมของคนที่ไม่ได้ล็อกอิน
create function public.guard_insert() returns trigger language plpgsql security definer set search_path to '' as $$
declare u uuid := auth.uid(); w text := coalesce(u::text, private.who()); h boolean; cap integer; r jsonb := to_jsonb(new);
begin
  if coalesce(public.can_see_applications(), false) then return new; end if;
  if w is not null and ((select count(*) from private.hits where kind = tg_table_name and who = w and at > now() - interval '1 hour') >= 20
    or (select count(*) from private.hits where kind = tg_table_name and who = w and at > now() - interval '1 day') >= 40) then raise exception 'busy'; end if;
  h := exists (select 1 from private.tickets k where k.human and k.at > now() - interval '1 day' and k.id::text in (r ->> 'claim_token', private.file_ticket(r ->> 'slip_path')));
  if u is null then
    cap := case when h then 100 when (select human_on from private.guard) then 10 else 60 end;
    if (select count(*) from private.hits where kind = tg_table_name and guest and human = h and at > now() - interval '1 hour') >= cap then raise exception 'busy'; end if;
  end if;
  insert into private.hits(kind, who, guest, human) values (tg_table_name, w, u is null, h);
  return new;
end $$;
create trigger b_guard before insert on public.applications for each row execute function public.guard_insert();
create trigger b_guard before insert on public.orders for each row execute function public.guard_insert();

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.open_form(integer), public.mark_human(uuid), public.upload_ok(text,text), public.guard_insert() from public, anon, authenticated;
grant execute on function public.open_form(integer), public.upload_ok(text,text) to anon, authenticated;
grant execute on function public.mark_human(uuid) to service_role;

-- อีเมลแจ้งใบสมัครใหม่: เพิ่มเพดานรายวัน เพราะ Resend แพ็กเกจฟรีส่งได้วันละ 100 ฉบับ ต้องเหลือไว้ส่งอีเมลยืนยันให้นักเรียน
do $do$
declare d text := pg_get_functiondef('public.notify_application()'::regprocedure); a text := 'interval ''1 hour'') >= 40 then';
begin
  if position(a in d) = 0 then raise exception 'notify_application เปลี่ยนไปจากเดิม'; end if;
  execute replace(d, a, 'interval ''1 hour'') >= 40 or (select count(*) from public.application_notices where created_at > now() - interval ''1 day'') >= 40 then');
end $do$;
notify pgrst, 'reload schema';
commit;
