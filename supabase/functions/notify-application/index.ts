// Supabase Edge Function "notify-application": แจ้งเจ้าของและแอดมินทางอีเมลเมื่อมีคนสมัครเรียนผ่านหน้าเว็บ
// ฐานข้อมูลเรียกเอง (supabase/sql/notify-application.sql) ส่งได้ครั้งเดียวต่อใบสมัคร เพราะต้องมีแถว pending ใน application_notices
// ผู้รับ = ทุกคนที่มีสิทธิ์ "เจ้าของ" หรือ "แอดมิน" ในหลังบ้าน แท็บทีมงาน
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const USER = "tacticalcampthailand@gmail.com";
// ส่งจาก info@tctadventure.com ผ่าน Resend (Secrets > RESEND_API_KEY) ถ้ายังไม่ตั้ง จะส่งจาก Gmail ของ TCT แทนชั่วคราว
const FROM = { name: "TCT Adventure Park Thailand", address: "info@tctadventure.com" };
const T = { connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 };
function sender() {
  const key = (Deno.env.get("RESEND_API_KEY") || "").trim();
  if (key) return { via: "resend", from: FROM, mail: nodemailer.createTransport({ host: "smtp.resend.com", port: 465, secure: true, auth: { user: "resend", pass: key }, ...T }) };
  const pass = (Deno.env.get("GMAIL_APP_PASSWORD") || "").replace(/\s/g, "");
  if (!pass) throw new Error("no mail credentials");
  return { via: "gmail", from: { name: FROM.name, address: USER }, mail: nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass }, ...T }) };
}
const reply = (body: unknown, status = 200) => Response.json(body, { status });

/* build:start */
type Row = Record<string, any>;
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
function day(s: string) { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return { y, m, d, t: `${d} ${MONTHS[m - 1]} ${y}` }; }
function range(a?: string | null, b?: string | null) {
  if (!a) return "";
  const x = day(a), y = day(b || a);
  if (x.t === y.t) return x.t;
  return x.m === y.m && x.y === y.y ? `${x.d}–${y.t}` : `${x.t} – ${y.t}`;
}
function build(r: Row, rd: Row | null) {
  const d: Row = r.details || {}, rent = r.bike_option === "เช่ารถ TCT", lines: Row[] = Array.isArray(d.lines) ? d.lines : [];
  const baht = (n: unknown) => "฿" + Number(n).toLocaleString("en-US");
  const cohort = rd?.cohort ? "รุ่นที่ " + rd.cohort : "";
  const rows: [string, unknown][] = [
    ["ชื่อ", r.full_name + (d.nick ? ` (${d.nick})` : "")], ["คอร์ส", r.course], ["รุ่น", cohort],
    ["วันเรียน", rd ? range(rd.start_date, rd.end_date) : range(r.preferred_date) || "ยังไม่ระบุ"],
    ["เบอร์โทร", r.phone], ["LINE ID", r.line_id], ["อีเมล", d.email],
    ["รถ", rent ? "เช่ารถ TCT" + (r.bike_model ? " · " + r.bike_model : "") : [r.bike_option, d.own || r.bike_model].filter(Boolean).join(" · ")],
    ["เสื้อแถมฟรี", d.shirt ? "ไซส์ " + d.shirt : ""], ["เสื้อซื้อเพิ่ม", d.extra ? `${d.extra} ตัว` + (d.extra_sizes ? " · " + d.extra_sizes : "") : ""],
    ["เรียนผ่านมาแล้ว", d.passed], ["ยอดรวม", r.total != null ? baht(r.total) + (d.ask ? " (มีรายการที่ต้องแจ้งราคาเพิ่ม)" : "") : ""],
    ["สลิป", r.slip_path ? "แนบมาแล้ว รอตรวจ" : "ยังไม่มี"],
  ];
  const show = rows.filter((x) => x[1]).map((x) => [x[0], String(x[1])]);
  const cost = lines.map((x) => [[x.n, x.s].filter(Boolean).join(" · "), String(x.t || (x.p == null ? "สอบถามราคา" : x.p === 0 ? "ฟรี" : baht(x.p)))]);
  const table = (L: string[][], right = false) => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">' + L.map((x) =>
    `<tr><td width="${right ? 68 : 34}%" valign="top" style="padding:9px 12px 9px 0;border-top:1px solid #E6E1D6;font-size:15px;line-height:1.5;color:#6B665C">${esc(x[0])}</td><td valign="top"${right ? ' align="right"' : ""} style="padding:9px 0;border-top:1px solid #E6E1D6;font-size:15px;line-height:1.5;font-weight:600;color:#1B1A17;word-break:break-word">${esc(x[1])}</td></tr>`).join("") + "</table>";
  const link = "https://tctadventure.com/admin.html";
  const html = `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#EFEBE2"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFEBE2"><tr><td align="center" style="padding:16px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:14px;font-family:'IBM Plex Sans Thai',Sarabun,'Noto Sans Thai',Tahoma,Arial,sans-serif"><tr><td style="padding:24px 22px 28px">` +
    `<h1 style="margin:0 0 4px;font-size:22px;line-height:1.4;color:#1B1A17">มีใบสมัครใหม่</h1><p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#6B665C">ใบสมัคร #${esc(r.id)} จากหน้าเว็บ tctadventure.com</p>` + table(show) +
    (cost.length ? '<h2 style="margin:24px 0 6px;font-size:17px;color:#1B1A17">รายการค่าใช้จ่าย</h2>' + table(cost, true) : "") +
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td bgcolor="#E3C565" style="background:#E3C565;border-radius:10px"><a href="${link}" style="display:inline-block;padding:13px 24px;font-size:16px;font-weight:700;color:#0E0E0C;text-decoration:none">เปิดหลังบ้าน</a></td></tr></table></td></tr></table></td></tr></table></body></html>`;
  const text = `มีใบสมัครใหม่ #${r.id}\n\n` + show.map((x) => `${x[0]}: ${x[1]}`).join("\n") + (cost.length ? "\n\nรายการค่าใช้จ่าย\n" + cost.map((x) => `- ${x[0]}: ${x[1]}`).join("\n") : "") + "\n\nเปิดหลังบ้าน: " + link;
  const subject = ["สมัครใหม่: " + r.full_name, r.course, cohort].filter(Boolean).join(" · ").replace(/\s+/g, " ").slice(0, 200);
  return { subject, html, text };
}
/* build:end */

Deno.serve(async (req) => {
  const id = Number((await req.json().catch(() => ({}))).id);
  if (!Number.isSafeInteger(id)) return reply({ error: "bad id" }, 400);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // จองแถวก่อนส่ง เรียกซ้ำจึงไม่ส่งซ้ำ
  const { data: mine, error: e0 } = await db.from("application_notices").update({ status: "sending" }).eq("application_id", id).eq("status", "pending").select("application_id");
  if (e0) { console.error(e0.message); return reply({ error: "db" }, 500); }
  if (!mine?.length) return reply({ ok: true, skipped: true });
  const done = (p: Row) => db.from("application_notices").update({ ...p, done_at: new Date().toISOString() }).eq("application_id", id);
  try {
    const { data: r, error: e1 } = await db.from("applications").select("*").eq("id", id).single();
    if (e1) throw e1;
    const { data: rd } = r.round_id ? await db.from("rounds").select("*").eq("id", r.round_id).maybeSingle() : { data: null };
    const { data: team, error: e2 } = await db.from("admins").select("user_id").in("role", ["owner", "manager"]);
    if (e2) throw e2;
    const to: string[] = [];
    for (const a of team || []) { const { data: u } = await db.auth.admin.getUserById(a.user_id); if (u?.user?.email) to.push(u.user.email); }
    if (!to.length) throw new Error("no recipients");
    const s = sender();
    // กดตอบกลับในอีเมลแจ้งเตือน = ตอบถึงผู้สมัครโดยตรง
    const rt = String(r.details?.email || "").trim();
    const replyTo = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(rt) ? rt : undefined;
    const info = await s.mail.sendMail({ from: s.from, to, replyTo, ...build(r, rd) });
    await done({ status: "sent", sent_to: info.accepted.length });
    return reply({ ok: true });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    console.error("notify", id, err.code, err.message);
    await done({ status: "failed", error: String(err.code || err.message || "error").slice(0, 200) });
    return reply({ error: "send failed" }, 502);
  }
});
