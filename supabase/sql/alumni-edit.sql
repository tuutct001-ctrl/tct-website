-- ศิษย์เก่า: ยืนยันก่อนได้แม้ยังไม่รู้รุ่น แอดมินแก้รุ่นหลังยืนยันได้ และศิษย์เก่าแก้รูปกับข้อมูลติดต่อของตัวเองได้หลังยืนยัน
-- 'can' ในผลลัพธ์บอกหน้าเว็บว่าติดตั้งไฟล์นี้แล้ว ปุ่มใหม่จึงแสดง
begin;
create or replace function public.list_alumni() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.user_id,'at',a.created_at,'name',a.name,'phone',a.phone,'nick',a.nick,'old',a.old_phone,'photo',case when a.status = 'รอตรวจ' then a.photo end,
      'cohorts',to_jsonb(a.cohorts),'year',a.year,'private',a.private,'code',a.code,'status',a.status,'can',true,
      'login',coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',''),'via',(select string_agg(i.provider, ', ') from auth.identities i where i.user_id = u.id)) order by a.status <> 'รอตรวจ', a.created_at desc)
    from public.alumni a join auth.users u on u.id = a.user_id), '[]');
end $$;

create or replace function public.my_alumni() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('name',a.name,'phone',a.phone,'nick',a.nick,'old',a.old_phone,'photo',a.photo,'cohorts',to_jsonb(a.cohorts),'year',a.year,'private',a.private,'code',a.code,'status',a.status,'can',true,
      'perks',case when a.status = 'ยืนยันแล้ว' then (select p.perks from public.alumni_perks p) end)
    from public.alumni a where a.user_id = auth.uid();
$$;

create or replace function public.decide_alumni(who uuid, ok boolean, cohort int default null) returns text language plpgsql security definer set search_path to 'public' as $$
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
    end if; -- ยังไม่รู้รุ่น: ยืนยันไว้ก่อน รหัสออกตอนแอดมินใส่รุ่น
  end if;
  update public.alumni set status = 'ยืนยันแล้ว', cohorts = r.cohorts, private = r.private, year = case when cardinality(r.cohorts) = 0 then year end, code = c, done_at = now(), done_by = auth.uid() where user_id = who;
  if c is not null then insert into public.used_codes(code) values (c) on conflict do nothing; end if;
  return c;
end $$;

-- แก้รุ่นของคนที่ยืนยันแล้ว รุ่นแรกเปลี่ยน = ออกรหัสใหม่ รหัสเดิมไม่แจกให้ใครอีก
create or replace function public.set_alumni_cohorts(who uuid, cohorts int[], private boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare r public.alumni; rs int[] := '{}'; c text;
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
  if cardinality(rs) = 0 then c := case when r.private and r.code is not null then r.code else public.next_code('TCTP', 3) end;
  else c := case when not r.private and r.code is not null and r.cohorts[1] = rs[1] then r.code else public.next_code('TCT' || lpad(rs[1]::text, 2, '0'), 2) end; end if;
  if r.code is not null then insert into public.used_codes(code) values (r.code) on conflict do nothing; end if;
  insert into public.used_codes(code) values (c) on conflict do nothing;
  update public.alumni a set cohorts = rs, private = cardinality(rs) = 0, year = null, code = c, done_at = now(), done_by = auth.uid() where a.user_id = who;
  return jsonb_build_object('code', c, 'cohorts', to_jsonb(rs), 'private', cardinality(rs) = 0);
end $$;

-- ลบคำขอสแปมหรือกดเล่น ลบเฉพาะข้อมูลศิษย์เก่า บัญชีสมาชิก ใบสมัคร และคำสั่งซื้อยังอยู่
-- รหัสที่เคยยืนยันแล้วไม่แจกซ้ำ (used_codes) ส่วนรหัสที่ยังไม่เคยยืนยันว่างให้คนอื่นใช้
create or replace function public.delete_alumni(who uuid) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(4141);
  insert into public.used_codes(code) select a.code from public.alumni a where a.user_id = who and a.status = 'ยืนยันแล้ว' and a.code is not null on conflict do nothing;
  delete from public.alumni a where a.user_id = who;
  if not found then raise exception 'ไม่พบคำขอนี้ อาจถูกลบไปแล้ว'; end if;
end $$;

-- ศิษย์เก่าที่ยืนยันแล้วแก้รูป ชื่อเล่น และเบอร์ของตัวเอง (ชื่อจริงกับรุ่นให้แอดมินแก้ เพราะตรวจไปแล้ว)
create or replace function public.update_my_alumni(phone text, nick text, old_phone text default null, photo text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare r public.alumni;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  select * into r from public.alumni a where a.user_id = auth.uid() for update;
  if not found or r.status <> 'ยืนยันแล้ว' then raise exception 'not confirmed'; end if;
  if r.try_day = current_date and r.tries >= 20 then raise exception 'too_many'; end if;
  update public.alumni a set phone = public.phone_key(update_my_alumni.phone), nick = trim(update_my_alumni.nick), old_phone = nullif(public.phone_key(update_my_alumni.old_phone), ''),
    photo = coalesce(nullif(update_my_alumni.photo, ''), a.photo), tries = case when a.try_day = current_date then a.tries + 1 else 1 end, try_day = current_date where a.user_id = auth.uid();
  return public.my_alumni();
end $$;

-- ยืนยันแล้วแต่ยังไม่มีรุ่น ก็ได้ราคานักเรียน TCT ทันที (กฎล่าสุดของ my_tct_code อยู่ใน student-right.sql ถ้ารันไฟล์นี้ซ้ำ ให้รันไฟล์นั้นตามหลัง)
create or replace function public.my_tct_code() returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce((select a.code from public.alumni a where a.user_id = auth.uid() and a.status = 'ยืนยันแล้ว'),
    (select b.student_code from public.applications b where b.member_id = auth.uid() and b.student_code <> '' and b.status <> 'ยกเลิก' order by b.id desc limit 1),
    (select 'TCT-ALUMNI' from public.alumni a where a.user_id = auth.uid() and a.status = 'ยืนยันแล้ว'));
$$;
do $$ declare f text; begin
  foreach f in array array['list_alumni()','my_alumni()','decide_alumni(uuid,boolean,int)','set_alumni_cohorts(uuid,int[],boolean)','delete_alumni(uuid)','update_my_alumni(text,text,text,text)','my_tct_code()'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated';
  end loop; end $$;
commit;
