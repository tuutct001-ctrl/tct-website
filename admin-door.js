/* ทางลัดเข้าหลังบ้านของแอดมิน: ดับเบิลคลิก (แตะ 2 ครั้ง) หรือกดค้าง 0.5 วินาที ที่โลโก้เหลืองบนแถบเมนู ใช้ร่วมกันทุกหน้า
   เป็นแค่ทางลัดไปหน้า admin.html ยังต้องใส่รหัสผ่านตามปกติ */
(function () {
  var HOLD = 500, DOUBLE = 320;
  var el = document.querySelector('[data-admin-hold], .brand img'); if (!el) return;
  var link = el.closest('a'), hold = null, single = null, sx = 0, sy = 0, touch = false, fired = false;
  // กันเมนูลิงก์/รูปของ iPhone เด้งมาบัง และกันจอซูมตอนแตะ 2 ครั้ง
  [el, link].forEach(function (n) { if (n) n.style.cssText += ';-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation'; });
  function stopHold() { clearTimeout(hold); hold = null; }
  function stopSingle() { clearTimeout(single); single = null; }
  function open() { fired = true; stopHold(); stopSingle(); location.href = 'admin.html'; }

  el.addEventListener('pointerdown', function (e) {
    stopHold(); fired = false; if (e.button !== 0 || !e.isPrimary || e.ctrlKey) return;
    sx = e.clientX; sy = e.clientY; touch = e.pointerType !== 'mouse';
    hold = setTimeout(function () { if (navigator.vibrate) navigator.vibrate(30); open(); }, HOLD);
  });
  el.addEventListener('pointermove', function (e) { if (hold && (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12)) stopHold(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { el.addEventListener(t, stopHold); });
  el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  // Android ส่ง contextmenu ตอนกดค้างราว 0.5 วินาทีพอดี ให้นับเป็นกดค้างด้วย
  el.addEventListener('contextmenu', function (e) { if (hold && touch) open(); if (touch) e.preventDefault(); });

  el.addEventListener('click', function (e) {
    if (fired) { e.preventDefault(); return; }
    // คีย์บอร์ด หรือกดพร้อม Ctrl/Cmd/Shift เพื่อเปิดแท็บใหม่ ให้ทำงานตามปกติ
    if (!e.detail || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (single) { open(); return; }
    // คลิกครั้งเดียว: รอดูว่ามีคลิกที่สองไหม ถ้าไม่มีก็ไปตามลิงก์เดิม
    single = setTimeout(function () { single = null; if (link) location.href = link.href; }, DOUBLE);
  });
  window.addEventListener('pagehide', function () { stopHold(); stopSingle(); });
})();
