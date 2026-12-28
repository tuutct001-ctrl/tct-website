-- รายชื่อศิษย์เก่าไม่ส่งรูปมาด้วยแล้ว ส่งแค่ ph (ลายนิ้วมือรูป) หลังบ้านดึงรูปจริงด้วย alumni_photo ครั้งเดียวต่อรูป
-- เดิมส่งรูปของคนที่รอตรวจทุกคนทุก 1 นาที เปลืองข้อมูลของ Supabase มาก (28 ธ.ค. 2026)
create or replace function public.list_alumni() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.can_see_applications() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.user_id,'at',a.created_at,'name',a.name,'phone',a.phone,'nick',a.nick,'old',a.old_phone,'photo',null,'ph',case when a.status = 'รอตรวจ' then md5(a.photo) end,
      'cohorts',to_jsonb(a.cohorts),'year',a.year,'private',a.private,'code',a.code,'status',a.status,'can',true,'birth',a.birth,
      'login',coalesce(u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name',''),'via',(select string_agg(i.provider, ', ') from auth.identities i where i.user_id = u.id)) order by a.status <> 'รอตรวจ', a.created_at desc)
    from public.alumni a join auth.users u on u.id = a.user_id), '[]');
end $$;
