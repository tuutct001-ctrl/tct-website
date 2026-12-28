/* หน้าสินค้า: ตะกร้า ชำระเงิน แนบสลิป
   สินค้าอยู่ในตาราง products, ร้านอยู่ใน shops, คำสั่งซื้อส่งผ่านฟังก์ชัน place_order ซึ่งคิดราคาจากฐานข้อมูลเอง */
(function () {
  const C = window.TCT_CONFIG || {}, base = (C.SUPABASE_URL || '').replace(/\/$/, ''), H = { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY };
  const $ = id => document.getElementById(id), KEY = 'tct-cart', FKEY = 'tct-cart-form';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const safe = u => /^(https:\/\/|tel:|mailto:)/i.test(String(u || '').trim()) ? String(u).trim() : '';
  const B = n => '฿' + Number(n).toLocaleString('en-US'), list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
  const read = (st, k, d) => { try { return JSON.parse(st.getItem(k)) || d; } catch (e) { return d; } }, write = (st, k, v) => { try { st.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let shops = [], prods = [], code = '', // code = รหัส TCT ของคนที่ล็อกอินและมีสิทธิ์ราคานักเรียน (TCT-STUDENT / TCT-ALUMNI = มีสิทธิ์แล้วแต่ยังไม่มีรหัส)
     cart = read(localStorage, KEY, []), form = read(sessionStorage, FKEY, {}), slips = {}, errs = {}, line = 'https://line.me/R/ti/p/@tctadventure', busy = false, msg = '', loadedAt = 0;
  if (!Array.isArray(cart)) cart = [];

  const P = id => prods.find(p => p.id === id), SH = id => shops.find(s => s.id === id);
  const live = s => !!(s && s.open && s.bank_no);
  // สต็อก: null = ไม่นับ, {"": 5} = นับรวม, {"ดำ|XL": 3} = แยกตาม สี|ไซส์ ต้องคิดเหมือน place_order ในฐานข้อมูล
  const skey = (p, c, z) => '' in p.stock ? '' : (list(p.colors).length ? c : '') + '|' + (list(p.sizes).length ? z : '');
  const left = (p, c, z) => p.stock ? p.stock[skey(p, c, z)] || 0 : Infinity;
  const or1 = s => { const L = list(s); return L.length ? L : ['']; };
  const total = p => '' in p.stock ? p.stock[''] : or1(p.colors).reduce((n, c) => n + or1(p.sizes).reduce((m, z) => m + left(p, c, z), 0), 0);
  // ok = พร้อมส่ง, pre = รับพรีออเดอร์, out = หมด
  const vst = (p, c, z) => p.stock && left(p, c, z) > 0 ? 'ok' : p.preorder ? 'pre' : p.stock ? 'out' : 'ok';
  const pst = p => p.stock && total(p) > 0 ? 'ok' : p.preorder ? 'pre' : p.stock ? 'out' : 'ok';
  const isOut = p => p.status === 'สินค้าหมด' || pst(p) === 'out';
  const buyable = p => !!p && p.price > 0 && !p.price_note && !p.url && !isOut(p) && live(SH(p.shop_id));
  const okLine = i => { const p = P(i.id); return buyable(p) && (!p.sizes || list(p.sizes).includes(i.z)) && (!p.colors || list(p.colors).includes(i.c)) && i.q > 0 && i.q < 100; };
  // ราคาโปรโมชัน: ฐานข้อมูลบอกราคาที่ใช้ตอนนี้ (now_price) ราคาปกติเก็บไว้ใน full
  const thDay = d => { const [, m, n] = d.split('-').map(Number); return n + ' ' + ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][m - 1]; };
  const off = p => { const n = Math.floor((p.full - p.price) / p.full * 100); return n ? 'ลด ' + n + '%' : 'ลด ' + B(p.full - p.price); };
  // ราคานักเรียน TCT: ฐานข้อมูลคิดให้ (student_price) และ place_order เช็กสิทธิ์ซ้ำเอง มีเฉพาะเมื่อถูกกว่าราคาที่ขายอยู่
  const reprice = () => prods.forEach(p => { p.stu = p.price_note || p.url ? 0 : p.student_price || 0; p.mine = !!(code && p.stu); p.price = p.mine ? p.stu : p.now_price; p.sale = !p.mine && p.now_price < p.full; });
  // ราคาชุด: sets_now = {"2": 1190, "4": 2190} ราคารวมของ 2 และ 4 ชิ้น คละไซส์และสีได้ best ต้องคิดเหมือน set_total ในฐานข้อมูล
  const best = (p, n) => { const d = [0], S = Object.entries(p.sets_now || {}); for (let i = 1; i <= n; i++) d[i] = Math.min(d[i - 1] + p.price, ...S.filter(([k]) => k <= i).map(([k, v]) => d[i - k] + v)); return d[n]; };
  const setsOf = p => Object.keys(p.sets_now || {}).map(Number).filter(n => best(p, n) < p.price * n).sort((a, b) => a - b), unit = p => /^เสื้อ/.test(p.name) ? 'ตัว' : 'ชิ้น';
  const setOff = L => [...new Set(L.map(i => i.id))].map(id => { const p = P(id), n = L.reduce((a, i) => a + (i.id === id ? i.q : 0), 0); return { p, n, off: p.price * n - best(p, n) }; }).filter(x => x.off > 0);
  const who = () => M.ready.then(me => me ? M.rpc('my_tct_code') : '').catch(() => '').then(c => { code = c || ''; reprice(); });
  function stuBox() {
    if (!prods.some(p => p.stu && buyable(p))) return '';
    const b = (t, x) => `<div class="tct-box" id="stuBox"><div><h3>${t}</h3><p class="sub">${x}</p></div>`;
    if (code) return b('คุณได้ราคานักเรียน TCT แล้ว', (/^TCT-(STUDENT|ALUMNI)$/.test(code) ? '' : `<span>รหัส</span> <b data-no-tr>${esc(code)}</b> `) + '<span>ใช้ได้กับสินค้าที่มีป้ายราคานักเรียน</span>') + '</div>';
    if (ME) return b('เป็นนักเรียน TCT ใช่ไหม', '<span>สมัครเรียนและชำระครบแล้ว ใช้ราคานักเรียนได้เลย ถ้าราคายังไม่เปลี่ยน ให้ขอเชื่อมใบสมัครกับบัญชีนี้</span>') + '<div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn btn-gold" href="member.html#old">เชื่อมใบสมัครเรียน</a><a class="btn btn-line" href="alumni.html">ศิษย์เก่ายืนยันตัว</a></div></div>';
    return M.box('นักเรียน TCT ได้ราคาพิเศษ', 'เข้าระบบก่อนซื้อ ถ้ายืนยันตัวแล้ว ราคาจะเปลี่ยนให้เอง', 'stuBox');
  }
  // จัดตะกร้าให้พอดีกับสต็อก: บอกว่ารายการไหนเป็นพรีออเดอร์ และลดจำนวนที่เกินของที่มี คืน true ถ้าต้องลด
  function fit() {
    const used = {}; let cut = false;
    cart = cart.filter(i => {
      const p = P(i.id); i.pre = !!p.preorder; if (!p.stock) return true;
      const k = p.id + '\n' + skey(p, i.c, i.z), a = Math.max(0, left(p, i.c, i.z) - (used[k] || 0));
      if (a >= i.q) i.pre = false; else if (!p.preorder) { i.q = a; cut = true; }
      if (!i.pre) used[k] = (used[k] || 0) + i.q;
      return i.q > 0;
    });
    return cut;
  }
  const count = () => cart.reduce((n, i) => n + i.q, 0), sum = L => L.reduce((n, i) => n + P(i.id).price * i.q, 0) - setOff(L).reduce((n, x) => n + x.off, 0);
  const save = () => write(localStorage, KEY, cart);
  const variant = i => [i.c ? 'สี' + i.c : '', i.z ? 'ไซส์ ' + i.z : ''].filter(Boolean).join(' · ');
  const groups = () => shops.map(s => { const L = cart.filter(i => P(i.id).shop_id === s.id), sub = L.length ? sum(L) : 0, ship = L.some(i => !P(i.id).ship_incl) ? s.ship : 0; return { s, L, sub, ship, total: sub + ship }; }).filter(g => g.L.length);

  // ---------- หน้าร้าน ----------
  // ลิงก์แยก: shop.html?shop=kp (ตัวย่อร้าน) เปิดเฉพาะร้านนั้น, shop.html?p=รหัสสินค้า เปิดสินค้านั้นก่อน แล้วตามด้วยของอื่นในร้านเดียวกัน
  const Q = new URLSearchParams(location.search), wantP = Q.get('p') || '', wantS = (Q.get('shop') || '').toLowerCase();
  if (wantP || wantS) $('hero').hidden = true;
  const tag = p => p.brand || p.url ? p.status : isOut(p) ? 'สินค้าหมด' : pst(p) === 'pre' ? 'พรีออเดอร์' : p.status;
  const pre = p => 'พรีออเดอร์' + (p.pre_note ? ' · ' + esc(p.pre_note) : '');
  function photo(p) {
    const im = [p.img, p.img2].map(safe).filter(Boolean);
    if (!im.length) return '<div class="im"><img src="logo.png" alt="" style="object-fit:contain;padding:22%;opacity:.5"></div>';
    return `<div class="im"><div class="sl">${im.map((u, n) => `<button type="button" class="zoom" data-a="zoom" data-id="${esc(p.id)}" aria-label="ดูรูปใหญ่"><img src="${esc(u)}" alt="${esc(p.name)}${n ? ' รูปที่ 2' : ''}" loading="lazy"></button>`).join('')}</div>${im.length > 1 ? '<div class="dots"><button type="button" data-a="dot" data-n="0" aria-label="รูปที่ 1" aria-current="true"></button><button type="button" data-a="dot" data-n="1" aria-label="รูปที่ 2"></button></div>' : ''}${tag(p) ? `<span class="tag">${esc(tag(p))}</span>` : ''}${p.mine ? '<span class="tag tc">ราคานักเรียน</span>' : ''}${p.sale ? `<span class="tag dc">${off(p)}</span>` : ''}</div>`;
  }
  function card(p, solo) {
    const id = esc(p.id), can = buyable(p), out = isOut(p) && !p.brand && !p.url || p.status === 'สินค้าหมด', url = safe(p.url) || line, ext = !!safe(p.url), Z = list(p.sizes), Cl = list(p.colors);
    const price = p.price > 0 ? (p.price_note ? esc(p.price_note) + ' ' : '') + B(p.price) : p.price_note ? esc(p.price_note) : 'สอบถามราคา';
    const St = can ? setsOf(p) : [], u = unit(p);
    const long = !solo && p.descr.length > 110 || !solo && p.descr.split('\n').length > 3;
    return `<article class="prod${solo ? ' solo' : ''}" data-p="${id}">${photo(p)}<div class="bd">${p.brand ? `<p class="by">พาร์ทเนอร์${p.brand !== 'พาร์ทเนอร์' ? ' · ' + esc(p.brand) : ''}</p>` : ''}<h3>${solo ? esc(p.name) : `<a href="?p=${encodeURIComponent(p.id)}">${esc(p.name)}</a>`}</h3>${p.sale || p.mine ? `<p class="was"><span>ราคาปกติ</span> <s>${B(p.full)}</s></p>` : ''}<p class="pr">${price}</p>` +
      (p.sale ? `<p class="till">${p.sale_to ? 'ราคาพิเศษถึง ' + thDay(p.sale_to) : 'ราคาพิเศษช่วงนี้'}</p>` : '') +
      (p.mine ? `<p class="st">ประหยัด ${B(p.full - p.price)}</p>` : p.stu ? `<p class="st">นักเรียน TCT ${B(p.stu)}</p>${can && stuBox() ? `<button type="button" class="more" data-a="stu">${ME ? 'ยืนยันตัวรับราคานี้' : 'เข้าระบบรับราคานี้'}</button>` : ''}` : '') +
      (can && p.ship_incl ? '<p class="st">ราคานี้รวมค่าส่งแล้ว</p>' : '') +
      (p.descr ? `<p class="ds${long ? ' cut' : ''}">${esc(p.descr).replace(/\n/g, '<br>')}</p>${long ? '<button type="button" class="more" data-a="more">อ่านเพิ่ม</button>' : ''}` : '') +
      (p.student && !(p.stu && /ลด\s*\d+\s*%/.test(p.student)) ? `<p class="st">นักเรียน TCT: ${esc(p.student)}</p>` : '') +
      (St.length && !solo ? `<p class="setl">${St.map(n => `<span>${n} ${u} ${B(best(p, n))}</span>`).join('')}</p>` : '') +
      (St.length && p.sets_to ? `<p class="till">ราคาชุดถึง ${thDay(p.sets_to)}</p>` : '') +
      (St.length ? solo ? `<div class="sets" role="group" aria-label="เลือกจำนวน">${[1, ...St].map(n => `<button type="button" data-a="set" data-n="${n}"><span>${n} ${u}</span><b>${B(best(p, n))}</b><small>${n > 1 ? `ตก${u}ละ ${B(Math.round(best(p, n) / n))}` : p.full > p.price ? 'ปกติ ' + B(p.full) : '&nbsp;'}</small></button>`).join('')}</div><div class="rows"></div><p class="kv setT"></p><p class="st left"></p><p class="err" role="alert" hidden></p><button type="button" class="btn btn-gold" data-a="adds" data-id="${id}"></button>`
          : `<a class="btn btn-gold" href="?p=${encodeURIComponent(p.id)}">เลือกชุด</a>`
        : can ? `<div class="sel">${Cl.length ? `<select data-c aria-label="เลือกสี">${Cl.length > 1 ? '<option value="">เลือกสี</option>' : ''}${Cl.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select>` : ''}${Z.length ? `<select data-z aria-label="เลือกไซส์">${Z.length > 1 ? '<option value="">เลือกไซส์</option>' : ''}${Z.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select>` : ''}</div><p class="st left" role="status"></p><p class="err" role="alert" hidden></p><button type="button" class="btn btn-gold" data-a="add" data-id="${id}">ใส่ตะกร้า</button>`
        : out ? '<span class="btn btn-line off">สินค้าหมด</span>'
        : `<a class="btn btn-line" href="${esc(url)}" target="_blank" rel="noopener">${ext ? 'ไปที่ร้านพาร์ทเนอร์' : /line\.me|lin\.ee/i.test(url) ? 'สั่งซื้อทาง LINE' : 'สั่งซื้อ / สอบถาม'}</a>`) + '</div></article>';
  }
  // ปรับตัวเลือกไซส์ สี จำนวนที่เหลือ และปุ่ม ตามสต็อกของแบบที่เลือก
  function sync(k) {
    const p = P(k.dataset.p), b = k.querySelector('[data-a=add]'); if (!b) return;
    const C1 = k.querySelector('[data-c]'), Z1 = k.querySelector('[data-z]'), Cs = or1(p.colors), Zs = or1(p.sizes);
    const best = L => L.includes('ok') ? 'ok' : L.includes('pre') ? 'pre' : 'out', mark = { ok: '', pre: p.stock ? ' (พรีออเดอร์)' : '', out: ' (หมด)' };
    const paint = (sel, f) => { if (!sel) return; [...sel.options].forEach(o => { if (!o.value) return; const t = f(o.value); o.textContent = o.value + mark[t]; o.disabled = t === 'out'; }); if (sel.selectedOptions[0] && sel.selectedOptions[0].disabled) { const n = [...sel.options].find(o => !o.value || !o.disabled); sel.value = n ? n.value : ''; } };
    paint(C1, c => best(Zs.map(z => vst(p, c, z)))); const c = C1 ? C1.value : '';
    paint(Z1, z => best((c || !C1 ? [c] : Cs).map(x => vst(p, x, z)))); const z = Z1 ? Z1.value : '';
    const full = (!C1 || c) && (!Z1 || z), t = full ? vst(p, c, z) : pst(p), n = p.stock ? full ? left(p, c, z) : total(p) : 0;
    k.querySelector('.left').innerHTML = t === 'pre' ? pre(p) : p.stock ? `เหลือ ${n} ชิ้น` : '';
    b.dataset.t = b.textContent = t === 'pre' ? 'สั่งพรีออเดอร์' : 'ใส่ตะกร้า';
  }
  // ตัวเลือกแบบชุดในหน้าสินค้า: เลือกไซส์และสีแยกทีละชิ้น
  function drawSet(k, n) {
    const p = P(k.dataset.p), u = unit(p), box = k.querySelector('.rows'), was = [...box.children].map(r => [...r.querySelectorAll('select')].map(s => s.value));
    const L = (t, a, x, at) => a.length ? `<select ${at} aria-label="${t}${u}ที่ ${x + 1}">${a.length > 1 ? `<option value="">${t}</option>` : ''}${a.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select>` : '';
    n = n || Math.max(...setsOf(p)); k.dataset.n = n;
    const Cl = list(p.colors), Z = list(p.sizes);
    box.innerHTML = Cl.length || Z.length ? Array.from({ length: n }, (_, x) => `<div class="rowi"><span>${u}ที่ ${x + 1}</span>${L('เลือกสี', Cl, x, 'data-sc')}${L('เลือกไซส์', Z, x, 'data-sz')}</div>`).join('') : '';
    [...box.children].forEach((r, x) => [...r.querySelectorAll('select')].forEach((s, y) => { if (was[x] && was[x][y]) s.value = was[x][y]; }));
    k.querySelectorAll('[data-a=set]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === n));
    const t = best(p, n), save = p.full * n - t; k.querySelector('.setT').innerHTML = `<span>${save > 0 ? 'ประหยัด ' + B(save) : ''}</span><b>${B(t)}</b>`;
    const b = k.querySelector('[data-a=adds]'); b.dataset.t = b.textContent = `ใส่ตะกร้า ${n} ${u}`; syncSet(k);
  }
  function syncSet(k) {
    const p = P(k.dataset.p), mark = { ok: '', pre: p.stock ? ' (พรีออเดอร์)' : '', out: ' (หมด)' };
    k.querySelectorAll('.rowi').forEach(r => { const c = r.querySelector('[data-sc]'), z = r.querySelector('[data-sz]'); if (z) [...z.options].forEach(o => { if (!o.value) return; const t = c && !c.value ? 'ok' : vst(p, c ? c.value : '', o.value); o.textContent = o.value + mark[t]; o.disabled = t === 'out'; if (o.selected && o.disabled) z.value = ''; }); });
    k.querySelector('.left').innerHTML = pst(p) === 'pre' ? pre(p) : p.stock ? `เหลือ ${total(p)} ชิ้น` : '';
  }
  function addSet(k, b) {
    const er = k.querySelector('.err'), R = [...k.querySelectorAll('.rowi')], bad = R.map(r => [...r.querySelectorAll('select')].find(s => !s.value)).filter(Boolean), old = JSON.stringify(cart), stop = t => { er.textContent = t; er.hidden = false; };
    k.querySelectorAll('.rowi select').forEach(s => s.toggleAttribute('aria-invalid', bad.includes(s)));
    if (bad.length) { stop('เลือกให้ครบทุก' + unit(P(b.dataset.id)) + 'ก่อน'); bad[0].focus(); return; }
    for (let x = 0; x < +k.dataset.n; x++) {
      const g = s => { const e = R[x] && R[x].querySelector(s); return e ? e.value : ''; }, i = { id: b.dataset.id, z: g('[data-sz]'), c: g('[data-sc]'), q: 1 }, y = cart.find(j => j.id === i.id && j.z === i.z && j.c === i.c);
      if (full(y || Object.assign({}, i, { q: 0 }))) { cart = JSON.parse(old); stop('ของเหลือไม่พอตามไซส์ที่เลือก'); return; }
      if (y) y.q++; else cart.push(i);
    }
    er.hidden = true; fit(); save(); drawBar(); b.textContent = 'ใส่ตะกร้าแล้ว'; setTimeout(() => { b.textContent = b.dataset.t; }, 1500);
  }
  const sub = s => s.id === 'tct' ? 'ขายและส่งโดยทีม TCT' : 'ร้านพาร์ทเนอร์ ขายและส่งโดยร้านโดยตรง', logo = s => safe(s.img) || (s.id === 'tct' ? 'logo.png' : '');
  const byLink = () => { const p = P(wantP); return p ? SH(p.shop_id) : wantS ? shops.find(s => s.id === wantS || String(s.prefix).toLowerCase() === wantS) : null; };
  function drawShop() {
    const one = byLink(), hot = one && P(wantP), grid = L => `<div class="pgrid">${L.map(p => card(p)).join('')}</div>`;
    const sec = (n, su, img, L, u) => L.length ? `<section class="store"><div class="hd">${img ? `<img src="${esc(img)}" alt="">` : ''}<div><h2>${u ? `<a href="?shop=${esc(u)}">${esc(n)}</a>` : esc(n)}</h2><p class="muted">${su}</p></div></div>${grid(L)}</section>` : '';
    $('hero').hidden = !!one; $('stuNote').hidden = !!one && one.id !== 'tct';
    let html;
    if (one) {
      const L = prods.filter(p => p.shop_id === one.id && !p.brand && p !== hot), im = logo(one); document.title = (hot ? hot.name + ' | ' : '') + one.name;
      html = `<div class="shead">${im ? `<img src="${esc(im)}" alt="">` : ''}<div><h1>${hot ? `<a href="?shop=${esc(String(one.prefix).toLowerCase())}">${esc(one.name)}</a>` : esc(one.name)}</h1><p class="muted">${sub(one)}</p></div></div>` +
        (wantP && !hot ? '<p class="empty" style="margin:0 0 24px">สินค้านี้ยังไม่เปิดขายตอนนี้</p>' : '') +
        (hot ? card(hot, true) + (L.length ? `<h2 class="more2">สินค้าอื่นของร้านนี้</h2>${grid(L)}` : '') : L.length ? grid(L) : '<p class="empty">ร้านนี้กำลังเตรียมสินค้า</p>') + '<p class="allp"><a class="btn btn-line" href="shop.html">ดูสินค้าทุกร้าน</a></p>';
    } else html = shops.map(s => sec(s.name, sub(s), logo(s), prods.filter(p => p.shop_id === s.id && !p.brand), String(s.prefix).toLowerCase())).join('') +
      sec('แบรนด์พาร์ทเนอร์', 'ซื้อหรือสอบถามกับแบรนด์โดยตรง', '', prods.filter(p => p.brand));
    if (html) html = stuBox() + html;
    $('shop').innerHTML = html || '<p class="empty">กำลังเตรียมสินค้า ติดตามได้ที่เพจ TCT Thailand หรือทัก LINE สอบถามได้เลย</p>';
    document.querySelectorAll('.prod').forEach(k => k.querySelector('.sets') ? drawSet(k) : sync(k));
    document.querySelectorAll('.sl').forEach(s => s.addEventListener('scroll', () => { const n = Math.round(s.scrollLeft / s.clientWidth); s.parentNode.querySelectorAll('.dots button').forEach((b, i) => b.toggleAttribute('aria-current', i === n)); }, { passive: true }));
  }
  function drawBar() {
    const n = count(), on = n && !location.hash.startsWith('#cart') && !$('shopView').hidden; $('cbar').hidden = !on; document.body.classList.toggle('hasbar', !!on);
    if (n) $('cbarT').innerHTML = `<span>ตะกร้า</span> ${n} <span>ชิ้น</span> <b>${B(sum(cart))}</b>`;
  }

  // ---------- ตะกร้า ----------
  // สมาชิกเลือกที่อยู่ที่บันทึกไว้ หรือส่งไปที่อยู่ใหม่ (pick = -1)
  const M = window.TCT_MEMBER; let ME = null, pick = -1, aMsg = '', aBusy = false;
  const saved = () => ME && ME.addresses.length ? ME.addresses : null;
  function useAddr(i) { const a = saved()[i]; pick = i; form = { name: a.name, phone: a.phone, address: a.addr, zip: a.zip, line_id: ME.profile.line || '' }; write(sessionStorage, FKEY, form); }
  function addrs() {
    const L = saved(); if (!L) return '';
    return L.map((a, i) => `<label class="ad"><input type="radio" name="ad" data-ad="${i}"${pick === i ? ' checked' : ''}><span><b data-no-tr>${esc(a.n || 'ที่อยู่')}</b>${i ? '' : '<span class="tg">ที่อยู่หลัก</span>'}<br><span class="muted" data-no-tr>${esc(a.name)} · ${esc(a.phone)}<br>${esc(a.addr)} ${esc(a.zip)}</span></span></label>`).join('') +
      `<label class="ad"><input type="radio" name="ad" data-ad="-1"${pick < 0 ? ' checked' : ''}><span><b>เพิ่มที่อยู่ใหม่</b></span></label>`;
  }
  const keepBox = () => ME && pick < 0 && ME.addresses.length < 10 ? `<p style="margin-top:16px"><button type="button" class="btn btn-line" data-a="keep"${aBusy ? ' disabled' : ''}>${aBusy ? 'กำลังบันทึก...' : 'บันทึกที่อยู่นี้'}</button></p><p class="muted">ถ้าไม่ได้กด ระบบจะบันทึกให้ตอนส่งคำสั่งซื้อ</p>` : '';
  const v = k => String(form[k] || '').trim(), one = s => String(s || '').replace(/\s+/g, ' ').trim();
  function checkAddr() {
    if (!v('name')) errs.name = 'กรอกชื่อผู้รับ';
    if (v('phone').replace(/\D/g, '').length < 9) errs.phone = 'กรอกเบอร์โทรให้ครบ';
    if (v('address').length < 5) errs.address = 'กรอกที่อยู่';
    if (!/^\d{5}$/.test(v('zip'))) errs.zip = 'ใส่ตัวเลข 5 หลัก';
    return !(errs.name || errs.phone || errs.address || errs.zip);
  }
  const toBad = () => { const b = document.querySelector('#cart [aria-invalid]'); b.scrollIntoView({ block: 'center' }); (b.matches('label') ? b.querySelector('input') : b).focus({ preventScroll: true }); };
  const same = a => ME.addresses.findIndex(x => ['name', 'phone', 'addr', 'zip'].every(k => one(x[k]) === one(a[k])));
  // บันทึกที่อยู่ลงบัญชีสมาชิก คืนลำดับของที่อยู่นั้น (มีอยู่แล้วไม่เพิ่มซ้ำ)
  function keep(a) {
    const L = ME.addresses, i = same(a);
    if (i >= 0) return Promise.resolve(i); if (L.length >= 10) return Promise.reject(new Error('full'));
    return M.save(null, L.concat(Object.assign({ n: L.length ? 'ที่อยู่ ' + (L.length + 1) : 'บ้าน' }, a))).then(() => ME.addresses.length - 1);
  }
  function startAddr() { const p = ME.profile; form = { name: p.name || p.eng || '', phone: p.phone || '', line_id: p.line || '' }; write(sessionStorage, FKEY, form); }
  const fld = (k, l, x) => `<label class="f"><span>${l}</span><input id="f-${k}" data-f="${k}" value="${esc(form[k])}" ${x || ''}${errs[k] ? ' aria-invalid="true"' : ''}>${errs[k] ? `<span class="err">${errs[k]}</span>` : ''}</label>`;
  const full = i => { const p = P(i.id); return i.q > 98 || !!p.stock && !p.preorder && cart.filter(x => x.id === i.id && skey(p, x.c, x.z) === skey(p, i.c, i.z)).reduce((n, x) => n + x.q, 0) >= left(p, i.c, i.z); };
  function drawCart() {
    const G = groups(), el = $('cart');
    if (!G.length) { el.innerHTML = `<h1 tabindex="-1">ตะกร้าว่างอยู่</h1><p class="muted">${msg || 'เลือกสินค้าที่อยากได้ก่อน แล้วกลับมาชำระเงินตรงนี้'}</p><p><a class="btn btn-gold" href="#shop">เลือกสินค้า</a></p>`; return; }
    el.innerHTML = `<p><a class="btn btn-line" href="#shop">← เลือกสินค้าต่อ</a></p><h1 tabindex="-1">ตะกร้าและชำระเงิน</h1>${msg ? `<p class="err" role="alert">${msg}</p>` : ''}${ME ? '' : M.box('เป็นสมาชิกแล้วใช่ไหม', 'เข้าระบบเพื่อใช้ที่อยู่ที่บันทึกไว้ หรือซื้อต่อโดยไม่เป็นสมาชิกก็ได้')}<div class="ccols"><div>` +
      G.map(g => `<div class="box"><h2>${esc(g.s.name)}</h2>${g.L.map(i => { const p = P(i.id), n = cart.indexOf(i); return `<div class="li"><img src="${esc(safe(p.img) || 'logo.png')}" alt=""><div><b>${esc(p.name)}</b><p class="muted">${esc(variant(i))}${variant(i) ? ' · ' : ''}${B(p.price)}${p.price < p.full ? ` <s>${B(p.full)}</s>` : ''}</p>${p.mine ? '<p class="stl">ราคานักเรียน TCT</p>' : ''}${i.pre ? `<p class="prel">${pre(p)}</p>${p.stock && left(p, i.c, i.z) > 0 ? `<p class="muted">มีของพร้อมส่ง ${left(p, i.c, i.z)} ชิ้น สั่งเกินนี้จะเป็นพรีออเดอร์ทั้งรายการ</p>` : ''}` : ''}</div><div class="qty"><button type="button" data-a="q" data-n="${n}" data-d="-1" aria-label="ลดจำนวน">−</button><b>${i.q}</b><button type="button" data-a="q" data-n="${n}" data-d="1" aria-label="เพิ่มจำนวน"${full(i) ? ' disabled' : ''}>+</button></div></div>`; }).join('')}${setOff(g.L).map(x => `<p class="kv setoff"><span>ราคาชุด ${x.n} ${unit(x.p)}</span><b>−${B(x.off)}</b></p>`).join('')}</div>`).join('') +
      `<div class="box"><h2>ส่งไปที่ไหน</h2>${aMsg ? `<p class="${aMsg === 'ok' ? 'muted' : 'err'}" role="status">${aMsg === 'ok' ? 'บันทึกที่อยู่แล้ว' : aMsg}</p>` : ''}${addrs()}<div${pick >= 0 ? ' hidden' : ''}><div class="two">${fld('name', 'ชื่อผู้รับ', 'autocomplete="name" maxlength="120"')}${fld('phone', 'เบอร์โทร', 'type="tel" autocomplete="tel" maxlength="30"')}</div><label class="f"><span>ที่อยู่</span><textarea id="f-address" data-f="address" rows="3" maxlength="400" autocomplete="street-address" placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด"${errs.address ? ' aria-invalid="true"' : ''}>${esc(form.address)}</textarea>${errs.address ? `<span class="err">${errs.address}</span>` : ''}</label><div class="two">${fld('zip', 'รหัสไปรษณีย์', 'inputmode="numeric" maxlength="5" autocomplete="postal-code"')}${fld('line_id', 'LINE ID (ถ้ามี)', 'maxlength="60"')}</div>${keepBox()}</div></div></div><div>` +
      G.map(g => { const s = slips[g.s.id], id = esc(g.s.id); return `<div class="box"><h2><span>โอนเงินให้</span> ${esc(g.s.name)}</h2><p class="kv"><span>ค่าสินค้า</span><b>${B(g.sub)}</b></p><p class="kv"><span>ค่าส่ง</span><b>${g.ship ? B(g.ship) : g.L.every(i => P(i.id).ship_incl) ? 'รวมในราคาแล้ว' : 'ฟรี'}</b></p><p class="kv tt"><span>ยอดโอน</span><b>${B(g.total)}</b></p><div class="bank"><p class="muted">${esc(g.s.bank)}</p><p class="no">${esc(g.s.bank_no)}</p><p data-no-tr>${esc(g.s.bank_owner)}</p><button type="button" class="btn btn-line sm" data-a="copy" data-id="${id}">คัดลอกเลขบัญชี</button></div><label class="drop"${errs['s_' + g.s.id] ? ' aria-invalid="true"' : ''}><input type="file" accept="image/*,application/pdf" data-slip="${id}">${s ? `${s.url ? `<img src="${s.url}" alt="">` : ''}<span><b>แนบสลิปแล้ว</b><br><span class="muted">กดเพื่อเปลี่ยน</span></span>` : '<b>แนบสลิปโอนเงิน</b>'}</label>${s && s.total !== g.total ? '<p class="err">ยอดเปลี่ยนหลังแนบสลิป ตรวจว่าโอนครบแล้ว</p>' : ''}${errs['s_' + g.s.id] ? `<p class="err">${errs['s_' + g.s.id]}</p>` : ''}</div>`; }).join('') +
      `<button type="button" class="btn btn-gold send" data-a="send"${busy ? ' disabled' : ''}>${busy ? 'กำลังส่ง...' : 'ส่งคำสั่งซื้อ'}</button><p class="err" role="alert" id="cmsg">${Object.keys(errs).length ? '<span>ยังกรอกไม่ครบ</span>' : ''}</p><p class="muted">ชื่อ เบอร์โทร และที่อยู่ จะส่งให้ร้านที่ขายสินค้าเพื่อจัดส่งเท่านั้น</p></div></div>`;
  }
  function done(res, asMember) {
    $('cart').innerHTML = `<h1 tabindex="-1">ได้รับคำสั่งซื้อแล้ว</h1><p class="muted">ร้านจะตรวจสลิปแล้วจัดส่ง จดหรือแคปหน้าจอเลขคำสั่งซื้อไว้ถามสถานะได้</p><div class="donel">${res.map(r => `<div class="box"><p class="muted">${esc((SH(r.shop) || {}).name)}</p><p class="kv tt"><b data-no-tr>${esc(r.code)}</b><b>${B(r.total)}</b></p></div>`).join('')}</div>${asMember ? '<p><a class="btn btn-line" href="member.html">ดูสถานะในหน้าสมาชิก</a></p>' : M.box('จำที่อยู่นี้ไว้ใช้ครั้งหน้าไหม', 'กดครั้งเดียว ไม่ต้องตั้งรหัสผ่าน แล้วดูสถานะคำสั่งซื้อได้เอง')}<p><a class="btn btn-gold" href="${esc(line)}" target="_blank" rel="noopener">ทัก LINE ทีมงาน</a> <a class="btn btn-line" href="#shop">เลือกสินค้าต่อ</a></p>`;
    scrollTo(0, 0); $('cart').querySelector('h1').focus({ preventScroll: true });
  }

  // ---------- ส่งคำสั่งซื้อ ----------
  function shrink(f) {
    if (f.type === 'application/pdf') return f.size <= 5242880 ? Promise.resolve([f, 'pdf', 'application/pdf']) : Promise.reject(new Error('file'));
    return new Promise((ok, bad) => {
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(b => b ? ok([b, 'jpg', 'image/jpeg']) : bad(new Error('file')), 'image/jpeg', .85);
      };
      im.onerror = () => { URL.revokeObjectURL(u); bad(new Error('file')); }; im.src = u;
    });
  }
  function upload(s, id) {
    if (s.path) return Promise.resolve(s.path);
    return shrink(s.file).then(([b, ext, type]) => {
      const d = new Date();
      const path = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + id + '.' + ext;
      return fetch(base + '/storage/v1/object/slips/' + path, { method: 'POST', headers: Object.assign({ 'Content-Type': type }, H), body: b }).then(r => { if (!r.ok) throw new Error('net'); return s.path = path; });
    });
  }
  function send() {
    if (busy) return; errs = {}; msg = aMsg = ''; const G = groups();
    if (!checkAddr()) pick = -1; // ที่อยู่ที่บันทึกไว้ไม่ครบ เปิดช่องให้แก้
    G.forEach(g => { if (!slips[g.s.id]) errs['s_' + g.s.id] = 'แนบสลิปก่อนส่งคำสั่งซื้อ'; });
    if (Object.keys(errs).length) { drawCart(); toBad(); return; }
    busy = true; drawCart(); let asMember = false;
    const body = { name: v('name'), phone: v('phone'), address: v('address'), zip: v('zip'), line_id: v('line_id'), items: cart.map(i => ({ id: i.id, z: i.z, c: i.c, q: i.q, pre: !!i.pre })), slips: {}, expect: {} };
    G.forEach(g => { body.expect[g.s.id] = g.total; });
    window.TCT_GUARD.open(Math.min(20, G.length), M.uuid).then(t => Promise.all(G.map((g, i) => upload(slips[g.s.id], t[i] || M.uuid()).then(p => { body.slips[g.s.id] = p; }))))
      .then(() => ME ? M.auth() : null)
      .then(mh => { asMember = !!mh; return fetch(base + '/rest/v1/rpc/place_order', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, mh || H), body: JSON.stringify({ p: body }) }); })
      .then(r => r.json().then(j => { if (!r.ok) throw new Error(j.message || 'net'); return j; }))
      .then(res => {
        const a = { name: body.name, phone: body.phone, addr: body.address, zip: body.zip };
        if (!asMember) M.pending({ slips: Object.values(body.slips), addr: Object.assign({ n: 'บ้าน' }, a) });
        const kept = asMember && pick < 0 ? keep(a) : null;
        busy = false; cart = []; save(); slips = {}; form = {}; write(sessionStorage, FKEY, form); done(res, asMember); if (saved()) useAddr(0);
        if (kept) kept.then(() => { if (saved()) useAddr(0); }, e => { const x = $('cart').querySelector('.donel'); if (x) x.insertAdjacentHTML('afterend', `<p class="err" role="alert">${e.message === 'full' ? 'ที่อยู่ในบัญชีครบ 10 ที่แล้ว ลบที่ไม่ใช้ได้ในหน้าสมาชิก' : 'สั่งซื้อสำเร็จ แต่บันทึกที่อยู่ไม่ได้ เพิ่มเองได้ในหน้าสมาชิก'}</p>`); }); })
      .catch(e => {
        busy = false; const back = ' หรือทัก LINE @tctadventure / โทร 096-225-3346';
        const T = { busy: 'ตอนนี้มีคนส่งเข้ามามากผิดปกติ รอสักครู่แล้วลองใหม่ ถ้าโอนเงินแล้วทัก LINE @tctadventure ได้เลย', file: 'เปิดไฟล์สลิปไม่ได้ ใช้ไฟล์ JPG, PNG หรือ PDF ไม่เกิน 5 MB', stock: 'สินค้าบางรายการเพิ่งหมดหรือเหลือไม่พอ ตรวจตะกร้าอีกครั้ง ถ้าโอนเงินไปแล้วทัก LINE @tctadventure', changed: 'ราคาหรือสินค้าเพิ่งเปลี่ยน ตรวจตะกร้าอีกครั้ง ถ้าโอนเงินไปแล้วทัก LINE @tctadventure', closed: 'ร้านนี้ปิดรับคำสั่งซื้อชั่วคราว ถ้าโอนเงินไปแล้วทัก LINE @tctadventure' };
        const t = T[e.message] || 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง' + back;
        if (e.message === 'stock' || e.message === 'changed' || e.message === 'closed') return who().then(load).then(() => { msg = t; drawShop(); drawCart(); scrollTo(0, 0); }).catch(() => { drawCart(); $('cmsg').textContent = t; });
        drawCart(); $('cmsg').textContent = t;
      });
  }

  // ---------- โหลดและสลับหน้า ----------
  function load() {
    const get = q => fetch(base + '/rest/v1/' + q, { headers: H, cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('net'); return r.json(); });
    return Promise.all([get('shops?select=id,prefix,name,img,open,sort,ship,bank,bank_no,bank_owner&order=sort,id'), get('products?select=*,now_price,student_price,sets_now&show=eq.true&order=sort,id'), get('site_settings?select=value&key=eq.shops.order').catch(() => [])]).then(([s, p, o]) => {
      // ลำดับร้านที่ตั้งจากหลังบ้าน (รายชื่อ id) ร้านที่ไม่อยู่ในรายชื่อต่อท้าย
      let ord = []; try { ord = JSON.parse(o[0].value); } catch (e) {} if (!Array.isArray(ord)) ord = [];
      const at = x => { const i = ord.indexOf(x.id); return i < 0 ? 1e6 : i; };
      loadedAt = Date.now(); shops = s.sort((a, b) => at(a) - at(b)); prods = p.map(x => Object.assign(x, { full: x.price })); reprice(); const n = cart.length; cart = cart.filter(okLine); const cut = fit(); if (n !== cart.length || cut) msg = cut ? 'สินค้าบางรายการเหลือไม่พอ จึงปรับจำนวนในตะกร้าให้' : 'สินค้าบางรายการในตะกร้าไม่มีขายแล้ว จึงเอาออกให้'; save();
    });
  }
  function route() {
    const c = location.hash === '#cart'; $('shopView').hidden = c; $('cart').hidden = !c;
    if (c) {
      drawCart(); scrollTo(0, 0); window.TCT_GUARD.mount($('cart'));
      // เช็กสต็อกและราคาล่าสุดก่อนลูกค้าโอนเงิน
      if (cart.length && Date.now() - loadedAt > 15000) { const old = JSON.stringify([shops, prods]); load().then(() => { if (JSON.stringify([shops, prods]) === old || busy) return; drawShop(); if (location.hash === '#cart') drawCart(); }).catch(() => {}); }
    } else { msg = ''; errs = {}; if (location.hash === '#shop') byLink() ? scrollTo(0, 0) : $('shop').scrollIntoView(); }
    drawBar();
  }
  window.TCT_renderShop = function (m) {
    const c = window.TCT_CONTACT || {}, f = (c.buttons || [])[0]; line = safe(m['shop.order']) || (f && safe(f.url)) || line; if (prods.length) drawShop();
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'set') drawSet(b.closest('.prod'), +b.dataset.n);
    else if (a === 'adds') addSet(b.closest('.prod'), b);
    else if (a === 'add') {
      const k = b.closest('.prod'), z = k.querySelector('[data-z]'), c = k.querySelector('[data-c]'), er = k.querySelector('.err'), bad = [c, z].find(x => x && !x.value);
      if (bad) { er.textContent = bad === c ? 'เลือกสีก่อน' : 'เลือกไซส์ก่อน'; er.hidden = false; bad.focus(); return; }
      const i = { id: b.dataset.id, z: z ? z.value : '', c: c ? c.value : '', q: 1 }, x = cart.find(y => y.id === i.id && y.z === i.z && y.c === i.c);
      if (full(Object.assign({}, x || i, x ? {} : { q: 0 }))) { er.textContent = 'ใส่ตะกร้าครบจำนวนที่เหลือแล้ว'; er.hidden = false; return; }
      if (x) x.q++; else cart.push(i); fit(); save(); drawBar(); b.textContent = 'ใส่ตะกร้าแล้ว'; setTimeout(() => { b.textContent = b.dataset.t; }, 1500);
    } else if (a === 'q') { const i = cart[+b.dataset.n], n = b.dataset.n, d = b.dataset.d; i.q = Math.min(99, i.q + +d); if (i.q < 1) cart.splice(+n, 1); fit(); save(); msg = ''; drawCart(); const x = document.querySelector(`[data-a=q][data-n="${n}"][data-d="${d}"]`); if (x) x.focus({ preventScroll: true }); }
    else if (a === 'stu') { const x = $('stuBox'); x.scrollIntoView({ behavior: 'smooth', block: 'center' }); const f = x.querySelector('button,a'); if (f) f.focus({ preventScroll: true }); }
    else if (a === 'send') send();
    else if (a === 'keep') {
      if (aBusy || busy) return; errs = {}; aMsg = ''; if (!checkAddr()) { drawCart(); toBad(); return; }
      aBusy = true; drawCart();
      keep({ name: v('name'), phone: v('phone'), addr: v('address'), zip: v('zip') }).then(i => { aMsg = 'ok'; const l = form.line_id; useAddr(i); if (l) { form.line_id = l; write(sessionStorage, FKEY, form); } }, () => { aMsg = 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'; }).then(() => { aBusy = false; if (!busy && !$('cart').hidden) { drawCart(); const x = $('cart').querySelector('[name=ad]:checked, [data-a=keep]'); if (x) x.focus({ preventScroll: true }); } });
    }
    else if (a === 'copy') Promise.resolve().then(() => navigator.clipboard.writeText(SH(b.dataset.id).bank_no.replace(/\D/g, ''))).then(() => { b.textContent = 'คัดลอกแล้ว'; }, () => { b.textContent = 'กดค้างที่เลขเพื่อคัดลอก'; });
    else if (a === 'more') { const o = b.previousElementSibling.classList.toggle('cut'); b.textContent = o ? 'อ่านเพิ่ม' : 'ย่อ'; }
    else if (a === 'dot') { const s = b.closest('.im').querySelector('.sl'); s.scrollTo({ left: s.clientWidth * +b.dataset.n, behavior: 'smooth' }); }
    else if (a === 'zoom') { const p = P(b.dataset.id); $('zoomI').innerHTML = [p.img, p.img2].map(safe).filter(Boolean).map(u => `<img src="${esc(u)}" alt="${esc(p.name)}">`).join(''); $('zoom').showModal(); $('zoom').scrollTop = 0; }
    else if (a === 'unzoom') $('zoom').close();
  });
  $('zoom').addEventListener('click', e => { if (e.target === $('zoom')) $('zoom').close(); });
  document.addEventListener('input', e => {
    const t = e.target, k = t.dataset.f; if (t.matches('[data-z],[data-c]')) { const k = t.closest('.prod'); k.querySelector('.err').hidden = true; sync(k); }
    if (t.matches('[data-sz],[data-sc]')) { t.removeAttribute('aria-invalid'); syncSet(t.closest('.prod')); }
    if (!k) return; form[k] = t.value; write(sessionStorage, FKEY, form); if (errs[k]) { delete errs[k]; t.removeAttribute('aria-invalid'); const x = t.parentNode.querySelector('.err'); if (x) x.remove(); }
  });
  document.addEventListener('change', e => {
    if (e.target.dataset.ad) { const i = +e.target.dataset.ad; errs = {}; aMsg = ''; if (i >= 0) useAddr(i); else { pick = -1; startAddr(); } drawCart(); const x = document.querySelector(`[data-ad="${i}"]`); if (x) x.focus({ preventScroll: true }); return; }
    const k = e.target.dataset.slip, f = e.target.files && e.target.files[0]; if (!k || !f) return;
    if (slips[k] && slips[k].url) URL.revokeObjectURL(slips[k].url);
    slips[k] = { file: f, url: /^image\//.test(f.type) ? URL.createObjectURL(f) : '', total: groups().find(g => g.s.id === k).total }; delete errs['s_' + k]; drawCart();
  });
  addEventListener('hashchange', route);
  M.ready.then(me => { ME = me; if (ME && !form.address) saved() ? useAddr(0) : !form.name && startAddr(); else if (saved()) pick = same({ name: v('name'), phone: v('phone'), addr: v('address'), zip: v('zip') }); if (shops.length && !$('cart').hidden && !busy) drawCart(); }).catch(() => {});
  // รอเช็กสิทธิ์นักเรียนไม่เกิน 2.5 วินาที จะได้ไม่เห็นราคากระพริบ ถ้าช้ากว่านั้นค่อยเปลี่ยนราคาให้ทีหลัง
  let drawn = false; const mine = who().then(() => { if (!drawn || busy) return; drawShop(); if (!$('cart').hidden) drawCart(); drawBar(); });
  Promise.all([load(), Promise.race([mine, new Promise(ok => setTimeout(ok, 2500))])]).then(() => { drawn = true; drawShop(); route(); }).catch(() => { $('shop').innerHTML = `<p class="empty">โหลดสินค้าไม่สำเร็จ ลองรีเฟรชหน้า หรือทัก LINE สอบถามได้เลย</p>`; });
})();
