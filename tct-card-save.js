// เซฟบัตรประจำตัว TCT เป็นรูป 1080x1920 (พอดีสตอรี่) ใช้ที่หน้าศิษย์เก่า · window.TCT_SAVE(บัตรบนหน้า)
// วาดลง canvas ตามตำแหน่งจริงของบัตรบนหน้าจอ จึงได้ทั้งธีมปกติ ธีมคริสต์มาส และภาษาอังกฤษโดยไม่ต้องแก้ที่นี่ · รูปสร้างในเครื่องของเจ้าตัว ไม่ส่งไปไหน
window.TCT_SAVE = (function () {
  const W = 1080, H = 1920, touch = matchMedia('(pointer:coarse)').matches, LINE = /\bLine\//i.test(navigator.userAgent);
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src; });
  // SVG ในหน้าเว็บ -> รูป (ต้องมีขนาดในตัว ไม่อย่างนั้น Safari วาดไม่ออก)
  const svg = (el, w, h) => { const c = el.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', w); c.setAttribute('height', h); c.querySelectorAll('[style]').forEach(x => x.removeAttribute('style')); return load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c))); };
  // ขนาดและตำแหน่งก่อนหมุน เทียบกับมุมบัตร
  const box = (el, card) => { const a = el.getBoundingClientRect(), b = card.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  function round(x, l, t, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  const glow = (x, cx, cy, r, rgb, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.55, `rgba(${rgb},${a * .75})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  function text(x, el, card) {
    const st = getComputedStyle(el), b = card.getBoundingClientRect(), clip = el.closest('.nm'), max = clip ? clip.getBoundingClientRect().bottom - 2 : 1e9;
    x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; x.fillStyle = st.color; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    const up = x.measureText('Hg').fontBoundingBoxAscent;
    el.childNodes.forEach(n => {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) return; const r = document.createRange(), s = n.nodeValue, L = [];
      // แยกบรรทัดตามที่เบราว์เซอร์ตัดคำไว้แล้ว
      for (let i = 0; i < s.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getClientRects()[0], z = L[L.length - 1]; if (z && (!q || !q.width || Math.abs(q.top - z.top) < q.height / 2)) z.e = i + 1; else if (q && q.width) L.push({ s: i, e: i + 1, top: q.top }); }
      L.forEach(l => { if (l.top >= max) return; r.setStart(n, l.s); r.setEnd(n, l.e); const q = r.getBoundingClientRect(), t = s.slice(l.s, l.e), w = x.measureText(t).width; x.fillText(t, q.left - b.left + Math.max(0, (q.width - w) / 2), q.top - b.top + up); });
    });
  }
  async function draw(card) {
    if (document.fonts) await document.fonts.ready;
    const xm = card.classList.contains('x'), b = card.getBoundingClientRect(), w = b.width, h = b.height, k = Math.min(940 / w, 1740 / h), c = document.createElement('canvas'), x = c.getContext('2d'), P = [];
    const $ = s => card.querySelector(s), add = (el, p) => P.push(p.then(i => [el, i]));
    [...card.children].filter(e => e.localName === 'svg').forEach(e => add(e, svg(e, e.clientWidth * 3 || 960, (e.clientHeight || 100) * 3)));
    const q = $('.qr svg'), ph = $('img.ph'), lo = $('.hd img'); if (q) add(q, svg(q, 600, 600)); [ph, lo].forEach(i => { if (i) add(i, load(i.src)); });
    const I = new Map(await Promise.all(P)), put = (el, o) => I.has(el) && x.drawImage(I.get(el), o.x, o.y, o.w, o.h);
    c.width = W; c.height = H; x.fillStyle = '#0E0E0C'; x.fillRect(0, 0, W, H); glow(x, W / 2, H / 2, 1000, xm ? '42,122,94' : '227,197,101', .3);
    x.translate((W - w * k) / 2, (H - h * k) / 2); x.scale(k, k); x.save(); round(x, 0, 0, w, h, 30); x.clip();
    const lin = (S, x2) => { const g = x.createLinearGradient(0, 0, x2, h); S.forEach(s => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, w, h); };
    if (xm) { lin([[0, '#0E3529'], [.6, '#17513F'], [1, '#1F6650']], 0); glow(x, w / 2, h * .3, w * .8, '42,122,94', .8); [[12, 27, 46, '255,216,77', .34], [91, 25, 56, '255,107,94', .34], [86, 49, 40, '255,216,77', .24], [7, 52, 46, '143,211,255', .26], [26, 45, 20, '255,107,94', .3], [76, 38, 18, '123,224,160', .4]].forEach(o => glow(x, w * o[0] / 100, h * o[1] / 100, o[2], o[3], o[4])); }
    else { lin([[0, '#FFFBF0'], [.58, '#FFF0C2'], [1, '#FBDD86']], w * .3); glow(x, w * .92, h * .04, w * .6, '255,255,255', .9); }
    card.querySelectorAll(':scope>.sc,:scope>.wr').forEach(e => put(e, box(e, card)));
    if (xm) { x.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 34; i++) { const sx = (i * 61 + 13) % 100 / 100 * w, sy = (i * 37 + 9) % 100 / 100 * h * .8; x.beginPath(); x.arc(sx, sy, 1 + i % 3 * .5, 0, 7); x.fill(); } }
    const av = $('.ph'), o = box(av, card), cx = o.x + o.w / 2, cy = o.y + o.h / 2, R = o.w / 2, disc = (r, f) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = f; x.fill(); };
    if (xm) { glow(x, cx, cy, R + 30, '255,216,77', .5); disc(R + 4, '#D8362F'); } else { x.save(); x.shadowColor = 'rgba(122,99,48,.35)'; x.shadowBlur = 18 * k; x.shadowOffsetY = 6 * k; disc(R, '#fff'); x.restore(); }
    disc(R, xm ? '#FFF8E6' : '#fff'); disc(R - 5, '#F6D77A');
    if (ph) { const i = I.get(ph), s = Math.min(i.width, i.height), d = (R - 5) * 2; x.save(); x.beginPath(); x.arc(cx, cy, R - 5, 0, 7); x.clip(); x.drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, cx - d / 2, cy - d / 2, d, d); x.restore(); }
    const ht = $('.ht'); if (ht) { const m = box(ht, card), hw = ht.clientWidth, hh = ht.clientHeight; x.save(); x.translate(m.x + m.w / 2, m.y + m.h / 2); x.rotate(-22 * Math.PI / 180); x.drawImage(I.get(ht), -hw / 2, -hh / 2, hw, hh); x.restore(); }
    if (lo) { const m = box(lo, card); x.save(); x.beginPath(); x.arc(m.x + m.w / 2, m.y + m.h / 2, m.w / 2, 0, 7); x.clip(); put(lo, m); x.restore(); }
    const md = $('.md'); if (md) put(md, box(md, card));
    const pl = box($('.pill'), card); round(x, pl.x, pl.y, pl.w, pl.h, 99); x.fillStyle = getComputedStyle($('.pill')).backgroundColor; x.fill();
    if (q) { const m = box($('.qr'), card); round(x, m.x, m.y, m.w, m.h, 16); x.fillStyle = '#fff'; x.fill(); x.imageSmoothingEnabled = false; put(q, box(q, card)); x.imageSmoothingEnabled = true; }
    [...card.querySelectorAll('*')].filter(e => !e.closest('svg')).forEach(e => text(x, e, card));
    x.restore(); if (xm) { round(x, 1, 1, w - 2, h - 2, 29); x.strokeStyle = '#E3C565'; x.lineWidth = 2; x.stroke(); }
    return new Promise((ok, no) => c.toBlob(v => v ? ok(v) : no(new Error('blob')), 'image/jpeg', .93));
  }
  const down = (url, name) => { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  const data = v => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(v); });
  // มือถือ: เปิดรูปให้ดูก่อน แล้วกดบันทึกผ่านเมนูแชร์ หรือกดค้างที่รูป (ในแอป LINE ดาวน์โหลดไฟล์ตรง ๆ ไม่ได้)
  async function show(blob, name, back) {
    const f = window.File ? new File([blob], name, { type: 'image/jpeg' }) : null, share = !!(f && navigator.canShare && navigator.share && navigator.canShare({ files: [f] })), src = await data(blob), d = document.createElement('div');
    d.className = 'svb'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'รูปบัตรของคุณ');
    d.innerHTML = `<div><p class="svh">${share ? 'กดบันทึกหรือแชร์ หรือกดค้างที่รูปแล้วเลือกบันทึกรูป' : 'กดค้างที่รูปแล้วเลือกบันทึกรูป หรือแคปหน้าจอนี้'}</p><img alt="รูปบัตรประจำตัว TCT"><div class="acts">${share ? '<button type="button" class="btn pri" data-v="s">บันทึกหรือแชร์รูป</button>' : LINE ? '' : '<button type="button" class="btn pri" data-v="d">ดาวน์โหลดรูป</button>'}<button type="button" class="btn" data-v="x">ปิด</button></div></div>`;
    d.querySelector('img').src = src; const was = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; document.body.appendChild(d);
    const end = () => { d.remove(); document.documentElement.style.overflow = was; removeEventListener('keydown', key); const b = back(); if (b) b.focus({ preventScroll: true }); }, key = e => { if (e.key === 'Escape') end(); if (e.key === 'Tab') { const L = [...d.querySelectorAll('button')], i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); } }; addEventListener('keydown', key);
    d.addEventListener('click', e => { const b = e.target.closest('button'), v = b && b.dataset.v; if (v === 'x' || e.target === d) end(); else if (v === 'd') down(src, name); else if (v === 's') navigator.share({ files: [f] }).catch(er => { if (er.name !== 'AbortError') d.querySelector('.svh').textContent = 'กดค้างที่รูปแล้วเลือกบันทึกรูป หรือแคปหน้าจอนี้'; }); });
    d.querySelector('button').focus({ preventScroll: true });
  }
  return async (card, back) => { const b = await draw(card), name = 'TCT-' + (card.querySelector('.cd').dataset.code || 'card').replace(/^TCT[- ]*/, '').replace(/[^\w-]+/g, '-') + '.jpg';
    if (touch) return show(b, name, back); const u = URL.createObjectURL(b); down(u, name); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'ok'; };
})();
