// กันสแปม: ขอบัตรคิวจากฐานข้อมูลก่อนส่งฟอร์ม และให้ Cloudflare Turnstile ตรวจว่าเป็นคนจริง
// ถ้าขั้นไหนไม่ผ่านหรือเน็ตมีปัญหา ยังส่งฟอร์มต่อได้ แต่ฐานข้อมูลจะรับแบบจำกัดจำนวน (supabase/sql/anti-spam.sql)
window.TCT_GUARD = (function () {
  const C = window.TCT_CONFIG || {}, base = (C.SUPABASE_URL || '').replace(/\/$/, ''), KEY = C.TURNSTILE_SITE_KEY || '';
  const H = { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
  const post = (p, b) => { const a = new AbortController(), t = setTimeout(() => a.abort(), 12000); return fetch(base + p, { method: 'POST', headers: H, body: JSON.stringify(b), signal: a.signal }).then(r => { if (!r.ok) throw 0; return r.json(); }).finally(() => clearTimeout(t)); };
  const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('time')), ms))]);
  let api, box, wid = null, token = '', waiting = [];
  const give = t => { token = t; const w = waiting; waiting = []; w.forEach(f => f(t)); };
  // ใส่กล่องตรวจไว้ใต้ el ปกติมองไม่เห็น จะขึ้นให้ติ๊กเฉพาะตอนที่ Cloudflare ไม่แน่ใจ
  function mount(el) {
    if (!KEY || !el || api) return;
    box = document.createElement('div'); box.style.marginTop = '10px'; el.after(box);
    api = new Promise((ok, no) => {
      window.TCT_turnstile = () => ok(window.turnstile);
      const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=TCT_turnstile'; s.async = true; s.onerror = () => no(new Error('blocked')); document.head.append(s);
    });
    api.then(t => {
      wid = t.render(box, { sitekey: KEY, appearance: 'interaction-only', theme: 'light', language: document.documentElement.lang === 'en' ? 'en' : 'th', callback: give, 'before-interactive-callback': () => { if (waiting.length) box.scrollIntoView({ block: 'center' }); }, 'expired-callback': () => { token = ''; }, 'error-callback': () => { token = ''; return true; } });
    }).catch(() => {});
  }
  const human = () => token ? Promise.resolve(token) : new Promise(ok => waiting.push(ok));
  // คืนบัตรคิว n ใบ ถ้าขอไม่ได้คืนรหัสสุ่มแทน
  function open(n, uuid) {
    return post('/rest/v1/rpc/open_form', { n }).then(t => {
      if (!Array.isArray(t) || t.length !== n) throw 0;
      if (!api) return t; // ยังไม่ได้เปิดด่านตรวจ
      return limit(api, 8000).then(() => limit(human(), 12000)).then(k => { token = ''; return post('/functions/v1/human-check', { token: k, ticket: t[0] }); })
        .catch(() => {}).then(() => { try { if (wid !== null) window.turnstile.reset(wid); } catch (e) {} return t; });
    }).catch(() => Array.from({ length: n }, uuid));
  }
  return { mount, open };
})();
