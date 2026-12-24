// Supabase Edge Function "send-confirm": ส่งอีเมลยืนยันนักเรียนจาก info@tctadventure.com (ผ่าน Resend)
// รหัส: Edge Functions > Secrets > RESEND_API_KEY (API key ของ Resend)
// ถ้ายังไม่ได้ตั้ง RESEND_API_KEY จะส่งจาก Gmail ของ TCT (GMAIL_APP_PASSWORD) แทนชั่วคราว
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const USER = "tacticalcampthailand@gmail.com";
const FROM = { name: "TCT Adventure Park Thailand", address: "info@tctadventure.com" };
const T = { connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 };
// ใช้ Resend (โดเมนของเราเอง) ถ้ามี RESEND_API_KEY ไม่งั้นใช้ Gmail ของ TCT
function sender() {
  const key = (Deno.env.get("RESEND_API_KEY") || "").trim();
  if (key) return { via: "resend", from: FROM, mail: nodemailer.createTransport({ host: "smtp.resend.com", port: 465, secure: true, auth: { user: "resend", pass: key }, ...T }) };
  const pass = (Deno.env.get("GMAIL_APP_PASSWORD") || "").replace(/\s/g, "");
  if (!pass) return null;
  return { via: "gmail", from: { name: FROM.name, address: USER }, mail: nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass }, ...T }) };
}
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const okMail = (v: unknown) => typeof v === "string" && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(v);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await db.auth.getUser(jwt);
    if (!who?.user) return reply({ error: "กรุณาเข้าสู่ระบบใหม่" }, 401);
    const { data: admin } = await db.from("admins").select("role").eq("user_id", who.user.id).maybeSingle();
    if (!admin || !["owner", "manager"].includes(admin.role)) return reply({ error: "ส่งอีเมลได้เฉพาะเจ้าของและแอดมิน" }, 403);

    const s = sender();
    if (!s) return reply({ error: "ยังไม่ได้ตั้งรหัสสำหรับส่งอีเมล แจ้งเจ้าของเว็บ" }, 503);

    const b = await req.json().catch(() => ({}));
    const subject = String(b.subject || "").trim(), html = String(b.html || ""), text = String(b.text || "");
    if (!subject || !html || subject.length > 300 || html.length > 200000 || text.length > 100000) return reply({ error: "ข้อมูลอีเมลไม่ครบหรือยาวเกินไป" }, 400);

    // ผู้รับมาจากฐานข้อมูลเสมอ ส่วนแบบทดสอบส่งเข้าอีเมลของคนที่ล็อกอินอยู่เท่านั้น
    let to = who.user.email as string;
    if (!b.test) {
      const { data: app, error } = await db.from("applications").select("id,status,details").eq("id", b.id).maybeSingle();
      if (error) throw error;
      if (!app) return reply({ error: "ไม่พบใบสมัครนี้" }, 404);
      if (app.status === "ยกเลิก") return reply({ error: "ใบสมัครนี้ยกเลิกแล้ว" }, 409);
      to = String(app.details?.email || "").trim();
      if (to !== String(b.to || "").trim()) return reply({ error: "อีเมลของนักเรียนถูกแก้ไประหว่างนี้ โหลดหน้าใหม่แล้วลองอีกครั้ง" }, 409);
    }
    if (!okMail(to)) return reply({ error: "อีเมลผู้รับไม่ถูกต้อง" }, 400);

    try {
      await s.mail.sendMail({ from: s.from, to: { name: "", address: to }, subject: (b.test ? "[ทดสอบ] " : "") + subject, html, text });
    } catch (e) {
      const err = e as { code?: string; message?: string };
      console.error("smtp", s.via, err.code, err.message);
      return reply({ error: err.code === "EAUTH" ? (s.via === "resend" ? "Resend ไม่รับ API key ที่ตั้งไว้ ให้เจ้าของสร้างคีย์ใหม่" : "Gmail ไม่รับรหัสที่ตั้งไว้ ให้เจ้าของสร้างรหัสใหม่") : (s.via === "resend" ? "Resend" : "Gmail") + " ส่งไม่สำเร็จ ลองใหม่อีกครั้ง (" + (err.code || "ไม่ทราบสาเหตุ") + ")" }, 502);
    }
    if (b.test) return reply({ ok: true, to, via: s.via });

    const p = b.pay || {}, num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);
    const mailed = { at: new Date().toISOString(), to, by: who.user.email, kind: p.kind === "deposit" ? "deposit" : "full", paid: num(p.paid), total: num(p.total) };
    const { error: e2 } = await db.from("applications").update({ mailed }).eq("id", b.id);
    if (e2) console.error("log", e2.message);
    return reply({ ok: true, to, mailed, logged: !e2, via: s.via });
  } catch (e) {
    console.error(e);
    return reply({ error: "ระบบส่งอีเมลขัดข้อง ลองใหม่อีกครั้ง" }, 500);
  }
});
