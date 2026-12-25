// ฝังวิดีโอในหน้าบทความอัตโนมัติ (ใช้ได้ทุกหน้าที่โหลดไฟล์นี้)
// วิธีใช้: วางลิงก์ไว้ในย่อหน้าของตัวเอง เช่น <p><a href="https://youtu.be/xxxx">ชื่อคลิป</a></p>
// รองรับ YouTube (watch, youtu.be, shorts, live) และวิดีโอ/Reel สาธารณะของ Facebook
// ถ้าเป็น Reel แนวนอน ให้เติม data-wide ในแท็ก a
// ลิงก์ที่อยู่ปนกับข้อความจะไม่ถูกแปลง
(function () {
  function parse(u) {
    try { u = new URL(u); } catch (e) { return null; }
    var h = u.hostname.replace(/^(www|m|web)\./, ''), p = u.pathname, m, id;
    if (h === 'youtu.be') id = p.slice(1).split('/')[0];
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
      if (p === '/watch') id = u.searchParams.get('v');
      else if ((m = p.match(/^\/(shorts|embed|live)\/([^/]+)/))) id = m[2];
    }
    if (id && /^[\w-]{11}$/.test(id)) {
      var t = parseInt(u.searchParams.get('t') || u.searchParams.get('start'), 10);
      return { tall: /^\/shorts\//.test(p), src: 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0' + (t > 0 ? '&start=' + t : '') };
    }
    if (h === 'facebook.com' && /^\/(reel\/\d+|watch\/?$|[^/]+\/videos\/)/.test(p)) {
      var tall = /^\/reel\//.test(p);
      return { tall: tall, fb: true, src: 'https://www.facebook.com/plugins/video.php?show_text=false&href=' + encodeURIComponent(u.href) };
    }
    return null;
  }
  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('article p > a:only-child, article .vid > a'), function (a) {
      var box = a.parentNode;
      if (box.textContent.trim() !== a.textContent.trim() || !box.getClientRects().length) return;
      var v = parse(a.href); if (!v) return;
      if (a.hasAttribute('data-wide')) v.tall = false;
      var w = document.createElement('div'), f = document.createElement('iframe');
      w.className = 'tct-video' + (v.tall ? ' tall' : '');
      f.title = a.textContent.trim(); f.loading = 'lazy'; f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allow = 'accelerometer; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share';
      box.parentNode.insertBefore(w, box);
      f.src = v.src + (v.fb ? '&width=' + w.clientWidth : '');
      w.appendChild(f);
      box.classList.add('tct-video-cap');
      a.target = '_blank'; a.rel = 'noopener';
    });
  }
  var css = document.createElement('style');
  css.textContent = '.tct-video{position:relative;aspect-ratio:16/9;margin:24px auto 8px;border-radius:16px;overflow:hidden;background:#1B1A17}.tct-video.tall{aspect-ratio:9/16;width:100%;max-width:300px}.tct-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.tct-video-cap{text-align:center;font-size:14px}';
  document.head.appendChild(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
