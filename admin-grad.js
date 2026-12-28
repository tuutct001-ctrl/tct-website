/* หลังบ้าน แท็บ "ศิษย์เก่า" > "ยืนยันเรียนจบ": เมื่อเรียนจบ แอดมินกดว่าใครมาเรียนจริง คนนั้นจึงเป็นศิษย์เก่าของรุ่นนั้น (ฐานข้อมูล: supabase/sql/attended.sql)
   admin.html เรียกใช้ผ่าน TCT_GRAD(ตัวช่วยจากหน้า) */
window.TCT_GRAD = function (H) {
  const $ = H.$, esc = H.esc, T = window.TCT_PEOPLE, css = document.createElement('style');
  css.textContent = '.gr{max-width:860px;margin-bottom:16px}.gr h3{font-size:20px}.gr .g1{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding:12px 0}.gr .g1>div:first-child{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}.gr .gb{display:flex;gap:8px;flex:0 0 auto}.gr .btn{min-height:44px}.gr .y[aria-pressed=true]{background:#9FD4A8;border-color:#9FD4A8;color:#0E0E0C}.gr .n[aria-pressed=true]{background:#F0A27A;border-color:#F0A27A;color:#0E0E0C}.gr .sum{margin:4px 0 14px}.gr summary{cursor:pointer;min-height:44px;display:flex;align-items:center}.gr .nm{background:none;border:0;padding:0;color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer;min-height:28px}.gr .nm:hover{color:var(--ac)}@media(max-width:560px){.gr .gb{flex:1 1 100%}.gr .gb .btn{flex:1}}';
  document.head.appendChild(css);
  let busy = false;
  const info = a => T.lesson(a, H.rounds().find(r => r.id === a.round_id), H.today());
  // ใบสมัครคลาสเรียนที่ถึงวันสุดท้ายแล้ว แยกตามรอบ ใหม่สุดก่อน (เรียนส่วนตัวรวมเป็นกลุ่มเดียว)
  function groups() {
    const G = {}; H.list().forEach(a => { const i = info(a); if (!i.over) return; const k = i.r ? i.r.id : 'p'; (G[k] = G[k] || { k, r: i.r, L: [], end: '' }).L.push(a); if (i.end > G[k].end) G[k].end = i.end; });
    return Object.values(G).map(g => { g.L.sort((x, y) => g.r ? x.id - y.id : info(x).end < info(y).end ? 1 : -1); return g; }).sort((x, y) => x.end < y.end ? 1 : -1);
  }
  const open = a => a.attended == null, paid = a => a.status === 'ชำระเงินแล้ว';
  // ตัวเลขเตือน: คนที่ยังไม่ได้ตัดสิน ไม่นับคนที่แค่สนใจแต่ยังไม่ยืนยันวันเรียน
  const count = () => groups().reduce((n, g) => n + g.L.filter(a => open(a) && (paid(a) || a.status === 'ยืนยันวันเรียน')).length, 0);
  const nick = a => (a.details || {}).nick;
  function row(a, g) {
    const b = (v, c, t) => `<button type="button" class="btn ${c}" data-gv="${v}" data-gid="${a.id}" aria-pressed="${a.attended === v}" aria-label="${esc(a.full_name)} ${t}">${t}</button>`;
    return `<div class="g1"><div><button type="button" class="nm" data-gopen="${a.id}">${esc(a.full_name)}${nick(a) ? ' (' + esc(nick(a)) + ')' : ''}</button><br><span class="mu">${[g.r ? '' : esc(a.course) + ' · ' + H.date(info(a).end), esc(a.phone || ''), a.student_code ? `<span class="mono">${esc(a.student_code)}</span>` : 'ยังไม่มีรหัส'].filter(Boolean).join(' · ')}${paid(a) ? '' : ` · <span class="bad">${esc(a.status)}</span>`}</span></div><div class="gb">${b(true, 'y', 'มาเรียน')}${b(false, 'n', 'ไม่ได้มา')}</div></div>`;
  }
  function box(g) {
    const y = g.L.filter(a => a.attended === true).length, n = g.L.filter(a => a.attended === false).length, w = g.L.length - y - n, rest = g.r ? g.L.filter(a => open(a) && paid(a)).length : 0;
    const head = `${g.r ? esc(H.name(g.r)) : 'เรียนแบบส่วนตัว'}`, sum = [y && `มาเรียน ${y} คน`, n && `ไม่ได้มา ${n} คน`, w && `ยังไม่ยืนยัน ${w} คน`].filter(Boolean).join(' · '), rows = g.L.map(a => row(a, g)).join('');
    if (!w) return `<details class="bx gr" data-gk="${g.k}"><summary><span><b>${head}</b> <span class="mu">ยืนยันครบแล้ว · ${sum}</span></span></summary>${rows}</details>`;
    return `<section class="bx gr"><h3>${head}</h3><p class="mu sum" role="status">${g.r ? 'เรียนจบ ' + H.date(g.end) + ' · ' : ''}${sum}</p>${rows}${rest ? `<div style="border-top:1px solid var(--line);padding-top:16px"><button type="button" class="btn pri" data-gall="${g.k}">ที่เหลือ ${rest} คนมาเรียนครบ ยืนยันเลย</button><p class="mu" style="margin-top:8px">กด "ไม่ได้มา" ให้คนที่ขาดก่อน ปุ่มนี้ยืนยันเฉพาะคนที่ชำระเงินแล้ว</p></div>` : ''}</section>`;
  }
  function render() {
    const B = $('alBody'), G = groups(), was = [...B.querySelectorAll('details[data-gk][open]')].map(d => d.dataset.gk), t = H.today();
    const next = H.rounds().filter(r => r.type === 'คลาสเรียน' && (r.end_date || r.start_date) > t && r.status !== 'ยกเลิก').sort((x, y) => x.start_date < y.start_date ? -1 : 1)[0], nn = next ? H.list().filter(a => a.round_id === next.id && a.status !== 'ยกเลิก').length : 0;
    B.innerHTML = `<p class="mu" style="margin-bottom:14px;max-width:860px">เมื่อเรียนจบ กดว่าใครมาเรียนจริง คนที่กด "มาเรียน" จะเป็นศิษย์เก่าของรุ่นนั้นทันที ใช้รหัสนักเรียนเดิม กดผิดให้กดปุ่มเดิมซ้ำเพื่อล้าง</p><p class="bad" id="gM" role="alert" style="margin-bottom:10px"></p>${G.map(box).join('') || '<div class="bx gr"><p>ยังไม่มีคลาสที่เรียนจบให้ยืนยัน</p></div>'}${next ? `<div class="bx gr"><p class="mu">คลาสถัดไป ${esc(H.name(next))} มีคนลงเรียน ${nn} คน รายชื่อจะขึ้นที่นี่ในวันเรียนวันสุดท้าย ${H.date(next.end_date || next.start_date)}</p></div>` : ''}`;
    was.forEach(k => { const d = B.querySelector(`details[data-gk="${k}"]`); if (d) d.open = true; });
  }
  // v: true = มาเรียน, false = ไม่ได้มา, null = ล้าง
  function save(ids, v, say) {
    if (busy) return Promise.resolve(); busy = true;
    const E = m => { const e = $('gM'); if (e) { e.textContent = m; if (m) e.scrollIntoView({ block: 'nearest' }); } else if (m) H.note(m); }; E('');
    return Promise.resolve(H.demo ? { data: ids.map(id => ({ id })) } : H.sb().from('applications').update({ attended: v }).in('id', ids).select('id')).then(r => {
      if (r.error) throw r.error; const done = (r.data || []).map(x => x.id); done.forEach(id => H.upd(id, { attended: v })); busy = false; H.sync();
      if (done.length < ids.length) E(`บันทึกได้ ${done.length} จาก ${ids.length} คน รีเฟรชหน้านี้แล้วลองใหม่`); else H.note(say);
    }).catch(e => { busy = false; E('บันทึกไม่สำเร็จ: ' + (e.message || e)); });
  }
  const undo = id => { const a = H.list().find(x => x.id === id); return H.confirm('ยกเลิกการยืนยันว่า ' + a.full_name + ' เรียนจบ? เขาจะออกจากรายชื่อศิษย์เก่าของคลาสนี้ ยืนยันใหม่ได้ทุกเมื่อ', false, 'ยกเลิกการยืนยัน').then(y => y && save([id], null, 'ยกเลิกการยืนยันแล้ว')); };
  $('viewAlum').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('gopen' in d) return H.open(+d.gopen);
    if ('gundo' in d) return undo(+d.gundo);
    if ('gv' in d) {
      const id = +d.gid, a = H.list().find(x => x.id === id), v = d.gv === 'true', clear = a.attended === v, det = b.closest('details') && b.closest('details').dataset.gk;
      return save([id], clear ? null : v, clear ? 'ล้างแล้ว ' + a.full_name + ' กลับเป็นยังไม่ยืนยัน' : v ? a.full_name + ' เป็นศิษย์เก่าแล้ว' : 'บันทึกว่า ' + a.full_name + ' ไม่ได้มาเรียน').then(() => {
        const x = $('viewAlum').querySelector(`[data-gid="${id}"][data-gv="${d.gv}"]`), D = x && x.closest('details'); if (D && det) D.open = true; if (x && (!D || D.open)) x.focus({ preventScroll: true });
      });
    }
    if ('gall' in d) {
      const g = groups().find(x => String(x.k) === d.gall), L = g ? g.L.filter(a => open(a) && paid(a)) : []; if (!L.length) return;
      H.confirm(`ยืนยันว่า ${L.length} คนนี้มาเรียน ${H.name(g.r)} จริง?\n\n${L.map(a => a.full_name).join('\n')}`, false, 'ยืนยัน').then(y => y && save(L.map(a => a.id), true, `ยืนยันแล้ว ${L.length} คนเป็นศิษย์เก่า`));
    }
  });
  return { render, count };
};
