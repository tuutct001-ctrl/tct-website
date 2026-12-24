/* อีเมลยืนยันนักเรียน: สร้างหัวข้อและเนื้ออีเมลจากใบสมัคร ใช้ในหลังบ้าน (admin.html)
   ข้อความหลักแก้จากหลังบ้าน เก็บใน site_settings key "mail" ค่าด้านล่างใช้เมื่อยังไม่เคยบันทึก
   การส่งจริงทำที่ Supabase function "send-confirm" รหัสอีเมลอยู่ใน Supabase เท่านั้น ห้ามใส่ในไฟล์นี้ */
window.TCT_MAIL = (function () {
  var DEF = {
    subject: 'ยืนยันการสมัครเรียน {คอร์ส} · TCT Adventure Park Thailand',
    open: 'ขอบคุณที่เลือกเรียนกับเรา ทีมงาน TCT Adventure Park Thailand ดีใจมากที่จะได้ต้อนรับคุณเข้าเรียน {คอร์ส} กับเรา\n\nเราได้รับการชำระเงินและจองที่นั่งให้คุณเรียบร้อยแล้ว สรุปข้อมูลการสมัครอยู่ด้านล่างนี้ครับ',
    prep: 'หมวกกันน็อกเต็มใบ\nถุงมือ\nรองเท้าขี่รถ\nพักผ่อนให้เพียงพอก่อนวันเรียน',
    close: 'ไม่ว่าคุณจะเพิ่งเริ่มขี่ทางฝุ่น หรืออยากเก่งขึ้นอีกขั้น ครูฝึกของเราพร้อมดูแลคุณตลอดการเรียน\n\nเตรียมร่างกายและหัวใจให้พร้อม แล้วมารับประสบการณ์ดี ๆ เพื่อนร่วมทางใหม่ ๆ และความมั่นใจที่จะพาคุณไปได้ไกลกว่าเดิม แล้วพบกันที่สนามครับ'
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function baht(n) { return Number(n).toLocaleString('en-US') + ' บาท'; }
  function parse(raw) {
    var o = null, d = Object.assign({}, DEF); try { o = raw ? JSON.parse(raw) : null; } catch (e) {}
    if (o) Object.keys(d).forEach(function (k) { if (typeof o[k] === 'string') d[k] = o[k]; });
    return d;
  }
  /* o = { r: ใบสมัคร, when: วันเรียน, cohort, time, place, map, contact: [[ชื่อ, ค่า]], text: ข้อความ, pay: { kind: 'full'|'deposit', paid, total } } */
  function build(o) {
    var r = o.r, d = r.details || {}, p = o.pay, rent = r.bike_option === 'เช่ารถ TCT';
    // จ่ายแค่มัดจำ: ข้อความเดียวกันต้องไม่บอกว่าชำระเงินครบ (ใช้ได้ทั้งข้อความเริ่มต้นและข้อความที่แอดมินบันทึกไว้)
    function paidText(s) { return p.kind === 'deposit' ? s.replace(/ได้รับการชำระเงินและ/g, 'ได้รับเงินมัดจำแล้ว และ').replace(/ได้รับการชำระเงิน/g, 'ได้รับเงินมัดจำ') : s; }
    function fill(s) { return paidText(String(s || '')).replace(/\{ชื่อ\}/g, r.full_name || '').replace(/\{คอร์ส\}/g, r.course || ''); }
    var course = [['คอร์ส', r.course], ['รุ่น', o.cohort], ['วันเรียน', o.when || 'ทีมงานจะแจ้งยืนยันอีกครั้ง'], ['เวลาลงทะเบียน', o.time], ['สถานที่', o.place],
      ['รถที่ใช้เรียน', rent ? 'เช่ารถ TCT' + (r.bike_model ? ' · ' + r.bike_model : '') : r.bike_option === 'ใช้รถตัวเอง' ? 'ใช้รถตัวเอง' + (d.own || r.bike_model ? ' · ' + (d.own || r.bike_model) : '') : '']];
    // รายการเช่าอุปกรณ์อยู่ใน lines (หน้าเว็บและหลังบ้านขึ้นต้นด้วย "เช่า")
    var lines = Array.isArray(d.lines) ? d.lines : [], gear = lines.filter(function (x) { return /^เช่า/.test(x.n) && !/^เช่ารถ/.test(x.n) && x.n !== 'เช่า ' + r.bike_model && x.n !== 'เช่า' + r.bike_model; });
    if (gear.length) course.push(['อุปกรณ์ที่เช่า', gear.map(function (x) { return x.n.replace(/^เช่า\s*/, '') + (x.s ? ' (' + x.s + ')' : ''); }).join(', ')]);
    var shirt = [['เสื้อแถมฟรี 1 ตัว', d.shirt ? 'ไซส์ ' + d.shirt : ''], ['เสื้อที่ซื้อเพิ่ม', d.extra ? d.extra + ' ตัว' + (d.extra_sizes ? ' · ไซส์ ' + d.extra_sizes : '') : '']];
    var me = [['ชื่อ-นามสกุล', r.full_name], ['ชื่อบนใบประกาศ', d.eng], ['เบอร์โทร', r.phone], ['LINE ID', r.line_id], ['รหัสนักเรียน', r.student_code]];
    var money = [['ยอดรวม', p.total != null ? baht(p.total) : '']];
    if (p.kind === 'deposit') money.push(['ชำระมัดจำแล้ว', baht(p.paid)], ['ยอดคงเหลือ', p.total != null ? baht(Math.max(0, p.total - p.paid)) : 'ทีมงานจะแจ้งให้ทราบ']);
    else money.push(['สถานะ', 'ชำระครบแล้ว ขอบคุณครับ']);
    var prep = fill(o.text.prep).split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    var F = "font-family:'IBM Plex Sans Thai',Sarabun,'Noto Sans Thai',Tahoma,Arial,sans-serif;";
    function para(s) { return fill(s).split(/\n\s*\n/).map(function (x) { return x.trim() ? '<p style="margin:0 0 16px;font-size:16px;line-height:1.7;color:#2A2822">' + esc(x.trim()).replace(/\n/g, '<br>') + '</p>' : ''; }).join(''); }
    function box(t, rows, last) {
      rows = rows.filter(function (x) { return x[1]; }); if (!rows.length) return '';
      return '<h2 style="margin:28px 0 6px;font-size:18px;line-height:1.4;color:#1B1A17">' + t + '</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">' +
        rows.map(function (x, i) { var b = last && i === rows.length - 1; return '<tr><td width="38%" valign="top" style="padding:10px 12px 10px 0;border-top:1px solid #E6E1D6;font-size:15px;line-height:1.5;color:#6B665C">' + esc(x[0]) + '</td><td valign="top" style="padding:10px 0;border-top:1px solid #E6E1D6;font-size:' + (b ? 17 : 15) + 'px;line-height:1.5;color:#1B1A17;font-weight:' + (b ? 700 : 600) + ';word-break:break-word">' + esc(x[1]) + '</td></tr>'; }).join('') + '</table>';
    }
    var html = '<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(fill(o.text.subject)) + '</title></head>' +
      '<body style="margin:0;padding:0;background:#EFEBE2"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFEBE2"><tr><td align="center" style="padding:20px 10px">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden;' + F + '">' +
      '<tr><td align="center" bgcolor="#0E0E0C" style="background:#0E0E0C;padding:28px 24px 30px"><img src="https://tctadventure.com/logo.png" width="84" height="84" alt="TCT Adventure Park Thailand" style="display:block;border:0;margin:0 auto 14px">' +
      '<div style="font-size:26px;line-height:1.4;font-weight:700;color:#E3C565">ยินดีต้อนรับสู่คลาสเรียนของเรา</div><div style="font-size:16px;line-height:1.6;color:#F2EEE6;padding-top:4px">ยืนยันการสมัครเรียบร้อยแล้ว</div></td></tr>' +
      '<tr><td style="padding:28px 24px 32px"><p style="margin:0 0 16px;font-size:18px;font-weight:700;line-height:1.5;color:#1B1A17">สวัสดีครับ คุณ' + esc(r.full_name) + '</p>' + para(o.text.open) +
      box('คลาสเรียนของคุณ', course) + box('เสื้อ TCT Jersey', shirt) + box('ข้อมูลผู้เรียน', me) + box('การชำระเงิน', money, true) +
      (prep.length ? '<h2 style="margin:28px 0 8px;font-size:18px;line-height:1.4;color:#1B1A17">เตรียมตัวก่อนวันเรียน</h2><ul style="margin:0;padding:0 0 0 22px;color:#2A2822;font-size:16px;line-height:1.8">' + prep.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div style="height:28px;line-height:28px;font-size:0">&nbsp;</div>' + para(o.text.close) +
      (o.map ? '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px"><tr><td bgcolor="#E3C565" style="background:#E3C565;border-radius:10px"><a href="' + esc(o.map) + '" style="display:inline-block;padding:13px 24px;font-size:16px;font-weight:700;color:#0E0E0C;text-decoration:none">เปิดแผนที่ไปสนาม</a></td></tr></table>' : '') +
      '<p style="margin:22px 0 0;font-size:15px;line-height:1.7;color:#6B665C">ถ้าข้อมูลข้างบนไม่ถูกต้อง ตอบกลับอีเมลนี้หรือติดต่อทีมงานได้เลยครับ' + o.contact.map(function (x) { return '<br>' + esc(x); }).join('') + '</p>' +
      '</td></tr><tr><td align="center" style="padding:18px 24px;background:#F7F4ED;font-size:13px;line-height:1.6;color:#6B665C">TCT Adventure Park Thailand · ขอนแก่น<br><a href="https://tctadventure.com" style="color:#6B5410">tctadventure.com</a></td></tr></table></td></tr></table></body></html>';
    function plain(t, rows) { rows = rows.filter(function (x) { return x[1]; }); return rows.length ? '\n' + t + '\n' + rows.map(function (x) { return '- ' + x[0] + ': ' + x[1]; }).join('\n') + '\n' : ''; }
    var text = 'สวัสดีครับ คุณ' + (r.full_name || '') + '\n\n' + fill(o.text.open) + '\n' + plain('คลาสเรียนของคุณ', course) + plain('เสื้อ TCT Jersey', shirt) + plain('ข้อมูลผู้เรียน', me) + plain('การชำระเงิน', money) +
      (prep.length ? '\nเตรียมตัวก่อนวันเรียน\n' + prep.map(function (x) { return '- ' + x; }).join('\n') + '\n' : '') + '\n' + fill(o.text.close) + '\n' + (o.map ? '\nแผนที่: ' + o.map + '\n' : '') + '\nติดต่อทีมงาน\n' + o.contact.join('\n') + '\nhttps://tctadventure.com';
    return { subject: fill(o.text.subject).replace(/\s+/g, ' ').trim(), html: html, text: text };
  }
  return { DEF: DEF, parse: parse, build: build };
})();
