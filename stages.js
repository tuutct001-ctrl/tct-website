// สเตจแข่งขัน TCT Trophy: ข้อมูลเริ่มต้น + ตัวแสดงผลบนหน้า trophy.html
// แอดมินแก้ได้ที่หลังบ้าน แท็บ "สเตจ Trophy" (site_settings key "trophy.stages")
window.TCT_STAGES_DEFAULT = [
  { name: 'Lone Rider', tag: 'เต็นท์ กระเป๋า และอุปกรณ์แอดเวนเจอร์ไบค์', tag_en: 'Adventure tents, luggage and bike protection',
    desc: 'Lone Rider แบรนด์อุปกรณ์สำหรับสายแอดเวนเจอร์ไบค์ ทั้งเต็นท์ กระเป๋าติดรถ ไฟ และชุดป้องกันรถ ร่วมเป็นพาร์ทเนอร์สเตจแรกของ TCT Trophy 2026 สเตจเปิดสนามที่นักแข่งต้องตั้งสติ คุมรถให้นิ่งและแม่นตั้งแต่ฐานแรก',
    desc_en: 'Lone Rider makes gear for adventure riders: tents, luggage, lights and bike protection. It partners the first stage of TCT Trophy 2026, where riders have to settle in and ride calm and precise from the very first station.',
    logo: 'partners/lone-rider-dark.png', logo_bg: '#000000', pdesc: 'เต็นท์ กระเป๋า และอุปกรณ์แอดเวนเจอร์ไบค์ · ผู้สนับสนุนสเตจแข่งขัน TCT Trophy', pdesc_en: 'Adventure tents, luggage and bike protection · TCT Trophy stage sponsor' },
  { name: 'Moto Sporting', tag: 'Thai Moto Jersey', tag_en: 'Thai Moto Jersey',
    desc: 'Moto Sporting (Thai Moto Jersey) แบรนด์เสื้อเจอร์ซีย์สำหรับนักบิดโดยคนไทย ออกแบบมาให้ใส่ลุยได้ทั้งวันในสนาม และบอกตัวตนของทีมผ่านลายเสื้อ สเตจนี้ทดสอบความคล่องตัวของนักแข่ง แบบเดียวกับเสื้อที่ต้องขยับตัวได้อย่างอิสระ',
    desc_en: 'Moto Sporting (Thai Moto Jersey) is a Thai jersey brand for riders, made to be worn all day on track and to show off a team’s identity. This stage tests agility, just like a jersey that lets you move freely.',
    logo: 'partners/motosporting.svg', logo_bg: '#000000', pdesc: 'Thai Moto Jersey ผู้ออกแบบและผลิตเสื้อเจอร์ซีย์ · ผู้สนับสนุนสเตจแข่งขัน TCT Trophy', pdesc_en: 'Thai Moto Jersey, jersey design and production · TCT Trophy stage sponsor' },
  { name: 'Hug Sticker', tag: 'สติ๊กเกอร์และกราฟิกแต่งรถ', tag_en: 'Custom stickers and bike graphics',
    desc: 'ฮักสติ๊กเกอร์ งานสติ๊กเกอร์และกราฟิกแต่งรถแบบสั่งทำ ให้รถทุกคันมีเอกลักษณ์ไม่ซ้ำใคร สเตจนี้วัดความแม่นในทุกรายละเอียด เหมือนงานติดสติ๊กเกอร์ที่ต้องเป๊ะทุกเส้น',
    desc_en: 'Hug Sticker makes custom stickers and graphics so every bike looks like no other. This stage rewards precision in every detail, like a decal that has to line up perfectly.',
    logo: 'partners/hug.png', logo_bg: '#000000', perk: 'สูงสุด 15%', perk_en: 'Up to 15%', pdesc: 'ส่วนลดสติกเกอร์แต่งรถและงานออกแบบลาย สำหรับสมาชิก TCT', pdesc_en: 'Off bike stickers and custom graphics for TCT members' },
  { name: 'Motorex', tag: 'น้ำมันหล่อลื่นจากสวิตเซอร์แลนด์', tag_en: 'Swiss lubricants',
    desc: 'MOTOREX น้ำมันหล่อลื่นและผลิตภัณฑ์ดูแลรถจากสวิตเซอร์แลนด์ ที่ทีมแข่งออฟโรดทั่วโลกไว้วางใจ สเตจนี้ต้องการการควบคุมคันเร่งและคลัตช์ที่ลื่นไหล ไม่กระชาก ไม่สะดุด',
    desc_en: 'MOTOREX makes lubricants and bike-care products in Switzerland, trusted by off-road race teams around the world. This stage calls for smooth throttle and clutch control, with no jerks and no stalls.',
    logo: 'partners/motorex.svg', logo_bg: '#009989', perk: 'ฟรี 1 ขวด', perk_en: '1 free bottle', pdesc: 'น้ำยาล้างดิสเบรก สำหรับนักเรียนที่ผ่านหลักสูตร Lv.2+', pdesc_en: 'Brake cleaner for students who have passed Lv.2+' },
  { name: 'ประเสริฐกรุ๊ป', tag: 'พาร์ทเนอร์ TCT Trophy', tag_en: 'TCT Trophy partner',
    desc: 'ประเสริฐกรุ๊ป ร่วมสนับสนุน TCT Trophy 2026 เป็นหนึ่งในสเตจที่นักแข่งต้องใช้ทั้งทักษะและการตัดสินใจ ขอบคุณประเสริฐกรุ๊ปที่ร่วมผลักดันกีฬาแอดเวนเจอร์ไบค์ในภาคอีสาน',
    desc_en: 'Prasert Group supports TCT Trophy 2026 with a stage that demands both skill and good decisions. Thank you, Prasert Group, for helping grow adventure riding in Isan.',
    logo: 'partners/prasert.png', logo_bg: '#000000', perk: 'สูงสุด ฿50,000', perk_en: 'Up to ฿50,000', pdesc: 'ส่วนลดออกรถมอเตอร์ไซค์ในเครือประเสริฐกรุ๊ป ตามเงื่อนไขที่บริษัทกำหนด', pdesc_en: 'Off a new motorcycle from Prasert Group showrooms, company terms apply' },
  { name: 'CSM', tag: 'พาร์ทเนอร์ TCT Trophy', tag_en: 'TCT Trophy partner',
    desc: 'CSM ร่วมเป็นพาร์ทเนอร์สเตจที่ 6 ช่วงครึ่งหลังของการแข่งขันที่ร่างกายเริ่มล้า นักแข่งต้องรักษาสมาธิและความแม่นยำไว้ให้ได้จนจบฐาน',
    desc_en: 'CSM partners stage 6, deep in the second half when riders are getting tired and must keep their focus and precision to the end of the station.',
    logo: 'partners/csm-dark.png', logo_bg: '#000000', perk: 'สูงสุด 30%', perk_en: 'Up to 30%', pdesc: 'ส่วนลดค่าแรงงานซ่อมและเซอร์วิสรถ ที่ TART Motorrad ขอนแก่น by CSM', pdesc_en: 'Off repair and service labour at TART Motorrad Khon Kaen by CSM' },
  { name: 'Alpinestars', tag: 'อุปกรณ์ป้องกันและชุดขับขี่', tag_en: 'Protective gear and riding apparel',
    desc: 'Alpinestars แบรนด์อุปกรณ์ป้องกันและชุดขับขี่จากอิตาลี ก่อตั้งปี 1963 อยู่คู่สนามแข่งระดับโลก ทั้งทางเรียบและออฟโรด สเตจนี้ย้ำว่าความปลอดภัยมาก่อนเสมอ ขี่ให้สุดได้เมื่ออุปกรณ์พร้อม',
    desc_en: 'Alpinestars is an Italian protective-gear and riding-apparel brand founded in 1963, a fixture of world-class racing on road and off-road. This stage is a reminder that safety comes first: you can push hard when your gear is ready.',
    logo: 'partners/alpinestars-outline.png', logo_bg: '#000000', perk: '15%', perk_en: '15%', pdesc: 'นักเรียน TCT ทุกคนใช้ได้ตั้งแต่วันลงทะเบียน ทั้งหน้าร้านและออนไลน์', pdesc_en: 'For every TCT student from the day you enrol, in store and online' },
  { name: 'Bridgestone', tag: 'ยางรถมอเตอร์ไซค์', tag_en: 'Motorcycle tyres',
    desc: 'Bridgestone ยางจากญี่ปุ่นที่นักบิดทั่วโลกไว้วางใจ สเตจปิดท้ายที่ต้องอ่านพื้นผิวให้ขาด และใช้การยึดเกาะของยางให้คุ้มทุกจังหวะ ทั้งการเลี้ยว การเบรก และการออกตัว',
    desc_en: 'Bridgestone is the Japanese tyre brand trusted by riders worldwide. The final stage is about reading the surface and using every bit of grip when turning, braking and pulling away.',
    logo: 'partners/bridgestone-dark.png', logo_bg: '#000000', perk: '15%', perk_en: '15%', pdesc: 'ส่วนลดยาง Bridgestone Battlax ที่ Bridgestone Moto Thailand', pdesc_en: 'Off Bridgestone Battlax tyres at Bridgestone Moto Thailand' }
];

// ช่องพาร์ทเนอร์หน้าแรกใช้รายชื่อเดียวกับสเตจ: logo, logo_bg, perk (ส่วนลด), pdesc (รายละเอียด)
// ข้อมูลที่แอดมินบันทึกไว้ก่อนมีช่องเหล่านี้ จะเติมค่าเริ่มต้นให้ตามชื่อแบรนด์
window.TCT_fillPartner = function (s) {
  function key(n) { return String(n || '').toLowerCase().replace(/[^a-z0-9\u0e00-\u0e7f]/g, ''); }
  var ALIAS = { 'ฮักสติ๊กเกอร์': 'hugsticker', 'ฮักสติกเกอร์': 'hugsticker', 'prasertgroup': 'ประเสริฐกรุ๊ป', 'alpinestar': 'alpinestars', 'bridgestonebattlax': 'bridgestone', 'โลนไรเดอร์': 'lonerider' };
  // ชื่อเดิมที่สะกดผิด (Roll Rider) อาจค้างอยู่ในข้อมูลที่บันทึกไว้
  if (/^(rollrider|โรลไรเดอร์)$/.test(key(s.name))) {
    var L = window.TCT_STAGES_DEFAULT[0]; s.name = L.name;
    ['tag', 'tag_en', 'desc', 'desc_en', 'logo', 'logo_bg', 'pdesc', 'pdesc_en'].forEach(function (f) {
      if (!s[f] || /Roll Rider|^สเตจเปิดสนาม$|^Opening stage$|^ผู้สนับสนุนสเตจแข่งขัน TCT Trophy$|^TCT Trophy stage sponsor$/.test(s[f])) s[f] = L[f];
    });
  }
  var k = key(s.name), d; k = ALIAS[k] || k;
  d = window.TCT_STAGES_DEFAULT.filter(function (x) { return key(x.name) === k; })[0] || {};
  // โลโก้ชุดเดิมที่ถูกเปลี่ยนเป็นพื้นดำแล้ว แต่ชื่อไฟล์ยังค้างในข้อมูลที่บันทึกไว้
  if (/^partners\/(lone-rider\.png|csm\.jpg|alpinestars(-dark)?\.svg|bridgestone\.jpg|thai-moto-jersey\.png)$/.test(s.logo || '')) { s.logo = d.logo; s.logo_bg = d.logo_bg; }
  ['logo', 'logo_bg', 'perk', 'perk_en', 'pdesc', 'pdesc_en'].forEach(function (f) { if (s[f] == null) s[f] = d[f] || ''; });
  return s;
};
window.TCT_logoOk = function (u) { return /^(https:\/\/|partners\/[\w.-]+$)/.test(String(u || '')); };

window.TCT_renderPartners = function (raw) {
  var box = document.getElementById('partnerGrid'); if (!box) return;
  var en = window.TCT_LANG === 'en', list = null;
  try { if (raw) list = JSON.parse(raw); } catch (e) {}
  if (!Array.isArray(list) || !list.length) list = window.TCT_STAGES_DEFAULT;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]; }); }
  box.innerHTML = list.filter(function (s) { return s && s.name && s.show !== false; }).map(function (s) {
    s = window.TCT_fillPartner(s);
    var name = en && s.name === 'ประเสริฐกรุ๊ป' ? 'Prasert Group' : s.name, logo = window.TCT_logoOk(s.logo);
    var perk = en ? (s.perk_en || s.perk) : s.perk, desc = (en ? (s.pdesc_en || s.pdesc) : s.pdesc) || (en ? (s.tag_en || s.tag) : s.tag);
    var bg = /^#[0-9a-f]{6}$/i.test(s.logo_bg || '') ? s.logo_bg : '#ffffff';
    return '<li class="pt"><div class="pt-logo' + (logo ? '' : ' pt-txt') + '"' + (logo ? ' style="background:' + bg + '"' : '') + '>' +
      (logo ? '<img src="' + esc(s.logo) + '" alt="' + esc((en ? 'Logo: ' : 'โลโก้ ') + name) + '" loading="lazy">' : '<b aria-hidden="true">' + esc(name) + '</b>') + '</div>' +
      '<h3>' + esc(name) + '</h3>' + (perk ? '<p class="pt-perk">' + esc(perk) + '</p>' : '') + (desc ? '<p class="pt-d">' + esc(desc) + '</p>' : '') + '</li>';
  }).join('');
};
window.TCT_renderPartners();

window.TCT_renderStages = function (m) {
  var box = document.getElementById('stageList'); if (!box) return;
  var en = window.TCT_LANG === 'en', list = null;
  try { if (m && m['trophy.stages']) list = JSON.parse(m['trophy.stages']); } catch (e) {}
  if (!Array.isArray(list) || !list.length) list = window.TCT_STAGES_DEFAULT;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]; }); }
  function ok(u) { return /^https:\/\//.test(String(u || '')); }
  box.innerHTML = list.filter(function (s) { return s && s.name && s.show !== false; }).map(function (s, i) {
    s = window.TCT_fillPartner(s);
    var imgs = (s.imgs || []).filter(ok).slice(0, 3), n = i + 1, nn = (n < 10 ? '0' : '') + n;
    var tag = en ? (s.tag_en || s.tag) : s.tag, desc = en ? (s.desc_en || s.desc) : s.desc;
    var ph = imgs.length
      ? '<div class="sg-ph n' + imgs.length + '">' + imgs.map(function (u, k) { return '<button type="button" class="sg-im" data-big="' + esc(u) + '" aria-label="' + esc((en ? 'View photo ' : 'ดูรูป ') + (k + 1) + ' · ' + s.name) + '"><img src="' + esc(u) + '" alt="' + esc('Stage ' + n + ' ' + s.name) + '" loading="lazy"></button>'; }).join('') + '</div>'
      : '<div class="sg-ph sg-none" aria-hidden="true"><b>' + nn + '</b></div>';
    return '<article class="stg">' + ph + '<div class="sg-bd"><p class="sg-n"><b>STAGE ' + n + '</b>' + (tag ? ' · ' + esc(tag) : '') + '</p><h3>' + esc(s.name) + '</h3>' +
      (desc ? '<p>' + esc(desc).replace(/\n/g, '<br>') + '</p>' : '') + '</div></article>';
  }).join('');
};

(function () {
  var box = document.getElementById('stageList'); if (!box) return;
  window.TCT_renderStages({});
  var C = window.TCT_CONFIG || {};
  if (/^https:\/\//.test(C.SUPABASE_URL || '') && (C.SUPABASE_ANON_KEY || '').length > 20)
    fetch(C.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/site_settings?select=key,value&key=eq.trophy.stages', { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY } })
      .then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) { if (rows[0] && rows[0].value) window.TCT_renderStages({ 'trophy.stages': rows[0].value }); }).catch(function () {});
  var lb = document.createElement('div'); lb.className = 'sg-lb'; lb.hidden = true; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
  lb.innerHTML = '<img alt=""><button type="button" class="sg-x" aria-label="ปิด">✕</button>';
  document.body.appendChild(lb);
  function close() { lb.hidden = true; document.body.style.overflow = ''; }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-big]'); if (!b) return;
    var im = lb.querySelector('img'); im.src = b.getAttribute('data-big'); im.alt = (b.querySelector('img') || {}).alt || '';
    lb.hidden = false; document.body.style.overflow = 'hidden'; lb.querySelector('.sg-x').focus();
  });
  lb.addEventListener('click', function (e) { if (e.target !== lb.querySelector('img')) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) close(); });
})();

// สไลด์ภาพ TCT Trophy (4 ภาพ เลื่อนอัตโนมัติวนลูป) · แอดมินเปลี่ยนรูปได้ที่ "รูปและราคา" > TCT Trophy · สไลด์ 1–4
(function () {
  var box = document.getElementById('tSlide'); if (!box) return;
  var en = window.TCT_LANG === 'en', imgs = box.querySelectorAll('img'), dots = box.querySelector('.tdots'), cur = 0, timer = null, N = imgs.length;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.querySelector('.tprev').setAttribute('aria-label', en ? 'Previous photo' : 'ภาพก่อนหน้า');
  box.querySelector('.tnext').setAttribute('aria-label', en ? 'Next photo' : 'ภาพถัดไป');
  for (var i = 0; i < N; i++) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-i', i); b.setAttribute('aria-label', (en ? 'Photo ' : 'ภาพที่ ') + (i + 1)); dots.appendChild(b); }
  function show(n) {
    cur = (n + N) % N;
    for (var i = 0; i < N; i++) { imgs[i].classList.toggle('on', i === cur); imgs[i].removeAttribute('loading'); dots.children[i].setAttribute('aria-current', i === cur ? 'true' : 'false'); }
  }
  function play() { stop(); if (!still) timer = setInterval(function () { show(cur + 1); }, 4500); }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  box.querySelector('.tprev').onclick = function () { show(cur - 1); play(); };
  box.querySelector('.tnext').onclick = function () { show(cur + 1); play(); };
  dots.onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) { show(+b.getAttribute('data-i')); play(); } };
  box.addEventListener('mouseenter', stop); box.addEventListener('mouseleave', play);
  box.addEventListener('focusin', stop); box.addEventListener('focusout', play);
  var x0 = null;
  box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { show(cur + (dx < 0 ? 1 : -1)); play(); } });
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : play(); });
  show(0); play();
})();
