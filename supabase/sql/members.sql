-- ระบบสมาชิก: ข้อมูลผู้เรียน ที่อยู่จัดส่ง ประวัติ และคำขอเชื่อมประวัติเดิม
-- สมาชิกเห็นและแก้ได้เฉพาะของตัวเอง สิทธิ์หลังบ้านยังดูจากตาราง admins เหมือนเดิม
begin;
create table public.members(
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null default '{}' check (jsonb_typeof(profile) = 'object' and octet_length(profile::text) <= 8000),
  addresses jsonb not null default '[]' check (jsonb_typeof(addresses) = 'array' and jsonb_array_length(addresses) <= 10 and octet_length(addresses::text) <= 24000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;
grant insert (user_id, profile, addresses, updated_at), update (profile, addresses, updated_at) on public.members to authenticated;
create policy "member reads own data" on public.members for select to authenticated using (user_id = (select auth.uid()));
create policy "member adds own data" on public.members for insert to authenticated with check (user_id = (select auth.uid()));
create policy "member edits own data" on public.members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ใบสมัครและคำสั่งซื้อเป็นของสมาชิกคนไหน (ฐานข้อมูลใส่ให้เอง ปลอมจากหน้าเว็บไม่ได้)
alter table public.applications add column member_id uuid references auth.users(id) on delete set null;
alter table public.applications add column claim_token uuid;
alter table public.orders add column member_id uuid references auth.users(id) on delete set null;
create index applications_member on public.applications(member_id) where member_id is not null;
create unique index applications_claim on public.applications(claim_token) where claim_token is not null;
create index orders_member on public.orders(member_id) where member_id is not null;

create function public.set_member() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  -- แอดมินเพิ่มนักเรียนแทน: ไม่ผูกกับบัญชีแอดมิน เว้นแต่สมัครเองจากหน้าเว็บ
  if tg_table_name = 'applications' and coalesce(public.can_see_applications(), false) and new.member_id is distinct from auth.uid() then
    new.member_id := null;
  else
    new.member_id := auth.uid();
  end if;
  return new;
end $$;
revoke all on function public.set_member() from public, anon, authenticated;
create trigger a_set_member before insert on public.applications for each row execute function public.set_member();
create trigger a_set_member before insert on public.orders for each row execute function public.set_member();

-- เพิ่งส่งใบสมัคร/สั่งซื้อแล้วค่อยกดเข้าระบบ: ผูกด้วยรหัสลับที่มีเฉพาะในเครื่องของคนส่ง ภายใน 1 วัน
create function public.claim_recent(token uuid default null, slips text[] default '{}') returns integer language plpgsql security definer set search_path to 'public' as $$
declare n int := 0; k int;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if token is not null then
    update public.applications set member_id = auth.uid(), claim_token = null
     where claim_token = token and member_id is null and created_at > now() - interval '1 day';
    get diagnostics n = row_count;
  end if;
  if coalesce(array_length(slips, 1), 0) between 1 and 20 then
    update public.orders set member_id = auth.uid() where slip_path = any (slips) and member_id is null and created_at > now() - interval '1 day';
    get diagnostics k = row_count; n := n + k;
  end if;
  return n;
end $$;

-- ประวัติของตัวเอง ส่งเฉพาะช่องที่สมาชิกควรเห็น (ไม่มีโน้ตของแอดมิน)
create function public.my_history() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'apps', coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'at',a.created_at,'course',a.course,'status',a.status,'total',a.total,'slip',a.slip_path is not null,'name',a.full_name,
        'date',a.preferred_date,'cohort',r.cohort,'start',r.start_date,'end',r.end_date,'code',a.student_code) order by a.created_at desc)
      from public.applications a left join public.rounds r on r.id = a.round_id where a.member_id = auth.uid()), '[]'),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('code',o.code,'at',o.created_at,'shop',s.name,'status',o.status,'tracking',o.tracking,'total',o.total,
        'items',(select jsonb_agg(jsonb_build_object('n',i->>'n','q',i->'q','z',i->>'z','c',i->>'c')) from jsonb_array_elements(o.items) i)) order by o.created_at desc)
      from public.orders o join public.shops s on s.id = o.shop_id where o.member_id = auth.uid()), '[]'))
   where auth.uid() is not null;
$$;

-- คำขอเชื่อมประวัติเดิม ต้องให้เจ้าของหรือแอดมินตรวจก่อนเสมอ
create table public.member_claims(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  phone text not null check (phone ~ '^[0-9]{9,15}$'),
  status text not null default 'รอตรวจ' check (status in ('รอตรวจ','เชื่อมแล้ว','ไม่อนุมัติ')),
  created_at timestamptz not null default now(), done_at timestamptz, done_by uuid);
create unique index one_open_claim on public.member_claims(user_id) where status = 'รอตรวจ';
alter table public.member_claims enable row level security;
revoke all on public.member_claims from anon, authenticated;
grant select on public.member_claims to authenticated;
create policy "own or manager reads claims" on public.member_claims for select to authenticated using (user_id = (select auth.uid()) or public.can_see_applications());

create function public.phone_key(p text) returns text language sql immutable set search_path to '' as $$
  select regexp_replace(regexp_replace(coalesce(p,''), '\D', '', 'g'), '^(0066|66)(?=\d{8,9}$)', '0');
$$;
create function public.request_claim(name text, phone text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if (select count(*) from public.member_claims c where c.user_id = auth.uid() and c.created_at > now() - interval '1 day') >= 5 then raise exception 'too_many'; end if;
  insert into public.member_claims(user_id, name, phone) values (auth.uid(), trim(request_claim.name), public.phone_key(request_claim.phone));
end $$;
create function public.list_claims() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'at',c.created_at,'name',c.name,'phone',c.phone,
      'email',u.email,'login',coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',''),'via',(select string_agg(i.provider, ', ') from auth.identities i where i.user_id = u.id),
      'apps',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.full_name,'nick',a.details->>'nick','email',a.details->>'email','line',a.line_id,'course',a.course,'at',a.created_at) order by a.id) from public.applications a where a.member_id is null and public.phone_key(a.phone) = c.phone), '[]'),
      'orders',coalesce((select jsonb_agg(jsonb_build_object('code',o.code,'name',o.name,'at',o.created_at) order by o.id) from public.orders o where o.member_id is null and public.phone_key(o.phone) = c.phone), '[]')) order by c.id)
    from public.member_claims c join auth.users u on u.id = c.user_id where c.status = 'รอตรวจ'), '[]');
end $$;
-- เชื่อมเฉพาะรายการที่แอดมินติ๊ก และเบอร์ต้องตรงกับคำขอ
create function public.decide_claim(claim bigint, ok boolean, apps bigint[] default '{}', codes text[] default '{}') returns integer language plpgsql security definer set search_path to 'public' as $$
declare c public.member_claims; n int := 0; k int;
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
  select * into c from public.member_claims m where m.id = claim and m.status = 'รอตรวจ' for update;
  if not found then raise exception 'คำขอนี้ถูกจัดการไปแล้ว'; end if;
  if ok then
    update public.applications a set member_id = c.user_id where a.id = any (apps) and a.member_id is null and public.phone_key(a.phone) = c.phone; get diagnostics n = row_count;
    update public.orders o set member_id = c.user_id where o.code = any (codes) and o.member_id is null and public.phone_key(o.phone) = c.phone; get diagnostics k = row_count; n := n + k;
    if n = 0 then raise exception 'เลือกรายการที่จะเชื่อมก่อน'; end if;
  end if;
  update public.member_claims set status = case when ok then 'เชื่อมแล้ว' else 'ไม่อนุมัติ' end, done_at = now(), done_by = auth.uid() where id = claim;
  return n;
end $$;
-- ข้อมูลจากใบสมัครล่าสุดของตัวเอง ใช้เติมให้สมาชิกที่ยังไม่มีข้อมูล
create function public.my_last_details() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('name',a.full_name,'phone',a.phone,'line',a.line_id) || jsonb_strip_nulls(jsonb_build_object('title',a.details->'title','nick',a.details->'nick','eng',a.details->'eng','age',a.details->'age','email',a.details->'email','addr',a.details->'addr','own',a.details->'own','shirt',a.details->'shirt','at',to_jsonb(a.created_at)))
    from public.applications a where a.member_id = auth.uid() order by a.created_at desc limit 1;
$$;
-- ลบบัญชีสมาชิกของตัวเอง ใบสมัครและคำสั่งซื้อยังอยู่กับ TCT แต่ไม่ผูกกับบัญชีแล้ว
create function public.delete_me() returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if exists (select 1 from public.admins where user_id = auth.uid()) then delete from public.members where user_id = auth.uid(); return; end if;
  delete from auth.users where id = auth.uid();
end $$;
do $$ declare f text; begin
  foreach f in array array['claim_recent(uuid,text[])','my_history()','request_claim(text,text)','list_claims()','decide_claim(bigint,boolean,bigint[],text[])','my_last_details()','delete_me()'] loop
    execute 'revoke all on function public.'||f||' from public, anon'; execute 'grant execute on function public.'||f||' to authenticated';
  end loop;
  revoke all on function public.phone_key(text) from public, anon, authenticated;
end $$;
commit;
