-- สิทธิ์นักเรียน TCT (ราคานักเรียนในร้านค้า): สมัครเรียนและชำระเงินครบแล้วใช้ได้ทันที ไม่ต้องรอแอดมินออกรหัส
-- ยังไม่เป็นศิษย์เก่าจนกว่าแอดมินจะยืนยันเรียนจบ (attended.sql) · ใบสมัครต้องผูกกับบัญชีสมาชิก · ทริปและการแข่งขันไม่นับ
-- แอดมินใช้สถานะ "ชำระเงินแล้ว" เมื่อชำระครบเท่านั้น · หลังบ้านแสดงสิทธิ์ด้วยกฎเดียวกัน (stuRight ใน admin.html) · รันซ้ำได้
begin;
create or replace function public.my_tct_code() returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce((select a.code from public.alumni a where a.user_id = auth.uid() and a.status = 'ยืนยันแล้ว'),
    (select coalesce(nullif(b.student_code, ''), 'TCT-STUDENT') from public.applications b left join public.rounds r on r.id = b.round_id
      where b.member_id = auth.uid() and b.status <> 'ยกเลิก' and (b.status = 'ชำระเงินแล้ว' or b.attended)
        and (case when r.id is null then coalesce(b.course, '') !~* '(ทริป|trip|trophy)' else r.type in ('คลาสเรียน', 'คลินิก') end)
      order by (coalesce(b.student_code, '') <> '') desc, b.id desc limit 1),
    (select 'TCT-ALUMNI' from public.alumni a where a.user_id = auth.uid() and a.status = 'ยืนยันแล้ว'));
$$;
revoke all on function public.my_tct_code() from public, anon;
grant execute on function public.my_tct_code() to authenticated;
notify pgrst, 'reload schema';
commit;
