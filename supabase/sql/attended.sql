-- แอดมินยืนยันหลังเรียนจบว่าใครมาเรียนจริง คนที่ยืนยันแล้วจึงเป็นศิษย์เก่าของรุ่นนั้น (หลังบ้าน แท็บ "ศิษย์เก่า" > "ยืนยันเรียนจบ")
-- attended: ว่าง = ยังไม่ยืนยัน, true = มาเรียน, false = ไม่ได้มา · แก้ได้เฉพาะคนที่แก้ใบสมัครได้ (เจ้าของกับแอดมิน)
-- ราคานักเรียนดูที่ student-right.sql (ชำระครบก็ใช้ได้ ไม่ต้องรอยืนยันเรียนจบ) รันซ้ำได้
begin;
alter table public.applications add column if not exists attended boolean, add column if not exists attended_at timestamptz, add column if not exists attended_by uuid;

create or replace function public.check_attended() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare r public.rounds;
begin
  if tg_op = 'INSERT' then new.attended := null; new.attended_at := null; new.attended_by := null; return new; end if; -- คนสมัครยืนยันตัวเองไม่ได้
  -- ยกเลิกใบสมัคร หรือย้ายไปเรียนวันอื่น = ต้องยืนยันใหม่
  if new.status = 'ยกเลิก' or (new.round_id is not null and new.round_id is distinct from old.round_id) or (new.round_id is null and old.round_id is null and new.preferred_date is distinct from old.preferred_date) then new.attended := null; end if;
  if new.attended is not distinct from old.attended then new.attended_at := old.attended_at; new.attended_by := old.attended_by; return new; end if;
  if new.attended is null then new.attended_at := null; new.attended_by := null; return new; end if;
  select * into r from public.rounds x where x.id = new.round_id;
  if (case when r.id is null then coalesce(new.course, '') ~* '(ทริป|trip|trophy|คลินิก|clinic)' else r.type is distinct from 'คลาสเรียน' end) then raise exception 'ยืนยันเรียนจบได้เฉพาะคลาสเรียน'; end if;
  if coalesce(r.end_date, r.start_date, new.preferred_date, 'infinity') > (now() at time zone 'Asia/Bangkok')::date then raise exception 'ยังไม่ถึงวันเรียนวันสุดท้าย'; end if;
  new.attended_at := now(); new.attended_by := auth.uid(); return new;
end $$;
revoke all on function public.check_attended() from public, anon, authenticated;
drop trigger if exists c_attended on public.applications;
create trigger c_attended before insert or update of attended, attended_at, attended_by, status, round_id, preferred_date on public.applications for each row execute function public.check_attended();

-- เจ้าตัวเห็นว่าเรียนจบแล้ว (came) ในประวัติและบัตรของตัวเอง
do $do$
declare d text := pg_get_functiondef('public.my_history()'::regprocedure); a text := '''code'',a.student_code)';
begin
  if position('a.attended' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) <> length(a) then raise exception 'my_history เปลี่ยนไปจากเดิม'; end if;
  execute replace(d, a, '''code'',a.student_code,''came'',a.attended)');
end $do$;
notify pgrst, 'reload schema';
commit;
