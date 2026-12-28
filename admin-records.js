/* หลังบ้าน แท็บ "ศิษย์เก่า": ข้อมูลศิษย์เก่าที่แอดมินใส่ไว้ล่วงหน้า และการจับคู่กับคนที่ลงทะเบียนเข้ามา (ฐานข้อมูล: supabase/sql/alumni-records.sql)
   admin.html เรียกใช้ผ่าน TCT_RECORDS(ตัวช่วยจากหน้า) */
window.TCT_RECORDS = function (H) {
  const $ = H.$, esc = H.esc, LAST = window.TCT_ALUMNI.LAST;
  const css = document.createElement('style');
  css.textContent = '.rb{background:var(--bg);border-radius:14px;padding:12px 14px;margin-top:10px;font-size:14px}.rb>b{font-size:15px}.rb .r1{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}.rb>b+.r1{border:0}.rb .r1>input{width:20px;height:20px;margin:2px 0 0;flex:none;accent-color:var(--ac)}.rb .r1>div{flex:1;min-width:0;overflow-wrap:anywhere}.rb .ok{color:#9FD4A8}.rb .no{color:#F0A27A}.rb .chs{margin-top:8px}.rb .btn{min-height:44px;padding:6px 14px}.rb dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px;margin:6px 0 0}.rb dt{color:var(--mu)}.rb dd{margin:0}' +
    '.rf{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:16px 0}.rf .w{grid-column:1/-1}.rf input,.rf select,.rf textarea,#rcPaste{font-size:16px;min-height:46px}#rcPaste{min-height:170px;display:block;white-space:pre;overflow:auto}#rcT{overflow:auto;max-height:60vh;margin:14px 0;border:1px solid var(--line);border-radius:12px}#rcT table{margin:0;width:auto;min-width:100%}#rcT th,#rcT td{text-align:left!important;padding:8px 10px!important;vertical-align:top;font-size:14px;max-width:240px;overflow-wrap:anywhere}#rcT th{position:sticky;top:0;background:var(--s2);z-index:1}#rcT td:first-child,#rcT th:first-child{min-width:120px}#rcT th select{min-width:190px;font-size:15px;min-height:44px}#rcT tr.x td{color:#F0A27A}.rl .od{min-height:56px}.rl .od:first-child{border:0}.rc-a{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.rc-a .btn{min-height:44px}@media(max-width:760px){.rf{grid-template-columns:minmax(0,1fr)}}';
  document.head.appendChild(css);
  const rpc = (f, a) => H.sb().rpc(f, a).then(r => { if (r.error) throw r.error; return r.data; });
  const why = e => /PGRST202|schema cache/.test((e.code || '') + e.message) ? 'ฐานข้อมูลส่วนนี้ยังไม่ได้ติดตั้ง' : e.message || String(e);
  const coh = c => c ? 'รุ่นที่ ' + c : 'เรียนส่วนตัว', full = r => [r.title && r.name && r.name.indexOf(r.title) !== 0 || r.title && !r.name ? r.title + (/[a-z.]$/i.test(r.title) ? ' ' : '') : '', r.name || r.eng].join('');
  const cohSel = (v, first) => (first || '') + Array.from({ length: LAST }, (_, i) => LAST - i).map(n => `<option value="${n}"${String(v) === String(n) ? ' selected' : ''}>รุ่นที่ ${n}</option>`).join('') + `<option value="p"${v === 'p' ? ' selected' : ''}>เรียนแบบส่วนตัว</option>`;
  const F = [['title', 'คำนำหน้า', 30], ['name', 'ชื่อ-นามสกุล ภาษาไทย', 120], ['eng', 'ชื่อ-นามสกุล ภาษาอังกฤษ', 120], ['nick', 'ชื่อเล่น', 60], ['age', 'อายุตอนเรียน', 2, 'inputmode="numeric"'], ['phone', 'เบอร์โทร', 30, 'type="tel"'], ['line', 'LINE ID', 80, 'autocapitalize="none"'], ['email', 'อีเมล', 120, 'type="email"'], ['bike', 'รถมอเตอร์ไซค์ที่ใช้', 160], ['note', 'โน้ต เห็นเฉพาะแอดมิน', 400]];

  // ---------- จับคู่กับคนที่ลงทะเบียน ----------
  let M = {}, pick = {};
  const BY = { phone: 'เบอร์', line: 'LINE ID', mail: 'อีเมล', name: 'ชื่อ' }, strong = r => r.by.some(k => k !== 'name');
  const of = a => M[a.id] || [];
  // ติ๊กให้เองเมื่อช่องทางติดต่อตรงและชื่อหรือชื่อเล่นตรงด้วย (คนในครอบครัวอาจใช้เบอร์เดียวกัน)
  const on = (a, r) => { const k = a.id + ':' + r.id; return k in pick ? pick[k] : !r.no && strong(r) && (r.by.includes('name') || !!r.sameNick); };
  const uniq = L => [...new Set(L.filter(Boolean))].sort((x, y) => x - y);
  const usedOf = a => of(a).filter(r => a.status === 'ยืนยันแล้ว' ? r.linked : on(a, r));
  const cohOf = a => uniq(usedOf(a).map(r => r.cohort));
  const differs = a => cohOf(a).some(c => !a.cohorts.includes(c));
  const wait = a => a.status === 'ยืนยันแล้ว' && of(a).some(r => !r.linked && !r.no);
  // คำที่ใช้ค้นหาและป้ายในรายชื่อ
  const flag = a => a.status !== 'ยืนยันแล้ว' ? '' : [wait(a) ? 'มีข้อมูลรอเชื่อม' : '', differs(a) ? 'รุ่นไม่ตรงกับข้อมูล' : ''].filter(Boolean).join(' · ');
  const hits = r => r.by.length ? `<span class="ok">ตรงที่ ${r.by.map(k => BY[k]).join(', ')}</span>` : '';
  const line1 = r => `<b>${coh(r.cohort)}</b> · ${esc(full(r))}${r.nick ? ' (' + esc(r.nick) + ')' : ''}`;
  const dl = r => '<dl>' + F.filter(f => !['title', 'name', 'nick'].includes(f[0]) && r[f[0]]).map(f => `<dt>${f[1].replace(' เห็นเฉพาะแอดมิน', '')}</dt><dd>${esc(r[f[0]])}</dd>`).join('') + '</dl>';
  function verdict(a) {
    const R = cohOf(a); if (!R.length) return '';
    if (!differs(a)) return `<p class="ok">รุ่นตรงกับข้อมูลที่ใส่ไว้${a.cohorts.length > R.length ? ' (เฉพาะรุ่น ' + R.join(', ') + ')' : ''}</p>`;
    const said = a.private ? 'เขาแจ้งว่าเรียนส่วนตัว' : a.cohorts.length ? (a.status === 'ยืนยันแล้ว' ? 'ตอนนี้เป็นรุ่น ' : 'เขาเลือกรุ่น ') + a.cohorts.join(', ') : 'ยังไม่มีรุ่น';
    return `<p class="no">${said} แต่ข้อมูลที่ใส่ไว้เป็นรุ่น ${R.join(', ')}</p><div class="chs">${a.status === 'ยืนยันแล้ว' ? `<button type="button" class="btn pri" data-rfix="${R.join()}">แก้เป็นรุ่น ${R.join(', ')}</button>` : `<button type="button" class="btn pri" data-alok="1" data-rc="${R.join()}">ยืนยันเป็นรุ่น ${R.join(', ')} ตามข้อมูล</button>`}</div>`;
  }
  function inner(a) {
    const L = of(a), yes = a.status === 'ยืนยันแล้ว'; if (!L.length) return '';
    if (!yes) return `<b>พบข้อมูลที่ใส่ไว้</b>${L.filter(r => !r.no).map(r => `<label class="r1"><input type="checkbox" data-rpick="${r.id}"${on(a, r) ? ' checked' : ''}><div>${line1(r)}<br>${hits(r)}${on(a, r) || r.by.includes('name') && strong(r) ? '' : ` <span class="no">${strong(r) ? 'แต่ชื่อไม่เหมือนกัน' : 'แต่เบอร์ไม่ตรง'} ตรวจก่อนติ๊ก</span>`}</div></label>`).join('')}<p class="mu">รายการที่ติ๊กจะไปอยู่ในประวัติเรียนของเขาเมื่อกดยืนยัน</p>${verdict(a)}`;
    return `<b>ข้อมูลตอนเรียน</b>${L.map(r => `<div class="r1"><div>${line1(r)}${r.linked ? '' : '<br>' + hits(r)}${dl(r)}<div class="chs">${r.linked ? `<button type="button" class="btn" data-rlink="0" data-rid="${r.id}">ไม่ใช่คนนี้ เลิกเชื่อม</button>` : r.no ? `<span class="mu" style="align-self:center">บอกแล้วว่าไม่ใช่คนนี้</span><button type="button" class="btn" data-rlink="" data-rid="${r.id}">เปลี่ยนใจ</button>` : `<button type="button" class="btn pri" data-rlink="1" data-rid="${r.id}">ใช่คนนี้ เชื่อมเลย</button><button type="button" class="btn" data-rlink="0" data-rid="${r.id}">ไม่ใช่คนนี้</button>`}</div></div></div>`).join('')}${verdict(a)}`;
  }
  const box = a => { const h = inner(a); return h ? `<div class="rb" data-rb="${esc(a.id)}">${h}</div>` : ''; };
  function matches() {
    if (H.demo) return Promise.resolve();
    return rpc('list_alumni_matches').then(L => { const j = JSON.stringify(L); if (j === matches.last) return; matches.last = j; M = {}; (L || []).forEach(r => { (M[r.who] = M[r.who] || []).push(r); }); H.redraw(); }).catch(e => { console.warn('alumni matches', e); });
  }
  // หลังกดยืนยัน: ใส่รุ่นให้ครบตามข้อมูล (ถ้ากดปุ่มยืนยันตามข้อมูล) แล้วเชื่อมรายการที่ติ๊ก
  function plan(a, rc) { return { ids: of(a).filter(r => on(a, r)).map(r => r.id), coh: rc ? rc.split(',').map(Number) : null }; }
  function after(id, p) {
    const fix = p.coh ? rpc('set_alumni_cohorts', { who: id, cohorts: p.coh, private: false }) : Promise.resolve(null);
    return fix.then(r => (p.ids.length ? rpc('link_alumni_records', { who: id, recs: p.ids, yes: true }) : Promise.resolve()).then(() => { stale(); return r; }));
  }
  function stale() { all = null; matches.last = ''; return matches(); }

  // ---------- หน้ารายการ เพิ่มทีละคน และนำเข้า ----------
  let all = null, view = 'list', cur = null, q = '', fc = '', fs = '', max = 100, tab = null, map = [], defC = '', msg = '', head = false;
  const body = () => $('alBody'), say = (id, t) => { const e = $(id); if (e) e.textContent = t; };
  function load() { return H.demo ? Promise.resolve(all = all || []) : rpc('list_alumni_records').then(L => { all = L || []; }); }
  function set(v) { view = v; cur = v === 'one' ? { cohort: defC } : null; msg = ''; tab = null; body().innerHTML = ''; }
  function open(v) { set(v); render(); }
  function render() {
    if (view !== 'list' && ($('rf-cohort') || $('rcD'))) return; // สลับแท็บกลับมา ไม่ลบสิ่งที่กำลังพิมพ์
    if (view === 'one') return one(); if (view === 'in') return imp();
    if (!all) { body().innerHTML = '<div class="bx"><p class="mu">กำลังโหลด…</p></div>'; load().then(() => { if (H.active() && view === 'list') render(); }).catch(e => { if (H.active()) body().innerHTML = `<div class="bx"><p class="bad">โหลดข้อมูลไม่ได้: ${esc(why(e))}</p></div>`; }); return; }
    body().innerHTML = `<div class="bx"><p class="mu" style="margin-bottom:14px">ข้อมูลที่ใส่ไว้ก่อนที่ศิษย์เก่าจะลงทะเบียน เมื่อเบอร์ LINE ID หรืออีเมลตรงกัน ระบบจะแสดงให้เห็นตอนกดยืนยัน แล้วข้อมูลไปอยู่ในประวัติเรียนของเขาเอง</p><div class="rc-a"><button type="button" class="btn pri" data-rv="one">+ เพิ่มทีละคน</button><button type="button" class="btn" data-rv="in">นำเข้าจาก Google Sheet</button></div>
<div class="fl"><input id="rcQ" type="search" aria-label="ค้นหาข้อมูลศิษย์เก่า" placeholder="ค้นหาชื่อ เบอร์ LINE ID หรือรถ" value="${esc(q)}"><select id="rcC" aria-label="รุ่น">${cohSel(fc, '<option value="">ทุกรุ่น</option>')}</select><select id="rcS" aria-label="สถานะ"><option value="">ทุกสถานะ</option><option value="no"${fs === 'no' ? ' selected' : ''}>ยังไม่ลงทะเบียน</option><option value="yes"${fs === 'yes' ? ' selected' : ''}>ลงทะเบียนแล้ว</option></select></div><div class="rl" id="rcL"></div></div>`;
    list();
  }
  function list() {
    const t = q.trim().toLowerCase(), d = t.replace(/\D/g, ''), L = all.filter(r => (!fc || (fc === 'p' ? !r.cohort : r.cohort === +fc)) && (!fs || (fs === 'yes') === !!r.who) && (!t || [r.title, r.name, r.eng, r.nick, r.line, r.email, r.bike, r.note, r.code].join(' ').toLowerCase().includes(t) || d.length > 2 && /^[\d\s-]+$/.test(t) && (r.phone || '').includes(d)));
    $('rcL').innerHTML = `<p class="mu" role="status" style="margin-bottom:6px">${L.length} คน ลงทะเบียนแล้ว ${L.filter(r => r.who).length} คน</p>` + (L.slice(0, max).map(r => `<button type="button" class="od" data-rec="${r.id}"><span><span><b>${esc(full(r))}</b>${r.nick ? ' (' + esc(r.nick) + ')' : ''}</span><span class="${r.who ? 'mono' : 'mu'}"${r.who ? ' style="color:var(--ac)"' : ''}>${r.who ? esc(r.code || 'ลงทะเบียนแล้ว') : 'ยังไม่ลงทะเบียน'}</span></span><span class="mu">${[coh(r.cohort), r.phone, r.line && 'LINE ' + r.line, r.bike].filter(Boolean).map(esc).join(' · ')}</span></button>`).join('') || `<p class="mu" style="padding:14px 0">${all.length ? 'ไม่พบคนที่ค้นหา' : 'ยังไม่มีข้อมูล กดเพิ่มทีละคน หรือนำเข้าจาก Google Sheet'}</p>`) + (L.length > max ? `<button type="button" class="btn" data-rmore style="margin-top:12px;min-height:44px">ดูเพิ่มอีก ${L.length - max} คน</button>` : '');
  }
  function one() {
    const r = cur, ed = !!r.id;
    body().innerHTML = `<div class="bx" style="max-width:860px"><h3 style="font-size:20px">${ed ? 'แก้ข้อมูลศิษย์เก่า' : 'เพิ่มศิษย์เก่า'}</h3>${r.who ? `<p style="margin-top:8px">เชื่อมกับบัญชีของ ${esc(r.whoName)} แล้ว <button type="button" class="btn" data-rgo="${esc(r.who)}" style="min-height:44px">ดูคนนี้</button></p>` : ''}<div class="rf"><label class="lbl">รุ่น<select id="rf-cohort">${cohSel(ed && !r.cohort ? 'p' : r.cohort, '<option value="">เลือกรุ่น</option>')}</select></label>${F.map(f => `<label class="lbl${f[0] === 'note' ? ' w' : ''}">${f[1]}<input id="rf-${f[0]}" maxlength="${f[2]}" ${f[3] || ''} value="${esc(r[f[0]] == null ? '' : r[f[0]])}"></label>`).join('')}</div><p id="rfM" role="alert" class="bad"></p><p role="status" style="color:#9FD4A8">${esc(msg)}</p><div class="rc-a" style="margin-top:12px"><button type="button" class="btn pri" data-rsave>${ed ? 'บันทึก' : 'บันทึก แล้วเพิ่มคนต่อไป'}</button><button type="button" class="btn" data-rv="list">กลับไปรายชื่อ</button>${ed ? '<button type="button" class="btn danger" data-rdel>ลบ</button>' : ''}</div></div>`;
  }
  // เบอร์จากชีตมักหายเลข 0 ตัวหน้า หรือใส่มาสองเบอร์
  const thai = s => String(s == null ? '' : s).replace(/[๐-๙]/g, c => c.charCodeAt(0) - 0xE50);
  const tel = s => { let d = thai(s).split(/[,/;\n]|หรือ/)[0].replace(/\D/g, ''); if (/^(0066|66)\d{8,9}$/.test(d)) d = d.replace(/^(0066|66)/, '0'); return /^[2-9]\d{8}$/.test(d) && !/^0/.test(d) ? '0' + d : d; };
  const PRE = /^(นางสาว|น\.\s?ส\.|นาย|นาง|คุณ|ด\.ช\.|ด\.ญ\.|ว่าที่\s?ร\.\s?ต\.)\s*(?![\u0E30-\u0E3A\u0E47-\u0E4E])/;
  // จัดหนึ่งแถวให้พร้อมบันทึก คืน {r, bad}: bad = เหตุผลที่บันทึกไม่ได้
  function clean(v) {
    const r = {}, more = []; F.forEach(f => { r[f[0]] = String(v[f[0]] == null ? '' : v[f[0]]).replace(/[\u200B-\u200F\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim(); if (/^[-–—.]*$/.test(r[f[0]])) r[f[0]] = ''; });
    if (r.name && !r.eng && !/[ก-๙]/.test(r.name)) { r.eng = r.name; r.name = ''; }
    // แบบฟอร์มเดิมใช้ "นาย Mr." เก็บคำเดียวตามภาษาของชื่อ
    const tt = /^([ก-๙.]+)\s*([A-Za-z]+\.?)$/.exec(r.title); if (tt) r.title = r.name ? tt[1] : tt[2];
    r.eng = r.eng.toUpperCase().replace(/([A-Z]{3,})\./g, '$1').trim();
    const m = PRE.exec(r.name); if (m && !r.title) r.title = m[1]; if (m) r.name = r.name.slice(m[0].length);
    if (r.phone) { const raw = r.phone, d = tel(raw); if (d.length < 9 || d.length > 15) { more.push('เบอร์ที่ได้มา ' + raw); r.phone = ''; r.warn = 'เบอร์ไม่ครบ'; } else { if (/[,/;]|หรือ/.test(raw)) more.push('เบอร์ที่ได้มา ' + raw); r.phone = d; } }
    if (r.age) { const n = +(thai(r.age).match(/\d+/) || [0])[0]; r.age = n >= 5 && n <= 99 ? n : ''; }
    r.line = r.line.replace(/^(line\s*(id)?\s*[:：]\s*)/i, '');
    if (more.length) r.note = [r.note].concat(more.filter(t => !r.note.includes(t))).filter(Boolean).join(' · ');
    F.forEach(f => { if (typeof r[f[0]] === 'string') r[f[0]] = r[f[0]].slice(0, f[2] === 2 ? 3 : f[2]); });
    const c = v.cohort === 'p' ? 'p' : +(thai(v.cohort).match(/\d+/) || [0])[0]; r.cohort = c === 'p' ? null : c;
    return { r, bad: !r.name && !r.eng ? 'ไม่มีชื่อ' : c !== 'p' && !(c >= 1 && c <= LAST) ? c > LAST ? 'รุ่น ' + c + ' สมัครผ่านเว็บอยู่แล้ว' : 'ไม่มีรุ่น' : '' };
  }
  const send = r => { const o = Object.assign({}, r); delete o.warn; delete o.who; return o; };
  function saveOne(b) {
    const v = { cohort: $('rf-cohort').value }; F.forEach(f => { v[f[0]] = $('rf-' + f[0]).value; });
    const p = tel(v.phone); if (v.phone.trim() && (p.length < 9 || p.length > 15)) { say('rfM', 'เบอร์โทรไม่ครบ'); $('rf-phone').focus(); return; }
    if (v.age.trim() && !/^[1-9]\d$/.test(thai(v.age.trim()))) { say('rfM', 'กรอกอายุเป็นตัวเลข 2 หลัก'); $('rf-age').focus(); return; }
    const c = clean(v); if (!v.cohort) c.bad = 'เลือกรุ่นก่อน'; if (c.bad) { say('rfM', c.bad === 'ไม่มีชื่อ' ? 'กรอกชื่อภาษาไทยหรืออังกฤษ' : c.bad); $(c.bad === 'ไม่มีชื่อ' ? 'rf-name' : 'rf-cohort').focus(); return; }
    if (cur.id) c.r.id = cur.id; const ed = !!cur.id; b.disabled = true; say('rfM', '');
    rpc('save_alumni_records', { rows: [send(c.r)] }).then(x => { stale(); defC = v.cohort; const t = (ed ? 'แก้ข้อมูลของ ' : x.updated ? 'มีชื่อนี้ในรุ่นนี้แล้ว เติมข้อมูลให้ ' : 'เพิ่ม ') + full(c.r) + ' แล้ว' + (x.linked ? ' และเชื่อมกับบัญชีที่ตรงกันให้แล้ว' : ''); if (!H.active()) return; if (ed) { H.note(t); open('list'); } else { cur = { cohort: defC }; msg = t; one(); $('rf-name').focus(); } })
      .catch(e => { b.disabled = false; say('rfM', 'บันทึกไม่สำเร็จ: ' + why(e)); });
  }
  // แยกตารางที่วางมา: คัดลอกจากชีตคั่นด้วยแท็บ ไฟล์ CSV คั่นด้วยจุลภาค ช่องที่มีขึ้นบรรทัดใหม่อยู่ในเครื่องหมายคำพูด
  function parse(t) {
    t = t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); const D = t.includes('\t') ? '\t' : ',', R = []; let row = [], c = '', Q = false, st = true;
    for (let i = 0; i < t.length; i++) { const x = t[i]; if (Q) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else Q = false; } else c += x; } else if (x === '"' && st) { Q = true; st = false; } else if (x === D || x === '\n') { row.push(c); c = ''; st = true; if (x === '\n') { R.push(row); row = []; } } else { c += x; st = false; } }
    row.push(c); R.push(row); return R.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
  }
  function guess(h) {
    h = String(h).toLowerCase(); const has = re => re.test(h);
    return has(/ฉุกเฉิน|emergency|facebook|เฟซ|เฟส|timestamp|ประทับเวลา|ผู้โอน|บัญชี|เช่า|\brent\b/) ? '' : has(/line|ไลน์/) ? 'line' : has(/mail|อีเมล|เมล์/) ? 'email' : has(/เบอร์|โทร|phone|mobile|tel\b/) ? 'phone' : has(/เล่น|nick/) ? 'nick' : has(/คำนำ|title|prefix/) ? 'title' : has(/รถ|มอเตอร์|bike|motor/) ? 'bike' : has(/อายุ|\bage\b/) ? 'age' : has(/รุ่น|cohort|batch/) ? 'cohort' : has(/อังกฤษ|english|\beng\b/) || has(/name/) && !has(/[ก-๙]/) ? 'eng' : has(/ชื่อ|นามสกุล|name/) ? 'name' : '';
  }
  function read(t) {
    const R = parse(t); if (!R.length) return false; const w = Math.max(...R.map(r => r.length)); R.forEach(r => { while (r.length < w) r.push(''); });
    const i = R.slice(0, 5).findIndex(r => new Set(r.map(guess).filter(Boolean)).size >= 2); head = i >= 0; map = head ? R[i].map(guess) : R[0].map(() => ''); tab = { h: head ? R[i] : null, rows: head ? R.slice(i + 1) : R }; return true;
  }
  const rowsOut = () => tab.rows.map(r => { const v = {}; map.forEach((k, i) => { if (k && r[i]) v[k] = v[k] ? v[k] + ' ' + r[i] : r[i]; }); if (!v.cohort) v.cohort = defC; return clean(v); });
  function imp() {
    const t0 = `<h3 style="font-size:20px">นำเข้าจาก Google Sheet</h3>`, sel = `<label class="lbl" style="max-width:260px;margin:14px 0">รุ่นของข้อมูลชุดนี้<select id="rcD" style="min-height:46px;font-size:16px">${cohSel(defC, '<option value="">เลือกรุ่น</option>')}</select></label>`;
    if (!tab) { body().innerHTML = `<div class="bx" style="max-width:860px">${t0}<p class="mu" style="margin-top:6px">เปิดชีตของรุ่นนั้น เลือกทั้งตารางรวมหัวตาราง คัดลอก แล้ววางในช่องนี้ หรือเลือกไฟล์ CSV</p>${sel}<label class="lbl">วางข้อมูลที่นี่<textarea id="rcPaste" spellcheck="false"></textarea></label><p id="rcM" role="alert" class="bad" style="margin-top:8px"></p><div class="rc-a" style="margin-top:12px"><button type="button" class="btn pri" data-rread>ดูตัวอย่างก่อนนำเข้า</button><label class="btn" style="cursor:pointer;display:inline-flex;align-items:center">เลือกไฟล์ CSV<input type="file" id="rcF" accept=".csv,.tsv,text/csv" style="position:absolute;opacity:0;width:1px;height:1px"></label><button type="button" class="btn" data-rv="list">กลับไปรายชื่อ</button></div></div>`; return; }
    const O = rowsOut(), good = O.filter(o => !o.bad).length, opt = k => `<option value="">ไม่ใช้</option>` + [['cohort', 'รุ่น']].concat(F).map(f => `<option value="${f[0]}"${k === f[0] ? ' selected' : ''}>${f[1].replace(' เห็นเฉพาะแอดมิน', '')}</option>`).join('');
    body().innerHTML = `<div class="bx">${t0}<p class="mu" style="margin-top:6px">ตรวจว่าแต่ละช่องตรงกับหัวข้อด้านบน ช่องที่แยกชื่อกับนามสกุลให้เลือกหัวข้อเดียวกันทั้งสองช่อง</p>${sel}<div id="rcT" tabindex="0" role="region" aria-label="ตัวอย่างข้อมูลที่จะนำเข้า"><table><thead><tr><th>ผล</th>${map.map((k, i) => `<th><select data-rmap="${i}" aria-label="ช่องที่ ${i + 1}">${opt(k)}</select>${tab.h ? `<div style="font-weight:400;margin-top:4px">${esc(tab.h[i])}</div>` : ''}</th>`).join('')}</tr></thead><tbody>${tab.rows.slice(0, 200).map((r, i) => `<tr${O[i].bad ? ' class="x"' : ''}><td>${O[i].bad ? esc(O[i].bad) : esc(coh(O[i].r.cohort)) + (O[i].r.warn ? `<br><span class="bad">${O[i].r.warn}</span>` : '')}</td>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${tab.rows.length > 200 ? `<p class="mu">แสดง 200 แถวแรก จากทั้งหมด ${tab.rows.length} แถว</p>` : ''}<p role="status">นำเข้าได้ ${good} คน${good < O.length ? ` <span class="bad">ข้าม ${O.length - good} แถวที่ขึ้นสีส้ม</span>` : ''}</p><p id="rcM" role="alert" class="bad"></p><div class="rc-a" style="margin-top:12px"><button type="button" class="btn pri" data-rimp${good ? '' : ' disabled style="opacity:.5"'}>นำเข้า ${good} คน</button><button type="button" class="btn" data-rv="in">วางใหม่</button><button type="button" class="btn" data-rv="list">กลับไปรายชื่อ</button></div></div>`;
  }
  function runImport(b) {
    const L = rowsOut().filter(o => !o.bad).map(o => send(o.r)), T = { added: 0, updated: 0, linked: 0 }; let i = 0; b.disabled = true; say('rcM', '');
    const next = () => { if (i >= L.length) return Promise.resolve(); const part = L.slice(i, i + 200); return rpc('save_alumni_records', { rows: part }).then(x => { Object.keys(T).forEach(k => { T[k] += x[k] || 0; }); i += part.length; return next(); }); };
    next().then(() => { stale(); H.note(`เพิ่มใหม่ ${T.added} คน เติมข้อมูลคนเดิม ${T.updated} คน เชื่อมกับบัญชีแล้ว ${T.linked} คน`); if (H.active()) { fc = defC; fs = q = ''; open('list'); } })
      .catch(e => { b.disabled = false; stale(); say('rcM', (i ? `นำเข้าแล้ว ${i} จาก ${L.length} คน ที่เหลือ` : '') + 'ไม่สำเร็จ: ' + why(e) + ' กดนำเข้าอีกครั้งได้ คนเดิมจะไม่ซ้ำ'); });
  }

  const V = $('viewAlum');
  V.addEventListener('input', e => { if (e.target.id === 'rcQ') { q = e.target.value; max = 100; list(); } });
  V.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'rcC' || t.id === 'rcS') { fc = $('rcC').value; fs = $('rcS').value; max = 100; list(); }
    if (t.id === 'rcD') { defC = t.value; if (tab) { imp(); $('rcD').focus(); } }
    if (t.dataset.rmap) { map[+t.dataset.rmap] = t.value; const x = $('rcT').scrollLeft; imp(); $('rcT').scrollLeft = x; V.querySelector(`[data-rmap="${t.dataset.rmap}"]`).focus({ preventScroll: true }); }
    if (t.id === 'rcF' && t.files[0]) t.files[0].text().then(x => { if (read(x)) imp(); else say('rcM', 'ไฟล์นี้ไม่มีข้อมูล'); }).catch(() => say('rcM', 'เปิดไฟล์นี้ไม่ได้'));
    if (t.dataset.rpick) { const w = t.closest('[data-rb]'), a = H.get(w.dataset.rb); if (!a) return; pick[a.id + ':' + t.dataset.rpick] = t.checked; let last = null; V.querySelectorAll('[data-rb]').forEach(x => { if (x.dataset.rb === a.id) { const mine = x === w; x.innerHTML = inner(a); if (mine) last = x; } }); const f = last && last.querySelector(`[data-rpick="${t.dataset.rpick}"]`); if (f) f.focus({ preventScroll: true }); }
  });
  V.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('rv' in d) return open(d.rv);
    if ('rec' in d) { cur = all.find(r => r.id === +d.rec); view = 'one'; msg = ''; one(); scrollTo(0, 0); return; }
    if ('rmore' in d) { max += 100; return list(); }
    if ('rsave' in d) return saveOne(b);
    if ('rgo' in d) return H.show(d.rgo);
    if ('rread' in d) { if (read($('rcPaste').value)) imp(); else say('rcM', 'วางข้อมูลก่อน'); return; }
    if ('rimp' in d) return runImport(b);
    if ('rdel' in d) { const r = cur; H.confirm('ลบข้อมูลของ ' + full(r) + ' ' + coh(r.cohort) + ' ออกถาวร?' + (r.who ? ' ข้อมูลนี้จะหายจากประวัติเรียนของเขาด้วย' : '')).then(y => { if (!y) return; b.disabled = true; rpc('delete_alumni_record', { rec: r.id }).then(() => { stale(); H.note('ลบแล้ว'); if (H.active()) open('list'); }).catch(x => { b.disabled = false; say('rfM', 'ลบไม่สำเร็จ: ' + why(x)); }); }); return; }
    const w = b.closest('[data-rb]'), a = w && H.get(w.dataset.rb); if (!a) return;
    if ('rfix' in d) return H.edit(a, d.rfix.split(',').map(Number));
    if ('rlink' in d) { const yes = d.rlink === '' ? null : d.rlink === '1'; w.querySelectorAll('button').forEach(x => { x.disabled = true; }); rpc('link_alumni_records', { who: a.id, recs: [+d.rid], yes }).then(() => { H.note(yes ? 'เชื่อมแล้ว เขาเห็นข้อมูลนี้ในประวัติเรียน' : 'บันทึกแล้ว'); return stale(); }).catch(x => { w.querySelectorAll('button').forEach(z => { z.disabled = false; }); H.note('ไม่สำเร็จ: ' + why(x)); }); }
  });
  return { box, flag, waiting: () => H.all().filter(a => flag(a)).length, matches, plan, after, set, render, stale };
};
