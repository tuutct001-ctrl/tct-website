/* หน้าสมาชิก: เข้าระบบ ข้อมูลของฉัน ที่อยู่ ประวัติเรียน และคำสั่งซื้อ */
(function () {
  const M = window.TCT_MEMBER, S = M.S, esc = M.esc, el = document.getElementById('pg'), $ = i => document.getElementById(i);
  const TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  // ช่องที่ถามเสมอมีแค่ชื่อกับเบอร์ (more = โชว์เฉพาะคนที่มีข้อมูลนั้นแล้วจากใบสมัครเรียน)
  const BASE = ['name', 'phone'], F = [['name', 'ชื่อ-นามสกุล', 120, 'autocomplete="name"', 1], ['phone', 'เบอร์โทรศัพท์', 30, 'type="tel" autocomplete="tel"', 1], ['nick', 'ชื่อเล่น', 60], ['age', 'อายุ', 2, 'inputmode="numeric"'], ['eng', 'ชื่อ-นามสกุล ภาษาอังกฤษตัวพิมพ์ใหญ่', 120, 'autocapitalize="characters"', 1], ['line', 'LINE ID', 60, 'autocapitalize="none"'], ['email', 'อีเมล', 120, 'type="email"', 1], ['addr', 'ที่อยู่ (มีรหัสไปรษณีย์)', 400, '', 2], ['own', 'รถมอเตอร์ไซค์ที่ใช้อยู่', 120, '', 1]];
  const A = [['n', 'ชื่อเรียก เช่น บ้าน ที่ทำงาน', 40, '', 1], ['name', 'ชื่อผู้รับ', 120], ['phone', 'เบอร์โทร', 30, 'type="tel"'], ['addr', 'ที่อยู่', 400, '', 2], ['zip', 'รหัสไปรษณีย์', 5, 'inputmode="numeric"']];
  let hist = { apps: [], orders: [] }, histErr = false, ids = [], claimed = null, alum = null, recs = [], R = {}, edit = false, adr = -2, old = false, msg = '', good = false, busy = false;
  const mine = () => F.filter(f => BASE.includes(f[0]) || S.profile[f[0]]);
  const form = (L, v, k) => '<div class="g">' + L.map(f => `<div class="f${f[4] ? ' w' : ''}"><label for="${k}${f[0]}">${f[1]}</label>${f[4] === 2 ? `<textarea id="${k}${f[0]}" maxlength="${f[2]}" rows="2">${esc(v[f[0]])}</textarea>` : `<input id="${k}${f[0]}" maxlength="${f[2]}" ${f[3] || ''} value="${esc(v[f[0]])}">`}</div>`).join('') + '</div>';
  const read = (L, k) => Object.fromEntries(L.map(f => [f[0], $(k + f[0]).value.trim()]));
  const day = s => { const p = String(s || '').slice(0, 10).split('-').map(Number); return p[2] ? p[2] + ' ' + TM[p[1] - 1] + ' ' + p[0] : ''; };
  const span = a => !a.start ? day(a.date) : a.end && a.end !== a.start ? (a.start.slice(0, 7) === a.end.slice(0, 7) ? +a.start.slice(8, 10) + '–' : day(a.start).replace(/ \d+$/, '') + ' – ') + day(a.end) : day(a.start);
  const st = a => a.came && a.status !== 'ยกเลิก' ? ['เรียนแล้ว', 'ok'] : a.status === 'ใหม่' ? [a.slip ? 'รอตรวจสลิป' : 'รอทีมงานติดต่อ', ''] : a.status === 'ชำระเงินแล้ว' ? [a.status, 'ok'] : a.status === 'ยกเลิก' ? [a.status, 'no'] : [a.status, ''];
  const note = () => msg ? `<p class="msg${good ? ' good' : ''}" role="alert">${msg}</p>` : '';

  function out() {
    const b = M.buttons();
    el.innerHTML = `<div class="one"><h1 tabindex="-1">เข้าสู่ระบบสมาชิก</h1><p class="mu">ไม่ต้องตั้งรหัสผ่าน ใช้บัญชีที่มีอยู่แล้ว เข้าครั้งแรกระบบสมัครสมาชิกให้เอง</p>${note()}<div class="card">${b || (M.on().google && M.inApp ? '<p>เปิดหน้านี้ใน Safari หรือ Chrome เพื่อเข้าระบบ</p>' : '<p>ระบบสมาชิกกำลังจะเปิดเร็ว ๆ นี้</p>')}</div><p class="mu">ไม่อยากเป็นสมาชิก ก็ยัง<a href="register.html">สมัครเรียน</a>และ<a href="shop.html">ซื้อสินค้า</a>ได้ตามปกติ</p><p class="mu" style="margin-top:10px"><a href="privacy.html">นโยบายความเป็นส่วนตัว</a></p></div>`;
  }
  // LINE เด้งกลับมาคนละเบราว์เซอร์: ให้กดยืนยันชื่อก่อนเข้า
  function ask() {
    const n = M.asking().name;
    el.innerHTML = `<div class="one"><h1 tabindex="-1">อีกขั้นเดียว</h1><p class="mu">LINE ยืนยันแล้ว กดปุ่มด้านล่างเพื่อเข้าระบบ</p>${note()}<div class="card">${n ? `<p><span>บัญชี LINE</span> <b data-no-tr>${esc(n)}</b></p>` : ''}<div class="acts"><button type="button" class="btn pri" data-a="yes">เข้าระบบ</button><button type="button" class="btn" data-a="no">ไม่ใช่บัญชีของฉัน</button></div></div></div>`;
  }
  // ศิษย์เก่ารุ่น 1-41: ยืนยันที่หน้า alumni.html
  function alumBox() {
    const a = alum, ok = a && a.status === 'ยืนยันแล้ว', no = a && a.status === 'ไม่ผ่าน';
    if (alum === false) return '';
    return `<section class="card" style="border-color:var(--ac);margin-top:26px;display:flex;flex-wrap:wrap;align-items:center;gap:14px 24px"><div style="flex:1 1 260px">${a && !no ? `<h2>ศิษย์เก่า TCT</h2>${a.code ? `<p class="num" style="font-size:26px;color:var(--ac)">${esc(a.code)}</p>` : ''}<span class="tag${ok ? ' ok' : ''}">${esc(a.status)}</span>` : `<h2>เคยเรียนกับ TCT ใช่ไหม</h2><p class="mu">${no ? 'ทีมงานยังยืนยันไม่ได้ ตรวจข้อมูลแล้วส่งใหม่อีกครั้ง' : 'ยืนยันการเป็นศิษย์เก่า รับรหัสประจำตัวและส่วนลดจากพาร์ทเนอร์'}</p>`}</div><div class="acts" style="margin:0"><a class="btn ${ok ? 'btn-line' : 'btn-gold'}" href="alumni.html${no ? '#edit' : ''}">${a && !no ? 'ดูบัตรของฉัน' : 'ยืนยันศิษย์เก่า'}</a>${ok ? '<a class="btn btn-gold" href="alumni.html#perks">ส่วนลดพาร์ทเนอร์</a>' : ''}</div></section>`;
  }
  // ประวัติเรียนของศิษย์เก่ารุ่น 1-41: รุ่นที่แอดมินยืนยัน กับข้อมูลตอนเรียนที่ TCT ใส่ไว้ (supabase/sql/alumni-records.sql)
  const RF = [['name', 'ชื่อ-นามสกุล'], ['eng', 'ชื่อภาษาอังกฤษ'], ['nick', 'ชื่อเล่น'], ['age', 'อายุตอนเรียน'], ['phone', 'เบอร์โทรศัพท์'], ['line', 'LINE ID'], ['email', 'อีเมล'], ['bike', 'รถที่ใช้ตอนเรียน']];
  function past() {
    if (!alum || alum.status !== 'ยืนยันแล้ว') return '';
    const C = [...new Set(recs.map(r => r.cohort || 0).concat(alum.cohorts || [], alum.private ? 0 : []))].sort((x, y) => y - x);
    return C.map(c => { const L = recs.filter(r => (r.cohort || 0) === c), d = R[c]; return `<div class="row" style="display:block"><div style="display:flex;justify-content:space-between;gap:14px"><div><b>${c ? 'รุ่นที่ ' + c : 'เรียนแบบส่วนตัว'}</b>${d ? `<br><span class="mu"><span>${esc(window.TCT_ALUMNI.day(d))}</span>${d.lv ? ` · <span>${esc(d.lv)}</span>` : ''}</span>` : ''}</div><span class="tag ok" style="align-self:center">เรียนแล้ว</span></div>${L.map(r => `<details style="margin-top:4px"><summary style="cursor:pointer;color:var(--ac);min-height:44px;display:flex;align-items:center">ข้อมูลตอนเรียน</summary><dl>${RF.filter(f => r[f[0]]).map(f => `<dt>${f[1]}</dt><dd data-no-tr>${esc((f[0] === 'name' && r.title ? r.title : '') + r[f[0]])}</dd>`).join('')}</dl></details>`).join('')}</div>`; }).join('');
  }
  // รายการเก่าที่สั่งไว้ตอนยังไม่ได้ล็อกอิน: ลิงก์เล็กใต้คำสั่งซื้อ กดแล้วค่อยขึ้นช่องใส่เบอร์
  function oldBox() {
    if (claimed === 'รอตรวจ') return '<p class="mu" style="margin-top:14px">ส่งคำขอแล้ว ทีมงานจะตรวจและเชื่อมประวัติเดิมให้</p>';
    return `<div style="margin-top:10px">${claimed === 'ไม่อนุมัติ' ? '<p class="mu">คำขอก่อนหน้ายังเชื่อมไม่ได้ ตรวจเบอร์แล้วส่งใหม่ หรือทักแอดมิน</p>' : ''}<button type="button" class="lnk" data-a="old" aria-expanded="${old}" aria-controls="oldBox">ไม่เห็นรายการเก่า?</button><div id="oldBox"${old ? '' : ' hidden'}><p class="mu" style="margin:4px 0 14px">ใส่เบอร์ที่เคยใช้สั่งซื้อ หรือสมัครเรียนผ่านเว็บนี้ ทีมงานจะตรวจก่อนเชื่อมประวัติให้</p><div class="f"><label for="cph">เบอร์ที่เคยใช้</label><input id="cph" type="tel" maxlength="30"></div><p class="err" id="cm" role="alert"></p><button type="button" class="btn" style="margin-top:10px" data-a="claim">ขอเชื่อมประวัติเดิม</button></div></div>`;
  }
  function draw() {
    if (!S.user) return out();
    const p = Object.assign({}, S.profile, { age: M.ageNow(S.profile) }), any = p.name || p.eng;
    const way = k => { const i = ids.some(x => x.provider === M.PROV[k]), ok = M.on()[k] && !(k === 'google' && M.inApp); return i || ok ? `<div class="row"><b>${M.NAME[k]}</b>${i ? '<span class="tag ok">เชื่อมแล้ว</span>' : `<button type="button" class="btn" data-login="${k}" data-link>เชื่อมเพิ่ม</button>`}</div>` : ''; };
    el.innerHTML = `<h1 tabindex="-1"><span>หน้าสมาชิก</span>${p.nick || p.name ? ` <span data-no-tr>${esc(p.nick || p.name)}</span>` : ''}</h1>${note()}${alumBox()}<div class="two"><div class="stack">
<section class="card"><div class="top"><h2>ข้อมูลของฉัน</h2>${edit ? '' : `<button type="button" class="btn" data-a="edit">${any ? 'แก้ไข' : 'เพิ่มข้อมูล'}</button>`}</div>${edit ? form(mine(), p, 'p-') + `<p class="err" id="em" role="alert"></p><div class="acts"><button type="button" class="btn pri" data-a="save">บันทึก</button><button type="button" class="btn" data-a="cancel">ยกเลิก</button></div>` : any ? '<dl>' + mine().map(f => `<dt>${f[1]}</dt><dd data-no-tr>${esc(p[f[0]]) || '–'}</dd>`).join('') + '</dl>' : '<p class="mu">ใส่แค่ชื่อกับเบอร์โทร ครั้งหน้าไม่ต้องพิมพ์ซ้ำ</p>'}</section>
<section class="card"><div class="top"><h2>ที่อยู่จัดส่ง</h2></div>${S.addresses.map((a, i) => adr === i ? aForm(a) : `<div class="row"><div><b data-no-tr>${esc(a.n || 'ที่อยู่')}</b>${i ? '' : '<span class="tag">ที่อยู่หลัก</span>'}<br><span class="mu" data-no-tr>${esc(a.name)} · ${esc(a.phone)}<br>${esc(a.addr)} ${esc(a.zip)}</span>${a.zip ? '' : '<br><span class="err">ยังไม่มีรหัสไปรษณีย์</span>'}</div><div style="flex:none;text-align:right"><button type="button" class="lnk" data-a="aedit" data-i="${i}">แก้ไข</button>${i ? `<br><button type="button" class="lnk" data-a="main" data-i="${i}">ตั้งเป็นหลัก</button>` : ''}</div></div>`).join('')}${adr === -1 ? aForm({ name: p.name || p.eng, phone: p.phone }) : S.addresses.length < 10 ? '<button type="button" class="btn" style="margin-top:12px" data-a="aadd">เพิ่มที่อยู่</button>' : ''}</section>
<section class="card"><h2>วิธีเข้าระบบ</h2><p class="mu" style="margin-bottom:10px">เชื่อมไว้มากกว่าหนึ่งแบบ เผื่อเปลี่ยนเครื่องหรือเปลี่ยนบัญชี</p>${way('line')}${way('google')}</section></div>
<div class="stack"><section class="card"><h2 style="margin-bottom:10px">ประวัติเรียน</h2>${histErr ? '<p class="err">โหลดประวัติไม่ได้ ลองรีเฟรชหน้านี้</p>' : hist.apps.length ? hist.apps.map(a => { const s = st(a); return `<div class="row"><div><b>${esc(a.course)}</b><br><span class="mu"><span>${a.cohort ? 'รุ่นที่ ' + a.cohort + ' · ' : ''}${esc(span(a))}</span>${a.name && a.name !== p.name && a.name !== p.eng ? ` · <span data-no-tr>${esc(a.name)}</span>` : ''}${a.code ? ` · <span data-no-tr>${esc(a.code)}</span>` : ''}${a.code && a.status !== 'ยกเลิก' ? `<br><a href="alumni.html#card-${+a.id}">ดูบัตรนักเรียน</a>` : ''}</span></div><span class="tag ${s[1]}">${esc(s[0])}</span></div>`; }).join('') + past() : past() || '<p class="mu">ยังไม่มีประวัติเรียนในบัญชีนี้</p>'}<div class="acts"><a class="btn btn-gold" href="register.html">${hist.apps.length || past() ? 'ลงเรียนเพิ่ม' : 'สมัครเรียน'}</a></div></section>
<section class="card"><h2 style="margin-bottom:10px">คำสั่งซื้อ</h2>${histErr ? '' : hist.orders.length ? hist.orders.map(o => `<div class="row"><div><b data-no-tr>${esc(o.code)}</b> · ${esc(day(o.at))}<br><span class="mu">${(o.items || []).map(i => `<span>${esc(i.n)}</span> ${esc([i.c, i.z].filter(Boolean).join(' '))} × ${+i.q}`).join('<br>')}</span>${o.status === 'ส่งแล้ว' && (o.tracking || o.carrier) ? `<div class="trk">${o.carrier ? `<span class="mu">จัดส่งโดย</span> <b>${esc(o.carrier)}</b>` : ''}${o.tracking ? `<br><span class="mu">เลขพัสดุ</span> <b data-no-tr>${esc(o.tracking)}</b> <button type="button" class="lnk" data-a="copy" data-t="${esc(o.tracking)}">คัดลอก</button>` : ''}</div>` : o.status === 'ส่งแล้ว' ? '<div class="trk mu">ร้านส่งของแล้ว สอบถามการจัดส่งกับร้านได้</div>' : ''}</div><span class="tag${o.status === 'ส่งแล้ว' ? ' ok' : o.status === 'ยกเลิก' ? ' no' : ''}">${esc(o.status)}</span></div>`).join('') : '<p class="mu">ยังไม่มีคำสั่งซื้อในบัญชีนี้</p>'}<div class="acts"><a class="btn btn-line" href="shop.html">ดูสินค้า</a></div>${oldBox()}</section></div></div>
<div class="acts"><button type="button" class="btn" data-a="out">ออกจากระบบ</button><button type="button" class="lnk" data-a="del">ลบบัญชีสมาชิก</button><a class="lnk" href="privacy.html" style="display:inline-flex;align-items:center">นโยบายความเป็นส่วนตัว</a></div>
<div class="msg" id="delBox" hidden><p>ลบบัญชีแล้วกู้คืนไม่ได้ ข้อมูลสมาชิกและที่อยู่ที่บันทึกไว้จะหายไป ส่วนใบสมัครและคำสั่งซื้อที่ส่งแล้วยังอยู่กับ TCT</p><p class="err" id="dm" role="alert"></p><div class="acts"><button type="button" class="btn pri" data-a="delyes">ลบบัญชีถาวร</button><button type="button" class="btn" data-a="delno">ไม่ลบ</button></div></div>`;
  }
  const aForm = a => `<div style="padding:16px 0;border-top:1px solid var(--line)">${form(A, a, 'a-')}<p class="err" id="am" role="alert"></p><div class="acts"><button type="button" class="btn pri" data-a="asave">บันทึกที่อยู่</button><button type="button" class="btn" data-a="cancel">ยกเลิก</button>${adr >= 0 ? '<button type="button" class="lnk" data-a="adel">ลบที่อยู่นี้</button>' : ''}</div></div>`;
  function put(job, where) {
    if (busy) return; busy = true; const w = $(where);
    job().then(() => { edit = false; adr = -2; msg = 'บันทึกแล้ว'; good = true; busy = false; draw(); }).catch(() => { busy = false; const t = 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'; if (w) w.textContent = t; else { msg = t; good = false; draw(); } });
  }
  const DO = {
    yes(_, b) { b.disabled = true; M.accept().catch(() => { msg = 'เข้าระบบไม่สำเร็จ ลองใหม่อีกครั้ง'; out(); }); }, no() { location.reload(); },
    edit() { edit = true; adr = -2; msg = ''; draw(); $('p-name').focus(); },
    cancel() { edit = false; adr = -2; msg = ''; draw(); },
    save() {
      const v = read(mine(), 'p-'); if (v.eng) v.eng = v.eng.toUpperCase();
      const e = !v.name && !v.eng ? ['name', 'กรอกชื่อ-นามสกุล'] : v.age && !/^[1-9]\d$/.test(v.age) ? ['age', 'กรอกอายุเป็นตัวเลข'] : v.phone.replace(/\D/g, '').length < 9 ? ['phone', 'กรอกเบอร์โทรให้ครบ'] : v.email && !/^\S+@\S+\.\S+$/.test(v.email) ? ['email', 'กรอกอีเมลให้ถูกต้อง'] : null;
      if (e) { $('em').textContent = e[1]; $('p-' + e[0]).focus(); return; } put(() => M.save(v), 'em');
    },
    aadd() { adr = -1; edit = false; msg = ''; draw(); $('a-n').focus(); },
    aedit(i) { adr = +i; edit = false; msg = ''; draw(); $('a-n').focus(); },
    asave() {
      const v = read(A, 'a-'), e = !v.name ? ['name', 'กรอกชื่อผู้รับ'] : v.phone.replace(/\D/g, '').length < 9 ? ['phone', 'กรอกเบอร์โทรให้ครบ'] : v.addr.length < 5 ? ['addr', 'กรอกที่อยู่'] : !/^\d{5}$/.test(v.zip) ? ['zip', 'ใส่ตัวเลข 5 หลัก'] : null;
      if (e) { $('am').textContent = e[1]; $('a-' + e[0]).focus(); return; } v.n = v.n || 'ที่อยู่';
      const L = S.addresses.slice(); if (adr < 0) L.push(v); else L[adr] = v; put(() => M.save(null, L), 'am');
    },
    adel() { const L = S.addresses.slice(); L.splice(adr, 1); put(() => M.save(null, L), 'am'); },
    main(i) { const L = S.addresses.slice(); L.unshift(L.splice(+i, 1)[0]); put(() => M.save(null, L)); },
    old(_, b) { old = !old; $('oldBox').hidden = !old; b.setAttribute('aria-expanded', old); if (old) $('cph').focus(); },
    claim(_, b) {
      const v = $('cph').value.replace(/\D/g, ''); if (v.length < 9) { $('cm').textContent = 'กรอกเบอร์โทรให้ครบ'; $('cph').focus(); return; }
      b.disabled = true; M.rpc('request_claim', { name: S.profile.name || S.profile.eng || S.profile.nick || (S.user.user_metadata || {}).name || 'สมาชิก', phone: v }).then(() => { claimed = 'รอตรวจ'; draw(); }).catch(() => { b.disabled = false; $('cm').textContent = 'ส่งคำขอไม่สำเร็จ ลองใหม่อีกครั้ง'; });
    },
    copy(_, b) { const t = b.dataset.t, done = () => { b.textContent = 'คัดลอกแล้ว'; }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(done).catch(() => prompt('', t)); else prompt('', t); },
    out() { M.logout().then(() => location.reload()); },
    del() { $('delBox').hidden = false; $('delBox').scrollIntoView({ block: 'center' }); }, delno() { $('delBox').hidden = true; },
    delyes(_, b) { b.disabled = true; M.rpc('delete_me').then(() => M.logout()).then(() => location.reload()).catch(() => { b.disabled = false; $('dm').textContent = 'ลบไม่สำเร็จ ลองใหม่อีกครั้ง'; }); }
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) DO[b.dataset.a](b.dataset.i, b); });
  M.ready.then(me => {
    const r = M.result(); msg = { fail: 'เข้าระบบไม่สำเร็จ ลองใหม่อีกครั้ง', cancel: 'ยกเลิกการเข้าระบบแล้ว', used: 'บัญชีนี้ถูกใช้กับสมาชิกคนอื่นแล้ว' }[r] || '';
    if (M.asking()) return ask();
    if (!me) return draw();
    ids = me.user.identities || [];
    return Promise.all([M.rpc('my_alumni').then(a => { alum = a; if (a && a.status === 'ยืนยันแล้ว') return Promise.all([M.rpc('my_alumni_records').then(x => { recs = x || []; }).catch(() => {}), M.lib().then(c => c.from('site_settings').select('value').eq('key', 'alumni.rounds')).then(x => x.data && x.data[0] && x.data[0].value, () => null).then(v => { R = window.TCT_ALUMNI.read(v); })]); }).catch(() => { alum = false; }), M.rpc('my_history').then(h => { hist = h || hist; }).catch(() => { histErr = true; }),
      M.lib().then(c => c.auth.getUserIdentities()).then(x => { if (x.data) ids = x.data.identities; }).catch(() => {}),
      M.lib().then(c => c.from('member_claims').select('status').eq('user_id', me.user.id).order('id', { ascending: false }).limit(1)).then(x => { claimed = x.data && x.data[0] ? x.data[0].status : null; }).catch(() => {})]).then(draw).then(() => { if (ids.some(i => i.provider === M.PROV.line)) { el.insertAdjacentHTML('beforebegin', '<div class="wrap"></div>'); M.askFriend(el.previousSibling, 'beforeend'); }
      // มาจากหน้าสินค้า (member.html#old): เปิดช่องขอเชื่อมใบสมัครให้เลย
      const b = location.hash === '#old' && el.querySelector('[data-a=old]'); if (b) { if (!old) DO.old(0, b); b.scrollIntoView({ block: 'center' }); } });
  }).catch(() => { msg = 'โหลดหน้านี้ไม่สำเร็จ ลองรีเฟรชอีกครั้ง'; out(); });
})();
