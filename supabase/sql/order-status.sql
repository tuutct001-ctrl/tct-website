-- เพิ่มสถานะคำสั่งซื้อ: พรีออเดอร์ และ อยู่ระหว่างการผลิต (นับว่าเงินเข้าแล้ว รอของก่อนเตรียมส่ง)
begin;
alter table public.orders drop constraint orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('รอตรวจสลิป','พรีออเดอร์','อยู่ระหว่างการผลิต','เตรียมส่ง','ส่งแล้ว','ยกเลิก'));
commit;
