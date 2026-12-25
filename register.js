/* หน้ารับสมัคร: คำนวณยอดรวม แนบสลิป และส่งเข้า Supabase */
(function () {
  const $ = i => document.getElementById(i), C = window.TCT_CONFIG || {}, R = window.TCT_RENTAL, T = window.TCT_COURSES, G = window.TCT_GUARD;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const base = (C.SUPABASE_URL || '').replace(/\/$/, ''), H = { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY };
  const TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const baht = n => '฿' + Number(n).toLocaleString('en-US');
  const sumText = o => o.ask && !o.total ? 'สอบถามราคา' : baht(o.total); // ยังไม่มีราคาเลย ไม่ขึ้น ฿0
  const show = n => n == null ? 'สอบถามราคา' : n === 0 ? 'ฟรี' : baht(n);
  const sp = t => '<span>' + esc(t) + '</span>';
  const pad = n => String(n).padStart(2, '0');
  const day = add => { const d = new Date(); d.setDate(d.getDate() + add); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const SHIRT = [['XS', 36], ['S', 38], ['M', 40], ['L', 42], ['XL', 44], ['2XL', 46], ['3XL', 48], ['4XL', 50], ['5XL', 52], ['6XL', 54]];

  const COURSES = [{ n: 'คลาสกลุ่ม Lv.1+', g: 'Lv.1+' }, { n: 'คลาสกลุ่ม Lv.2+', g: 'Lv.2+' }]
    .concat(R.COURSES.map(c => ({ n: c[1], key: c[0], p: [c[2], c[3]], need: T.DEF[c[0]].need, cond: T.cond(T.DEF[c[0]]) })), [{ n: 'TCT Clinic' }, { n: 'ยังไม่แน่ใจ ขอคำแนะนำ' }]);
  let CFG = R.parse(null), PAY = R.parsePay(null), ROUNDS = null, USED = {}; // null = กำลังโหลด, USED = รถที่ถูกเช่าแล้ว แยกตามรอบ
  let S = { bike: 'own', gear: {}, x: 0, xs: [] }, slip = null, slipUrl = '', sentSlip = '', pic = null, picUrl = '', sentPic = '', wantRound = '', busy = false;

  const course = () => COURSES.find(c => c.n === $('f-course').value) || COURSES[0];
  const roundsOf = g => (ROUNDS || []).filter(r => r.level === g);
  const round = () => course().g ? roundsOf(course().g).find(r => String(r.id) === $('f-round').value) : null;
  // จำนวนรถที่เหลือในรอบที่เลือก (null = ไม่จำกัด) นับเฉพาะคลาสกลุ่ม
  const left = b => { const r = round(); return !r || b.q == null || b.q === '' ? null : Math.max(0, b.q - ((USED[r.id] || {})[b.id] || 0)); };
  const setUsed = l => { USED = {}; l.forEach(x => { (USED[x.round_id] = USED[x.round_id] || {})[x.bike] = x.taken; }); };
  const sizes = g => String(g.s || '').split(',').map(x => x.trim()).filter(Boolean);
  const v = i => $(i).value.trim();
  const wantPic = c => !!(c.g || c.p || c.n === 'TCT Clinic'); // ช่องรูปถ่าย (ไม่บังคับ) ไม่แสดงกับคนที่มาขอคำแนะนำ
  const free = c => !!(c.g || c.p); // คลาสกลุ่มและคอร์สส่วนตัวแถมเสื้อ 1 ตัว
  const shirtOpts = s => '<option value="">เลือกขนาด</option>' + SHIRT.map(x => `<option value="${x[0]}"${x[0] === s ? ' selected' : ''}>${x[0]} (รอบอก ${x[1]} นิ้ว)</option>`).join('');
  const extraSizes = () => SHIRT.map(x => [x[0], S.xs.slice(0, S.x).filter(s => s === x[0]).length]).filter(x => x[1]).map(x => x[0] + ' ×' + x[1]).join(', ');

  function days(r) {
    const a = r.start_date.split('-').map(Number), b = (r.end_date || r.start_date).split('-').map(Number);
    const m = x => TM[x[1] - 1];
    if (r.start_date === (r.end_date || r.start_date)) return a[2] + ' ' + m(a) + ' ' + a[0];
    return a[1] === b[1] ? a[2] + '–' + b[2] + ' ' + m(b) + ' ' + b[0] : a[2] + ' ' + m(a) + ' – ' + b[2] + ' ' + m(b) + ' ' + b[0];
  }
  const roundText = r => (r.cohort ? 'รุ่นที่ ' + r.cohort + ' · ' : '') + days(r);

  // ---------- ยอดรวม ----------
  // แต่ละบรรทัด: a = คำนำหน้า, n = ชื่อ, s = รายละเอียด, p = ราคา (null = ยังไม่มีราคา), t = ข้อความแทนราคา
  function calc() {
    const c = course(), r = round(), b = CFG.bikes.find(x => x.id === S.bike && x.on), tct = !!c.p && S.bike === 'tct', L = [];
    L.push({ n: c.n, s: r ? roundText(r) : tct ? 'ราคารวมเช่ารถ TCT' : '', p: c.g ? (r ? r.price : null) : c.p ? c.p[tct ? 1 : 0] : null });
    if (!S.bike) L.push({ n: 'รถที่ใช้เรียน', p: 0, t: 'ยังไม่ได้เลือก' });
    else if (tct) L.push({ n: 'เช่ารถ TCT', s: 'ครูเลือกรุ่นที่เหมาะให้ในวันเรียน', p: 0, t: 'รวมแล้ว' });
    else if (!b) L.push({ n: 'ใช้รถตัวเอง', p: 0, t: '—' });
    else L.push({ a: 'เช่ารถ', n: b.n, s: c.g ? 'ราคาคลาสกลุ่ม 2 วัน' : '', p: c.g ? b.p : null });
    CFG.gear.filter(g => g.on && S.gear[g.id]).forEach(g => L.push({ a: 'เช่า', n: g.n, z: S.gear[g.id].s, p: g.p }));
    if (c.p) L.push({ n: 'อุปกรณ์สื่อสารบลูทูธในหมวก', p: 0, t: 'รวมแล้ว' });
    if (free(c)) L.push({ n: 'เสื้อ TCT Jersey 1 ตัว', z: $('f-shirt').value, p: 0 });
    if (S.x) L.push({ a: 'เสื้อซื้อเพิ่ม ×', n: String(S.x), z: extraSizes(), p: CFG.jp == null ? null : CFG.jp * S.x });
    return { L, total: L.reduce((a, x) => a + (x.p || 0), 0), ask: L.some(x => x.p == null) };
  }
  function linesHtml(o) {
    return o.L.map(x => `<div class="li"><span>${x.a ? sp(x.a) + ' ' : ''}${sp(x.n)}${x.s ? `<small>${esc(x.s)}</small>` : ''}${x.z ? `<small>${sp('ขนาด')} ${sp(x.z)}</small>` : ''}</span><span class="num">${esc(x.t || show(x.p))}</span></div>`).join('') +
      `<div class="tot"><span>${o.ask ? 'รวมเฉพาะรายการที่มีราคา' : 'ยอดรวมทั้งหมด'}</span><b class="num">${sp(sumText(o))}</b>${o.ask ? '<span class="mu">ทีมงานจะแจ้งราคาส่วนที่เหลือก่อนชำระเงิน</span>' : ''}</div>`;
  }

  // ---------- วาดหน้า ----------
  function drawRounds() {
    const c = course(), keep = $('f-round').value || wantRound;
    $('wRound').hidden = !c.g; $('wDate').hidden = !!c.g;
    if (!c.g) return;
    const l = roundsOf(c.g);
    $('f-round').innerHTML = l.length ? l.map(r => `<option value="${esc(r.id)}">${esc(roundText(r))}${r.status === 'ใกล้เต็ม' ? ' · ใกล้เต็ม' : ''}</option>`).join('')
      : `<option value="">${ROUNDS ? 'ยังไม่มีรอบที่เปิดรับ' : 'กำลังโหลดรอบเรียน…'}</option>`;
    if (l.some(r => String(r.id) === String(keep))) $('f-round').value = keep;
  }
  function drawPicks() {
    const c = course();
    // คอร์สส่วนตัวเลือกแค่ รถตัวเอง / รถ TCT ส่วนรุ่นรถครูเป็นคนเลือกให้ในวันเรียน
    if (c.p && S.bike && S.bike !== 'own') S.bike = 'tct';
    else if (!c.p && S.bike === 'tct') { S.bike = ''; $('f-damage').checked = false; }
    if (S.bike && S.bike !== 'own' && S.bike !== 'tct' && !CFG.bikes.some(b => b.id === S.bike && b.on)) S.bike = 'own';
    const pick = CFG.bikes.find(b => b.id === S.bike);
    if (pick && left(pick) === 0) { S.bike = ''; $('f-damage').checked = false; $('bikeMsg').innerHTML = sp(pick.n) + ' ' + sp('เต็มแล้วในรอบนี้ เลือกรถใหม่ก่อนส่งใบสมัคร'); }
    else if (S.bike) $('bikeMsg').textContent = '';
    $('bikeHint').textContent = c.p ? 'ใช้รถของคุณเอง หรือเลือกราคาที่รวมค่าเช่ารถของ TCT ไว้แล้ว'
      : c.g ? 'ราคาเช่ารถด้านล่างเป็นราคาเหมา 2 วัน สำหรับคลาสเรียนกลุ่มเท่านั้น ไม่ใช่ราคาสำหรับคอร์สเรียนส่วนตัว'
        : 'ใช้รถของคุณเอง หรือเลือกรุ่นที่อยากเช่า ทีมงานจะแจ้งค่าเช่าให้ทราบ';
    const own = `<label class="opt"><input type="radio" name="bike" value="own"${S.bike === 'own' ? ' checked' : ''}><b>ใช้รถตัวเอง</b>${c.p ? `<span class="num">${esc(show(c.p[0]))}</span>` : ''}</label>`, fleet = CFG.bikes.filter(b => b.on && b.pv);
    $('fleet').hidden = !c.p; $('btNote').hidden = !c.p;
    $('fleetL').innerHTML = fleet.map(b => `<li>${sp(b.n)}</li>`).join('');
    $('bikes').innerHTML = own + (c.p ? `<label class="opt"><input type="radio" name="bike" value="tct"${S.bike === 'tct' ? ' checked' : ''}><b>${sp('ราคารวมเช่ารถ TCT')}<small>${sp('ครูเลือกรุ่นที่เหมาะให้ในวันเรียน')}</small></b><span class="num">${esc(show(c.p[1]))}</span></label>` :
      CFG.bikes.filter(b => b.on).map(b => { const n = left(b); return `<label class="opt${n === 0 ? ' full' : ''}"><input type="radio" name="bike" value="${esc(b.id)}"${S.bike === b.id ? ' checked' : ''}${n === 0 ? ' disabled' : ''}><b>${sp('เช่า')} ${sp(b.n)}${n ? `<small>${sp('เหลือ ' + n + ' คัน')}</small>` : ''}</b><span class="num">${n === 0 ? 'เต็มแล้ว' : !c.g ? 'สอบถามราคา' : esc(show(b.p)) + (b.p ? ' <small>/ 2 วัน</small>' : '')}</span></label>`; }).join(''));
    const G = CFG.gear.filter(g => g.on); $('gearSec').hidden = !G.length;
    $('gear').innerHTML = G.map(g => {
      const on = S.gear[g.id], z = sizes(g);
      return `<div class="gear f"><label class="opt"><input type="checkbox" data-g="${esc(g.id)}"${on ? ' checked' : ''}><b>${sp('เช่า')} ${sp(g.n)}</b><span class="num">${esc(show(g.p))}</span></label>` +
        (on && z.length ? `<div class="size"><label for="z-${esc(g.id)}">ขนาด</label><select id="z-${esc(g.id)}" data-z="${esc(g.id)}"><option value="">เลือกขนาด</option>${z.map(s => `<option value="${esc(s)}"${s === on.s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>` : '') + '</div>';
    }).join('');
  }
  // เสื้อที่ซื้อเพิ่ม: เลือกขนาดแยกทีละตัว
  function drawExtra() {
    if ($('wXs').children.length === S.x) return;
    $('wXs').innerHTML = Array.from({ length: S.x }, (_, i) => `<div class="f"><label for="x-${i}">${sp('ตัวที่ ' + (i + 1))} <i class="req">*</i></label><select id="x-${i}" data-x="${i}">${shirtOpts(S.xs[i])}</select></div>`).join('');
  }
  function payNow() { return !!round() && !!S.bike && !calc().ask; }
  function drawSum() {
    const o = calc(), c = course(), r = round(), now = payNow();
    $('lines').innerHTML = linesHtml(o); $('barT').textContent = sumText(o) + (o.ask && o.total ? ' +' : '');
    $('rentNote').hidden = !S.bike || S.bike === 'own'; $('noteTx').textContent = CFG.note;
    $('info').innerHTML = r ? (r.start_time ? sp('วันแรกลงทะเบียน ' + String(r.start_time).slice(0, 5) + ' น.') + (r.location ? ' · ' : '') : '') + (r.location ? sp(r.location) : '') + (r.detail ? ' · ' + sp(r.detail) : '')
      : sp(c.g ? (ROUNDS ? 'ยังไม่มีรอบคลาสกลุ่มที่เปิดรับ ทัก LINE เพื่อจองรอบถัดไปได้เลย' : '') : c.p ? 'คอร์สส่วนตัว ทีมงานจะยืนยันวันเรียนกับคุณอีกครั้ง' : 'ทีมงานจะติดต่อกลับเพื่อแจ้งรายละเอียดและราคา');
    $('needBox').hidden = !c.p; $('needTx').textContent = c.cond || ''; $('needW').hidden = !c.need; $('needOk').textContent = c.need ? 'ยืนยันว่าผ่าน ' + c.need + ' แล้ว ทีมงานจะตรวจสอบก่อนยืนยันวันเรียน' : '';
    $('wShirt').hidden = !free(c); $('wPic').hidden = !wantPic(c); drawHealth();
    $('jHint').innerHTML = sp('ซื้อเพิ่มได้ ตัวละ') + ' ' + sp(show(CFG.jp));
    const im = /^https:\/\//.test(CFG.img || '') ? CFG.img : R.JERSEY;
    if ($('jImg').getAttribute('src') !== im) $('jImg').src = im;
    $('xq').textContent = S.x; drawExtra();
    $('pay').hidden = !now;
    $('payHint').innerHTML = now ? sp('โอนยอด') + ' <b class="num">' + baht(o.total) + '</b> ' + sp('แล้วแนบสลิป ที่นั่งจะยืนยันเมื่อชำระเงินแล้วเท่านั้น') : sp('ยังไม่ต้องโอนตอนนี้ ทีมงานจะยืนยันวันเรียนและยอดชำระก่อน');
    $('bkName').textContent = PAY.bank; $('bkNo').textContent = PAY.no; $('bkOwner').textContent = PAY.owner;
  }
  // โรคประจำตัว: ถามทุกครั้งที่สมัคร ไม่จำไว้ในข้อมูลสมาชิก และไม่ใส่ในอีเมลหรือ LINE
  const askHealth = () => wantPic(course());
  function drawHealth() {
    $('wHealth').hidden = !askHealth(); $('wHealth2').hidden = !askHealth() || S.health !== 'มี';
    document.querySelectorAll('[name=health]').forEach(e => { e.checked = e.value === S.health; });
  }
  const health = () => !askHealth() ? {} : S.health === 'มี' ? { health: 'มี', health_note: v('f-health'), health_ok: true } : { health: 'ไม่มี' };
  function draw() { drawRounds(); drawPicks(); drawSum(); }

  // ---------- เก็บแบบร่างไว้ในแท็บนี้ เผื่อสลับไปแอปธนาคารแล้วหน้าโหลดใหม่ ----------
  const KEY = 'tct-register', FIELDS = () => [...document.querySelectorAll('#form [id^="f-"]')].filter(e => e.type !== 'file');
  function keepDraft() { try { sessionStorage.setItem(KEY, JSON.stringify({ S, f: FIELDS().map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value]) })); } catch (e) {} }
  function loadDraft() {
    try {
      const d = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (!d) return;
      if (d.S && d.S.gear) S = Object.assign({}, d.S, { xs: d.S.xs || [] });
      d.f.forEach(([i, x]) => { const e = $(i); if (!e) return; if (i === 'f-round') wantRound = x; else if (e.type === 'checkbox') e.checked = x; else e.value = x; });
    } catch (e) {}
  }

  // ---------- ตรวจข้อมูล ----------
  function fail(el, t) { const f = el.closest('.f'); if (!f || f.classList.contains('bad')) return; f.classList.add('bad'); const e = document.createElement('span'); e.className = 'err'; e.textContent = t; f.append(e); }
  // ---------- สมาชิก: เติมข้อมูลเดิม แก้เฉพาะส่วนที่เปลี่ยน ----------
  const M = window.TCT_MEMBER, PF = { title: 'f-title', nick: 'f-nick', name: 'f-name', eng: 'f-eng', age: 'f-age', phone: 'f-phone', line: 'f-line', email: 'f-email', addr: 'f-addr', own: 'f-own' };
  const PL = { nick: 'ชื่อเล่น', age: 'อายุ', name: 'ชื่อ-นามสกุล (ภาษาไทย)', eng: 'ชื่อ-นามสกุล ภาษาอังกฤษ', phone: 'เบอร์โทรศัพท์', line: 'LINE ID', email: 'อีเมล', addr: 'ที่อยู่', own: 'รถมอเตอร์ไซค์ที่ใช้อยู่' };
  let ME = null, editMe = false;
  const mine = () => !!ME && S.who !== 'other';
  function fillMe(force) {
    const p = Object.assign({}, ME.profile, { age: M.ageNow(ME.profile) }); p.email = p.email || ME.user.email || '';
    Object.keys(PF).forEach(k => { if (force || !v(PF[k])) $(PF[k]).value = p[k] || ''; });
    if (p.shirt && (force || !$('f-shirt').value)) $('f-shirt').value = p.shirt;
  }
  function drawMe() {
    const has = !!(ME && (ME.profile.nick || ME.profile.eng)), card = mine() && has && !editMe;
    $('mWho').hidden = !ME; $('mCard').hidden = !card;
    Object.keys(PF).forEach(k => { $(PF[k]).closest('.f').hidden = card; });
    if (card) $('mCard').innerHTML = '<div class="mtop"><h3>ใช้ข้อมูลเดิม</h3><button type="button" class="btn" id="mEdit">แก้ไข</button></div><dl>' + Object.keys(PL).map(k => `<dt>${PL[k]}</dt><dd data-no-tr>${esc(v(PF[k])) || '–'}</dd>`).join('') + '</dl>';
  }
  function startMe(me) {
    if (!me) { $('mBox').innerHTML = M.box('เคยสมัครกับ TCT แล้วใช่ไหม', 'เข้าระบบแล้วข้อมูลเดิมจะขึ้นมาให้เอง ถ้าเพิ่งมาครั้งแรก กรอกด้านล่างได้เลย'); return; }
    ME = me; if (S.who === 'other') document.querySelector('[name=who][value=other]').checked = true; else fillMe();
    const p = ME.profile, has = p.nick || p.eng; $('mBox').innerHTML = M.hi(has ? 'ข้อมูลผู้เรียนขึ้นมาให้แล้ว แก้เฉพาะส่วนที่เปลี่ยน' : 'กรอกครั้งนี้ครั้งเดียว ระบบจะจำไว้ให้ใช้ครั้งหน้า'); drawMe(); drawSum();
  }
  // จำข้อมูลที่ใช้สมัครครั้งนี้ (เฉพาะสมัครให้ตัวเอง) ถ้าบันทึกไม่ได้ ใบสมัครก็ส่งไปแล้ว
  function remember() {
    const p = {}; Object.keys(PF).forEach(k => { p[k] = v(PF[k]); }); p.eng = p.eng.toUpperCase(); if (v('f-shirt')) p.shirt = v('f-shirt');
    return M.save(p).catch(() => {});
  }
  function check() {
    document.querySelectorAll('#form .f > .err').forEach(e => e.remove()); document.querySelectorAll('#form .bad').forEach(e => e.classList.remove('bad')); $('fmsg').textContent = '';
    const c = course(), need = (i, t) => { if (!v(i)) fail($(i), t); };
    if (c.g) { if (!round()) fail($('f-round'), 'ยังไม่มีรอบที่เปิดรับ'); }
    else if (!v('f-date') || v('f-date') < day(1)) fail($('f-date'), 'เลือกวันเรียนตั้งแต่พรุ่งนี้เป็นต้นไป');
    if (c.need && !$('f-need').checked) fail($('f-need'), 'ติ๊กยืนยันว่าผ่าน ' + c.need + ' แล้วก่อนส่งใบสมัคร');
    if (!S.bike) fail($('bikes'), 'เลือกรถที่ใช้เรียน');
    else if (S.bike !== 'own' && !$('f-damage').checked) fail($('f-damage'), 'ต้องรับทราบเงื่อนไขก่อนเช่ารถ');
    document.querySelectorAll('[data-z]').forEach(z => { if (!z.value) fail(z, 'เลือกขนาด'); });
    need('f-nick', 'กรอกชื่อเล่น'); need('f-eng', 'กรอกชื่อภาษาอังกฤษ');
    if (!/^[1-9]\d$/.test(v('f-age'))) fail($('f-age'), 'กรอกอายุเป็นตัวเลข');
    if (v('f-phone').replace(/\D/g, '').length < 9) fail($('f-phone'), 'กรอกเบอร์โทรให้ครบ');
    need('f-line', 'กรอก LINE ID');
    if (!/^\S+@\S+\.\S+$/.test(v('f-email'))) fail($('f-email'), 'กรอกอีเมลให้ถูกต้อง');
    need('f-addr', 'กรอกที่อยู่'); need('f-own', 'กรอกรุ่นรถที่ใช้อยู่ หรือพิมพ์ว่า ไม่มี');
    if (free(c)) need('f-shirt', 'เลือกขนาดเสื้อ');
    if (askHealth()) {
      if (!S.health) fail($('wHealth'), 'เลือกว่ามีหรือไม่มีโรคประจำตัว');
      else if (S.health === 'มี') { need('f-health', 'กรอกโรคประจำตัว'); if (!$('f-hok').checked) fail($('f-hok'), 'ติ๊กยินยอมก่อนส่งใบสมัคร'); }
    }
    document.querySelectorAll('[data-x]').forEach(z => { if (!z.value) fail(z, 'เลือกขนาดเสื้อ'); });
    if (payNow() && !slip) fail($('f-slip'), 'แนบสลิปโอนเงิน');
    const n = document.querySelectorAll('#form .bad'); if (!n.length) return true;
    if (ME && [...n].some(x => x.hidden)) { editMe = true; drawMe(); } // ข้อมูลเดิมไม่ครบ เปิดช่องให้กรอก
    $('fmsg').innerHTML = sp('ยังกรอกไม่ครบ') + ' ' + n.length + ' ' + sp('จุด');
    n[0].scrollIntoView({ block: 'center' }); (n[0].querySelector('input,select,textarea') || n[0]).focus({ preventScroll: true });
    return false;
  }

  // ---------- สลิป ----------
  function setSlip(f) {
    slip = f || null; sentSlip = ''; if (slipUrl) URL.revokeObjectURL(slipUrl); slipUrl = '';
    const im = f && /^image\//.test(f.type); $('slipImg').hidden = !im; if (im) $('slipImg').src = slipUrl = URL.createObjectURL(f);
    $('slipTx').textContent = f ? f.name : 'กดเพื่อเลือกรูปสลิป';
  }
  // ---------- รูปถ่ายนักเรียน (รูปโปรไฟล์และบัตรนักเรียน) เก็บใน bucket ส่วนตัว "photos" ----------
  let picSeq = 0, picWait = Promise.resolve();
  function setPic(f) {
    const n = ++picSeq; pic = null; sentPic = ''; if (picUrl) URL.revokeObjectURL(picUrl); picUrl = ''; $('picImg').hidden = true; $('picTx').textContent = 'กำลังเปิดรูป…';
    const bad = t => { if (n !== picSeq) return; $('picTx').textContent = 'กดเพื่อเลือกรูปถ่าย'; $('f-pic').value = ''; fail($('f-pic'), t); };
    if (f.type === 'application/pdf') return bad('ใช้ไฟล์รูป JPG หรือ PNG');
    picWait = shrink(f, 1200).then(o => {
      if (n !== picSeq) return; if (o[3] < 300) return bad('รูปเล็กเกินไป เลือกรูปที่ชัดกว่านี้');
      pic = o; picUrl = URL.createObjectURL(o[0]); $('picImg').src = picUrl; $('picImg').hidden = false; $('picTx').textContent = 'กดเพื่อเปลี่ยนรูป';
    }, () => bad('เปิดรูปนี้ไม่ได้ ใช้ไฟล์ JPG หรือ PNG'));
  }
  function shrink(f, max) {
    if (f.type === 'application/pdf') return f.size <= 5242880 ? Promise.resolve([f, 'pdf', 'application/pdf']) : Promise.reject(new Error('slip'));
    return new Promise((ok, bad) => {
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        const k = Math.min(1, (max || 1800) / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(b => b ? ok([b, 'jpg', 'image/jpeg', Math.min(im.naturalWidth, im.naturalHeight)]) : bad(new Error('slip')), 'image/jpeg', .85);
      };
      im.onerror = () => { URL.revokeObjectURL(u); bad(new Error('slip')); }; im.src = u;
    });
  }
  let TK = []; // บัตรคิวของการส่งครั้งนี้: ใบสมัคร, สลิป, รูป (guard.js)
  function upload() {
    if (!payNow() || !slip) return Promise.resolve(null);
    if (sentSlip) return Promise.resolve(sentSlip);
    return shrink(slip).then(o => put('slips', o, TK[1])).then(p => sentSlip = p);
  }
  function put(bucket, [b, ext, type], id) {
    const path = day(0).replace(/-/g, '') + '-' + (id || M.uuid()) + '.' + ext;
    return fetch(base + '/storage/v1/object/' + bucket + '/' + path, { method: 'POST', headers: Object.assign({ 'Content-Type': type }, H), body: b })
      .then(r => { if (!r.ok) throw new Error('upload'); return path; });
  }
  function uploadPic() {
    // รูปถ่ายไม่บังคับ: ถ้าอัปโหลดไม่ผ่านให้ส่งใบสมัครต่อ แล้วแจ้งในหน้าสุดท้าย
    return picWait.then(() => !pic || !wantPic(course()) ? null : sentPic || put('photos', pic, TK[2]).then(p => sentPic = p)).catch(() => null);
  }

  function submit(e) {
    e.preventDefault(); if (busy || !check()) return;
    const c = course(), r = round(), o = calc(), b = CFG.bikes.find(x => x.id === S.bike), rent = S.bike !== 'own', btn = $('send');
    const data = {
      full_name: v('f-name') || v('f-eng').toUpperCase(), phone: v('f-phone'), line_id: v('f-line'), course: c.n,
      bike_option: rent ? 'เช่ารถ TCT' : 'ใช้รถตัวเอง', bike_model: rent ? (b ? b.n : null) : v('f-own').slice(0, 120),
      preferred_date: r ? r.start_date : v('f-date'), round_id: r ? r.id : null, total: o.total,
      details: Object.assign({
        title: v('f-title'), eng: v('f-eng').toUpperCase(), nick: v('f-nick'), age: +v('f-age'), email: v('f-email'), addr: v('f-addr'), own: v('f-own'),
        shirt: free(c) ? v('f-shirt') : '', extra: S.x, extra_sizes: extraSizes(), photo: $('f-photo').checked, damage: rent, passed: c.need || '',
        ask: o.ask, lines: o.L.map(x => ({ n: (x.a || '') + (x.a && x.a !== 'เช่า' ? ' ' : '') + x.n, s: [x.s, x.z ? 'ขนาด ' + x.z : ''].filter(Boolean).join(' · '), p: x.p, t: x.t || '' }))
      }, health())
    };
    busy = true; btn.disabled = true; btn.textContent = 'กำลังส่ง...';
    // เช็กจำนวนรถล่าสุดก่อนส่ง ส่วนฐานข้อมูลกันซ้ำอีกชั้นถ้าส่งพร้อมกัน
    (b && r ? loadUsed() : Promise.resolve()).then(() => { if (b && r && left(b) === 0) throw new Error('bike_full'); return G.open(3, M.uuid); }).then(t => { TK = t; return Promise.all([upload(), uploadPic()]); }).then(([path, photo]) => {
      data.slip_path = path; data.photo_path = photo;
      return ME ? M.auth() : null;
    }).then(mh => {
      if (mh) { data.member_id = ME.user.id; delete data.claim_token; } else data.claim_token = TK[0];
      return fetch(base + '/rest/v1/applications', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, mh || H), body: JSON.stringify(data) });
    }).then(res => { if (!res.ok) return res.text().then(t => { throw new Error((/bike_full|busy/.exec(t) || ['save'])[0]); }); try { sessionStorage.removeItem(KEY); } catch (x) {} if (data.claim_token) M.pending({ token: data.claim_token }); else if (mine()) remember(); done(data, o); })
      .catch(err => {
        if (err.message === 'bike_full') {
          (USED[r.id] = USED[r.id] || {})[b.id] = Math.max(b.q || 0, (USED[r.id] || {})[b.id] || 0); if (b.q == null) b.q = USED[r.id][b.id];
          draw(); $('bikes').scrollIntoView({ block: 'center' });
          $('fmsg').textContent = 'รถที่เลือกเพิ่งเต็ม ยังไม่ได้ส่งใบสมัคร เลือกรถใหม่แล้วส่งอีกครั้ง ถ้าโอนเงินแล้วทัก LINE @tctadventure ครับ'; $('bikeMsg').textContent = $('fmsg').textContent; return;
        }
        $('fmsg').textContent = err.message === 'busy' ? 'ตอนนี้มีคนส่งเข้ามามากผิดปกติ รอสักครู่แล้วลองใหม่ ถ้าโอนเงินแล้วทัก LINE @tctadventure ได้เลย' : err.message === 'slip' ? 'เปิดไฟล์สลิปไม่ได้ ใช้ไฟล์ JPG, PNG หรือ PDF ไม่เกิน 5 MB' : 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง หรือทัก LINE @tctadventure / โทร 096-225-3346 ครับ'; })
      .then(() => { busy = false; btn.disabled = false; btn.textContent = 'ส่งใบสมัคร'; });
  }
  function done(d, o) {
    $('formWrap').hidden = true; $('bar').hidden = true; $('doneWrap').hidden = false;
    $('doneWrap').innerHTML = `<div class="done"><h1 tabindex="-1">ได้รับใบสมัครแล้ว</h1><p class="mu">${d.slip_path ? 'ทีมงานจะตรวจสลิปและติดต่อกลับเพื่อยืนยันที่นั่ง' : 'ทีมงานจะติดต่อกลับเพื่อยืนยันวันเรียนและยอดชำระ'}</p>${pic && wantPic(course()) && !d.photo_path ? '<p class="mu">รูปถ่ายส่งไม่สำเร็จ ส่งให้ทีมงานทาง LINE ได้เลย</p>' : ''}<div class="sum"><h2 data-no-tr>${esc(d.full_name)}</h2>${linesHtml(o)}</div>${d.details && d.details.email ? '<div class="mailnote" role="note"><h3>เช็กอีเมลยืนยันด้วยนะครับ</h3><p>เมื่อทีมงานยืนยันที่นั่งแล้ว เราจะส่งอีเมลยืนยันการสมัครไปที่</p><p class="mailto" data-no-tr>' + esc(d.details.email) + '</p><p>ถ้าไม่เห็นในกล่องจดหมายเข้า ให้เปิดดูโฟลเดอร์ จดหมายขยะ / Spam / Junk และแท็บ โปรโมชัน ของ Gmail ด้วย</p><p>ถ้าเจออยู่ในนั้น กด “ไม่ใช่สแปม” (Not spam) แล้วเพิ่ม info@tctadventure.com ไว้ในรายชื่อติดต่อ อีเมลจากเราครั้งต่อไปจะได้เข้ากล่องจดหมายปกติ</p></div>' : ''}<a class="btn btn-gold" href="https://line.me/R/ti/p/@tctadventure">ทัก LINE ทีมงาน</a> <a class="btn btn-line" href="./">กลับหน้าหลัก</a></div>`;
    const sv = data => data.claim_token ? M.box('จำข้อมูลนี้ไว้ใช้ครั้งหน้าไหม', 'กดครั้งเดียว ไม่ต้องตั้งรหัสผ่าน ครั้งหน้าสมัครเรียนหรือซื้อของไม่ต้องกรอกชื่อที่อยู่ใหม่') : '<p style="margin-top:22px"><a class="btn btn-line" href="member.html">ดูสถานะในหน้าสมาชิก</a></p>';
    $('doneWrap').querySelector('.sum').insertAdjacentHTML('afterend', sv(d));
    if (!d.claim_token) M.askFriend($('doneWrap').querySelector('.sum'));
    scrollTo(0, 0); $('doneWrap').querySelector('h1').focus({ preventScroll: true });
  }

  // ---------- เหตุการณ์ ----------
  $('form').addEventListener('submit', submit);
  $('form').addEventListener('input', e => {
    const t = e.target, f = t.closest('.bad'); $('fmsg').textContent = '';
    if (f) { f.classList.remove('bad'); const x = f.querySelector('.err'); if (x) x.remove(); }
    if (t.name === 'who') { S.who = t.value; editMe = false; S.health = ''; $('f-health').value = ''; $('f-hok').checked = false; if (S.who === 'other') { Object.values(PF).concat('f-shirt').forEach(i => { $(i).value = ''; }); } else fillMe(true); drawMe(); drawSum(); }
    else if (t.name === 'health') { S.health = t.value; if (t.value !== 'มี') { $('f-health').value = ''; $('f-hok').checked = false; } drawHealth(); }
    else if (t.name === 'bike') { S.bike = t.value; $('bikeMsg').textContent = ''; $('f-damage').checked = false; drawSum(); }
    else if (t.dataset.g) { const id = t.dataset.g; if (t.checked) S.gear[id] = { s: '' }; else delete S.gear[id]; drawPicks(); drawSum(); document.querySelector(`[data-g="${CSS.escape(id)}"]`).focus({ preventScroll: true }); }
    else if (t.dataset.z) { S.gear[t.dataset.z].s = t.value; drawSum(); }
    else if (t.dataset.x) { S.xs[+t.dataset.x] = t.value; drawSum(); }
    else if (t.id === 'f-pic') { if (t.files[0]) setPic(t.files[0]); }
    else if (t.id === 'f-slip') { if (t.files[0]) setSlip(t.files[0]); }
    else if (t.id === 'f-course' || t.id === 'f-round') { if (t.id === 'f-course') $('f-need').checked = false; draw(); }
    else if (t.tagName === 'SELECT') drawSum();
    keepDraft();
  });
  $('mCard').addEventListener('click', e => { if (e.target.id === 'mEdit') { editMe = true; drawMe(); $('f-nick').focus(); } });
  $('xp').onclick = () => { S.x = Math.min(9, S.x + 1); drawSum(); keepDraft(); };
  $('xm').onclick = () => { S.x = Math.max(0, S.x - 1); S.xs.length = Math.min(S.xs.length, S.x); drawSum(); keepDraft(); };
  $('copy').onclick = () => { const b = $('copy'); Promise.resolve().then(() => navigator.clipboard.writeText(PAY.no.replace(/\D/g, ''))).then(() => { b.textContent = 'คัดลอกแล้ว'; }, () => { b.textContent = 'กดค้างที่เลขเพื่อคัดลอก'; }); };
  $('barB').onclick = () => $('sum').scrollIntoView({ block: 'center' });
  if (window.IntersectionObserver) new IntersectionObserver(x => $('bar').classList.toggle('off', x[0].isIntersecting)).observe($('sum'));

  // ---------- เริ่มหน้า ----------
  const grp = [['คลาสกลุ่ม', c => c.g], ['Private Training', c => c.p], ['อื่นๆ', c => !c.g && !c.p]];
  $('f-course').innerHTML = grp.map(([n, f]) => `<optgroup label="${n}">${COURSES.filter(f).map(c => `<option value="${esc(c.n)}">${esc(c.n)}</option>`).join('')}</optgroup>`).join('');
  $('f-shirt').innerHTML = shirtOpts();
  $('f-date').min = day(1);
  loadDraft();
  M.ready.then(startMe).catch(() => {});
  G.mount($('fmsg'));
  const q = new URLSearchParams(location.search), qc = R.OLD[q.get('course')] || q.get('course');
  if (qc && COURSES.some(c => c.n === qc)) { if ($('f-course').value !== qc) $('f-need').checked = false; $('f-course').value = qc; }
  draw();

  const t = day(0), get = u => fetch(base + '/rest/v1/' + u, { headers: H }).then(r => { if (!r.ok) throw 0; return r.json(); });
  const loadUsed = () => fetch(base + '/rest/v1/rpc/bike_taken', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: '{}' })
    .then(r => { if (!r.ok) throw 0; return r.json(); }).then(setUsed).catch(() => {});
  // กลับมาจากแอปธนาคาร: เช็กว่ารถที่เลือกยังว่างอยู่
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy && $('doneWrap').hidden) loadUsed().then(() => { if (!busy) { drawPicks(); drawSum(); } }); });
  loadUsed().then(draw);
  Promise.all([
    get('rounds?select=*&visible=eq.true&type=eq.' + encodeURIComponent('คลาสเรียน') + '&start_date=gte.' + t + '&order=start_date'),
    fetch(base + '/rest/v1/rpc/round_taken', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: '{}' }).then(r => r.ok ? r.json() : []).catch(() => [])
  ]).then(([rows, tk]) => {
    const n = {}; tk.forEach(x => { n[x.round_id] = x.taken; });
    ROUNDS = rows.filter(r => ['เต็มแล้ว', 'ยกเลิก', 'ปิดรับสมัคร'].indexOf(r.status) < 0 && !(r.seats && (n[r.id] || 0) >= r.seats));
    ROUNDS.forEach(r => { if (r.seats && r.seats - (n[r.id] || 0) <= 3) r.status = 'ใกล้เต็ม'; });
  }).catch(() => { ROUNDS = []; $('fmsg').textContent = 'โหลดรอบเรียนไม่ได้ ลองรีเฟรชหน้านี้ หรือทัก LINE @tctadventure'; }).then(draw);
  get('site_settings?select=key,value').then(rows => {
    const m = {}; rows.forEach(x => { m[x.key] = x.value; });
    CFG = R.parse(m.rental); PAY = R.parsePay(m.pay);
    COURSES.forEach(c => { if (c.key) c.p = ['own', 'rent'].map((k, i) => { const x = m['price.' + c.key + '.' + k]; if (x == null) return c.p[i]; const d = String(x).replace(/[^\d]/g, ''); return d ? +d : null; }); });
    Object.keys(S.gear).forEach(id => { if (!CFG.gear.some(g => g.id === id && g.on)) delete S.gear[id]; });
    if (m.contact && window.TCT_applyContact) window.TCT_applyContact(m.contact);
    draw();
  }).catch(() => {});
})();
