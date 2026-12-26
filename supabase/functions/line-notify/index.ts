// Supabase Edge Function "line-notify": แจ้งสมาชิกทาง LINE ว่า "ได้รับใบสมัครแล้ว" จากบัญชี LINE ของ TCT
// 1) ฐานข้อมูลเรียกเอง { id } (supabase/sql/line-notify.sql) ส่งได้ครั้งเดียวต่อใบสมัคร เพราะต้องมีแถว pending ใน line_notices
// 2) หน้าเว็บเรียก { action: "friend", token: รหัสล็อกอินของสมาชิก }: ตอบว่าเป็นเพื่อนกับ TCT หรือยัง และส่งข้อความที่ค้างเพราะยังไม่เป็นเพื่อน
// 3) ฐานข้อมูลเรียกเอง { order } (supabase/sql/shop-line.sql) แจ้งออเดอร์ใหม่ให้คนของร้านที่เชื่อม LINE ไว้ คนละครั้งเดียวต่อออเดอร์
// 4) หน้าเชื่อม LINE ของร้านเรียก { action: "shop_line", token, line, hello }: เช็กว่าเป็นเพื่อนหรือยัง และส่งข้อความทดลองหาตัวเองได้วันละครั้ง
// รหัส: Edge Functions > Secrets > LINE_CHANNEL_SECRET (Channel secret ของ Messaging API) ห้ามใส่ในโค้ด
import { createClient } from "npm:@supabase/supabase-js@2";

const CHANNEL_ID = "2013406418";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
type Row = Record<string, any>;

/* build:start */
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
function day(s: string) { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return { y, m, d, t: `${d} ${MONTHS[m - 1]} ${y}` }; }
function range(a?: string | null, b?: string | null) {
  if (!a) return "";
  const x = day(a), y = day(b || a);
  if (x.t === y.t) return x.t;
  return x.m === y.m && x.y === y.y ? `${x.d}–${y.t}` : `${x.t} – ${y.t}`;
}
function build(r: Row, rd: Row | null) {
  const one = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const when = rd ? range(rd.start_date, rd.end_date) : range(r.preferred_date);
  return [
    "TCT ได้รับใบสมัครแล้วครับ", "",
    "ผู้เรียน: " + one(r.full_name, 120),
    "คอร์ส: " + one(r.course, 120) + (rd?.cohort ? " รุ่นที่ " + rd.cohort : ""),
    when ? "วันเรียน: " + when : "",
    r.total != null ? "ยอดรวม: ฿" + Number(r.total).toLocaleString("en-US") + (r.details?.ask ? " (มีรายการที่ต้องแจ้งราคาเพิ่ม)" : "") : "", "",
    r.slip_path ? "ทีมงานจะตรวจสลิปและติดต่อกลับเพื่อยืนยันที่นั่ง" : "ทีมงานจะติดต่อกลับเพื่อยืนยันวันเรียนและยอดชำระ", "",
    "ดูสถานะได้ที่ https://tctadventure.com/member.html",
    "สอบถามพิมพ์ในแชตนี้ได้เลย หรือโทรหาแอดมินน้องเนย 096-225-3346",
  ].filter((x, i, a) => x || (i > 0 && a[i - 1])).join("\n");
}
function buildOrder(o: Row, shop: string) {
  const one = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n), L: Row[] = Array.isArray(o.items) ? o.items : [];
  return [
    "ออเดอร์ใหม่ " + one(o.code, 30), "ร้าน: " + one(shop, 60), "",
    ...L.slice(0, 15).map((i) => "- " + one(i.n, 80) + [i.z, i.c].filter(Boolean).map((x) => " / " + one(x, 30)).join("") + " x" + i.q + (i.pre ? " (พรีออเดอร์)" : "")),
    ...(L.length > 15 ? [`และอีก ${L.length - 15} รายการ`] : []), "",
    "ยอดโอน: ฿" + Number(o.total).toLocaleString("en-US"),
    "ลูกค้า: " + one(o.name, 80), "",
    "ตรวจสลิปและดูที่อยู่จัดส่งที่หลังบ้าน",
    "https://tctadventure.com/admin.html",
  ].join("\n");
}
/* build:end */

const line = (path: string, init: RequestInit = {}) => fetch("https://api.line.me" + path, { ...init, signal: AbortSignal.timeout(15000) });
async function token() {
  const secret = (Deno.env.get("LINE_CHANNEL_SECRET") || "").trim();
  if (!secret) throw new Error("no LINE_CHANNEL_SECRET");
  const res = await line("/oauth2/v3/token", { method: "POST", body: new URLSearchParams({ grant_type: "client_credentials", client_id: CHANNEL_ID, client_secret: secret }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error("token " + res.status);
  return j.access_token as string;
}
// เป็นเพื่อนอยู่ไหม: LINE ให้ดูโปรไฟล์ได้เฉพาะคนที่เป็นเพื่อนและไม่ได้บล็อก
async function isFriend(tk: string, uid: string) {
  const res = await line("/v2/bot/profile/" + encodeURIComponent(uid), { headers: { Authorization: "Bearer " + tk } });
  await res.body?.cancel();
  if (res.status === 404) return false;
  if (!res.ok) throw new Error("profile " + res.status);
  return true;
}
const lineId = (u: any): string => {
  const i = (u?.identities || []).find((x: Row) => x.provider === "custom:line"), id = String(i?.identity_data?.sub || "");
  return /^U[0-9a-f]{32}$/.test(id) ? id : "";
};

async function send(db: any, id: number, from: string) {
  // จองแถวก่อนส่ง เรียกซ้ำจึงไม่ส่งซ้ำ
  const { data: mine, error: e0 } = await db.from("line_notices").update({ status: "sending" }).eq("application_id", id).eq("status", from).select("application_id");
  if (e0) throw e0;
  if (!mine?.length) return "skipped";
  const done = async (status: string, error: string | null = null) => {
    const { error: e } = await db.from("line_notices").update({ status, error, done_at: new Date().toISOString() }).eq("application_id", id);
    if (e) console.error("log", id, e.message);
    return status;
  };
  try {
    const { data: r, error: e1 } = await db.from("applications").select("*").eq("id", id).single();
    if (e1) throw e1;
    if (!r.member_id) return await done("no_line");
    const { data: u, error: e2 } = await db.auth.admin.getUserById(r.member_id);
    if (e2) throw e2;
    const uid = lineId(u?.user);
    if (!uid) return await done("no_line");
    const tk = await token();
    if (!(await isFriend(tk, uid))) return await done("not_friend");
    const { data: rd } = r.round_id ? await db.from("rounds").select("*").eq("id", r.round_id).maybeSingle() : { data: null };
    const res = await line("/v2/bot/message/push", { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify({ to: uid, messages: [{ type: "text", text: build(r, rd) }] }) });
    const msg = await res.text();
    // 429 = ข้อความฟรีของเดือนนี้หมด (แพ็กเกจฟรีไม่คิดเงินเพิ่ม แค่ไม่ส่ง)
    if (!res.ok) throw new Error("push " + res.status + " " + msg.slice(0, 120));
    return await done("sent");
  } catch (e) {
    const m = String((e as Error).message || "error").slice(0, 200);
    console.error("line", id, m);
    return await done("failed", m);
  }
}

async function push(tk: string, to: string, text: string) {
  const res = await line("/v2/bot/message/push", { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify({ to, messages: [{ type: "text", text }] }) });
  const msg = await res.text();
  if (!res.ok) throw new Error("push " + res.status + " " + msg.slice(0, 120));
}
const uidOf = async (db: any, user: string) => {
  const { data, error } = await db.auth.admin.getUserById(user);
  if (error) throw error;
  return lineId(data?.user);
};
const failState = (m: string) => m.startsWith("push 429") ? "quota" : "failed";
const setLine = async (db: any, id: number, state: string) => {
  const { error } = await db.from("shop_lines").update({ state, state_at: new Date().toISOString() }).eq("id", id);
  if (error) console.error("shop_lines", id, error.message);
};

async function sendOrder(db: any, id: number) {
  // จองแถวก่อนส่ง เรียกซ้ำจึงไม่ส่งซ้ำ
  const { data: mine, error: e0 } = await db.from("shop_line_notices").update({ status: "sending" }).eq("order_id", id).eq("status", "pending").select("id,line_id");
  if (e0) throw e0;
  if (!mine?.length) return [];
  const out: string[] = [];
  let ready: Promise<{ text: string; tk: string }> | null = null;
  const prepare = async () => {
    const { data: o, error: e1 } = await db.from("orders").select("code,shop_id,name,items,total").eq("id", id).single();
    if (e1) throw e1;
    const { data: s, error: e4 } = await db.from("shops").select("name").eq("id", o.shop_id).maybeSingle();
    if (e4) throw e4;
    return { text: buildOrder(o, s?.name || ""), tk: await token() };
  };
  for (const n of mine) {
    let status = "sent", error: string | null = null;
    try {
      const { text, tk } = await (ready ||= prepare());
      const { data: l, error: e2 } = await db.from("shop_lines").select("user_id").eq("id", n.line_id).single();
      if (e2) throw e2;
      const uid = await uidOf(db, l.user_id);
      if (!uid) status = "no_line";
      else if (!(await isFriend(tk, uid))) status = "not_friend";
      else await push(tk, uid, text);
    } catch (e) {
      error = String((e as Error).message || "error").slice(0, 200);
      status = failState(error);
      console.error("order", id, error);
    }
    const { error: e3 } = await db.from("shop_line_notices").update({ status, error, done_at: new Date().toISOString() }).eq("id", n.id);
    if (e3) console.error("log", id, e3.message);
    await setLine(db, n.line_id, status === "sent" ? "ok" : status === "no_line" ? "failed" : status);
    out.push(status);
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const b = await req.json().catch(() => ({}));
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    if (b.action === "friend") {
      const { data: who } = await db.auth.getUser(String(b.token || ""));
      if (!who?.user) return reply({ error: "login" }, 401);
      const { data: u } = await db.auth.admin.getUserById(who.user.id);
      const uid = lineId(u?.user);
      if (!uid) return reply({ friend: null });
      const friend = await isFriend(await token(), uid);
      let sent = 0;
      if (friend) {
        const { data: wait } = await db.from("line_notices").select("application_id").eq("member_id", who.user.id).eq("status", "not_friend").gt("created_at", new Date(Date.now() - 864e5).toISOString()).limit(5);
        for (const w of wait || []) if (await send(db, w.application_id, "not_friend") === "sent") sent++;
      }
      return reply({ friend, sent });
    }
    if (b.action === "shop_line") {
      const { data: who } = await db.auth.getUser(String(b.token || ""));
      if (!who?.user) return reply({ error: "login" }, 401);
      const { data: l } = Number.isSafeInteger(b.line) ? await db.from("shop_lines").select("id,shop_id,tested_at").eq("id", b.line).eq("user_id", who.user.id).maybeSingle() : { data: null };
      if (!l) return reply({ error: "not joined" }, 404);
      const uid = await uidOf(db, who.user.id);
      if (!uid) return reply({ friend: null });
      const tk = await token(), friend = await isFriend(tk, uid);
      let hello = "";
      if (friend && b.hello === true) {
        // จองสิทธิ์ก่อนส่ง กดรัวจึงได้ข้อความเดียว
        const now = new Date().toISOString(), ago = new Date(Date.now() - 864e5).toISOString();
        const { data: ok } = await db.from("shop_lines").update({ tested_at: now }).eq("id", l.id).or(`tested_at.is.null,tested_at.lt.${ago}`).select("id");
        if (!ok?.length) hello = "wait";
        else {
          const { data: s } = await db.from("shops").select("name").eq("id", l.shop_id).maybeSingle();
          try { await push(tk, uid, `ทดลองแจ้งเตือนร้าน ${s?.name || ""}\nเชื่อม LINE สำเร็จแล้ว เมื่อมีออเดอร์ใหม่จะแจ้งในแชตนี้`); hello = "sent"; }
          catch (e) { hello = failState(String((e as Error).message)); console.error("hello", (e as Error).message); }
        }
      }
      await setLine(db, l.id, !friend ? "not_friend" : hello === "quota" || hello === "failed" ? hello : "ok");
      return reply({ friend, hello });
    }
    if (Number.isSafeInteger(b.order)) return reply({ status: await sendOrder(db, b.order) });
    if (!Number.isSafeInteger(b.id)) return reply({ error: "bad id" }, 400);
    return reply({ status: await send(db, b.id, "pending") });
  } catch (e) {
    console.error((e as Error).message);
    return reply({ error: "line" }, 502);
  }
});
