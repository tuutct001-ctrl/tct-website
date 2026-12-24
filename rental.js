/* ค่าเช่ารถ/อุปกรณ์และบัญชีรับโอน: แก้จากหลังบ้านแท็บ "ค่าเช่า & ใบสมัคร"
   เก็บใน site_settings key "rental" และ "pay" ค่าด้านล่างใช้เมื่อยังไม่เคยบันทึก */
window.TCT_RENTAL = (function () {
  var DEF = {
    bikes: [
      { id: 'b1', n: 'BMW R1250GS', p: 12000, on: true }, { id: 'b2', n: 'BMW R1200GS', p: 10000, on: true },
      { id: 'b3', n: 'BMW F850GS', p: 9000, on: true }, { id: 'b4', n: 'YAMAHA T700', p: 9000, on: true }],
    gear: [
      { id: 'g1', n: 'หมวกกันน็อก', p: null, s: 'S, M, L, XL, 2XL', on: true }, { id: 'g2', n: 'ถุงมือ', p: null, s: 'S, M, L, XL', on: true },
      { id: 'g3', n: 'รองเท้าขี่รถ', p: null, s: '39, 40, 41, 42, 43, 44, 45', on: true }, { id: 'g4', n: 'ชุดขับขี่', p: null, s: 'S, M, L, XL, 2XL', on: true }],
    jp: 850, img: '',
    note: 'ถ้ารถเสียหายระหว่างเรียนขณะทำตามคำแนะนำของครูฝึก ผู้จัดจะรับผิดชอบเองตามความเหมาะสม แต่ถ้าเกิดจากการขับขี่นอกพื้นที่ฝึก หรือไม่ทำตามคำแนะนำ ผู้เรียนต้องรับผิดชอบความเสียหายของรถเอง'
  };
  var PAY = { bank: 'ธนาคารกรุงเทพ', no: '631-7-16924-8', owner: 'นายเกรียงศักดิ์ แสนสำโรง' };
  function read(raw, def) {
    var o = null; try { o = raw ? JSON.parse(raw) : null; } catch (e) {}
    var d = JSON.parse(JSON.stringify(def));
    if (o && typeof o === 'object') Object.keys(d).forEach(function (k) { if (o[k] !== undefined && Array.isArray(o[k]) === Array.isArray(d[k])) d[k] = o[k]; });
    return d;
  }
  return {
    JERSEY: 'jersey.jpg',
    // หารถจากชื่อรุ่นในใบสมัคร (al = ชื่อเดิมก่อนถูกเปลี่ยนชื่อ) ต้องตรงกับ rental_bike_id ในฐานข้อมูล
    bikeByName: function (bikes, name) {
      var k = function (x) { return String(x == null ? '' : x).trim().toLowerCase(); }, n = k(name); if (!n) return null;
      return bikes.find(function (b) { return k(b.n) === n; }) || bikes.find(function (b) { return (b.al || []).some(function (a) { return k(a) === n; }); }) || null;
    },
    // pv = โชว์ในคอร์สส่วนตัว (R1250GS ให้เช่าเฉพาะคลาสกลุ่ม จนกว่าแอดมินจะติ๊กเอง)
    parse: function (raw) { var d = read(raw, DEF); d.bikes.forEach(function (b) { if (b.pv === undefined) b.pv = !/1250/.test(b.n || ''); }); return d; },
    parsePay: function (raw) { return read(raw, PAY); },
    // คอร์สส่วนตัว [key, ชื่อที่บันทึกในใบสมัคร, ราคาใช้รถตัวเอง, ราคารวมเช่ารถ TCT] ราคาใช้เมื่อหลังบ้านยังไม่เคยตั้ง price.*
    COURSES: [['beginner', 'Beginner Training', 8000, 15000], ['basic', 'Basic Training', 8000, 15000], ['lv1', 'Private Level 1', 8000, 15000], ['lv2', 'Private Level 2', 8000, 15000], ['lv3', 'Private Level 3', 8000, 15000], ['special', 'Special Technique', 8000, 18000]],
    // ชื่อคอร์สแบบเดิมในลิงก์เก่า
    OLD: { 'Adventure Training Lv.1+': 'Private Level 1', 'Adventure Training Lv.2+': 'Private Level 2', 'Special Technic': 'Special Technique' }
  };
})();
