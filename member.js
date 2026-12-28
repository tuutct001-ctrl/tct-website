/* ระบบสมาชิก: เข้าด้วย LINE หรือ Google ใช้ร่วมกันทุกหน้า
   ปุ่มเข้าระบบเปิด/ปิดจาก site_settings key "login" เช่น {"line":true,"google":true} ถ้ายังไม่เปิดจะไม่แสดงอะไรเลย
   ข้อมูลสมาชิกอยู่ในตาราง members (เห็นได้เฉพาะเจ้าของบัญชี) ดู supabase/sql/members.sql */
window.TCT_MEMBER = (function () {
  const C = window.TCT_CONFIG || {}, base = (C.SUPABASE_URL || '').replace(/\/$/, ''), H = { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY };
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0', KEY = 'tct-member', NEXT = 'tct-member-next', PEND = 'tct-member-pending';
  const NAME = { line: 'LINE', google: 'Google' }, PROV = { line: 'custom:line', google: 'google' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const HOUR = 36e5, onPage = /\/member(\.html)?$/.test(location.pathname);
  // Google ไม่ยอมให้ล็อกอินในเบราว์เซอร์ที่ฝังในแอป LINE / Facebook / Instagram
  const inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly/i.test(navigator.userAgent);
  const ICON = {
    line: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2 6.6 2 11c0 4 3.6 7.3 8.4 7.9.9.2.8.6.6 1.9 0 .4-.2 1.200 1 .7 1.300-.6 6.800-4 9-6.700.7-.9 1-2.300 1-3.800C22 6.600 17.500 3 12 3z"/></svg>',
    google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600l8-6.200z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.400 3.600-7 8-7s8 2.600 8 7"/></svg>'
  };
  const css = document.createElement('style');
  css.textContent = '.tct-mem{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;min-width:36px;padding:0 13px;border-radius:999px;border:1px solid rgba(242,238,230,.35);color:#F2EEE6;font:600 14px/1 "IBM Plex Sans Thai",sans-serif;text-decoration:none;white-space:nowrap;max-width:150px}.tct-mem:hover{border-color:#E3C565;color:#E3C565}.tct-mem svg{width:17px;height:17px;flex:none}.tct-mem span{overflow:hidden;text-overflow:ellipsis;padding:4px 0}.tct-mem.on{border-color:#E3C565;color:#E3C565}.hrow .tct-lang+.tct-mem{margin-left:-6px;margin-right:-6px}.hrow .tct-mem+.hdr-btn{margin-left:0!important}@media(max-width:1180px){.tct-mem{width:36px;padding:0}.tct-mem span{display:none}}header nav .tct-mem{position:sticky;left:0;z-index:2;width:36px;height:36px;padding:0!important;background:#14130F;box-shadow:0 0 0 5px #0E0E0C}header nav .tct-mem span{display:none}' +
    '.tct-lb{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:10px 22px;border-radius:999px;border:0;font:600 16px/1.2 "IBM Plex Sans Thai",sans-serif;cursor:pointer;text-decoration:none}.tct-lb svg{width:20px;height:20px;flex:none}.tct-lb.line{background:#06C755;color:#0B1A10}.tct-lb.google{background:#fff;color:#1F1F1F}.tct-lb:disabled{opacity:.6}.tct-lb:focus-visible,.tct-mem:focus-visible{outline:2px solid #E3C565;outline-offset:2px}' +
    '.tct-lbs{display:flex;flex-wrap:wrap;gap:10px}.tct-lbs p{flex-basis:100%;margin:0;color:#F0A27A;font-size:15px}.tct-lbs p:empty{display:none}.tct-help{flex-basis:100%;font-size:15px;color:#CFC8BC}.tct-help summary{cursor:pointer;padding:10px 0;text-decoration:underline;text-underline-offset:3px}.tct-help ol{margin:0;padding-left:22px}.tct-help li{margin:0 0 10px}.tct-help button{min-height:40px;margin-top:6px;padding:6px 16px;border-radius:999px;border:1px solid #E3C565;background:none;color:#E3C565;font:600 15px/1.2 "IBM Plex Sans Thai",sans-serif;display:block}.tct-box{display:flex;flex-wrap:wrap;align-items:center;gap:14px 24px;background:#1B1A17;border:1px solid #E3C565;border-radius:18px;padding:20px 22px;margin:22px 0}.tct-box>div:first-child{flex:1 1 280px}.tct-box h3{font-size:19px;margin:0 0 2px}.tct-box p{margin:0}.tct-box b{color:#F2EEE6}.tct-box .sub{color:#A8A29A;font-size:15px}.tct-hi{background:rgba(159,212,168,.1);border-color:rgba(159,212,168,.45);padding:15px 20px}' +
    '@media(max-width:600px){.tct-lbs{width:100%}.tct-lb{flex:1 1 100%}}';
  document.head.appendChild(css);

  let sb = null, libP = null, ses = null, data = null, on = { line: false, google: false };
  const S = { user: null, profile: {}, addresses: [] };

  function lib() {
    return libP = libP || new Promise((ok, bad) => {
      const go = () => ok(sb = sb || window.supabase.createClient(base, C.SUPABASE_ANON_KEY, { auth: { storageKey: KEY, flowType: 'pkce', detectSessionInUrl: false } }));
      if (window.supabase) return go();
      const s = document.createElement('script'); s.src = LIB; s.onload = go; s.onerror = () => { libP = null; bad(new Error('net')); }; document.head.appendChild(s);
    });
  }
  const un = r => { if (r.error) throw r.error; return r.data; };
  const rpc = (f, a) => lib().then(c => c.rpc(f, a)).then(un);
  // ส่งข้อมูลในนามสมาชิก ถ้าไม่ได้ล็อกอินหรือหมดอายุคืนค่าเดิม (ส่งแบบคนทั่วไป)
  function auth() { return !S.user ? Promise.resolve(null) : lib().then(c => c.auth.getSession()).then(r => r.data.session ? { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + r.data.session.access_token } : null).catch(() => null); }

  // ---------- ข้อมูลสมาชิก ----------
  const today = () => new Date().toISOString().slice(0, 10);
  // อายุที่จำไว้นับเพิ่มให้เองตามปีที่ผ่านไป
  function ageNow(p) { const a = +p.age, t = Date.parse(p.at || ''); return !a ? '' : String(t ? a + Math.max(0, Math.floor((Date.now() - t) / 31557600000)) : a); }
  function fromAddr(p) {
    const m = String(p.addr || '').match(/(^|\D)(\d{5})(?!\d)(?!.*\D\d{5}(?!\d))/), zip = m ? m[2] : '';
    return { n: 'บ้าน', name: p.name || p.eng || '', phone: p.phone || '', addr: (zip ? p.addr.replace(zip, '') : p.addr || '').replace(/\s+/g, ' ').replace(/[\s,]+$/, '').trim(), zip, p: 1 };
  }
  function save(profile, addresses) {
    const p = profile ? Object.assign({}, S.profile, profile) : S.profile, a = (addresses || S.addresses).slice();
    if (profile && 'age' in profile && String(profile.age) !== ageNow(S.profile)) p.at = today(); else if (profile && 'age' in profile) { p.age = S.profile.age; p.at = S.profile.at; }
    // ที่อยู่ที่มาจากใบสมัครเปลี่ยนตามข้อมูลสมาชิก ส่วนที่อยู่ที่เพิ่มเองไม่ยุ่ง
    if (profile && p.addr) { const i = a.findIndex(x => x.p), f = fromAddr(p); if (i >= 0) a[i] = Object.assign(f, { n: a[i].n }); else if (!a.length) a.push(f); }
    // แก้แถวเดิมก่อน ถ้ายังไม่มีค่อยเพิ่ม ห้ามใช้ upsert เพราะฐานข้อมูลไม่ให้แก้ช่อง user_id แล้วจะบันทึกไม่ได้เลย
    const row = { profile: p, addresses: a.slice(0, 10), updated_at: new Date().toISOString() };
    return lib().then(c => c.from('members').update(row).eq('user_id', S.user.id).select('user_id').then(un).then(r => r.length ? r : c.from('members').insert(Object.assign({ user_id: S.user.id }, row)).then(un))).then(() => { S.profile = p; S.addresses = a.slice(0, 10); header(); });
  }
  const first = d => { const o = Object.assign({}, d); o.at = String(o.at || '').slice(0, 10); if (o.name === o.eng) o.name = ''; return o; };
  function loadMe() {
    return lib().then(c => c.auth.getSession()).then(r => {
      ses = r.data.session; if (!ses) return null;
      return sb.from('members').select('profile,addresses').maybeSingle().then(un).then(m => { S.user = ses.user; if (m) { S.profile = m.profile || {}; S.addresses = Array.isArray(m.addresses) ? m.addresses : []; } return S; });
    });
  }
  // ใบสมัคร/คำสั่งซื้อที่เพิ่งส่งก่อนเข้าระบบ
  function claim() {
    const p = get(PEND), ok = p && Date.now() - p.at < 24 * HOUR;
    return (ok ? rpc('claim_recent', { token: p.token || null, slips: p.slips || [] }).then(n => { put(PEND, null); return n; }) : Promise.resolve(0))
      .then(() => S.profile.name || S.profile.eng ? null : rpc('my_last_details').then(d => d && save(first(d))))
      .then(() => { if (!S.addresses.length && ok && p.addr) return save(null, [p.addr]); });
  }
  const pending = x => { const p = get(PEND), o = p && Date.now() - p.at < HOUR ? p : {}; put(PEND, { at: Date.now(), token: x.token || o.token, slips: (x.slips || []).concat(o.slips || []).slice(0, 20), addr: x.addr || o.addr }); };

  // ---------- เข้าและออก ----------
  const back = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'member.html';
  const mark = p => put(NEXT, { at: Date.now(), to: onPage ? '' : location.pathname + location.search + location.hash, p });
  // LINE บน iPhone สลับไปแอป LINE แล้วมักเด้งกลับมาคนละเบราว์เซอร์กับที่เริ่ม (เช่น สแกน QR จากตัวสแกนในเครื่อง แต่กลับมา Safari)
  // แบบ PKCE ต้องใช้กุญแจที่เก็บในเบราว์เซอร์เดิม จึงเข้าไม่ได้ LINE เลยใช้แบบที่ส่งผลกลับมากับลิงก์ (#access_token) แทน ดู finish()
  // และต้องเป็นลิงก์จริงให้คนแตะเอง ห้ามเปลี่ยนหน้าด้วยสคริปต์ เพราะ iPhone อาจไม่เปิดแอป LINE ให้ แล้วค้างที่หน้าขอรหัสผ่าน (คู่มือ LINE: auto login failure)
  const lineUrl = () => base + '/auth/v1/authorize?' + new URLSearchParams({ provider: PROV.line, redirect_to: back(), bot_prompt: 'normal' });
  function login(p, link) {
    mark(p); if (p === 'line' && !link) { location.assign(lineUrl()); return Promise.resolve(); }
    const o = { provider: PROV[p], options: { redirectTo: back() } }; o.options.queryParams = p === 'google' ? { prompt: 'select_account' } : { bot_prompt: 'normal' }; // LINE: โชว์ปุ่มเพิ่มเพื่อนบัญชี TCT
    return lib().then(c => link ? c.auth.linkIdentity(o) : c.auth.signInWithOAuth(o)).then(un);
  }
  let hold = null; // ผลล็อกอินที่กลับมาคนละเบราว์เซอร์ รอเจ้าตัวกดยืนยันก่อน กันคนอื่นส่งลิงก์ที่ล็อกอินเป็นบัญชีเขามาให้
  const who = t => { try { const m = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).user_metadata || {}; return m.name || m.full_name || ''; } catch (e) { return ''; } };
  const enter = t => lib().then(c => c.auth.setSession(t)).then(un);
  // กดยืนยันแล้ว: เข้าระบบและโหลดหน้าใหม่
  const accept = () => enter(hold).then(() => loadMe()).then(() => claim().catch(() => {})).then(() => { hold = null; location.reload(); });
  function finish() {
    const h = new URLSearchParams(location.hash.slice(1)), at = h.get('access_token'), rt = h.get('refresh_token');
    if (at && rt) {
      const n = get(NEXT), t = { access_token: at, refresh_token: rt }; history.replaceState(null, '', location.pathname);
      if (n && n.p === 'line' && Date.now() - n.at < HOUR) return enter(t).then(() => 'in', () => 'fail');
      hold = t; return Promise.resolve('ask');
    }
    const q = new URLSearchParams(h.get('error') ? h : location.search), code = q.get('code'), err = q.get('error_description') || q.get('error'), ec = q.get('error_code') || '';
    if (!code && !err) return Promise.resolve('');
    history.replaceState(null, '', location.pathname);
    if (err) return Promise.resolve(/identity_already_exists/.test(ec) ? 'used' : /access_denied/.test(q.get('error') + ec) ? 'cancel' : 'fail');
    return lib().then(c => c.auth.exchangeCodeForSession(code)).then(un).then(() => 'in', () => 'fail');
  }
  const logout = () => lib().then(c => c.auth.signOut({ scope: 'local' })).catch(() => {}).then(() => { put(KEY, null); put(PEND, null); });

  // ---------- ปุ่ม ----------
  function buttons(link) {
    const L = ['line', 'google'].filter(k => on[k] && !(k === 'google' && inApp));
    return !L.length ? '' : `<div class="tct-lbs">${L.map(k => k === 'line' && !link ? `<a class="tct-lb line" href="${esc(lineUrl())}" data-login="line">${ICON.line}<span>เข้าด้วย LINE</span></a>` : `<button type="button" class="tct-lb ${k}" data-login="${k}"${link ? ' data-link' : ''}>${ICON[k]}<span>เข้าด้วย ${NAME[k]}</span></button>`).join('')}<p role="alert"></p>${L.includes('line') && !link ? help() : ''}</div>`;
  }
  // iPhone บางเครื่องไม่เปิดแอป LINE ให้ ค้างที่หน้า LINE: บอกทางไปต่อ และเปิดกล่องให้เองเมื่อกดย้อนกลับมา
  const stuck = () => { const n = get(NEXT); return !!n && n.p === 'line' && Date.now() - n.at < HOUR; };
  const help = () => !/iPhone|iPad|iPod/.test(navigator.userAgent) || inApp ? '' : `<details class="tct-help"${stuck() ? ' open' : ''}><summary>LINE ขึ้นว่าเข้าสู่ระบบไม่ได้</summary><ol><li>ที่หน้าของ LINE เลื่อนลงล่างสุด แตะค้างที่ "เข้าสู่ระบบด้วยแอป LINE" แล้วเลือก "เปิดใน LINE"</li><li>ถ้ายังไม่ได้ คัดลอกลิงก์นี้ไปส่งในแชต LINE แล้วกดเปิดจากในแชต <button type="button" data-copy>คัดลอกลิงก์</button></li></ol></details>`;
  const box = (h, t, id) => { const b = buttons(); return b && !S.user ? `<div class="tct-box"${id ? ` id="${id}"` : ''}><div><h3>${h}</h3><p class="sub">${t}</p></div>${b}</div>` : ''; };
  // ยังไม่เป็นเพื่อนกับ LINE ของ TCT: ชวนเพิ่มเพื่อน เพราะ LINE ถามตอนล็อกอินแค่ครั้งแรกที่อนุญาต และเราส่งข้อความหาได้เฉพาะเพื่อน
  const friend = () => auth().then(h => h && fetch(base + '/functions/v1/line-notify', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify({ action: 'friend', token: h.Authorization.slice(7) }) })).then(r => r && r.ok ? r.json() : null).then(r => r ? r.friend : null).catch(() => null);
  function askFriend(at, pos) {
    return friend().then(f => {
      if (f !== false || !at || !at.isConnected) return;
      at.insertAdjacentHTML(pos || 'afterend', `<div class="tct-box" data-friend><div><h3>รับแจ้งเตือนทาง LINE</h3><p class="sub" role="status">เพิ่ม TCT เป็นเพื่อน แล้วเราจะส่งข้อความบอกเมื่อได้รับใบสมัคร</p></div><a class="tct-lb line" href="https://line.me/R/ti/p/@tctadventure" target="_blank" rel="noopener">${ICON.line}<span>เพิ่มเพื่อน</span></a></div>`);
      const w = document.querySelector('[data-friend]'); let wait = false;
      const again = () => {
        if (document.hidden || wait) return; if (!w.isConnected) return document.removeEventListener('visibilitychange', again);
        wait = true; friend().then(k => { wait = false; if (k !== true) return; document.removeEventListener('visibilitychange', again); w.classList.add('tct-hi'); w.querySelector('p').textContent = 'เพิ่มเพื่อนแล้ว เราจะแจ้งทาง LINE เมื่อได้รับใบสมัคร'; w.querySelector('a').remove(); });
      };
      document.addEventListener('visibilitychange', again);
    });
  }
  const hi = t => `<div class="tct-box tct-hi"><div><p><b><span>สวัสดีครับ</span> <span data-no-tr>${esc(S.profile.nick || S.profile.name || (S.user.user_metadata || {}).name || '')}</span></b></p><p class="sub">${t}</p></div></div>`;
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]');
    if (c) { const u = location.origin + location.pathname, done = () => { c.textContent = 'คัดลอกแล้ว'; }, ask = () => prompt('', u); if (navigator.clipboard) navigator.clipboard.writeText(u).then(done, ask); else ask(); return; }
    const b = e.target.closest('[data-login]'); if (!b) return; if (b.tagName === 'A') return mark(b.dataset.login); const w = b.closest('.tct-lbs'), m = w && w.querySelector('p'); b.disabled = true; if (m) m.textContent = '';
    login(b.dataset.login, b.hasAttribute('data-link')).catch(() => { if (m) m.textContent = 'เปิดหน้าเข้าระบบไม่ได้ ลองใหม่อีกครั้ง'; b.disabled = false; });
  });
  addEventListener('pageshow', () => { document.querySelectorAll('[data-login]:disabled').forEach(b => { b.disabled = false; }); if (stuck()) document.querySelectorAll('.tct-help').forEach(d => { d.open = true; }); });
  let mq = null;
  function header() {
    const go = document.querySelector('header a[href^="register.html"]'), old = document.querySelector('.tct-mem'); if (old) old.remove();
    if (!go || !(S.user || on.line || on.google)) return;
    const a = document.createElement('a'), nm = S.profile.nick || String(S.profile.name || '').split(' ')[0], n = S.user ? nm || 'สมาชิก' : 'เข้าสู่ระบบ'; a.className = 'tct-mem' + (S.user ? ' on' : ''); a.href = 'member.html'; a.setAttribute('aria-label', S.user ? 'หน้าสมาชิก' : 'เข้าสู่ระบบ');
    a.innerHTML = ICON.user + '<span>' + esc(n) + '</span>'; if (S.user && nm) a.lastChild.setAttribute('data-no-tr', '');
    // จอมือถือแถวบนเต็มแล้ว จึงวางไอคอนไว้หน้าแถวเมนู
    const nav = document.querySelector('header nav'), small = matchMedia('(max-width:760px)'); if (mq) mq.onchange = null; mq = small; // ปุ่มเก่าต้องไม่โผล่กลับมาตอนหมุนจอ
    const place = () => { if (small.matches && nav) nav.insertBefore(a, nav.firstChild); else go.parentNode.insertBefore(a, go); };
    place(); small.onchange = place;
  }

  const cfg = !/^https:/.test(base) ? Promise.resolve() : fetch(base + '/rest/v1/site_settings?select=value&key=eq.login', { headers: H }).then(r => r.ok ? r.json() : []).then(r => {
    const v = r[0] && JSON.parse(r[0].value) || {}, t = /[?&]login=test\b/.test(location.search) || get('tct-member-test'); if (/[?&]login=test\b/.test(location.search)) put('tct-member-test', 1);
    on = { line: !!v.line || !!t, google: !!v.google || !!t };
  }).catch(() => {});
  let result = '';
  const has = !!get(KEY);
  const ready = Promise.all([cfg, (onPage ? finish() : Promise.resolve('')).then(r => { result = r; if (has || r === 'in') return loadMe().then(() => { if (S.user && r === 'in') return claim().catch(() => {}); }); }).catch(() => { result = result === 'in' ? 'fail' : result; })]).then(() => {
    const n = get(NEXT); if (result === 'in' && n && Date.now() - n.at < HOUR && /^\/(?!\/)/.test(n.to || '')) { put(NEXT, null); location.replace(n.to); return new Promise(() => {}); }
    if (result) put(NEXT, null); header(); return S.user ? S : null;
  });
  const uuid = () => { const h = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };
  return { S, ready, auth, save, rpc, lib, login, lineUrl, logout, pending, buttons, box, askFriend, hi, ageNow, uuid, esc, result: () => result, asking: () => hold && { name: who(hold.access_token) }, accept, on: () => on, inApp, NAME, PROV };
})();
