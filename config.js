// ตั้งค่าการเชื่อมต่อฐานข้อมูล Supabase ของ TCT
// คัดลอก 2 ค่านี้จาก Supabase > Project Settings > API (หรือปุ่ม Connect)
// ค่า anon / publishable key เป็นคีย์สาธารณะที่ออกแบบมาให้ใส่ในหน้าเว็บได้
window.TCT_CONFIG = {
  SUPABASE_URL: 'https://uejccfcnmutrghswmiho.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVlamNjZmNubXV0cmdoc3dtaWhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1ODU5MjgsImV4cCI6MjExMzE2MTkyOH0.7rvGHKxHAZzJfyd_Wii4U39gI1qf925s0B7gjISnltY',
  // คีย์สาธารณะของ Cloudflare Turnstile (กันบอทในฟอร์ม) ลบค่าให้ว่าง = ปิดด่านตรวจ
  TURNSTILE_SITE_KEY: '0x4AAAAAAG_dYsf3Nn8WsruC'
};
