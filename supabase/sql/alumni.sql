-- ศิษย์เก่า: สมาชิกยืนยันรุ่นที่เคยเรียน ได้รหัสประจำตัว แล้วแอดมินตรวจ
-- รหัส: ศิษย์เก่ารุ่น 1-41 = TCT0301 (รุ่น 03 คนที่ 01) · นักเรียนใหม่ = TCT 2027 4301 (ปี รุ่น คนที่) · เรียนส่วนตัว = TCT 2026 P015 (กฎล่าสุดอยู่ใน private-serial.sql)
begin;
create table public.alumni(
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  phone text not null check (phone ~ '^[0-9]{9,15}$'),
  nick text not null check (char_length(nick) between 1 and 60),
  old_phone text check (old_phone ~ '^[0-9]{9,15}$'),
  photo text check (octet_length(photo) <= 80000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  cohorts int[] not null default '{}' check (cardinality(cohorts) <= 41 and 1 <= all (cohorts) and 41 >= all (cohorts)),
  year int check (year between 2023 and 2026),
  private boolean not null default false,
  code text unique,
  status text not null default 'รอตรวจ' check (status in ('รอตรวจ','ยืนยันแล้ว','ไม่ผ่าน')),
  tries int not null default 1, try_day date not null default current_date,
  created_at timestamptz not null default now(), done_at timestamptz, done_by uuid);
-- รหัสที่ใช้จริงแล้ว ห้ามแจกซ้ำ แม้เจ้าของลบบัญชีหรือใบสมัครถูกลบ
create table public.used_codes(code text primary key, at timestamptz not null default now());
-- ส่วนลดพิเศษเฉพาะศิษย์เก่า เห็นได้เฉพาะคนที่ยืนยันแล้ว
create table public.alumni_perks(one boolean primary key default true check (one), perks jsonb not null default '{}' check (jsonb_typeof(perks) = 'object' and octet_length(perks::text) <= 20000));
insert into public.alumni_perks default values;
insert into public.used_codes(code) select student_code from public.applications where student_code is not null on conflict do nothing;
do $$ declare t text; begin
  foreach t in array array['alumni','used_codes','alumni_perks'] loop
    execute 'alter table public.'||t||' enable row level security'; execute 'revoke all on public.'||t||' from anon, authenticated';
  end loop; end $$;

-- เลขว่างตัวแรกของชุดนั้น เช่น pre = 'TCT03' (เรียกหลังล็อกแล้วเท่านั้น)
create function public.next_code(pre text, width int, alt text default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare n int := 0; c text;
begin
  loop
    n := n + 1; c := pre || lpad(n::text, greatest(width, length(n::text)), '0');
    if not exists (select 1 from public.used_codes where code = c or code = alt || lpad(n::text, 3, '0'))
      and not exists (select 1 from public.alumni where code = c)
      and not exists (select 1 from public.applications where student_code = c or student_code = alt || lpad(n::text, 3, '0')) then return c; end if;
  end loop;
end $$;

create function public.my_alumni() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('name',a.name,'phone',a.phone,'nick',a.nick,'old',a.old_phone,'photo',a.photo,'cohorts',to_jsonb(a.cohorts),'year',a.year,'private',a.private,'code',a.code,'status',a.status,
      'perks',case when a.status = 'ยืนยันแล้ว' then (select p.perks from public.alumni_perks p) end)
    from public.alumni a where a.user_id = auth.uid();
$$;

create function public.submit_alumni(name text, phone text, nick text, old_phone text default null, photo text default null, cohorts int[] default '{}', year int default null, private boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare r public.alumni; rs int[]; c text;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if submit_alumni.private then rs := '{}'; submit_alumni.year := null;
  else
    select coalesce(array_agg(distinct x order by x), '{}') into rs from unnest(submit_alumni.cohorts) x where x is not null;
    if cardinality(rs) > 0 then submit_alumni.year := null; elsif submit_alumni.year is null then raise exception 'no cohort'; end if;
  end if;
  perform pg_advisory_xact_lock(4141);
  select * into r from public.alumni a where a.user_id = auth.uid();
  if r.status = 'ยืนยันแล้ว' then raise exception 'already confirmed'; end if;
  if r.user_id is not null and r.try_day = current_date and r.tries >= 10 then raise exception 'too_many'; end if;
  -- ส่งใหม่โดยรุ่นแรกยังเหมือนเดิม ใช้รหัสเดิม
  if submit_alumni.private then c := case when r.private and r.code is not null then r.code else public.next_code('TCTP', 3) end;
  elsif cardinality(rs) > 0 then c := case when r.code is not null and r.cohorts[1] = rs[1] then r.code else public.next_code('TCT' || lpad(rs[1]::text, 2, '0'), 2) end; end if;
  insert into public.alumni as a (user_id, name, phone, nick, old_phone, photo, cohorts, year, private, code)
    values (auth.uid(), trim(submit_alumni.name), public.phone_key(submit_alumni.phone), trim(submit_alumni.nick), nullif(public.phone_key(submit_alumni.old_phone), ''), nullif(submit_alumni.photo, ''), rs, submit_alumni.year, submit_alumni.private, c)
  on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, nick = excluded.nick, old_phone = excluded.old_phone, photo = excluded.photo, cohorts = excluded.cohorts, year = excluded.year, private = excluded.private,
    code = excluded.code, status = 'รอตรวจ', done_at = null, done_by = null, created_at = now(), tries = case when a.try_day = current_date then a.tries + 1 else 1 end, try_day = current_date;
  return public.my_alumni();
end $$;

create function public.list_alumni() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.user_id,'at',a.created_at,'name',a.name,'phone',a.phone,'nick',a.nick,'old',a.old_phone,'photo',case when a.status = 'รอตรวจ' then a.photo end,
      'cohorts',to_jsonb(a.cohorts),'year',a.year,'private',a.private,'code',a.code,'status',a.status,
      'login',coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',''),'via',(select string_agg(i.provider, ', ') from auth.identities i where i.user_id = u.id)) order by a.status <> 'รอตรวจ', a.created_at desc)
    from public.alumni a join auth.users u on u.id = a.user_id), '[]');
end $$;

-- ยืนยันหรือไม่ผ่าน · cohort ใช้ตอนคนนั้นจำรุ่นไม่ได้ หรือแอดมินแก้รุ่นให้ถูก
create function public.decide_alumni(who uuid, ok boolean, cohort int default null) returns text language plpgsql security definer set search_path to 'public' as $$
declare r public.alumni; c text;
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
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
  if c is null then
    if r.private then c := public.next_code('TCTP', 3);
    elsif cardinality(r.cohorts) > 0 then c := public.next_code('TCT' || lpad(r.cohorts[1]::text, 2, '0'), 2);
    else raise exception 'เลือกรุ่นก่อน'; end if;
  end if;
  update public.alumni set status = 'ยืนยันแล้ว', cohorts = r.cohorts, private = r.private, year = case when cardinality(r.cohorts) = 0 then year end, code = c, done_at = now(), done_by = auth.uid() where user_id = who;
  insert into public.used_codes(code) values (c) on conflict do nothing;
  return c;
end $$;

create function public.get_alumni_perks() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin if not public.can_see_applications() then raise exception 'not allowed'; end if; return (select perks from public.alumni_perks); end $$;
create function public.set_alumni_perks(data jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
begin if not public.can_see_applications() then raise exception 'not allowed'; end if; update public.alumni_perks set perks = data where one; end $$;

-- รหัสนักเรียนใหม่: คลาสมีรุ่น = TCT ปี รุ่น+คนที่ · เรียนส่วนตัว = TCTP001 · คลินิกใช้แบบเดิม (รหัสเก่าที่ออกแล้วไม่เปลี่ยน แต่นับต่อเลขให้)
create or replace function public.issue_student_code(app_id bigint) returns text language plpgsql security definer set search_path to 'public' as $$
declare code text; c integer; y text; crs text;
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(4141);
  select a.student_code, r.cohort, to_char(r.start_date, 'YYYY'), a.course into code, c, y, crs
    from public.applications a left join public.rounds r on r.id = a.round_id where a.id = app_id;
  if code is not null then return code; end if;
  if c is not null then code := public.next_code('TCT ' || y || ' ' || lpad(c::text, 2, '0'), 2, 'TCT-' || c || '-');
  elsif crs ~* 'clinic|คลินิก' then
    loop
      code := 'TCT-' || to_char(now() at time zone 'Asia/Bangkok', 'YYYY') || '-' || lpad(nextval('public.student_code_seq')::text, 4, '0');
      exit when not exists (select 1 from public.applications where student_code = code);
    end loop;
  else code := public.next_code('TCTP', 3); end if;
  update public.applications set student_code = code where id = app_id;
  insert into public.used_codes values (code) on conflict do nothing;
  return code;
end $$;

do $$ declare f text; begin
  foreach f in array array['my_alumni()','submit_alumni(text,text,text,text,text,int[],int,boolean)','list_alumni()','decide_alumni(uuid,boolean,int)','get_alumni_perks()','set_alumni_perks(jsonb)'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated';
  end loop;
  revoke all on function public.next_code(text,int,text) from public, anon, authenticated;
end $$;
commit;
