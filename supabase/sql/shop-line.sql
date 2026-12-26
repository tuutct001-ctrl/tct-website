-- แจ้งออเดอร์ใหม่เข้า LINE ของเจ้าของร้านหรือพนักงาน (ร้านละไม่เกิน 3 คน)
-- LINE ไม่ยอมให้ส่งหาคนจากไอดีที่พิมพ์เอง แต่ละคนจึงเปิดลิงก์เชื่อมครั้งเดียวแล้วเข้าด้วย LINE ของตัวเอง
-- ปิดชั่วคราว: alter table public.orders disable trigger notify_shop_line;
begin;
create table public.shop_lines (
  id bigint generated always as identity primary key,
  shop_id text not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '',
  -- ผลครั้งล่าสุด: new ยังไม่เคยเช็ก, ok ส่งได้, not_friend ยังไม่เพิ่มเพื่อน/บล็อก, quota ข้อความฟรีหมด, failed ส่งไม่สำเร็จ
  state text not null default 'new' check (state in ('new','ok','not_friend','quota','failed')),
  state_at timestamptz, tested_at timestamptz, created_at timestamptz not null default now(),
  unique (shop_id, user_id));
-- ร้านที่เปิดใช้ เริ่มที่ TCT กับเฮียเป๋งก่อน เจ้าของและแอดมินเปิดให้ร้านอื่นเพิ่มเองได้ในตั้งค่าร้าน
create table public.shop_line_shops (shop_id text primary key references public.shops(id) on delete cascade);
insert into public.shop_line_shops select id from public.shops where id in ('tct','kopeng');
create table public.shop_line_links (
  hash text primary key, shop_id text not null references public.shops(id) on delete cascade,
  created_by uuid, expires_at timestamptz not null default now() + interval '1 day');
create table public.shop_line_notices (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  shop_id text not null, line_id bigint not null references public.shop_lines(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','sending','sent','not_friend','no_line','quota','failed')),
  error text, created_at timestamptz not null default now(), done_at timestamptz,
  unique (order_id, line_id));
create index shop_line_notices_at on public.shop_line_notices(created_at);
alter table public.shop_lines enable row level security;
alter table public.shop_line_shops enable row level security;
alter table public.shop_line_links enable row level security;
alter table public.shop_line_notices enable row level security;
revoke all on public.shop_lines, public.shop_line_shops, public.shop_line_links, public.shop_line_notices from public, anon, authenticated;
grant all on public.shop_lines, public.shop_line_shops, public.shop_line_links, public.shop_line_notices to service_role;
-- ตัวส่งอ่านออเดอร์ได้เฉพาะช่องที่ใส่ในข้อความ (เบอร์ ที่อยู่ และสลิปอ่านไม่ได้)
grant select (id, code, shop_id, name, items, total) on public.orders to service_role;
grant select (id, name) on public.shops to service_role;

-- หลังบ้าน: ร้านที่เปิดใช้ และรายชื่อคนที่เชื่อมแล้ว (เฉพาะร้านที่คนเรียกดูแลได้)
create function public.list_shop_lines() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'on', coalesce((select jsonb_agg(o.shop_id) from public.shop_line_shops o where public.can_shop(o.shop_id)), '[]'),
    'lines', coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'shop',l.shop_id,'name',l.name,'state',l.state,'at',l.state_at) order by l.id)
      from public.shop_lines l where public.can_shop(l.shop_id)), '[]'));
$$;
-- เจ้าของและแอดมิน: เปิดหรือปิดการแจ้งเตือนของร้าน (ปิดแล้วรายชื่อที่เชื่อมไว้ยังอยู่)
create function public.set_shop_line(shop text, turn_on boolean) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  if turn_on then insert into public.shop_line_shops(shop_id) values (shop) on conflict do nothing;
  else delete from public.shop_line_shops where shop_id = shop; end if;
end $$;
-- หลังบ้าน: ออกลิงก์เชื่อม ใช้ได้ 1 คน ภายใน 1 วัน เก็บเฉพาะค่าแฮช
create function public.new_shop_line_link(shop text) returns text language plpgsql security definer set search_path to 'public' as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not coalesce(public.can_shop(shop), false) or not exists (select 1 from public.shop_line_shops where shop_id = shop) then raise exception 'not allowed'; end if;
  if (select count(*) from public.shop_lines where shop_id = shop) >= 3 then raise exception 'full'; end if;
  delete from public.shop_line_links where expires_at < now();
  if (select count(*) from public.shop_line_links where shop_id = shop) >= 20 then raise exception 'too many'; end if;
  insert into public.shop_line_links(hash, shop_id, created_by) values (encode(sha256(convert_to(t, 'UTF8')), 'hex'), shop, auth.uid());
  return t;
end $$;
create function public.remove_shop_line(line bigint) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  delete from public.shop_lines where id = line and public.can_shop(shop_id);
  if not found then raise exception 'not allowed'; end if;
end $$;

-- หน้าเชื่อม: ดูว่าเป็นลิงก์ของร้านไหน แล้วเชื่อมกับ LINE ที่ล็อกอินอยู่
create function public.peek_shop_line(token text) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('name', s.name, 'img', s.img) from public.shop_line_links k join public.shops s on s.id = k.shop_id
   where k.hash = encode(sha256(convert_to(coalesce(token,''), 'UTF8')), 'hex') and k.expires_at > now();
$$;
create function public.join_shop_line(token text) returns text language plpgsql security definer set search_path to 'public' as $$
declare k public.shop_line_links; me uuid := auth.uid(); nm text;
begin
  if me is null then raise exception 'not allowed'; end if;
  select * into k from public.shop_line_links where hash = encode(sha256(convert_to(coalesce(token,''), 'UTF8')), 'hex') and expires_at > now() for update;
  if not found then raise exception 'expired'; end if;
  select trim(coalesce(identity_data->>'name', identity_data->>'full_name', '')) into nm from auth.identities where user_id = me and provider = 'custom:line' limit 1;
  if not found then raise exception 'no line'; end if;
  perform 1 from public.shops where id = k.shop_id for update; -- กดพร้อมกันหลายคนต้องไม่เกิน 3
  if not exists (select 1 from public.shop_lines where shop_id = k.shop_id and user_id = me) then
    if (select count(*) from public.shop_lines where shop_id = k.shop_id) >= 3 then raise exception 'full'; end if;
    insert into public.shop_lines(shop_id, user_id, name) values (k.shop_id, me, left(coalesce(nullif(nm,''), 'ไม่มีชื่อ'), 60));
  end if;
  delete from public.shop_line_links where hash = k.hash;
  return k.shop_id;
end $$;
-- คนที่เชื่อมดูและยกเลิกของตัวเองได้
create function public.my_shop_lines() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'shop',s.name,'img',s.img,'state',l.state) order by l.id), '[]')
    from public.shop_lines l join public.shops s on s.id = l.shop_id where l.user_id = auth.uid();
$$;
create function public.leave_shop_line(line bigint) returns void language sql security definer set search_path to 'public' as $$
  delete from public.shop_lines where id = line and user_id = auth.uid();
$$;
revoke all on function public.list_shop_lines(), public.set_shop_line(text, boolean), public.new_shop_line_link(text), public.remove_shop_line(bigint), public.peek_shop_line(text), public.join_shop_line(text), public.my_shop_lines(), public.leave_shop_line(bigint) from public, anon, authenticated;
grant execute on function public.list_shop_lines(), public.set_shop_line(text, boolean), public.new_shop_line_link(text), public.remove_shop_line(bigint), public.join_shop_line(text), public.my_shop_lines(), public.leave_shop_line(bigint) to authenticated;
grant execute on function public.peek_shop_line(text) to anon, authenticated;

create function public.notify_shop_line() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from public.shop_lines l join public.shop_line_shops o using (shop_id) where l.shop_id = new.shop_id) then return null; end if;
  -- กันส่งรัวจนข้อความฟรี 300 ข้อความต่อเดือนหมด คำสั่งซื้อยังเข้าหลังบ้านตามปกติ
  if (select count(*) from public.shop_line_notices where shop_id = new.shop_id and created_at > now() - interval '1 day') >= 30
    or (select count(*) from public.shop_line_notices where created_at > now() - interval '1 hour') >= 40 then return null; end if;
  insert into public.shop_line_notices(order_id, shop_id, line_id) select new.id, new.shop_id, id from public.shop_lines where shop_id = new.shop_id;
  perform net.http_post(
    url := 'https://uejccfcnmutrghswmiho.supabase.co/functions/v1/line-notify',
    body := jsonb_build_object('order', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVlamNjZmNubXV0cmdoc3dtaWhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1ODU5MjgsImV4cCI6MjExMzE2MTkyOH0.7rvGHKxHAZzJfyd_Wii4U39gI1qf925s0B7gjISnltY'),
    timeout_milliseconds := 60000);
  return null;
exception when others then
  raise warning 'notify_shop_line: %', sqlerrm; -- LINE พังต้องไม่ทำให้สั่งซื้อไม่ได้
  return null;
end $$;
revoke all on function public.notify_shop_line() from public, anon, authenticated;
create trigger notify_shop_line after insert on public.orders for each row execute function public.notify_shop_line();
notify pgrst, 'reload schema';
commit;
