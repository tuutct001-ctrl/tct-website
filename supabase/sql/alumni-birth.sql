-- ศิษย์เก่า: วันเดือนปีเกิด (ไม่บังคับ ใช้ในโอกาสพิเศษ เช่น ส่งของขวัญ) เห็นได้เฉพาะเจ้าตัว เจ้าของ และแอดมิน
-- birth ที่ส่งมา: null = ไม่แตะของเดิม (หน้าเว็บรุ่นเก่า), '' = ลบออก, 'YYYY-MM-DD' = บันทึก
-- ต้องรันหลัง alumni.sql และ alumni-edit.sql
begin;
alter table public.alumni add column if not exists birth date check (birth between '1920-01-01' and '2025-12-31');
drop function if exists public.submit_alumni(text,text,text,text,text,int[],int,boolean);
drop function if exists public.update_my_alumni(text,text,text,text);
create or replace function public.my_alumni() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('name',a.name,'phone',a.phone,'nick',a.nick,'old',a.old_phone,'photo',a.photo,'cohorts',to_jsonb(a.cohorts),'year',a.year,'private',a.private,'code',a.code,'status',a.status,'can',true,'birth',a.birth,
      'perks',case when a.status = 'ยืนยันแล้ว' then (select p.perks from public.alumni_perks p) end)
    from public.alumni a where a.user_id = auth.uid();
$$;

create or replace function public.list_alumni() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.user_id,'at',a.created_at,'name',a.name,'phone',a.phone,'nick',a.nick,'old',a.old_phone,'photo',case when a.status = 'รอตรวจ' then a.photo end,
      'cohorts',to_jsonb(a.cohorts),'year',a.year,'private',a.private,'code',a.code,'status',a.status,'can',true,'birth',a.birth,
      'login',coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',''),'via',(select string_agg(i.provider, ', ') from auth.identities i where i.user_id = u.id)) order by a.status <> 'รอตรวจ', a.created_at desc)
    from public.alumni a join auth.users u on u.id = a.user_id), '[]');
end $$;

create or replace function public.submit_alumni(name text, phone text, nick text, old_phone text default null, photo text default null, cohorts int[] default '{}', year int default null, private boolean default false, birth text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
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
  insert into public.alumni as a (user_id, name, phone, nick, old_phone, photo, cohorts, year, private, code, birth)
    values (auth.uid(), trim(submit_alumni.name), public.phone_key(submit_alumni.phone), trim(submit_alumni.nick), nullif(public.phone_key(submit_alumni.old_phone), ''), nullif(submit_alumni.photo, ''), rs, submit_alumni.year, submit_alumni.private, c, nullif(submit_alumni.birth, '')::date)
  on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, nick = excluded.nick, old_phone = excluded.old_phone, photo = excluded.photo, cohorts = excluded.cohorts, year = excluded.year, private = excluded.private,
    code = excluded.code, birth = case when submit_alumni.birth is null then a.birth else excluded.birth end, status = 'รอตรวจ', done_at = null, done_by = null, created_at = now(), tries = case when a.try_day = current_date then a.tries + 1 else 1 end, try_day = current_date;
  return public.my_alumni();
end $$;

create or replace function public.update_my_alumni(phone text, nick text, old_phone text default null, photo text default null, birth text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare r public.alumni;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  select * into r from public.alumni a where a.user_id = auth.uid() for update;
  if not found or r.status <> 'ยืนยันแล้ว' then raise exception 'not confirmed'; end if;
  if r.try_day = current_date and r.tries >= 20 then raise exception 'too_many'; end if;
  update public.alumni a set phone = public.phone_key(update_my_alumni.phone), nick = trim(update_my_alumni.nick), old_phone = nullif(public.phone_key(update_my_alumni.old_phone), ''),
    photo = coalesce(nullif(update_my_alumni.photo, ''), a.photo),
    birth = case when update_my_alumni.birth is null then a.birth else nullif(update_my_alumni.birth, '')::date end, tries = case when a.try_day = current_date then a.tries + 1 else 1 end, try_day = current_date where a.user_id = auth.uid();
  return public.my_alumni();
end $$;

do $$ declare f text; begin
  foreach f in array array['my_alumni()','list_alumni()','submit_alumni(text,text,text,text,text,int[],int,boolean,text)','update_my_alumni(text,text,text,text,text)'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated';
  end loop; end $$;
notify pgrst, 'reload schema';
commit;
