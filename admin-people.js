// รวมใบสมัคร คำสั่งซื้อ ศิษย์เก่า และสมาชิกเว็บ ให้เป็นรายชื่อคนเดียวกัน ใช้ในหลังบ้าน แท็บ "สมาชิก"
// เบอร์และชื่อตรงกัน = คนเดียวกัน · เบอร์ตรงแต่ชื่อต่างกัน = ให้แอดมินตัดสิน (คนในครอบครัวอาจใช้เบอร์เดียวกัน)
window.TCT_PEOPLE = {
  tel: function (p) { return String(p || '').replace(/\D/g, '').replace(/^(0066|66)(?=\d{8,9}$)/, '0'); },
  nm: function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/^(นางสาว|น\.\s?ส\.|นาย|นาง|คุณ|mr\.?\s|mrs\.?\s|ms\.?\s|miss\s)\s*/, '').replace(/[\s.]/g, ''); },
  // คลาสของใบสมัครหนึ่งใบ (กฎเดียวกับ supabase/sql/attended.sql): over = คลาสเรียนที่ถึงวันสุดท้ายแล้วและไม่ได้ยกเลิก แอดมินกดยืนยันได้
  lesson: function (a, r, today) {
    var end = String(r ? r.end_date || r.start_date : a.preferred_date || ''), cls = r ? r.type === 'คลาสเรียน' : !/ทริป|trip|trophy|คลินิก|clinic/i.test(a.course || '');
    return { r: r, end: end, cls: cls, over: cls && a.status !== 'ยกเลิก' && !!end && end <= today };
  },
  // d = {members, alum, apps, orders, rounds, links, today}
  build: function (d) {
    var T = this, G = [], byUser = {}, R = {};
    (d.rounds || []).forEach(function (r) { R[r.id] = r; });
    function add(arr, v) { if (v && arr.indexOf(v) < 0) arr.push(v); }
    function group() { var g = { tels: [], names: [], apps: [], orders: [], member: null, alum: null, by: [] }; G.push(g); return g; }
    function user(id) { return byUser[id] || (byUser[id] = group()); }
    (d.members || []).forEach(function (m) {
      var g = user(m.id); g.member = m; add(g.tels, T.tel(m.phone)); add(g.names, T.nm(m.name)); add(g.names, T.nm(m.eng));
    });
    (d.alum || []).forEach(function (a) {
      var g = user(a.id); g.alum = a; add(g.tels, T.tel(a.phone)); add(g.tels, T.tel(a.old)); add(g.names, T.nm(a.name));
      if (!g.member) g.member = { id: a.id, at: a.at, login: a.login, via: String(a.via || '').split(', ').filter(function (v) { return v && v !== 'email'; }) };
    });
    Object.keys(byUser).forEach(function (k) { var g = byUser[k]; if (!g.names.length) add(g.names, T.nm(g.member.login)); });
    // บัญชีเดียวสมัครให้คนอื่นได้ ใบที่ชื่อไม่ตรงกับเจ้าของบัญชีจึงเป็นอีกคน
    (d.apps || []).forEach(function (a) {
      var u = a.member_id && byUser[a.member_id], n = T.nm(a.full_name), real = u && (u.member.name || u.member.eng || u.alum), g;
      if (u && (!real || u.names.indexOf(n) >= 0)) { g = u; if (!real) u.member.name = a.full_name; }
      else { g = group(); if (u) add(g.by, u.member.name || u.member.login); }
      add(g.names, n); add(g.names, T.nm((a.details || {}).eng)); add(g.tels, T.tel(a.phone)); g.apps.push(a);
    });
    (d.orders || []).forEach(function (o) {
      var u = o.member_id && byUser[o.member_id], g = u || group();
      if (!u) add(g.names, T.nm(o.name)); if (!u || !g.tels.length) add(g.tels, T.tel(o.phone)); g.orders.push(o);
    });
    // รวมกลุ่มที่เบอร์และชื่อตรงกัน แล้วรวมตามที่แอดมินตัดสิน
    var up = G.map(function (_, i) { return i; }), at = {};
    function top(i) { while (up[i] !== i) i = up[i]; return i; }
    function join(i, j) { i = top(i); j = top(j); if (i !== j) up[Math.max(i, j)] = Math.min(i, j); }
    G.forEach(function (g, i) { g.tels.forEach(function (t) { g.names.forEach(function (n) { var k = t + '|' + n; if (k in at) join(at[k], i); else at[k] = i; }); }); });
    (d.links || []).forEach(function (l) { var i = at[l.phone + '|' + l.a], j = at[l.phone + '|' + l.b]; if (l.same && i != null && j != null) join(i, j); });
    var M = {}, P = [];
    G.forEach(function (g, i) {
      var k = top(i), p = M[k]; if (!p) { p = M[k] = { tels: [], names: [], apps: [], orders: [], members: [], alum: null, by: [] }; P.push(p); }
      g.tels.forEach(function (x) { add(p.tels, x); }); g.names.forEach(function (x) { add(p.names, x); }); g.by.forEach(function (x) { add(p.by, x); });
      p.apps = p.apps.concat(g.apps); p.orders = p.orders.concat(g.orders); if (g.member) p.members.push(g.member);
      if (g.alum && (!p.alum || (p.alum.status !== 'ยืนยันแล้ว' && g.alum.status === 'ยืนยันแล้ว'))) p.alum = g.alum;
    });
    var tel = {}, diff = {}, same = {};
    (d.links || []).forEach(function (l) { (l.same ? same : diff)[l.phone + '|' + l.a + '|' + l.b] = l; });
    function has(map, t, a, b) { return map[t + '|' + a + '|' + b] || map[t + '|' + b + '|' + a]; }
    P.forEach(function (p) {
      function late(x, y) { return x.created_at < y.created_at ? 1 : -1; }
      p.apps.sort(late); p.orders.sort(late);
      var m = p.members[0] || {}, a = p.apps[0] || {}, o = p.orders[0] || {}, l = p.alum || {}, e = a.details || {};
      p.id = p.members.length ? 'u' + m.id : p.apps.length ? 'a' + p.apps[p.apps.length - 1].id : 'o' + p.orders[p.orders.length - 1].id;
      p.name = m.name || l.name || a.full_name || m.eng || (p.members.length ? m.login : o.name) || 'ไม่มีชื่อ';
      p.nick = l.nick || m.nick || e.nick || ''; p.phone = l.phone || m.phone || a.phone || o.phone || '';
      p.email = m.mail || e.email || m.email || ''; p.addr = m.addr || e.addr || (o.address ? o.address + ' ' + (o.zip || '') : '');
      p.login = m.login || ''; p.via = [];
      p.members.forEach(function (x) { (x.via || []).forEach(function (v) { add(p.via, /line/i.test(v) ? 'LINE' : /google/i.test(v) ? 'Google' : v); }); });
      var ts = p.members.map(function (x) { return x.at; }).concat(p.apps.concat(p.orders).map(function (x) { return x.created_at; }), l.at || []).filter(Boolean).map(function (x) { return Date.parse(x); });
      p.first = Math.min.apply(null, ts); p.last = Math.max.apply(null, ts.concat(p.members.map(function (x) { return x.last ? Date.parse(x.last) : 0; })));
      // เคยเรียน = ศิษย์เก่าที่แอดมินยืนยัน หรือใบสมัครที่แอดมินกดว่ามาเรียนจริง (attended) · ask = เรียนจบแล้วรอแอดมินยืนยัน · grads = รุ่นที่จบจากใบสมัคร
      p.cohorts = []; p.learned = false; p.joined = false; p.waiting = p.soon = p.ask = p.absent = p.gradP = false; p.grads = []; p.alumWait = l.status === 'รอตรวจ';
      if (l.status === 'ยืนยันแล้ว') { p.learned = true; (l.cohorts || []).forEach(function (c) { add(p.cohorts, c); }); }
      p.apps.forEach(function (x) {
        x._st = ''; if (x.status === 'ยกเลิก') return;
        var i = T.lesson(x, R[x.round_id], d.today);
        if (i.cls && x.attended === true) { x._st = 'done'; p.learned = true; if (i.r && i.r.cohort) { add(p.cohorts, i.r.cohort); add(p.grads, i.r.cohort); } else p.gradP = true; }
        else if (!i.cls && x.status === 'ชำระเงินแล้ว' && i.end && i.end < d.today) { x._st = 'joined'; p.joined = true; }
        else { p.waiting = true; if (i.over && x.attended === false) { x._st = 'no'; p.absent = true; } else if (i.over) { x._st = 'ask'; p.ask = true; } else p.soon = true; }
      });
      p.cohorts.sort(function (x, y) { return x - y; }); p.grads.sort(function (x, y) { return x - y; }); p.private = p.gradP || !!(l.private && l.status === 'ยืนยันแล้ว');
      p.buyer = p.orders.some(function (x) { return x.status !== 'ยกเลิก'; });
      p.none = !p.learned && !p.joined && !p.waiting && !p.buyer && !p.alumWait;
      p.tels.forEach(function (t) { (tel[t] = tel[t] || []).push(p); });
      p.dups = []; p.merged = [];
      p.tels.forEach(function (t) { p.names.forEach(function (x, i) { p.names.slice(i + 1).forEach(function (y) { var k = has(same, t, x, y); if (k) p.merged.push(k); }); }); });
    });
    Object.keys(tel).forEach(function (t) {
      tel[t].forEach(function (p) { tel[t].forEach(function (q) {
        if (p === q || !p.names.length || !q.names.length || p.dups.some(function (x) { return x.p === q; })) return;
        var cut = null; p.names.forEach(function (x) { q.names.forEach(function (y) { cut = cut || has(diff, t, x, y); }); });
        p.dups.push({ p: q, tel: t, a: p.names[0], b: q.names[0], cut: cut });
      }); });
    });
    P.forEach(function (p) { p.check = p.alumWait || p.dups.some(function (x) { return !x.cut; }); });
    return P;
  }
};
