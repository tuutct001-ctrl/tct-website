// ธีมตามเทศกาลของเว็บ TCT · คริสต์มาสเปิดเองทุกปี 1 ธ.ค. ถึง 6 ม.ค. แล้วกลับเป็นธีมปกติเอง (ช่วงวันเดียวกับบัตร TCT ใน tct-card.js)
// ดูตัวอย่างนอกช่วง: เติม ?theme=xmas หรือ ?theme=normal ท้ายที่อยู่เว็บ · ต้องโหลดใน <head> เพื่อให้สีขึ้นถูกตั้งแต่แรก
(function () {
  var q = /[?&]theme=(xmas|normal)\b/.exec(location.search), now = new Date(), m = now.getMonth(), d = now.getDate();
  if (!(q ? q[1] === 'xmas' : m === 11 || (m === 0 && d < 7))) return;
  var root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('xmas');

  // ---------- สี: เปลี่ยนเฉพาะ "พื้นหลัง" โทนดำน้ำตาลของเว็บเป็นเขียวป่าสนกลางคืน ตัวหนังสือและปุ่มทองไม่เปลี่ยน ----------
  var HEX = { '1B1A17': '#143429', '2A251A': '#1F4636', '24211A': '#1C4133', '171614': '#112E25', '14130F': '#0F2A22', '151412': 'rgba(23,66,53,.42)', '26241F': '#1F4A3B', '161512': '#102B23' };
  function tint(css) {
    return css.replace(/(?:background(?:-color|-image)?|--(?:bg|s1|s2))\s*:[^;}]*/gi, function (b) {
      return b.replace(/#([0-9a-f]{6})\b/gi, function (x, h) { return HEX[h.toUpperCase()] || (/^0E0E0C$/i.test(h) ? '#0A211A' : x); })
        .replace(/rgba\(\s*14\s*,\s*14\s*,\s*12\s*,/g, 'rgba(10,33,26,');
    });
  }
  function paint(e) {
    if (e.nodeType !== 1 || (e.closest && e.closest('.mc'))) return;
    var s = e.getAttribute('style'), t;
    if (s && s.indexOf('background') > -1 && (t = tint(s)) !== s) e.setAttribute('style', t);
  }
  function sheets() {
    Array.prototype.forEach.call(document.querySelectorAll('style:not([data-xm])'), function (s) {
      if (document.readyState === 'loading' && !s.nextSibling) return; // ยังโหลดไม่จบ รอรอบหน้า
      s.setAttribute('data-xm', ''); var t = tint(s.textContent); if (t !== s.textContent) s.textContent = t;
    });
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (r) { r.addedNodes.forEach(function (n) {
      if (n.nodeType !== 1) return; paint(n);
      Array.prototype.forEach.call(n.querySelectorAll('[style*="background"]'), paint);
    }); });
    sheets();
  }).observe(root, { childList: true, subtree: true });

  var css = document.createElement('style'); css.setAttribute('data-xm', '');
  css.textContent = [
    'html.xmas{background:#0A211A}',
    'html.xmas body,html.xmas body>div[style*="min-height: 100vh"]{background:transparent!important}',
    '.xm-snow{position:fixed;left:0;top:0;width:100%;height:100vh;height:100lvh;z-index:-1;pointer-events:none}',
    '.xm-snow.in{position:absolute;top:0;height:100%;z-index:auto}.hero>.xm-snow.in,.av-cover>.xm-snow.in{z-index:1}',
    '.av-cover{position:relative}',
    // สายไฟใต้แถบเมนู เลื่อนไปกับหน้า ไม่ตามมาบังตัวหนังสือ
    '.xm-lights{position:relative;height:0;z-index:6;pointer-events:none}.xm-lights svg{position:absolute;left:0;top:-2px;width:100%;height:40px;overflow:hidden}',
    '.xm-lights g{animation:xmtw 2.6s ease-in-out infinite}.xm-lights g:nth-of-type(2n){animation-delay:-1.3s}@keyframes xmtw{50%{opacity:.4}}',
    // หมวกซานตาบนโลโก้
    '.xm-hat{position:absolute;pointer-events:none;width:32px;left:-9px;top:-9px;transform:rotate(-20deg);filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))}',
    // ฉากท้ายหน้า
    '.xm-end{position:relative;overflow:hidden;height:clamp(300px,30vw,420px);text-align:center;color:#FFF8E6;pointer-events:none}',
    '.xm-end p{position:relative;z-index:1;margin:0;padding:28px 20px 0;font:600 clamp(22px,2.6vw,34px)/1.4 Anuphan,sans-serif;text-wrap:balance}.xm-end p small{display:block;margin-top:4px;font:400 16px/1.6 "IBM Plex Sans Thai",sans-serif;color:#CFE3DB}',
    '.xm-end .sc{position:absolute;left:0;bottom:0;width:100%;height:78%;object-fit:cover;object-position:50% 100%}',
    '.xm-end .st{position:absolute;bottom:10px;left:0;width:clamp(150px,15vw,210px);animation:xmride 26s linear infinite}@keyframes xmride{from{transform:translateX(-230px)}to{transform:translateX(100vw)}}',
    '@media(prefers-reduced-motion:reduce){.xm-lights g,.xm-end .st{animation:none}.xm-end .st{left:calc(50% - 90px)}}',
    '@media print{.xm-snow,.xm-lights,.xm-hat,.xm-end{display:none}}'
  ].join('\n');
  document.head.appendChild(css);

  // ---------- หิมะ: วาดหลังเนื้อหาเสมอ ไม่ทับตัวหนังสือหรือปุ่ม ----------
  var layers = [], raf = 0, last = 0;
  function layer(c, dens) {
    var L = { c: c, x: c.getContext('2d'), w: 0, h: 0, f: [], on: true, dens: dens };
    L.size = function () {
      var w = c.clientWidth, h = c.clientHeight, r = Math.min(window.devicePixelRatio || 1, 2);
      if (!w || !h || (w === L.w && Math.abs(h - L.h) < 160)) return; // แถบที่อยู่ของมือถือหด/ขยาย ไม่ต้องวาดใหม่
      L.w = w; L.h = h; c.width = w * r; c.height = h * r; L.x.setTransform(r, 0, 0, r, 0, 0); L.f = [];
      for (var i = 0, n = Math.min(150, Math.round(w * h / dens)); i < n; i++) {
        var z = Math.random(); // ใกล้-ไกล
        L.f.push({ x: Math.random() * w, y: Math.random() * h, r: .8 + z * z * 2.6, v: 14 + z * 34, a: .28 + z * .5, p: Math.random() * 6.3, s: 5 + z * 12 });
      }
      L.draw(0, 0);
    };
    L.draw = function (dt, t) {
      var x = L.x; x.clearRect(0, 0, L.w, L.h); x.fillStyle = '#fff';
      L.f.forEach(function (f) {
        f.y += f.v * dt; if (f.y > L.h + 5) { f.y = -5; f.x = Math.random() * L.w; }
        x.globalAlpha = f.a; x.beginPath(); x.arc(f.x + Math.sin(t / 1700 + f.p) * f.s, f.y, f.r, 0, 6.3); x.fill();
      });
    };
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { L.on = e[e.length - 1].isIntersecting; }).observe(c);
    layers.push(L); L.size();
  }
  function tick(t) {
    raf = requestAnimationFrame(tick);
    if (t - last < 30) return; // ราว 30 ภาพต่อวินาที พอดีตาและไม่กินแบต
    var dt = Math.min(.1, (t - last) / 1000); last = t;
    layers.forEach(function (L) { if (L.on && L.w) L.draw(dt, t); });
  }
  function run() { cancelAnimationFrame(raf); if (!still && !document.hidden) raf = requestAnimationFrame(tick); }
  function canvas(cls) { var c = document.createElement('canvas'); c.className = 'xm-snow' + cls; c.setAttribute('aria-hidden', 'true'); return c; }
  function img(src, cls) { var i = new Image(); i.src = src; i.alt = ''; i.className = cls; i.draggable = false; return i; }

  function lights() {
    var W = 1800, step = 150, wire = 'M0 3', b = '', C = ['#FFD84D', '#FF6B5E', '#7BE0A0', '#8FD3FF'], n = 0;
    for (var x = 0; x < W; x += step) {
      wire += 'q' + step / 2 + ' 26 ' + step + ' 0';
      [.17, .5, .83].forEach(function (k) {
        var bx = x + step * k, by = 3 + 52 * k * (1 - k), c = C[n++ % 4];
        b += '<g><circle cx="' + bx + '" cy="' + (by + 8) + '" r="11" fill="' + c + '" opacity=".2"/><rect x="' + (bx - 2) + '" y="' + (by - 1) + '" width="4" height="5" rx="1" fill="#071712"/><ellipse cx="' + bx + '" cy="' + (by + 8) + '" rx="3.8" ry="5" fill="' + c + '"/></g>';
      });
    }
    var e = document.createElement('div'); e.className = 'xm-lights'; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = '<svg viewBox="0 0 ' + W + ' 40" preserveAspectRatio="xMidYMin slice"><path d="' + wire + '" fill="none" stroke="#071712" stroke-width="2"/>' + b + '</svg>';
    return e;
  }

  function start() {
    sheets();
    var bg = canvas(''); document.body.insertBefore(bg, document.body.firstChild); layer(bg, 9500);
    var hero = document.getElementById('top'), c;
    if (hero) { c = canvas(' in'); hero.insertBefore(c, hero.lastElementChild); layer(c, 8000); }
    else if ((hero = document.querySelector('.hero, .av-cover')) && hero.querySelector('img') && getComputedStyle(hero).position === 'relative' && getComputedStyle(hero.querySelector('img')).position !== 'static' || (hero && hero.className === 'av-cover')) {
      c = canvas(' in'); hero.appendChild(c); layer(c, 8000);
    }
    var hdr = document.querySelector('header');
    if (hdr) {
      hdr.parentNode.insertBefore(lights(), hdr.nextSibling);
      var logo = hdr.querySelector('[data-admin-hold], .brand img');
      if (logo) { logo.parentNode.style.position = 'relative'; logo.parentNode.appendChild(img('xmas/hat.svg', 'xm-hat')); }
    }
    var year = now.getFullYear() + (m === 11 ? 1 : 0), en = window.TCT_LANG === 'en', greet = m === 11 && d < 27;
    var end = document.createElement('div'); end.className = 'xm-end'; end.setAttribute('data-no-tr', '');
    var p = document.createElement('p'), s = document.createElement('small');
    p.textContent = en ? (greet ? 'Merry Christmas & Happy New Year ' : 'Happy New Year ') + year : (greet ? 'สุขสันต์วันคริสต์มาส และสวัสดีปีใหม่ ' : 'สวัสดีปีใหม่ ') + year;
    s.textContent = en ? 'Ride safe, from all of us at TCT' : 'ขี่ปลอดภัยทุกเส้นทาง จากทีมงาน TCT'; p.appendChild(s);
    end.appendChild(p); end.appendChild(img('xmas/scene.svg', 'sc')); end.appendChild(img('xmas/santa.svg', 'st'));
    var foot = document.querySelector('footer');
    if (foot) foot.parentNode.insertBefore(end, foot); else { var ct = document.getElementById('contact'); if (ct) ct.insertBefore(end, ct.lastElementChild); }
    addEventListener('resize', function () { layers.forEach(function (L) { L.size(); }); });
    document.addEventListener('visibilitychange', run); run();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
