-- ข้อความท้ายใบเสร็จของแต่ละร้าน (ร้านแก้เองในตั้งค่าร้าน เว้นว่าง = ไม่แสดง) คอลัมน์นี้คนนอกอ่านไม่ได้ ร้านอ่านผ่าน my_shops
begin;
alter table public.shops add column if not exists receipt_note text not null
  default 'ขอบคุณที่อุดหนุน โอกาสหน้าเชิญแวะมาเลือกซื้อสินค้าของร้านเราอีก' check (char_length(receipt_note) <= 300);
do $do$
declare d text := pg_get_functiondef('public.save_shop(jsonb)'::regprocedure); a text := 'open = ok,';
begin
  if position('receipt_note' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) <> length(a) then raise exception 'save_shop เปลี่ยนไปจากเดิม'; end if;
  execute replace(d, a, 'receipt_note = case when p ? ''receipt_note'' then trim(coalesce(p->>''receipt_note'','''')) else receipt_note end,
    ' || a);
end $do$;
notify pgrst, 'reload schema';
commit;
