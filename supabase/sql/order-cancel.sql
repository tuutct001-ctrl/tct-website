-- ยกเลิกคำสั่งซื้อพร้อมเหตุผล เก็บเวลาไว้เป็นประวัติ ถ้าเปลี่ยนสถานะกลับ เหตุผลและเวลาจะถูกล้าง
begin;
alter table public.orders add column if not exists cancel_reason text not null default '' check (char_length(cancel_reason) <= 200);
alter table public.orders add column if not exists cancelled_at timestamptz;
grant update (cancel_reason) on public.orders to authenticated;
create or replace function public.order_cancel() returns trigger language plpgsql set search_path to 'public' as $$
begin
  new.cancel_reason := btrim(new.cancel_reason);
  if new.status <> 'ยกเลิก' then new.cancelled_at := null; new.cancel_reason := '';
  elsif old.status <> 'ยกเลิก' then new.cancelled_at := now(); end if;
  return new;
end $$;
revoke all on function public.order_cancel() from public, anon, authenticated;
drop trigger if exists order_cancel on public.orders;
create trigger order_cancel before update of status, cancel_reason on public.orders for each row execute function public.order_cancel();
notify pgrst, 'reload schema';
commit;
