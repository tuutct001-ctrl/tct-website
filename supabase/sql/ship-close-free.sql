-- ปิดงานได้โดยไม่ต้องเลือกขนส่งหรือใส่เลขพัสดุ (เจ้าของขอ 2026-12-25) แทนกฎเดิมใน ship-close.sql ยังจดเวลาที่ปิดงานเหมือนเดิม
begin;
create or replace function public.order_close() returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.tracking := btrim(new.tracking); new.carrier := btrim(new.carrier);
  if new.status <> 'ส่งแล้ว' then new.shipped_at := null;
  elsif old.status <> 'ส่งแล้ว' then new.shipped_at := now(); end if;
  return new;
end $$;
revoke all on function public.order_close() from public, anon, authenticated;
commit;
