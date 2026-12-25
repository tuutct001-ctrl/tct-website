// บัตรประจำตัว TCT (ศิษย์เก่าและนักเรียน) ใช้ที่หน้าศิษย์เก่าและหลังบ้าน แท็บสมาชิก · หน้าตาอยู่ใน tct-card.css · QR ใช้ไลบรารี qrcode-generator
window.TCT_CARD = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qr = t => { if (!window.qrcode) return ''; const q = window.qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
  const coh = a => a.private ? 'เรียนแบบส่วนตัว' : a.cohorts.length ? 'รุ่นที่ ' + a.cohorts.join(', ') : 'จำรุ่นไม่ได้';
  const pic = p => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p || '') ? p : '';
  // c: {name, sub, code, title, year, photo}
  // เนินเขากับต้นสนจากโลโก้ TCT แบบสีอ่อน
  const pine = (x, y, h) => `<path d="M${x} ${y - h}l${h * .2} ${h * .36}h-${h * .1}l${h * .17} ${h * .3}h-${h * .1}l${h * .16} ${h * .34}h-${h * .66}l${h * .16}-${h * .34}h-${h * .1}l${h * .17}-${h * .3}h-${h * .1}z"/>`;
  const SCENE = `<svg class="sc" viewBox="0 0 460 170" aria-hidden="true"><path fill="#F7CF6B" opacity=".5" d="M0 108C70 62 130 70 196 100S330 128 460 66V170H0z"/><g fill="#C9A24A" opacity=".38">${pine(40, 112, 54)}${pine(74, 106, 38)}${pine(424, 104, 46)}</g><path fill="#F2C257" opacity=".55" d="M0 136C96 98 190 142 280 134S410 106 460 118V170H0z"/></svg>`;
  const card = c => { const n = c.name.trim(), pt = c.demo ? c.photo : pic(c.photo);
    return `<div class="mc">${SCENE}<span class="hd"><img src="logo.png" alt=""><span>TCT Adventure<br><span><span>${c.title}</span>${c.year ? ' ' + c.year : ''}</span></span></span>${pt ? `<img class="ph" src="${pt}" alt="">` : `<span class="ph" aria-hidden="true" data-no-tr>${esc((/[ก-ฮA-Za-z]/.exec(c.nick || n) || ['T'])[0])}</span>`}<div class="who"><b class="nm"${c.demo ? '' : ' data-no-tr'}>${esc(n)}</b><span class="pill">${c.sub}</span></div><div class="id"><small>รหัสประจำตัว</small><b class="cd${c.code.length > 8 ? ' lg' : ''}" data-code="${esc(c.code)}">${esc(c.code)}</b></div><div class="qr">${qr(c.code)}</div></div>`; };
  // R = TCT_ALUMNI.read(...) ใช้หาปีของรุ่น
  const alum = (a, R) => { const r = a.cohorts[0] && R[a.cohorts[0]]; return card({ name: a.name, nick: a.nick, sub: coh(a), code: a.code, title: a.private ? 'นักเรียน' : r ? 'ศิษย์เก่า ปี' : 'ศิษย์เก่า', year: r ? r.y : '', photo: a.photo }); };
  // a: {name, cohort, course, code, start}
  const student = a => card({ name: a.name, sub: a.cohort ? 'รุ่นที่ ' + a.cohort : esc(a.course), code: a.code, title: a.cohort ? 'นักเรียน ปี' : 'นักเรียน', year: a.cohort ? String(a.start || '').slice(0, 4) : '' });
  return { card, alum, student, coh, pic };
})();
