// แถบบนมือถือ (จอกว้างไม่เกิน 760px) ตามที่ลูกพี่ตู่สั่ง 28 ธ.ค. 2026
// แถวบน: โลโก้+ชื่อ · สมัครเรียน · ศิษย์เก่า · EN · ไอคอนล็อกอินขวาสุด
// แถวล่าง: เรียน · ทริป & กิจกรรม · Trophy · สินค้า · พาร์ทเนอร์ · Avengers · ข่าว   จอคอมแก้แค่ระยะห่าง
// วางไว้ต่อจาก </header> ทันที ให้แถบขึ้นถูกตั้งแต่แรก · ปุ่ม EN มาจาก i18n.js ไอคอนล็อกอินมาจาก member.js ลำดับจัดด้วย order ในนี้
(function () {
  var hdr = document.querySelector('header'), nav = hdr && hdr.querySelector('nav'), go = hdr && hdr.querySelector('a[href*="register.html"]');
  if (!nav || !go) return;
  var SHORT = [[/trophy/, 'Trophy', 'Trophy'], [/avengers/, 'Avengers', 'Avengers'], [/trips/, 'ทริป', 'Trips']];
  var css = document.createElement('style');
  css.textContent = '.mt-s,a.mt-al{display:none}@media(max-width:760px){' +
    'header>div:first-child{display:grid!important;grid-template-columns:minmax(0,1fr) auto auto auto auto;align-items:center;gap:0 5px!important;padding-top:6px!important;padding-bottom:0!important}' +
    'header>div:first-child>a:first-child{padding-right:0!important;gap:6px!important;min-width:0}' +
    'header>div:first-child>a:first-child img{width:32px!important;height:32px!important;flex:none}' +
    'header>div:first-child>a:first-child>span,header .brand b{font-size:11px!important;letter-spacing:.02em!important;line-height:1.3!important;white-space:nowrap}' +
    'header>div:first-child>a:first-child span span,header .brand small{font-size:8px!important;letter-spacing:0!important;white-space:nowrap}' +
    'header>div>a.mt-al{display:inline-flex;align-items:center;position:relative;box-sizing:border-box;height:30px;padding:0 9px;border:1px solid #E3C565;border-radius:999px;color:#E3C565;font-size:13px;font-weight:600;line-height:1;white-space:nowrap;text-decoration:none}' +
    'header>div>a.mt-al[aria-current]{background:#E3C565;color:#14130F}' +
    'header>div>a.mt-go{position:relative!important;top:auto!important;right:auto!important;margin:0!important;min-height:0!important;height:30px;box-sizing:border-box;padding:0 10px!important;display:inline-flex;align-items:center;font-size:13px!important;line-height:1;white-space:nowrap}' +
    'header>div>a.mt-go::after,header>div>a.mt-al::after{content:"";position:absolute;inset:-7px 0}' +
    'header .tct-lang{position:static!important;width:25px!important;min-width:0!important;height:44px!important;padding:0!important;margin:0!important;border:0!important;font-size:12px!important;letter-spacing:0!important}' +
    'header .tct-mem{position:static!important;display:grid!important;place-items:center;border:0!important;background:none!important;width:28px!important;min-width:0!important;height:32px!important;padding:0!important;margin:0!important;box-shadow:none!important}header .tct-mem svg{width:22px!important;height:22px!important}header .tct-mem span{display:none!important}' +
    'header>div>a.mt-go{order:1}header>div>a.mt-al{order:2}header .tct-lang{order:3!important}header .tct-mem{order:4!important}header nav{order:5!important}' +
    'header nav{grid-column:1/-1;grid-row:2;width:auto!important;margin:0 -5px!important;padding:0!important;box-sizing:border-box!important;display:flex!important;flex-wrap:nowrap!important;gap:0!important;overflow:visible!important}' +
    'header nav a{flex:1 1 auto!important;padding:0!important;min-height:42px;display:inline-flex!important;align-items:center;justify-content:center;font-size:13px!important;white-space:nowrap}' +
    'header nav a.nav-al,header nav .mt-f{display:none!important}header nav .mt-s{display:inline}header nav a[href$="#news"]{order:9}' +
    'header nav a[aria-current]{color:#E3C565!important}}' +
    '@media(min-width:390px) and (max-width:760px){header nav .mt-w .mt-f{display:inline!important}header nav .mt-w .mt-s{display:none}}' +
    '@media(max-width:389px){header>div:first-child{column-gap:4px!important}header>div:first-child>a:first-child>span,header .brand b{white-space:normal!important}header>div:first-child>a:first-child span span,header>div:first-child>a:first-child br,header .brand small{display:none!important}}' +
    '@media(max-width:345px){header>div:first-child>a:first-child>span{display:none!important}header nav a{font-size:12.500px!important}}';
  // จอคอมกว้าง: เมนูอยู่แถวเดียวกับปุ่ม ต้องพอดีแม้ชื่อสมาชิกยาว ไม่งั้นปุ่มศิษย์เก่าท้ายแถวโดนตัดขอบ
  css.textContent += '@media(min-width:1321px){header nav.main{column-gap:12px!important}header .tct-mem{max-width:112px}}';
  document.head.appendChild(css);
  go.classList.add('mt-go');
  var en = window.TCT_LANG === 'en', al = nav.querySelector('.nav-al');
  SHORT.forEach(function (s, i) {
      var a = Array.prototype.filter.call(nav.querySelectorAll('a'), function (x) { return s[0].test(x.getAttribute('href')); })[0]; if (!a) return;
      var f = document.createElement('span'), t = document.createElement('span'); f.className = 'mt-f'; t.className = 'mt-s'; t.setAttribute('data-no-tr', '');
      while (a.firstChild) f.appendChild(a.firstChild);
      t.textContent = en ? s[2] : s[1]; a.appendChild(f); a.appendChild(t); if (i === 2 && !en) a.classList.add('mt-w');
    });
    if (al) {
      var c = document.createElement('a'); c.className = 'mt-al'; c.href = al.getAttribute('href'); c.setAttribute('data-no-tr', ''); c.textContent = en ? 'Alumni' : 'ศิษย์เก่า';
      if (al.hasAttribute('aria-current')) c.setAttribute('aria-current', 'page');
      go.parentNode.insertBefore(c, go);
    }
})();
