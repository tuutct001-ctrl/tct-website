/* หน้าศิษย์เก่า: เข้าระบบ เลือกรุ่น รับรหัสและบัตร ดูส่วนลดพาร์ทเนอร์ (ฐานข้อมูล: supabase/sql/alumni.sql)
   #edit = แก้คำขอ  #perks = ส่วนลด  #card-เลขใบสมัคร = บัตรนักเรียนใหม่จากประวัติเรียน */
(function () {
  const M = window.TCT_MEMBER, D = window.TCT_ALUMNI, S = M.S, esc = M.esc, el = document.getElementById('pg'), $ = i => document.getElementById(i), C = window.TCT_CONFIG || {}, EN = window.TCT_LANG === 'en';
  let R = D.read(), stages = null, shops = [], prods = [], me = null, apps = [], busy = false, f = null, err = '';
  const ST = { 'รอตรวจ': '', 'ยืนยันแล้ว': ' ok', 'ไม่ผ่าน': ' no' }, tag = s => `<span class="tag${ST[s]}">${s}</span>`;
  const K = window.TCT_CARD, card = K.card, coh = K.coh, pic = K.pic, alumCard = a => K.alum(a, R); // หน้าตาบัตรอยู่ใน tct-card.js
  const done = () => me && me.status === 'ยืนยันแล้ว'; // ยืนยันแล้ว: แก้ได้เฉพาะรูปกับข้อมูลติดต่อ (update_my_alumni) รุ่นกับชื่อให้แอดมินแก้
  // เซฟรูปบัตร (tct-card-save.js) แสดงเฉพาะบัตรที่ใช้ได้จริงแล้ว
  const saveBtn = '<div class="sv"><button type="button" class="btn pri" data-a="save">เซฟรูปบัตร</button><p class="mu" role="status" id="svm">เก็บไว้หรือโพสต์อวดเพื่อนได้เลย</p></div>';
  const save = b => { if (b.disabled) return; const say = t => { const m = $('svm'); if (m) m.textContent = t; }; b.disabled = true; say('กำลังทำรูป'); window.TCT_SAVE(el.querySelector('.mc'), () => el.querySelector('[data-a=save]')).then(r => say(r ? 'เซฟแล้ว ดูในโฟลเดอร์ดาวน์โหลด' : 'เก็บไว้หรือโพสต์อวดเพื่อนได้เลย')).catch(() => say('ทำรูปไม่สำเร็จ ลองใหม่ หรือแคปหน้าจอแทนได้')).then(() => { b.disabled = false; }); };
  const go = h => { history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : '')); err = ''; draw(); scrollTo(0, 0); const t = el.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } };

  function land() {
    const b = M.buttons();
    return `<div class="hero"><div><h1>ศิษย์เก่า TCT มายืนยันตัวกัน</h1><p class="mu" style="margin-top:8px">เลือกรุ่นที่เคยเรียน แล้วรับบัตรศิษย์เก่าพร้อมรหัสประจำตัว</p>${b || '<p style="margin:22px 0 12px">เปิดหน้านี้ใน Safari หรือ Chrome เพื่อเข้าระบบ</p>'}<p class="mu">สมัครฟรี ไม่ต้องตั้งรหัสผ่าน</p></div>${card({ name: 'กัปตันภูผา ท้าพายุ', sub: 'รุ่นที่ 99', code: 'TCT-AHOO-9999', title: 'ศิษย์เก่า ปี', year: 3000, photo: 'alumni-hero.webp', demo: 1 })}</div>${promo()}`;
  }
  const fld = (k, l, x, no) => `<div class="f"><label for="i-${k}"><span>${l}</span>${no ? ' <span class="mu">ไม่บังคับ</span>' : ''}</label><input id="i-${k}" value="${esc(f[k])}" ${x}></div>`;
  // วันเกิด: เลือกสามช่องแทนปฏิทิน เพราะเลื่อนหาปีเกิดบนมือถือง่ายกว่า · ไม่บังคับ
  const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], Y1 = new Date().getFullYear() - 5;
  const bsel = (k, l, L) => `<select id="i-${k}" aria-label="${l}"><option value="">${l}</option>${L.map(x => `<option value="${x[0]}"${String(f[k]) === String(x[0]) ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>`;
  const birth = () => `<fieldset class="f bd"><legend><span>วันเดือนปีเกิด</span> <span class="mu">ไม่บังคับ</span></legend><div>${bsel('bd', 'วัน', Array.from({ length: 31 }, (_, i) => [i + 1, i + 1]))}${bsel('bm', 'เดือน', MON.map((m, i) => [i + 1, m]))}${bsel('by', 'ปี', Array.from({ length: Y1 - 1929 }, (_, i) => [Y1 - i, EN ? Y1 - i : `${Y1 - i + 543} (${Y1 - i})`]))}</div><small>ใช้ในโอกาสพิเศษ เช่น ส่งของขวัญวันเกิดให้คุณ</small></fieldset>`;
  const bday = s => { const [y, m, d] = s.split('-'); return `<span>${+d}</span> <span>${MON[m - 1]}</span> <span>${EN ? y : +y + 543}</span>`; };
  // คืน '' = ไม่ได้ใส่, null = ใส่ไม่ครบหรือไม่มีวันนี้จริง
  const bval = () => { const n = [f.by, f.bm, f.bd].map(Number); if (n.every(x => !x)) return ''; const t = new Date(Date.UTC(n[0], n[1] - 1, n[2])); return n.every(Boolean) && t.getUTCMonth() === n[1] - 1 ? t.toISOString().slice(0, 10) : null; };
  const op = (v, t, s) => `<label class="op"><input type="radio" name="how" value="${v}"${f.how === v ? ' checked' : ''}><span>${t}<small>${s}</small></span></label>`;
  function form() {
    const by = {}; for (let n = D.LAST; n; n--) { const y = R[n] ? R[n].y : 0; (by[y] = by[y] || []).push(n); }
    const pre = f.how === 'p' ? f.y ? `TCT ${f.y} P` : '' : f.how === 'r' && f.r.length ? 'TCT' + String(Math.min(...f.r)).padStart(2, '0') : '', L = f.r.slice().sort((a, b) => a - b), more = L.filter(n => R[n]).map(n => `<p class="mu"><span>รุ่นที่ ${n}</span> · <span>${D.day(R[n])}</span> · <span>${esc(R[n].lv)}</span></p>`).join('');
    const ph = `<label class="av"><input type="file" id="pic" accept="image/*">${pic(f.photo) ? `<img class="im" src="${pic(f.photo)}" alt="">` : '<span class="im"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.600-2.500h6.800L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.400"/></svg></span>'}<span><b>รูปโปรไฟล์บนบัตร</b><span class="mu">ใช้รูปที่เห็นหน้าชัด</span><br><span class="pk">${pic(f.photo) ? 'เปลี่ยนรูป' : 'เลือกรูป'}</span></span></label>`;
    if (done()) return `<h1>แก้ข้อมูลของคุณ</h1><p class="mu">ถ้ารุ่นหรือชื่อจริงไม่ถูก ทัก LINE @tctadventure ให้ทีมงานแก้</p><div class="stack" style="margin-top:24px"><section class="card">${ph}<div class="g">${fld('nick', 'ชื่อเล่นที่เพื่อนในรุ่นเรียก', 'maxlength="60"')}${fld('phone', 'เบอร์โทรศัพท์', 'type="tel" maxlength="30" autocomplete="tel"')}${fld('old', 'เบอร์ที่ใช้ตอนเรียน ถ้าเปลี่ยนเบอร์แล้ว', 'type="tel" maxlength="30"', 1)}${birth()}</div><p class="err" id="em" role="alert" style="margin-top:16px">${err}</p><div class="acts" style="margin-top:8px"><button type="button" class="btn pri" data-a="send"${busy ? ' disabled' : ''}>บันทึกข้อมูล</button><button type="button" class="btn" data-go="">กลับไปที่บัตร</button></div></section></div>`;
    return `<h1>ยืนยันการเป็นศิษย์เก่า</h1><p class="mu">ใช้เวลาประมาณ 1 นาที เรียนรุ่น 42 ขึ้นไปไม่ต้องกรอก รหัสจะขึ้นในหน้าสมาชิกเอง</p><p class="tease">ยืนยันแล้ว รับสิทธิพิเศษจากเมนพาร์ทเนอร์และร้านค้าพาร์ทเนอร์</p><div class="stack" style="margin-top:24px">
<section class="card"><h2 style="margin-bottom:16px">ข้อมูลของคุณ</h2>
${ph}
<div class="g">${fld('name', 'ชื่อ-นามสกุล', 'maxlength="120" autocomplete="name"')}${fld('phone', 'เบอร์โทรศัพท์', 'type="tel" maxlength="30" autocomplete="tel"')}${fld('nick', 'ชื่อเล่นที่เพื่อนในรุ่นเรียก', 'maxlength="60"')}${fld('old', 'เบอร์ที่ใช้ตอนเรียน ถ้าเปลี่ยนเบอร์แล้ว', 'type="tel" maxlength="30"', 1)}${fld('line', 'LINE ID', 'maxlength="60" autocapitalize="none" autocomplete="off"', 1)}${fld('email', 'อีเมล', 'type="email" maxlength="120" autocomplete="email"', 1)}${birth()}</div></section>
<section class="card"><h2>รุ่นที่เคยเรียน</h2><div class="ops" role="radiogroup" aria-label="รุ่นที่เคยเรียน">${op('r', 'จำรุ่นได้', 'กดได้หลายรุ่น')}${op('y', 'จำรุ่นไม่ได้', 'เลือกปี แล้วทีมงานหารุ่นให้')}${op('p', 'เรียนแบบส่วนตัว', 'เลือกปีที่เรียน')}</div>
${f.how === 'r' ? `<div>${Object.keys(by).sort((a, b) => b - a).map(y => `<div class="yg"><b>${+y || '–'}</b><div class="chs">${by[y].map(n => `<button type="button" class="ch" data-r="${n}" aria-pressed="${f.r.includes(n)}">${n}${R[n] ? `<small>${D.dm(R[n]).map(t => `<span>${t}</span>`).join('<br>')}</small>` : ''}</button>`).join('')}</div></div>`).join('')}</div>` : f.how ? `<div class="chs yrs">${D.YEARS.map(y => `<button type="button" class="ch" data-y="${y}" aria-pressed="${f.y === y}">${y}${EN ? '' : `<small>พ.ศ. ${y + 543}</small>`}</button>`).join('')}</div>` : ''}${pre ? `<div class="nx" aria-live="polite"><p><span>รหัสของคุณจะขึ้นต้นด้วย</span> <b class="num" style="font-size:20px;color:var(--ac)">${pre}</b></p>${f.how === 'r' ? more : ''}${f.how === 'r' && L.length > 1 ? '<p class="mu">รหัสใช้รุ่นแรกที่เคยเรียน</p>' : ''}</div>` : ''}
<p class="err" id="em" role="alert" style="margin-top:16px">${err}</p>${f.ask && !f.photo ? `<div class="nx" id="ask" role="alert"><p>ยังไม่ได้ใส่รูป ใส่ตอนนี้บัตรจะมีหน้าคุณด้วย</p><div class="acts"><button type="button" class="btn pri" data-a="pick">เลือกรูป</button><button type="button" class="btn" data-a="send"${busy ? ' disabled' : ''}>ส่งโดยไม่มีรูป</button></div></div>` : `<div class="acts" style="margin-top:8px"><button type="button" class="btn pri" data-a="send"${busy ? ' disabled' : ''}>ส่งข้อมูลและรับรหัส</button></div>`}<p class="mu sm" style="margin-top:12px">ทีมงาน TCT ใช้ข้อมูลนี้ตรวจว่าเคยเรียนจริง <a href="privacy.html">นโยบายความเป็นส่วนตัว</a></p></section></div>${promo()}`;
  }
  function mine() {
    const s = me.status, ok = s === 'ยืนยันแล้ว', no = s === 'ไม่ผ่าน';
    return `<div class="one"><h1>${ok ? 'ยืนยันแล้ว ยินดีต้อนรับกลับบ้าน' : no ? 'ยังยืนยันไม่ได้' : me.code ? 'นี่คือรหัสของคุณ' : 'ส่งข้อมูลแล้ว'}</h1><p class="mu" style="margin:6px 0 20px">${ok ? me.code ? 'ใช้รหัสหรือ QR นี้แสดงตัวกับทีมงาน TCT' : 'ใช้สิทธิ์ได้แล้ว ทีมงานกำลังใส่รุ่นให้ แล้วบัตรกับรหัสจะขึ้นที่หน้านี้' : no ? 'ทีมงานหาชื่อในรุ่นที่เลือกไม่เจอ แก้ข้อมูลแล้วส่งใหม่ หรือทัก LINE @tctadventure' : me.code ? 'จองรหัสนี้ไว้ให้แล้ว ใช้สิทธิ์ได้เมื่อทีมงานตรวจเสร็จ' : me.private ? 'ทีมงานจะตรวจและออกเลขให้ แล้วรหัสจะขึ้นที่หน้านี้' : 'ทีมงานจะหารุ่นของคุณให้ แล้วรหัสจะขึ้นที่หน้านี้'}</p>${me.code && !no ? alumCard(me) + (ok ? saveBtn : '') : ''}
<section class="card"><div class="row" style="border:0;padding-top:0"><span>สถานะ</span>${tag(s)}</div><div class="row"><span>เคยเรียน</span><span style="text-align:right"><span>${coh(me)}</span>${me.year ? ` · <span>${me.year}</span>` : ''}</span></div>${me.birth ? `<div class="row"><span>วันเกิด</span><span>${bday(me.birth)}</span></div>` : ok && 'birth' in me ? '<div class="row"><div><b>ยังไม่ได้ใส่วันเกิด</b><br><span class="mu">ใช้ในโอกาสพิเศษ เช่น ส่งของขวัญวันเกิดให้คุณ</span></div><button type="button" class="btn" data-go="edit" style="flex:none">เพิ่มวันเกิด</button></div>' : ''}<div class="row"><div><b>ส่วนลดจากพาร์ทเนอร์</b><br><span class="mu">${ok ? 'แสดงบัตรนี้กับร้านที่ร่วมรายการ' : 'เปิดดูได้เมื่อทีมงานยืนยันแล้ว'}</span></div></div>
<div class="acts">${ok ? '<button type="button" class="btn pri" data-go="perks">ดูส่วนลดทั้งหมด</button>' + (me.can ? `<button type="button" class="btn" data-go="edit">${pic(me.photo) ? 'แก้รูปและข้อมูล' : 'เพิ่มรูปและแก้ข้อมูล'}</button>` : '') : `<button type="button" class="btn${no ? ' pri' : ''}" data-go="edit">${no ? 'แก้ข้อมูลแล้วส่งใหม่' : 'แก้ข้อมูล'}</button>`}<a class="btn btn-line" href="member.html">ไปหน้าสมาชิก</a></div></section></div>`;
  }
  const brands = () => (stages && stages.length ? stages : window.TCT_STAGES_DEFAULT).filter(s => s && s.name && s.show !== false).map(s => window.TCT_fillPartner(Object.assign({}, s)));
  const brandName = s => EN && s.name === 'ประเสริฐกรุ๊ป' ? 'Prasert Group' : s.name, https = u => /^https:\/\//.test(u || '') ? u : '';
  // ร้านค้าพาร์ทเนอร์: ร้านที่เปิดอยู่ (ไม่รวมร้าน TCT เอง) กับแบรนด์ที่ฝากสินค้าไว้ สิทธิ์มาจากราคานักเรียน TCT หรือช่องสิทธิ์นักเรียนของสินค้า
  const perkOf = p => p.tct_off ? 'ลด ' + p.tct_off + '% นักเรียน TCT' : p.tct_price ? 'มีราคานักเรียน TCT' : (p.student || '').trim();
  function stores() {
    const own = shops.filter(s => s.open && s.id !== 'tct').map(s => ({ name: s.name, img: https(s.img), url: 'shop.html?shop=' + encodeURIComponent(String(s.prefix).toLowerCase()), L: prods.filter(p => p.shop_id === s.id && !p.brand) }));
    const by = {}; prods.filter(p => p.brand && p.brand !== 'พาร์ทเนอร์').forEach(p => { (by[p.brand] = by[p.brand] || { name: p.brand, img: https(p.img), url: 'shop.html?p=' + encodeURIComponent(p.id), L: [] }).L.push(p); });
    return own.concat(Object.values(by)).map(o => { const t = [...new Set(o.L.map(perkOf).filter(Boolean))]; return Object.assign(o, { perk: t.length > 1 ? 'มีสิทธิพิเศษหลายรายการ' : t[0] || '', some: t.length && o.L.some(p => !perkOf(p)) }); }).sort((a, b) => !!b.perk - !!a.perk);
  }
  const storeBox = tag => { const L = stores(); return L.length ? `<${tag}>ร้านค้าพาร์ทเนอร์</${tag}><div class="pp">${L.map(o => `<a class="pi" href="${esc(o.url)}"><span class="lo rd">${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy">` : `<b data-no-tr>${esc(o.name.slice(0, 1))}</b>`}</span><b data-no-tr>${esc(o.name)}</b>${o.perk ? `<span class="pk2">${esc(o.perk)}</span>` : ''}${o.some ? '<span class="mu sm">เฉพาะสินค้าที่ร่วมรายการ</span>' : ''}</a>`).join('')}</div>` : ''; };
  // ข้อความโปรยก่อนลงทะเบียน: ใครให้สิทธิ์อะไรบ้าง ใช้ข้อมูลจริงจากหลังบ้านเท่านั้น
  function promo() {
    return `<section class="promo"><h2><span>ยืนยันแล้ว</span> <span style="display:inline-block">รับสิทธิพิเศษจากพาร์ทเนอร์ TCT</span></h2><p class="mu">ใช้รหัสศิษย์เก่ารับสิทธิ์จากเมนพาร์ทเนอร์และร้านค้าพาร์ทเนอร์ได้ แต่ละร้านกำหนดสิทธิ์และเงื่อนไขเอง</p><h3>เมนพาร์ทเนอร์</h3><div class="pp">${brands().sort((a, b) => !!b.perk - !!a.perk).map(s => { const ok = window.TCT_logoOk(s.logo), bg = /^#[0-9a-f]{6}$/i.test(s.logo_bg || '') ? s.logo_bg : '#ffffff', d = EN && s.pdesc_en || s.pdesc; return `<div class="pi" data-no-tr><span class="lo" style="background:${ok ? bg : '#1B1A17'}">${ok ? `<img src="${esc(s.logo)}" alt="" loading="lazy">` : `<b>${esc(brandName(s))}</b>`}</span><b>${esc(brandName(s))}</b>${s.perk ? `<span class="pk2">${esc(EN && s.perk_en || s.perk)}</span>${d ? `<span class="mu sm">${esc(d)}</span>` : ''}` : ''}</div>`; }).join('')}</div>${storeBox('h3')}</section>`;
  }
  function perks() {
    const sp = me.perks || {}, L = brands().map(s => ({ s, x: String(sp[s.id || s.name] || '').trim() })).filter(o => o.x || o.s.perk).sort((a, b) => !!b.x - !!a.x);
    return `<h1>ส่วนลดจากพาร์ทเนอร์</h1><p class="mu"><span>${me.code ? 'แสดงรหัสหรือบัตรของคุณกับร้านก่อนใช้สิทธิ์' : 'บัตรและรหัสจะขึ้นเมื่อทีมงานใส่รุ่นให้แล้ว'}</span> <b class="num" style="color:var(--ac)">${esc(me.code || '')}</b></p><div class="pt">${L.map(o => { const s = o.s, bg = /^#[0-9a-f]{6}$/i.test(s.logo_bg || '') ? s.logo_bg : '#ffffff', nm = brandName(s);
      return `<article class="po" data-no-tr><div class="lo" style="background:${window.TCT_logoOk(s.logo) ? bg : '#1B1A17'}">${window.TCT_logoOk(s.logo) ? `<img src="${esc(s.logo)}" alt="">` : `<b>${esc(nm)}</b>`}</div><div><h2>${esc(nm)}</h2>${o.x ? `<span class="tag ok">${EN ? 'Alumni only' : 'พิเศษเฉพาะศิษย์เก่า'}</span><p class="of">${esc(o.x)}</p>` : `<p class="of">${esc(EN && s.perk_en || s.perk)}</p><p class="mu">${esc(EN && s.pdesc_en || s.pdesc)}</p>`}</div></article>`; }).join('')}</div><div class="promo">${storeBox('h2')}</div><div class="acts"><button type="button" class="btn" data-go="">กลับไปที่บัตร</button></div>`;
  }
  function student(a) {
    return `<div class="one"><h1>บัตรนักเรียน</h1><p class="mu" style="margin:6px 0 20px">ใช้รหัสหรือ QR นี้แสดงตัวกับทีมงาน TCT</p>${K.student(a)}${saveBtn}<div class="acts"><a class="btn btn-line" href="member.html">ไปหน้าสมาชิก</a></div></div>`;
  }
  function draw() {
    const h = location.hash.slice(1), m = /^card-(\d+)$/.exec(h), a = m && apps.find(x => String(x.id) === m[1] && x.code && x.status !== 'ยกเลิก');
    if (!S.user) { el.innerHTML = land(); return; }
    if (a) { el.innerHTML = student(a); return; }
    if (me && h === 'perks' && me.status === 'ยืนยันแล้ว') { el.innerHTML = perks(); return; }
    if (me && !(h === 'edit' && (!done() || me.can))) { el.innerHTML = mine(); return; }
    if (!f) { const p = S.profile, x = me || {}; f = { name: x.name || p.name || p.eng || '', phone: x.phone || p.phone || '', nick: x.nick || p.nick || '', old: x.old || '', line: p.line || '', email: p.email || (S.user.email || ''), photo: x.photo || '', bd: +(x.birth || '').slice(8) || '', bm: +(x.birth || '').slice(5, 7) || '', by: +(x.birth || '').slice(0, 4) || '', how: !me ? '' : me.private ? 'p' : me.cohorts.length ? 'r' : 'y', r: (x.cohorts || []).slice(), y: x.year || 0 }; }
    el.innerHTML = form();
  }
  function send() {
    const dig = v => v.replace(/\D/g, ''), bad = !f.name.trim() ? ['name', 'กรอกชื่อ-นามสกุล'] : dig(f.phone).length < 9 || dig(f.phone).length > 15 ? ['phone', 'กรอกเบอร์โทรให้ครบ'] : !f.nick.trim() ? ['nick', 'กรอกชื่อเล่น'] : f.old.trim() && (dig(f.old).length < 9 || dig(f.old).length > 15) ? ['old', 'กรอกเบอร์โทรให้ครบ'] : !done() && f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim()) ? ['email', 'กรอกอีเมลให้ถูกต้อง'] : bval() === null ? ['bd', 'เลือกวัน เดือน และปีเกิดให้ถูกต้อง หรือเว้นว่างทั้งสามช่อง'] : done() ? null : !f.how ? ['', 'เลือกว่าจำรุ่นได้ไหม'] : f.how === 'r' && !f.r.length ? ['', 'กดเลือกรุ่นอย่างน้อย 1 รุ่น'] : f.how !== 'r' && !f.y ? ['', 'เลือกปีที่เรียน'] : null;
    if (bad) { $('em').textContent = bad[1]; if (bad[0]) $('i-' + bad[0]).focus(); return; }
    if (!f.photo && !f.ask && !done()) { f.ask = 1; err = ''; draw(); $('ask').scrollIntoView({ block: 'center' }); return; }
    if (busy) return; const was = done(); busy = true; err = ''; draw();
    (done() ? M.rpc('update_my_alumni', { phone: f.phone, nick: f.nick.trim(), old_phone: f.old.trim() || null, photo: f.photo || null, birth: bval() }) : M.rpc('submit_alumni', { name: f.name.trim(), phone: f.phone, nick: f.nick.trim(), old_phone: f.old.trim() || null, photo: f.photo || null, cohorts: f.how === 'r' ? f.r : [], year: f.how === 'r' ? null : f.y, private: f.how === 'p', birth: bval() })).then(x => {
      me = x; busy = false; const p = S.profile, n = {}; if (!p.name && !p.eng) n.name = f.name.trim(); if (!p.phone) n.phone = f.phone.trim(); if (!p.nick) n.nick = f.nick.trim(); if (!was) ['line', 'email'].forEach(k => { const v = f[k].trim(); if (v && v !== p[k]) n[k] = v; });
      if (Object.keys(n).length) M.save(n).catch(() => {}); f = null; go('');
    }).catch(e => { busy = false; const t = String(e && e.message); err = /too_many/.test(t) ? 'วันนี้ส่งหลายครั้งแล้ว ลองใหม่พรุ่งนี้ หรือทัก LINE @tctadventure' : /already confirmed/.test(t) ? 'บัญชีนี้ยืนยันแล้ว รีเฟรชหน้านี้เพื่อดูบัตร' : 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง'; draw(); });
  }
  el.addEventListener('input', e => { const m = /^i-(\w+)$/.exec(e.target.id); if (m) f[m[1]] = e.target.value; });
  el.addEventListener('change', e => {
    const t = e.target; if (t.name === 'how') { f.how = t.value; err = ''; draw(); el.querySelector(`[name=how][value=${f.how}]`).focus(); return; }
    if (t.id !== 'pic' || !t.files[0]) return;
    const u = URL.createObjectURL(t.files[0]), im = new Image();
    im.onload = () => { const c = document.createElement('canvas'), s = Math.min(im.width, im.height); c.width = c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 400); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 4, s, s, 0, 0, 400, 400); let q = .85; do f.photo = c.toDataURL('image/jpeg', q); while (f.photo.length > 79000 && (q -= .1) > .1); URL.revokeObjectURL(u); err = ''; draw(); };
    im.onerror = () => { URL.revokeObjectURL(u); err = 'เปิดรูปนี้ไม่ได้ ใช้ไฟล์ JPG หรือ PNG'; draw(); }; im.src = u;
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.a === 'send') return send(); if (d.a === 'save') return save(b); if (d.a === 'pick') return $('pic').click(); if ('go' in d) { if (d.go === 'edit') f = null; return go(d.go); }
    const k = d.r ? 'r' : d.y ? 'y' : ''; if (!k) return;
    if (k === 'r') { const n = +d.r; f.r = f.r.includes(n) ? f.r.filter(x => x !== n) : f.r.concat(n); } else f.y = +d.y;
    err = ''; draw(); el.querySelector(`[data-${k}="${d[k]}"]`).focus({ preventScroll: true });
  });
  addEventListener('hashchange', draw);
  let ord = [];
  const base = (C.SUPABASE_URL || '').replace(/\/$/, ''), get = q => fetch(base + '/rest/v1/' + q, { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY } }).then(r => r.ok ? r.json() : []);
  const sell = Promise.all([get('shops?select=id,prefix,name,img,open&order=sort,id'), get('products?select=id,shop_id,brand,student,img,tct_off,tct_price&show=eq.true&order=sort,id')]).then(r => { shops = r[0]; prods = r[1]; }).catch(() => {});
  const set = get('site_settings?select=key,value&key=in.(alumni.rounds,trophy.stages,shops.order)').then(L => L.forEach(x => { if (x.key === 'alumni.rounds') R = D.read(x.value); else try { const v = JSON.parse(x.value); if (x.key === 'shops.order') ord = Array.isArray(v) ? v : []; else stages = v; } catch (e) {} })).catch(() => {});
  Promise.all([M.ready, set, sell]).then(r => { const at = s => { const i = ord.indexOf(s.id); return i < 0 ? 1e6 : i; }; shops.sort((a, b) => at(a) - at(b)); return r; }).then(r => r[0] ? Promise.all([M.rpc('my_alumni').then(x => { me = x; }), M.rpc('my_history').then(x => { apps = (x || {}).apps || []; }).catch(() => {})]) : 0).then(draw)
    .catch(() => { el.innerHTML = '<div class="one"><p class="msg" role="alert">โหลดหน้านี้ไม่สำเร็จ ลองรีเฟรชอีกครั้ง</p></div>'; });
})();
