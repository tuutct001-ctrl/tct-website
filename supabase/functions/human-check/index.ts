// Supabase Edge Function "human-check": ตรวจกับ Cloudflare Turnstile ว่าคนส่งฟอร์มเป็นคนจริง แล้วทำเครื่องหมายบัตรคิว (supabase/sql/anti-spam.sql)
// รหัส: Edge Functions > Secrets > TURNSTILE_SECRET_KEY ห้ามใส่ในโค้ด
import { createClient } from "npm:@supabase/supabase-js@2";

const HOSTS = ["tctadventure.com", "www.tctadventure.com"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const b = await req.json().catch(() => ({}));
  const token = String(b?.token || ""), ticket = String(b?.ticket || "");
  if (!token || token.length > 2048 || !/^[0-9a-f-]{36}$/.test(ticket)) return reply({ error: "bad request" }, 400);
  const secret = (Deno.env.get("TURNSTILE_SECRET_KEY") || "").trim();
  if (!secret) return reply({ error: "not set up" }, 503);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: new URLSearchParams({ secret, response: token }), signal: AbortSignal.timeout(8000) });
    const j = await res.json();
    if (!j.success || !HOSTS.includes(j.hostname)) { console.warn("not human", j["error-codes"], j.hostname); return reply({ human: false }, 403); }
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data, error } = await db.rpc("mark_human", { ticket });
    if (error) throw error;
    return reply({ human: data === true });
  } catch (e) {
    console.error((e as Error).message);
    return reply({ error: "check failed" }, 502);
  }
});
