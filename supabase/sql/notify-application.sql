-- แจ้งเจ้าของและแอดมินทางอีเมลเมื่อมีใบสมัครใหม่จากหน้าเว็บ (ใบที่แอดมินเพิ่มเองไม่แจ้ง)
-- ปิดชั่วคราว: alter table public.applications disable trigger notify_application;
begin;
create extension if not exists pg_net;

create table if not exists public.application_notices (
  application_id bigint primary key references public.applications(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  sent_to int, error text, created_at timestamptz not null default now(), done_at timestamptz);
alter table public.application_notices enable row level security;
revoke all on public.application_notices from anon, authenticated;
grant all on public.application_notices to service_role;
-- สิทธิ์เท่าที่ function send-confirm และ notify-application ต้องใช้ (ฝั่งเซิร์ฟเวอร์เท่านั้น)
grant select on public.applications, public.rounds to service_role;
grant update (mailed) on public.applications to service_role;

create or replace function public.notify_application() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.can_see_applications(), false) then return null; end if;
  -- กันคนกดสแปมจนโควตา Gmail หมด ใบสมัครยังเข้าหลังบ้านตามปกติ
  if (select count(*) from public.application_notices where created_at > now() - interval '1 hour') >= 40 then return null; end if;
  insert into public.application_notices(application_id) values (new.id) on conflict do nothing;
  perform net.http_post(
    url := 'https://uejccfcnmutrghswmiho.supabase.co/functions/v1/notify-application',
    body := jsonb_build_object('id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVlamNjZmNubXV0cmdoc3dtaWhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1ODU5MjgsImV4cCI6MjExMzE2MTkyOH0.7rvGHKxHAZzJfyd_Wii4U39gI1qf925s0B7gjISnltY'),
    timeout_milliseconds := 60000);
  return null;
exception when others then
  raise warning 'notify_application: %', sqlerrm; -- อีเมลพังต้องไม่ทำให้สมัครไม่ได้
  return null;
end $$;
revoke all on function public.notify_application() from public, anon, authenticated;

drop trigger if exists notify_application on public.applications;
create trigger notify_application after insert on public.applications for each row execute function public.notify_application();
commit;
