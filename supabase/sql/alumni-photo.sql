-- รูปที่ศิษย์เก่าแนบ เปิดดูทีละคนในแท็บ "สมาชิก" ได้ทั้งก่อนและหลังยืนยัน (list_alumni ส่งรูปเฉพาะคนที่รอตรวจ เพื่อให้รายชื่อโหลดเร็ว)
create or replace function public.alumni_photo(who uuid) returns text language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not coalesce(public.can_see_applications(), false) then raise exception 'not allowed'; end if;
  return (select a.photo from public.alumni a where a.user_id = who);
end $$;
revoke all on function public.alumni_photo(uuid) from public, anon;
grant execute on function public.alumni_photo(uuid) to authenticated;
