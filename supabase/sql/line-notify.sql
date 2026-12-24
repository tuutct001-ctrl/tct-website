-- แจ้งสมาชิกทาง LINE เมื่อได้รับใบสมัคร (เฉพาะใบที่ผูกกับสมาชิก และสมาชิกล็อกอินด้วย LINE)
-- ปิดชั่วคราว: alter table public.applications disable trigger notify_line_new, disable trigger notify_line_claim;
begin;
create table public.line_notices (
  application_id bigint primary key references public.applications(id) on delete cascade,
  member_id uuid references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','sending','sent','not_friend','no_line','failed')),
  error text, created_at timestamptz not null default now(), done_at timestamptz);
create index line_notices_member on public.line_notices(member_id, created_at);
alter table public.line_notices enable row level security;
revoke all on public.line_notices from anon, authenticated;
grant all on public.line_notices to service_role;

create function public.notify_line() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.member_id is null then return null; end if;
  if tg_op = 'UPDATE' then
    -- ผูกตอนล็อกอินทีหลังให้แจ้ง แต่แอดมินเชื่อมประวัติเดิมไม่ต้องแจ้ง
    if old.member_id is not null or new.created_at < now() - interval '1 day' or coalesce(public.can_see_applications(), false) then return null; end if;
  end if;
  if not exists (select 1 from auth.identities where user_id = new.member_id and provider = 'custom:line') then return null; end if;
  -- กันส่งรัวจนข้อความฟรี 300 ข้อความต่อเดือนหมด ใบสมัครยังเข้าหลังบ้านตามปกติ
  if (select count(*) from public.line_notices where member_id = new.member_id and created_at > now() - interval '1 day') >= 5
    or (select count(*) from public.line_notices where created_at > now() - interval '1 hour') >= 40 then return null; end if;
  insert into public.line_notices(application_id, member_id) values (new.id, new.member_id) on conflict do nothing;
  if found then
    perform net.http_post(
      url := 'https://uejccfcnmutrghswmiho.supabase.co/functions/v1/line-notify',
      body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVlamNjZmNubXV0cmdoc3dtaWhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1ODU5MjgsImV4cCI6MjExMzE2MTkyOH0.7rvGHKxHAZzJfyd_Wii4U39gI1qf925s0B7gjISnltY'),
      timeout_milliseconds := 60000);
  end if;
  return null;
exception when others then
  raise warning 'notify_line: %', sqlerrm; -- LINE พังต้องไม่ทำให้สมัครไม่ได้
  return null;
end $$;
revoke all on function public.notify_line() from public, anon, authenticated;
create trigger notify_line_new after insert on public.applications for each row execute function public.notify_line();
create trigger notify_line_claim after update of member_id on public.applications for each row when (new.member_id is distinct from old.member_id) execute function public.notify_line();
commit;
