-- ข้อมูลศิษย์เก่าที่แอดมินใส่ไว้ล่วงหน้า แยกตามรุ่น (จากใบลงทะเบียนเดิม) แล้วจับคู่กับศิษย์เก่าที่ลงทะเบียนเข้ามา
-- จับคู่จากเบอร์ LINE ID อีเมล หรือชื่อ แต่เจ้าตัวเห็นข้อมูลเมื่อแอดมินยืนยันแล้วเท่านั้น เพราะเบอร์กับ LINE ID ใครก็พิมพ์ได้
-- ต้องรันหลัง alumni.sql, alumni-edit.sql, alumni-birth.sql และ members.sql (phone_key) รันซ้ำได้
begin;
-- \u200b เป็นต้น = อักขระที่มองไม่เห็น คีย์บอร์ดมือถือบางรุ่นแทรกมา ต้องตัดก่อนเทียบ
-- ชื่อที่ใช้เทียบ: ตัดคำนำหน้า ช่องว่าง และจุด (แบบเดียวกับ nm ใน admin-people.js)
create or replace function public.person_key(s text) returns text language sql immutable set search_path to '' as $$
  select nullif(regexp_replace(regexp_replace(lower(btrim(regexp_replace(coalesce(s,''), '[\u200b-\u200f\u2060\ufeff]', '', 'g'))), '^(นางสาว|น\.\s?ส\.|นาย|นาง|คุณ|mr\.?\s|mrs\.?\s|ms\.?\s|miss\s)\s*', ''), '[\s.]', '', 'g'), '');
$$;
-- LINE ID หรืออีเมลที่ใช้เทียบ ค่าสั้นหรือค่าที่แปลว่าไม่มีจะไม่ใช้จับคู่
create or replace function public.contact_key(s text) returns text language sql immutable set search_path to '' as $$
  select case when char_length(k) >= 4 and k not in ('ไม่มี','none','line','ไม่ใช้') then k end from (select lower(regexp_replace(regexp_replace(coalesce(s,''), '[\s\u200b-\u200f\u2060\ufeff]', '', 'g'), '^@', '')) k) x;
$$;

create table if not exists public.alumni_records(
  id bigint generated always as identity primary key,
  cohort int check (cohort between 1 and 41), -- ว่าง = เรียนแบบส่วนตัว
  title text check (char_length(title) <= 30),
  name text check (char_length(name) <= 120), eng text check (char_length(eng) <= 120), nick text check (char_length(nick) <= 60),
  age int check (age between 5 and 99),
  phone text check (phone ~ '^[0-9]{9,15}$'), line_id text check (char_length(line_id) <= 80), email text check (char_length(email) <= 120),
  bike text check (char_length(bike) <= 160), note text check (char_length(note) <= 400), -- note เห็นเฉพาะแอดมิน
  name_key text generated always as (public.person_key(name)) stored, eng_key text generated always as (public.person_key(eng)) stored,
  user_id uuid references public.alumni(user_id) on delete set null, -- ศิษย์เก่าที่เชื่อมแล้ว
  not_users uuid[] not null default '{}', -- แอดมินบอกแล้วว่าไม่ใช่คนเดียวกัน
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), by uuid,
  check (public.person_key(name) is not null or public.person_key(eng) is not null));
create index if not exists alumni_records_user on public.alumni_records(user_id) where user_id is not null;
create index if not exists alumni_records_cohort on public.alumni_records(cohort);
alter table public.alumni_records enable row level security;
revoke all on public.alumni_records from anon, authenticated;

-- ยกเลิกการยืนยัน = เลิกเชื่อมข้อมูล
create or replace function public.alumni_unlink() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin update public.alumni_records set user_id = null where user_id = new.user_id; return null; end $$;
drop trigger if exists z_unlink_records on public.alumni;
create trigger z_unlink_records after update of status on public.alumni for each row when (old.status = 'ยืนยันแล้ว' and new.status <> 'ยืนยันแล้ว') execute function public.alumni_unlink();

-- คู่ที่ตรงกันทั้งหมด (ใช้ภายใน) by = ตรงที่อะไรบ้าง
create or replace function public.alumni_pairs() returns table(who uuid, rec bigint, by text[]) language sql stable security definer set search_path to 'public' as $$
  with a as materialized (
    select al.user_id, al.phone, al.old_phone, al.name, al.nick, m.profile p, u.email from public.alumni al join auth.users u on u.id = al.user_id left join public.members m on m.user_id = al.user_id
  ), ak as materialized (
    select a.user_id, 'phone' kind, x.k from a, lateral (values (a.phone), (a.old_phone), (nullif(public.phone_key(a.p->>'phone'), ''))) x(k) where x.k is not null
    union select a.user_id, 'line', public.contact_key(a.p->>'line') from a
    union select a.user_id, 'line', k.k from a, lateral (values (a.phone), (a.old_phone)) k(k)
    union select a.user_id, 'mail', x.k from a, lateral (values (public.contact_key(a.email)), (public.contact_key(a.p->>'email'))) x(k) where x.k like '%@%'
    union select a.user_id, 'name', public.person_key(a.name) from a
  ), rk as materialized (
    select r.id, 'phone' kind, r.phone k from public.alumni_records r where r.phone is not null
    union select r.id, 'line', public.contact_key(r.line_id) from public.alumni_records r
    union select r.id, 'line', public.phone_key(r.line_id) from public.alumni_records r where r.line_id ~ '^[0-9 +-]{9,20}$'
    union select r.id, 'mail', public.contact_key(r.email) from public.alumni_records r where r.email like '%@%'
    union select r.id, 'name', x.k from public.alumni_records r, lateral (values (r.name_key), (r.eng_key)) x(k)
  )
  select ak.user_id, rk.id, array_agg(distinct ak.kind) from ak join rk on rk.kind = ak.kind and rk.k = ak.k group by 1, 2;
$$;

-- คนที่ยืนยันแล้ว: เบอร์ LINE หรืออีเมลตรง และชื่อจริงตรงด้วย เชื่อมให้เอง (ชื่อจริงเจ้าตัวแก้เองไม่ได้หลังยืนยัน) ถ้าตรงมากกว่าหนึ่งบัญชีให้แอดมินเลือก
create or replace function public.alumni_auto_link() returns int language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  update public.alumni_records r set user_id = x.who from (
    select p.rec, (array_agg(p.who))[1] who from public.alumni_pairs() p join public.alumni a on a.user_id = p.who and a.status = 'ยืนยันแล้ว' join public.alumni_records q on q.id = p.rec
     where 'name' = any (p.by) and p.by && array['phone','line','mail'] and q.user_id is null and not (p.who = any (q.not_users)) group by p.rec having count(*) = 1) x
   where r.id = x.rec and r.user_id is null;
  get diagnostics n = row_count; return n;
end $$;

-- รายการทั้งหมด หลังบ้านโหลดเมื่อเปิดหน้านี้เท่านั้น
create or replace function public.list_alumni_records() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',r.id,'cohort',r.cohort,'title',r.title,'name',r.name,'eng',r.eng,'nick',r.nick,'age',r.age,'phone',r.phone,'line',r.line_id,'email',r.email,'bike',r.bike,'note',r.note,
      'who',r.user_id,'whoName',a.name,'code',a.code)) order by r.cohort desc nulls last, r.id) from public.alumni_records r left join public.alumni a on a.user_id = r.user_id), '[]');
end $$;

-- ข้อมูลที่ตรงกับศิษย์เก่าแต่ละคน รวมที่เชื่อมแล้ว
create or replace function public.list_alumni_matches() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('who',x.who,'id',r.id,'cohort',r.cohort,'title',r.title,'name',r.name,'eng',r.eng,'nick',r.nick,'age',r.age,'phone',r.phone,'line',r.line_id,'email',r.email,'bike',r.bike,'note',r.note,
      'by',to_jsonb(x.by),'sameNick',public.person_key(r.nick) = public.person_key(a.nick),'linked',r.user_id is not null,'no',x.who = any (r.not_users))) order by x.who, r.cohort nulls last, r.id)
    from (select coalesce(p.who, l.user_id) who, coalesce(p.rec, l.id) rec, coalesce(p.by, '{}') by from public.alumni_pairs() p full join (select q.id, q.user_id from public.alumni_records q where q.user_id is not null) l on l.id = p.rec and l.user_id = p.who) x
    join public.alumni_records r on r.id = x.rec join public.alumni a on a.user_id = x.who where r.user_id is null or r.user_id = x.who), '[]');
end $$;

-- เชื่อม (yes = true) หรือบอกว่าไม่ใช่คนเดียวกัน (yes = false) · yes = null คืนเป็นยังไม่ได้ตัดสิน
create or replace function public.link_alumni_records(who uuid, recs bigint[], yes boolean) returns int language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  perform 1 from public.alumni a where a.user_id = who and (yes is not true or a.status = 'ยืนยันแล้ว') for update;
  if not found then raise exception 'เชื่อมได้เฉพาะศิษย์เก่าที่ยืนยันแล้ว'; end if;
  if yes and exists (select 1 from public.alumni_records r where r.id = any (recs) and r.user_id <> who) then raise exception 'ข้อมูลนี้เชื่อมกับคนอื่นไปแล้ว'; end if;
  update public.alumni_records r set user_id = case when yes then who when r.user_id = who then null else r.user_id end,
      not_users = case when yes is false then array_append(array_remove(r.not_users, who), who) else array_remove(r.not_users, who) end where r.id = any (recs);
  get diagnostics n = row_count; return n;
end $$;

-- เพิ่มหรือแก้ ทั้งทีละคนและนำเข้าทีละชุด · มี id = แก้ตามที่ส่งมา · ไม่มี id = เพิ่ม ถ้ารุ่นเดียวกันมีชื่อนี้แล้วจะเติมข้อมูลให้คนเดิม
create or replace function public.save_alumni_records(rows jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare j jsonb; r public.alumni_records; old bigint; a int := 0; u int := 0; l int;
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) not between 1 and 500 then raise exception 'ส่งได้ครั้งละ 1 ถึง 500 คน'; end if;
  perform pg_advisory_xact_lock(4142);
  for j in select * from jsonb_array_elements(rows) loop
    r := null; r.cohort := nullif(j->>'cohort','')::int; r.title := nullif(btrim(j->>'title'),''); r.name := nullif(btrim(j->>'name'),''); r.eng := nullif(btrim(j->>'eng'),''); r.nick := nullif(btrim(j->>'nick'),'');
    r.age := nullif(j->>'age','')::int; r.phone := nullif(public.phone_key(j->>'phone'),''); r.line_id := nullif(btrim(j->>'line'),''); r.email := nullif(btrim(j->>'email'),''); r.bike := nullif(btrim(j->>'bike'),''); r.note := nullif(btrim(j->>'note'),'');
    if j->>'id' is not null then
      update public.alumni_records t set cohort = r.cohort, title = r.title, name = r.name, eng = r.eng, nick = r.nick, age = r.age, phone = r.phone, line_id = r.line_id, email = r.email, bike = r.bike, note = r.note, updated_at = now(), by = auth.uid() where t.id = (j->>'id')::bigint;
      if not found then raise exception 'ไม่พบข้อมูลนี้ อาจถูกลบไปแล้ว'; end if; u := u + 1; continue;
    end if;
    select t.id into old from public.alumni_records t where t.cohort is not distinct from r.cohort and (t.name_key = public.person_key(r.name) or t.eng_key = public.person_key(r.eng)) order by t.id limit 1;
    if old is null then
      insert into public.alumni_records(cohort,title,name,eng,nick,age,phone,line_id,email,bike,note,by) values (r.cohort,r.title,r.name,r.eng,r.nick,r.age,r.phone,r.line_id,r.email,r.bike,r.note,auth.uid()); a := a + 1;
    else
      update public.alumni_records t set title = coalesce(r.title,t.title), name = coalesce(r.name,t.name), eng = coalesce(r.eng,t.eng), nick = coalesce(r.nick,t.nick), age = coalesce(r.age,t.age), phone = coalesce(r.phone,t.phone), line_id = coalesce(r.line_id,t.line_id),
        email = coalesce(r.email,t.email), bike = coalesce(r.bike,t.bike), note = coalesce(r.note,t.note), updated_at = now(), by = auth.uid() where t.id = old; u := u + 1;
    end if;
  end loop;
  l := public.alumni_auto_link();
  return jsonb_build_object('added', a, 'updated', u, 'linked', l);
end $$;

create or replace function public.delete_alumni_record(rec bigint) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  delete from public.alumni_records where id = rec; if not found then raise exception 'ไม่พบข้อมูลนี้ อาจถูกลบไปแล้ว'; end if;
end $$;

-- เจ้าตัวเห็นเฉพาะข้อมูลของตัวเองที่เชื่อมแล้ว และเมื่อสถานะเป็นยืนยันแล้วเท่านั้น (ไม่ส่งโน้ตของแอดมิน)
create or replace function public.my_alumni_records() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('cohort',r.cohort,'title',r.title,'name',r.name,'eng',r.eng,'nick',r.nick,'age',r.age,'phone',r.phone,'line',r.line_id,'email',r.email,'bike',r.bike)) order by r.cohort desc nulls last, r.id), '[]')
    from public.alumni_records r join public.alumni a on a.user_id = r.user_id where r.user_id = auth.uid() and a.status = 'ยืนยันแล้ว';
$$;
do $$ declare f text; begin
  foreach f in array array['list_alumni_records()','list_alumni_matches()','link_alumni_records(uuid,bigint[],boolean)','save_alumni_records(jsonb)','delete_alumni_record(bigint)','my_alumni_records()'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated';
  end loop;
  foreach f in array array['alumni_pairs()','alumni_auto_link()','alumni_unlink()','person_key(text)','contact_key(text)'] loop
    execute 'revoke all on function public.'||f||' from public, anon, authenticated';
  end loop; end $$;
notify pgrst, 'reload schema';
commit;
