-- แท็บ "สมาชิก" ในหลังบ้าน: รายชื่อสมาชิกเว็บ และการตัดสินใจว่าคนที่ใช้เบอร์เดียวกันเป็นคนเดียวกันหรือไม่
-- เห็นและแก้ได้เฉพาะเจ้าของกับแอดมิน การรวมคนมีผลแค่การแสดงผลในหลังบ้าน ไม่ได้ให้สมาชิกเห็นประวัติของใครเพิ่ม
begin;
create table if not exists public.people_links(
  phone text not null check (phone ~ '^[0-9]{9,15}$'),
  a text not null check (char_length(a) between 1 and 200), b text not null check (char_length(b) between 1 and 200),
  same boolean not null, at timestamptz not null default now(), by uuid,
  primary key (phone, a, b), check (a <> b));
alter table public.people_links enable row level security;
revoke all on public.people_links from anon, authenticated;

create or replace function public.list_people() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'members', coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'at',u.created_at,'last',u.last_sign_in_at,'email',u.email,
        'login',coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',''),
        'via',(select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = u.id and i.provider <> 'email'),
        'name',m.profile->>'name','eng',m.profile->>'eng','nick',m.profile->>'nick','phone',m.profile->>'phone','mail',m.profile->>'email',
        'addr',nullif(trim(concat_ws(' ',m.addresses->0->>'addr',m.addresses->0->>'zip')),'')) order by u.created_at desc)
      from auth.users u left join public.members m on m.user_id = u.id
      where exists (select 1 from auth.identities i where i.user_id = u.id and i.provider <> 'email')
        and (m.user_id is not null or not exists (select 1 from public.admins d where d.user_id = u.id))), '[]'),
    'links', coalesce((select jsonb_agg(jsonb_build_object('phone',l.phone,'a',l.a,'b',l.b,'same',l.same)) from public.people_links l), '[]'));
end $$;

-- same: true = คนเดียวกัน, false = คนละคน, null = ลบการตัดสินใจ
create or replace function public.link_people(phone text, a text, b text, same boolean) returns void language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare p text := public.phone_key(link_people.phone); x text := least(link_people.a, link_people.b); y text := greatest(link_people.a, link_people.b);
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  if link_people.same is null then
    delete from public.people_links l where l.phone = p and ((l.a = x and l.b = y) or (l.a = y and l.b = x));
  else
    delete from public.people_links l where l.phone = p and l.a = y and l.b = x;
    insert into public.people_links(phone, a, b, same, by) values (p, x, y, link_people.same, auth.uid())
      on conflict (phone, a, b) do update set same = excluded.same, at = now(), by = excluded.by;
  end if;
end $$;
revoke all on function public.list_people() from public, anon;
revoke all on function public.link_people(text,text,text,boolean) from public, anon;
grant execute on function public.list_people() to authenticated;
grant execute on function public.link_people(text,text,text,boolean) to authenticated;
commit;
