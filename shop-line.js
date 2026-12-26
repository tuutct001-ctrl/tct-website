/* หน้าเชื่อม LINE ของเจ้าของร้านหรือพนักงาน เพื่อรับแจ้งออเดอร์ใหม่ (ลิงก์มาจากหลังบ้าน แท็บตั้งค่าร้าน) */
(function () {
  const M = window.TCT_MEMBER, C = window.TCT_CONFIG || {}, pg = document.getElementById('pg'), esc = M.esc;
  const key = () => (location.hash.match(/^#k=([0-9a-f]{64})$/) || [])[1] || '';
  const ADD = 'https://line.me/R/ti/p/@tctadventure';
  const show = h => { pg.innerHTML = h; const t = pg.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } };
  const fail = () => show('<h1>เปิดหน้านี้ไม่ได้</h1><p class="mu">เช็กอินเทอร์เน็ตแล้วโหลดหน้าใหม่อีกครั้ง</p><div class="acts"><button class="btn" data-a="reload">โหลดใหม่</button></div>');
  const hasLine = () => ((M.S.user || {}).identities || []).some(i => i.provider === M.PROV.line);
  const me = () => { const i = ((M.S.user || {}).identities || []).find(x => x.provider === M.PROV.line); return ((i || {}).identity_data || {}).name || ''; };
  let lines = [];

  // ถามตัวส่งข้อความว่าเป็นเพื่อนกับ TCT หรือยัง และส่งข้อความทดลองหาตัวเอง
  const check = (id, hello) => M.auth().then(h => fetch(C.SUPABASE_URL + '/functions/v1/line-notify', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: JSON.stringify({ action: 'shop_line', token: h.Authorization.slice(7), line: id, hello: !!hello }) })).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });

  function start() {
    const k = key();
    return Promise.all([k ? M.rpc('peek_shop_line', { token: k }) : null, M.S.user ? M.rpc('my_shop_lines') : []]).then(([shop, L]) => {
      lines = L || [];
      if (shop) return invite(shop);
      if (lines.length) return done(k ? 'ลิงก์นี้ใช้ไปแล้ว' : '');
      show('<h1>ลิงก์นี้ใช้ไม่ได้แล้ว</h1><p class="mu">ลิงก์เชื่อม LINE ใช้ได้ 1 คน ภายใน 1 วัน ขอลิงก์ใหม่จากคนที่ดูแลร้าน ซึ่งสร้างได้ที่หลังบ้าน แท็บตั้งค่าร้าน</p>');
    }).catch(fail);
  }
  function invite(s) {
    const head = `<h1>รับแจ้งออเดอร์ของ ${esc(s.name)} ทาง LINE</h1><p class="mu">เชื่อมครั้งเดียว เมื่อมีลูกค้าสั่งซื้อ TCT จะส่งข้อความเข้า LINE ของคุณ</p>`;
    if (!hasLine()) return show(head + `<div class="card"><h2>เข้าด้วย LINE ของคุณ</h2><p class="mu">ใช้บัญชี LINE ที่ต้องการรับแจ้งเตือน ถ้า LINE ถามให้เพิ่ม TCT เป็นเพื่อน ให้กดเพิ่ม</p><div class="acts"><button class="tct-lb line" data-a="login">เข้าด้วย LINE</button></div><p class="msg bad" role="alert"></p></div>`);
    show(head + `<div class="card"><h2>เชื่อมด้วยบัญชี ${esc(me() || 'LINE นี้')}</h2><p class="mu">คนที่ดูแลร้านจะเห็นชื่อ LINE นี้ในหลังบ้าน</p><div class="acts"><button class="btn pri" data-a="join">เชื่อมกับร้านนี้</button></div><button class="lnk" data-a="switch">ใช้บัญชี LINE อื่น</button><p class="msg bad" role="alert"></p></div>`);
  }
  function done(top) {
    show(`<h1>LINE ของคุณเชื่อมกับร้านแล้ว</h1><p class="mu">${top || 'ปิดหน้านี้ได้เมื่อขึ้นว่าพร้อมรับแจ้งเตือน'}</p>` + lines.map(l => `<div class="card" data-l="${+l.id}"><h2>${esc(l.shop)}</h2><div data-st><p class="mu" role="status">กำลังเช็กว่าเป็นเพื่อนกับ TCT หรือยัง…</p></div><button class="lnk" data-a="leave">เลิกรับแจ้งเตือนร้านนี้</button></div>`).join(''));
    lines.forEach(l => state(l.id));
  }
  function state(id) {
    const box = pg.querySelector(`[data-l="${id}"] [data-st]`); if (!box) return;
    return check(id).then(r => {
      box.dataset.st = r.friend ? 'ok' : 'wait';
      box.innerHTML = r.friend ? '<p class="ok" role="status">พร้อมรับแจ้งเตือนออเดอร์ใหม่</p><div class="acts"><button class="btn" data-a="hello">ส่งข้อความทดลอง</button></div><p class="msg" role="status"></p>'
        : `<p class="bad" role="status">เหลืออีกขั้นเดียว เพิ่ม TCT เป็นเพื่อนใน LINE ก่อน ถึงจะส่งแจ้งเตือนหาคุณได้</p><div class="acts"><a class="tct-lb line" href="${ADD}" target="_blank" rel="noopener">เพิ่มเพื่อน TCT</a><button class="btn" data-a="again">เพิ่มแล้ว เช็กอีกครั้ง</button></div>`;
    }).catch(() => { box.innerHTML = '<p class="bad" role="status">เช็กไม่สำเร็จ การเชื่อมยังอยู่</p><div class="acts"><button class="btn" data-a="again">เช็กอีกครั้ง</button></div>'; });
  }
  const WHY = [[/expired/, 'ลิงก์นี้ใช้ไปแล้วหรือหมดเวลา ขอลิงก์ใหม่จากคนที่ดูแลร้าน'], [/full/, 'ร้านนี้เชื่อม LINE ครบ 3 คนแล้ว ให้คนที่ดูแลร้านเอาคนเก่าออกก่อน'], [/no line/, 'บัญชีนี้ไม่ได้เข้าด้วย LINE กด "ใช้บัญชี LINE อื่น" แล้วเข้าด้วย LINE']];
  pg.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, card = b.closest('.card'), id = card && +card.dataset.l, msg = card && card.querySelector('.msg');
    if (a === 'reload') return location.reload();
    b.disabled = true; if (msg) msg.textContent = '';
    const err = t => { b.disabled = false; if (msg) msg.textContent = t; };
    if (a === 'login') M.login('line').catch(() => err('เปิดหน้าเข้าระบบไม่ได้ ลองใหม่อีกครั้ง'));
    if (a === 'switch') M.logout().then(() => location.reload());
    if (a === 'join') M.rpc('join_shop_line', { token: key() }).then(() => { history.replaceState(null, '', location.pathname); return M.rpc('my_shop_lines').then(L => { lines = L; done(''); }); }).catch(x => { const w = WHY.find(y => y[0].test(x.message)); err(w ? w[1] : 'เชื่อมไม่สำเร็จ ลองใหม่อีกครั้ง'); });
    if (a === 'again') state(id);
    if (a === 'hello') check(id, true).then(r => { if (r.friend === false) return state(id); msg.textContent = { sent: 'ส่งแล้ว เปิดแชต TCT ใน LINE เพื่อดูข้อความ', wait: 'วันนี้ส่งข้อความทดลองไปแล้ว ลองใหม่ได้พรุ่งนี้', quota: 'ข้อความฟรีของเดือนนี้หมดแล้ว จะแจ้งได้อีกครั้งเดือนหน้า' }[r.hello] || 'ส่งไม่สำเร็จ ลองใหม่พรุ่งนี้'; }).catch(() => err('ส่งไม่สำเร็จ ลองใหม่อีกครั้ง'));
    if (a === 'leave') {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.disabled = false; b.textContent = 'กดอีกครั้งเพื่อยืนยันการเลิกรับแจ้งเตือน'; return; }
      M.rpc('leave_shop_line', { line: id }).then(() => { lines = lines.filter(l => l.id !== id); if (lines.length) card.remove(); else show('<h1>เลิกรับแจ้งเตือนแล้ว</h1><p class="mu">ถ้าต้องการรับอีก ขอลิงก์ใหม่จากคนที่ดูแลร้าน</p>'); }).catch(() => { b.disabled = false; b.textContent = 'ไม่สำเร็จ กดเพื่อลองอีกครั้ง'; });
    }
  });
  // กลับมาจากแอป LINE หลังเพิ่มเพื่อน: เช็กให้เอง
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pg.querySelectorAll('[data-st="wait"]').forEach(x => state(+x.closest('.card').dataset.l)); });
  M.ready.then(start);
})();
