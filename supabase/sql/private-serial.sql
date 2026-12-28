-- เลขนักเรียนเรียนเดี่ยว: TCT 2026 P015 = ปีที่เรียน + P + ลำดับของปีนั้น (แทนแบบเดิม TCTP001)
-- private_seats = เลขที่กันไว้ให้นักเรียนเดี่ยวก่อนมีระบบ ชื่ออยู่ในฐานข้อมูลเท่านั้น ห้ามใส่ชื่อในไฟล์นี้
-- ต้องรันหลัง alumni.sql, alumni-edit.sql, alumni-birth.sql ถ้ารันไฟล์พวกนั้นซ้ำ ให้รันไฟล์นี้ตามหลัง
begin;
create table if not exists public.private_seats(code text primary key check (code ~ '^TCT 20[0-9]{2} P[0-9]{3,}$'), label text not null default '', at timestamptz not null default now());
alter table public.private_seats enable row level security; revoke all on public.private_seats from anon, authenticated;

create or replace function public.next_code(pre text, width int, alt text default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare n int := 0; c text;
begin
  loop
    n := n + 1; c := pre || lpad(n::text, greatest(width, length(n::text)), '0');
    if not exists (select 1 from public.used_codes where code = c or code = alt || lpad(n::text, 3, '0'))
      and not exists (select 1 from public.private_seats where code = c)
      and not exists (select 1 from public.alumni where code = c)
      and not exists (select 1 from public.applications where student_code = c or student_code = alt || lpad(n::text, 3, '0')) then return c; end if;
  end loop;
end $$;

-- pick = เลขที่กันไว้ให้คนนั้น หรือปี 4 หลัก (= คนใหม่ของปีนั้น) หรือว่าง (= ใช้ปีที่เขาเลือกมา) เรียกหลังล็อกแล้วเท่านั้น
create or replace function public.private_code(pick text, y int, who uuid default null) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if pick ~ '^20[0-9]{2}$' then y := pick::int;
  elsif coalesce(pick, '') <> '' then
    if not exists (select 1 from public.private_seats s where s.code = pick) then raise exception 'ไม่มีเลขนี้ในรายชื่อที่กันไว้'; end if;
    if exists (select 1 from public.alumni a where a.code = pick and a.user_id is distinct from who) or exists (select 1 from public.applications a where a.student_code = pick) then raise exception 'เลขนี้มีคนใช้แล้ว'; end if;
    return pick;
  end if;
  if y is null then raise exception 'เลือกปีที่เรียนก่อน'; end if;
  return public.next_code('TCT ' || y || ' P', 3);
end $$;

create or replace function public.list_private_seats() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('code', s.code, 'label', s.label) order by s.code) from public.private_seats s
    where not exists (select 1 from public.alumni a where a.code = s.code) and not exists (select 1 from public.applications a where a.student_code = s.code)), '[]');
end $$;

-- เรียนส่วนตัวต้องบอกปี และเลขออกตอนแอดมินยืนยัน เพราะบางคนมีเลขกันไว้ให้แล้ว
create or replace function public.submit_alumni(name text, phone text, nick text, old_phone text default null, photo text default null, cohorts int[] default '{}', year int default null, private boolean default false, birth text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare r public.alumni; rs int[]; c text;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if submit_alumni.private then rs := '{}';
  else
    select coalesce(array_agg(distinct x order by x), '{}') into rs from unnest(submit_alumni.cohorts) x where x is not null;
    if cardinality(rs) > 0 then submit_alumni.year := null; elsif submit_alumni.year is null then raise exception 'no cohort'; end if;
  end if;
  perform pg_advisory_xact_lock(4141);
  select * into r from public.alumni a where a.user_id = auth.uid();
  if r.status = 'ยืนยันแล้ว' then raise exception 'already confirmed'; end if;
  if r.user_id is not null and r.try_day = current_date and r.tries >= 10 then raise exception 'too_many'; end if;
  -- ส่งใหม่โดยรุ่นแรก (หรือปีที่เรียนส่วนตัว) ยังเหมือนเดิม ใช้รหัสเดิม
  if submit_alumni.private then c := case when r.private and r.year is not distinct from submit_alumni.year then r.code end;
  elsif cardinality(rs) > 0 then c := case when r.code is not null and r.cohorts[1] = rs[1] then r.code else public.next_code('TCT' || lpad(rs[1]::text, 2, '0'), 2) end; end if;
  insert into public.alumni as a (user_id, name, phone, nick, old_phone, photo, cohorts, year, private, code, birth)
    values (auth.uid(), trim(submit_alumni.name), public.phone_key(submit_alumni.phone), trim(submit_alumni.nick), nullif(public.phone_key(submit_alumni.old_phone), ''), nullif(submit_alumni.photo, ''), rs, submit_alumni.year, submit_alumni.private, c, nullif(submit_alumni.birth, '')::date)
  on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, nick = excluded.nick, old_phone = excluded.old_phone, photo = excluded.photo, cohorts = excluded.cohorts, year = excluded.year, private = excluded.private,
    code = excluded.code, birth = case when submit_alumni.birth is null then a.birth else excluded.birth end, status = 'รอตรวจ', done_at = null, done_by = null, created_at = now(), tries = case when a.try_day = current_date then a.tries + 1 else 1 end, try_day = current_date;
  return public.my_alumni();
end $$;

drop function if exists public.decide_alumni(uuid,boolean,int);
create or replace function public.decide_alumni(who uuid, ok boolean, cohort int default null, pick text default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare r public.alumni; c text;
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(4141);
  select * into r from public.alumni where user_id = who for update;
  if not found then raise exception 'ไม่พบคำขอนี้'; end if;
  c := r.code;
  if not ok then
    if not exists (select 1 from public.used_codes u where u.code = c) then c := null; end if; -- ยังไม่เคยยืนยัน คืนเลขให้คนอื่นใช้
    update public.alumni set status = 'ไม่ผ่าน', code = c, done_at = now(), done_by = auth.uid() where user_id = who; return c;
  end if;
  if cohort is not null then
    if cohort not between 1 and 41 then raise exception 'ไม่มีรุ่นนี้'; end if;
    if r.private or cardinality(r.cohorts) = 0 or r.cohorts[1] <> cohort then c := null; r.cohorts := array[cohort]; r.private := false; end if;
  end if;
  if r.private then
    if c is null or coalesce(pick, '') <> '' then c := public.private_code(pick, r.year, who); end if;
    r.year := substr(c, 5, 4)::int;
  elsif c is null and cardinality(r.cohorts) > 0 then c := public.next_code('TCT' || lpad(r.cohorts[1]::text, 2, '0'), 2);
  end if; -- ยังไม่รู้รุ่น: ยืนยันไว้ก่อน รหัสออกตอนแอดมินใส่รุ่น
  update public.alumni set status = 'ยืนยันแล้ว', cohorts = r.cohorts, private = r.private, year = case when cardinality(r.cohorts) = 0 then r.year end, code = c, done_at = now(), done_by = auth.uid() where user_id = who;
  if c is not null then insert into public.used_codes(code) values (c) on conflict do nothing; end if;
  return c;
end $$;

drop function if exists public.set_alumni_cohorts(uuid,int[],boolean);
create or replace function public.set_alumni_cohorts(who uuid, cohorts int[], private boolean default false, pick text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare r public.alumni; rs int[] := '{}'; c text; y int;
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  if not coalesce(set_alumni_cohorts.private, false) then
    select coalesce(array_agg(distinct x order by x), '{}') into rs from unnest(set_alumni_cohorts.cohorts) x where x is not null;
    if cardinality(rs) = 0 then raise exception 'เลือกรุ่นอย่างน้อย 1 รุ่น'; end if;
    if rs[1] < 1 or rs[cardinality(rs)] > 41 then raise exception 'ไม่มีรุ่นนี้'; end if;
  end if;
  perform pg_advisory_xact_lock(4141);
  select * into r from public.alumni a where a.user_id = who for update;
  if not found or r.status <> 'ยืนยันแล้ว' then raise exception 'แก้รุ่นได้เฉพาะคนที่ยืนยันแล้ว'; end if;
  if cardinality(rs) = 0 then
    c := case when r.private and r.code is not null and coalesce(set_alumni_cohorts.pick, '') = '' then r.code else public.private_code(set_alumni_cohorts.pick, r.year, who) end; y := substr(c, 5, 4)::int;
  else c := case when not r.private and r.code is not null and r.cohorts[1] = rs[1] then r.code else public.next_code('TCT' || lpad(rs[1]::text, 2, '0'), 2) end; end if;
  if r.code is not null then insert into public.used_codes(code) values (r.code) on conflict do nothing; end if;
  insert into public.used_codes(code) values (c) on conflict do nothing;
  update public.alumni a set cohorts = rs, private = cardinality(rs) = 0, year = y, code = c, done_at = now(), done_by = auth.uid() where a.user_id = who;
  return jsonb_build_object('code', c, 'cohorts', to_jsonb(rs), 'private', cardinality(rs) = 0, 'year', y);
end $$;

-- ใบสมัคร: เรียนส่วนตัวใช้ปีของวันเรียน ไม่ใช่ปีที่กดออกเลข
create or replace function public.issue_student_code(app_id bigint) returns text language plpgsql security definer set search_path to 'public' as $$
declare code text; c integer; y text; crs text; d date;
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(4141);
  select a.student_code, r.cohort, to_char(r.start_date, 'YYYY'), a.course, a.preferred_date into code, c, y, crs, d
    from public.applications a left join public.rounds r on r.id = a.round_id where a.id = app_id;
  if code is not null then return code; end if;
  if c is not null then code := public.next_code('TCT ' || y || ' ' || lpad(c::text, 2, '0'), 2, 'TCT-' || c || '-');
  elsif crs ~* 'clinic|คลินิก' then
    loop
      code := 'TCT-' || to_char(now() at time zone 'Asia/Bangkok', 'YYYY') || '-' || lpad(nextval('public.student_code_seq')::text, 4, '0');
      exit when not exists (select 1 from public.applications where student_code = code);
    end loop;
  else code := public.private_code(null, extract(year from coalesce(d, (now() at time zone 'Asia/Bangkok')::date))::int); end if;
  update public.applications set student_code = code where id = app_id;
  insert into public.used_codes values (code) on conflict do nothing;
  return code;
end $$;

do $$ declare f text; begin
  foreach f in array array['list_private_seats()','submit_alumni(text,text,text,text,text,int[],int,boolean,text)','decide_alumni(uuid,boolean,int,text)','set_alumni_cohorts(uuid,int[],boolean,text)','issue_student_code(bigint)'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated';
  end loop;
  execute 'revoke all on function public.next_code(text,int,text) from public, anon, authenticated'; execute 'revoke all on function public.private_code(text,int,uuid) from public, anon, authenticated';
end $$;
notify pgrst, 'reload schema';
commit;
