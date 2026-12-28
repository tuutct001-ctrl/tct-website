-- ปุ่ม "ลบสมาชิก" ในแท็บสมาชิกของหลังบ้าน ใช้ได้เฉพาะเจ้าของ (ฐานข้อมูลตรวจสิทธิ์เอง ไม่ได้แค่ซ่อนปุ่ม)
-- ใบสมัครและคำสั่งซื้อยังอยู่ แค่ไม่ผูกกับบัญชี · ศิษย์เก่าที่ยืนยันแล้วจะเก็บชื่อ เบอร์ รุ่น และรหัสเดิมไว้ใน alumni_records
-- ต้องรันหลัง people.sql, alumni-records.sql และ shop-line.sql รันซ้ำได้
begin;
-- เพิ่ม staff: 'team' = ทีมงานหลังบ้าน, 'shop' = คนรับแจ้งเตือนของร้านทาง LINE, null = สมาชิกทั่วไป
create or replace function public.list_people() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'members', coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'at',u.created_at,'last',u.last_sign_in_at,'email',u.email,
        'login',coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',''),
        'via',(select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = u.id and i.provider <> 'email'),
        'staff',case when exists (select 1 from public.admins d where d.user_id = u.id) then 'team' when exists (select 1 from public.shop_lines s where s.user_id = u.id) then 'shop' end,
        'name',m.profile->>'name','eng',m.profile->>'eng','nick',m.profile->>'nick','phone',m.profile->>'phone','mail',m.profile->>'email',
        'addr',nullif(trim(concat_ws(' ',m.addresses->0->>'addr',m.addresses->0->>'zip')),'')) order by u.created_at desc)
      from auth.users u left join public.members m on m.user_id = u.id
      where exists (select 1 from auth.identities i where i.user_id = u.id and i.provider <> 'email')
        and (m.user_id is not null or not exists (select 1 from public.admins d where d.user_id = u.id))), '[]'),
    'links', coalesce((select jsonb_agg(jsonb_build_object('phone',l.phone,'a',l.a,'b',l.b,'same',l.same)) from public.people_links l), '[]'));
end $$;

-- เข้าระบบค้างไว้ตอนบัญชีถูกลบ: ยังสมัครหรือสั่งซื้อต่อได้แบบคนทั่วไป แทนที่จะส่งไม่ผ่าน
create or replace function public.set_member() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare me uuid := (select u.id from auth.users u where u.id = auth.uid());
begin
  -- แอดมินเพิ่มนักเรียนแทน: ไม่ผูกกับบัญชีแอดมิน เว้นแต่สมัครเองจากหน้าเว็บ
  if tg_table_name = 'applications' and coalesce(public.can_see_applications(), false) and new.member_id is distinct from auth.uid() then
    new.member_id := null;
  else
    new.member_id := me;
  end if;
  return new;
end $$;

create or replace function public.delete_member(who uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare a public.alumni; c int; old bigint; nm text; nt text; kept int := 0; ap int; od int;
begin
  if not coalesce(public.is_owner(), false) then raise exception 'ลบสมาชิกได้เฉพาะเจ้าของ'; end if;
  perform 1 from auth.users u where u.id = who and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider <> 'email') for update;
  if not found then raise exception 'ไม่พบสมาชิกนี้ อาจถูกลบไปแล้ว'; end if;
  if who = auth.uid() or exists (select 1 from public.admins d where d.user_id = who) then raise exception 'บัญชีนี้เป็นของทีมงาน ลบจากตรงนี้ไม่ได้'; end if;
  if exists (select 1 from public.shop_lines s where s.user_id = who) then raise exception 'คนนี้รับแจ้งเตือนคำสั่งซื้อของร้านอยู่ เอาชื่อออกที่ ตั้งค่าร้าน ก่อน'; end if;
  perform pg_advisory_xact_lock(4141); perform pg_advisory_xact_lock(4142);
  select * into a from public.alumni x where x.user_id = who for update;
  if a.status = 'ยืนยันแล้ว' then
    if a.code is not null then insert into public.used_codes(code) values (a.code) on conflict do nothing; end if;
    nm := left(case when public.person_key(a.name) is null then a.name || ' (' || a.nick || ')' else a.name end, 120);
    nt := concat_ws(' ', 'เจ้าของลบบัญชีสมาชิกเมื่อ ' || to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM-DD'), 'รหัสเดิม ' || a.code, 'เบอร์เดิม ' || a.old_phone, case when not a.private and cardinality(a.cohorts) = 0 then 'ยังไม่รู้รุ่น เรียนปี ' || a.year end);
    -- เก็บรุ่นละ 1 รายการ ถ้ามีข้อมูลรุ่นนั้นอยู่แล้วเติมเฉพาะช่องที่ว่าง
    foreach c in array case when cardinality(a.cohorts) = 0 then array[null::int] else a.cohorts end loop
      select r.id into old from public.alumni_records r where r.cohort is not distinct from c and (r.user_id = who or r.user_id is null and r.name_key = public.person_key(nm)) order by r.user_id is null, r.id limit 1;
      if old is null then
        insert into public.alumni_records(cohort, name, nick, phone, note, by) values (c, nm, a.nick, a.phone, left(nt, 400), auth.uid());
      else
        update public.alumni_records r set name = coalesce(r.name, nm), nick = coalesce(r.nick, a.nick), phone = coalesce(r.phone, a.phone), note = left(concat_ws(' · ', nt, case when r.phone <> a.phone then 'เบอร์ล่าสุด ' || a.phone end, r.note), 400), updated_at = now(), by = auth.uid() where r.id = old;
      end if;
      kept := kept + 1;
    end loop;
  end if;
  select count(*) into ap from public.applications x where x.member_id = who;
  select count(*) into od from public.orders x where x.member_id = who;
  delete from auth.users u where u.id = who;
  return jsonb_build_object('apps', ap, 'orders', od, 'records', kept);
end $$;
revoke all on function public.delete_member(uuid) from public, anon;
grant execute on function public.delete_member(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
