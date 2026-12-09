// สร้างไฟล์ข้อมูลจำลองสำหรับทดสอบระบบ (รูปแบบเดียวกับไฟล์ "สำรองข้อมูล" ของแอป)
//
// ใช้งาน:  npm run mock:data
// ผลลัพธ์:  test-data/minttracker-mock-data.json  → เปิดแอป > ตั้งค่า > กู้คืนข้อมูล > เลือกไฟล์นี้
//
// หมายเหตุ: การกู้คืน "แทนที่" ข้อมูลเดิมทั้งหมดในเบราว์เซอร์นั้น — ถ้าเก็บข้อมูลจริงไว้ให้สำรองก่อน
// ข้อมูลสุ่มแบบกำหนดค่าเริ่มต้นตายตัว (seed) จึงได้ไฟล์เดิมทุกครั้งที่รัน ยกเว้น "เดือน" ที่อิงจากวันนี้
//
// ปรับช่วงเวลาได้ที่ MONTHS_BACK (จำนวนเดือนย้อนหลัง รวมเดือนปัจจุบัน)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'test-data', 'minttracker-mock-data.json');
const MONTHS_BACK = 3;

// ---- สุ่มแบบกำหนด seed ----
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261209);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const between = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
// ราคาจริงมักลงท้ายด้วย .00 / .50 / .25
const price = (lo, hi) => {
  const base = between(lo, hi);
  const r = rnd();
  return r < 0.6 ? base : r < 0.85 ? base + 0.5 : base + 0.25;
};
const r2 = (n) => Math.round(n * 100) / 100;

// ---- กระเป๋าเงิน ----
const CASH = 1, BANK = 2, SAVING = 3, EWALLET = 4;
const wallets = [
  { id: CASH, name: 'เงินสด', initialBalance: 2000 },
  { id: BANK, name: 'ธนาคารกสิกรไทย', initialBalance: 30000 },
  { id: SAVING, name: 'บัญชีออมทรัพย์ธนาคารกรุงศรีอยุธยา (เงินเก็บฉุกเฉิน)', initialBalance: 50000 }, // ชื่อยาว ไว้ทดสอบตัดข้อความ
  { id: EWALLET, name: 'ทรูมันนี่ วอลเล็ท', initialBalance: 500 },
];

// ---- ช่วงวันที่ ----
const today = new Date();
const startMonth = new Date(today.getFullYear(), today.getMonth() - (MONTHS_BACK - 1), 1);
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();

const txs = [];
let seq = 0;
// id เป็นตัวเลขเพิ่มขึ้นตามเวลา เหมือน generateID() ของแอป (ใช้ตัดสินลำดับเมื่อวันเดียวกัน)
const add = (date, tx) => {
  const [y, m, d] = date.split('-').map(Number);
  txs.push({ id: new Date(y, m - 1, d, 12, 0, 0).getTime() + (seq++), date, ...tx });
};
const expense = (date, text, amount, walletId, detail = '') => add(date, { text, amount: -r2(amount), type: 'expense', walletId, detail });
const income = (date, text, amount, walletId, detail = '') => add(date, { text, amount: r2(amount), type: 'income', walletId, detail });
const transfer = (date, amount, fromWalletId, toWalletId, detail = '') =>
  add(date, { text: 'โอนเงินระหว่างกระเป๋า', amount: r2(amount), type: 'transfer', fromWalletId, toWalletId, detail });

// ค่าใช้จ่ายรายวัน: [หมวด, ราคาต่ำสุด, สูงสุด, กระเป๋าที่ใช้ได้, ความถี่ (น้ำหนัก), รายละเอียดตัวอย่าง]
const DAILY = [
  ['อาหารและเครื่องดื่ม', 45, 320, [CASH, EWALLET, BANK], 10, ['ข้าวกลางวัน', 'อาหารเย็น', 'ก๋วยเตี๋ยว', 'ข้าวมันไก่', 'หมูกระทะ', '']],
  ['กาแฟ-ชานม', 40, 135, [CASH, EWALLET], 6, ['กาแฟเช้า', 'ชาไข่มุก', '']],
  ['ค่าเดินทาง', 20, 250, [CASH, EWALLET], 5, ['BTS', 'แท็กซี่', 'วินมอเตอร์ไซค์', '']],
  ['น้ำมัน-ชาร์จรถ', 300, 900, [BANK, EWALLET], 1, ['เติมน้ำมัน']],
  ['ของใช้ในบ้าน', 60, 700, [CASH, BANK], 2, ['ซื้อของที่ห้าง', 'น้ำยาล้างจาน/ผงซักฟอก', '']],
  ['ช้อปปิ้ง', 150, 1500, [BANK, EWALLET], 1, ['สั่งออนไลน์', '']],
  ['ความบันเทิง', 100, 600, [BANK, EWALLET], 1, ['ดูหนัง', 'เกม']],
  ['สุขภาพ-แพทย์', 100, 800, [CASH, BANK], 0.4, ['ซื้อยา', 'ตรวจสุขภาพ']],
];
const dailyPool = DAILY.flatMap((row) => Array(Math.max(1, Math.round(row[4] * 2))).fill(row));

for (let i = 0; i < MONTHS_BACK; i++) {
  const first = new Date(startMonth.getFullYear(), startMonth.getMonth() + i, 1);
  const y = first.getFullYear(), m = first.getMonth();
  const lastDay = (y === today.getFullYear() && m === today.getMonth()) ? today.getDate() : daysInMonth(y, m);
  const d = (n) => (n <= lastDay ? `${y}-${pad(m + 1)}-${pad(n)}` : null);
  const isCurrent = (y === today.getFullYear() && m === today.getMonth());
  const isLastButOne = i === MONTHS_BACK - 2;   // เดือนก่อนหน้า: ทำให้ "ติดลบ" เพื่อทดสอบการ์ดคงเหลือสีแดง

  // ---- รายรับ ----
  if (d(1)) income(d(1), 'เงินเดือน', 28000, BANK, 'เงินเดือนประจำเดือน');
  if (d(15)) income(d(15), 'ฟรีแลนซ์-รับจ้าง', price(2500, 4500), BANK, 'งานออกแบบ');
  if (d(20) && i === 0) income(d(20), 'เงินปันผล-ดอกเบี้ย', 312.75, SAVING, 'ดอกเบี้ยออมทรัพย์');
  if (d(12)) income(d(12), 'ค้าขาย-ธุรกิจ', price(300, 1500), EWALLET, 'ขายของออนไลน์');

  // ---- ค่าใช้จ่ายประจำ ----
  if (d(5)) expense(d(5), 'ที่พักอาศัย', 8500, BANK, 'ค่าเช่าห้อง');
  if (d(8)) expense(d(8), 'ค่าน้ำ-ไฟ-เน็ต', price(1400, 2200), BANK, 'ค่าไฟ+น้ำ+อินเทอร์เน็ต');
  if (d(10)) expense(d(10), 'ค่าบริการรายเดือน', 419, BANK, 'Netflix');
  if (d(10)) expense(d(10), 'ค่าบริการรายเดือน', 129, EWALLET, 'เพลง');
  if (d(18)) expense(d(18), 'ชำระหนี้สิน', 2500, BANK, 'ผ่อนมือถือ');
  if (d(22) && i === 0) expense(d(22), 'ประกัน', 1850, BANK, 'เบี้ยประกันสุขภาพ');
  if (d(25)) expense(d(25), 'ออกกำลังกาย-กีฬา', 990, BANK, 'ค่าฟิตเนสรายเดือน');

  // ---- เดือนที่ติดลบ: ค่าใช้จ่ายก้อนใหญ่ ----
  if (isLastButOne) {
    if (d(14)) expense(d(14), 'ท่องเที่ยว', 18500, BANK, 'ทริปเชียงใหม่ 3 วัน 2 คืน');
    if (d(16)) expense(d(16), 'การศึกษา', 9800, BANK, 'คอร์สเรียนภาษา');
    if (d(27)) expense(d(27), 'ของขวัญ-ทำบุญ', 3000, CASH, 'ทำบุญวันเกิดคุณแม่');
  }

  // ---- โอนระหว่างกระเป๋า ----
  if (d(2)) transfer(d(2), 3000, BANK, CASH, 'เบิกเงินสดใช้จ่าย');
  if (d(3)) transfer(d(3), 3000, BANK, EWALLET, 'เติมทรูมันนี่');
  if (d(17)) transfer(d(17), 2000, BANK, EWALLET, 'เติมทรูมันนี่');
  if (d(28) && !isCurrent) transfer(d(28), 5000, BANK, SAVING, 'ออมเงินประจำเดือน');

  // ---- ค่าใช้จ่ายรายวัน (สุ่ม) ----
  for (let day = 1; day <= lastDay; day++) {
    const count = rnd() < 0.15 ? 0 : between(1, 3);
    for (let k = 0; k < count; k++) {
      const [label, lo, hi, pool, , notes] = pick(dailyPool);
      expense(`${y}-${pad(m + 1)}-${pad(day)}`, label, price(lo, hi), pick(pool), pick(notes));
    }
  }
}

// ---- กรณีขอบ (edge cases) สำหรับทดสอบ ----
const dateOf = (back) => { const t = new Date(today); t.setDate(t.getDate() - back); return iso(t); };
const D0 = iso(today);
expense(D0, 'ซ่อมรองเท้า', 250, CASH, '');                                        // หมวด "อื่นๆ" ที่ผู้ใช้พิมพ์ชื่อเอง (แอปเก็บชื่อที่พิมพ์เป็น text)
expense(D0, 'ภาษี-ค่าธรรมเนียม', 0.01, BANK, 'ทดสอบยอดเล็กสุด 0.01');
expense(D0, 'ช้อปปิ้ง', 1299, EWALLET, '<b>ตัวหนา</b> & "อัญประกาศ" <script>alert(1)</script>');  // ทดสอบการ escape HTML
expense(dateOf(1), 'ความงาม-ดูแลตัวเอง', 650, BANK, 'ตัดผม + ทำสีผม ใช้บริการร้านที่อยู่ไกลมาก ราคาค่อนข้างสูงแต่คุ้มค่า ทดสอบข้อความยาวหลายบรรทัดในช่องรายละเอียดของรายการ');
// ตัวเลขยาว: วางไว้ในเดือนแรก (ไม่ใช่เดือนปัจจุบัน) เพื่อให้หน้าแรกของเดือนปัจจุบันยังดูเป็นปกติ — เลื่อนไปดูด้วยปุ่มเดือนก่อนหน้า
income(iso(new Date(startMonth.getFullYear(), startMonth.getMonth(), 16)), 'รางวัล-โชคลาภ', 1234567.89, SAVING, 'ถูกรางวัล (ทดสอบตัวเลขยาว)');

// เรียงเก่า → ใหม่ (เหมือนลำดับที่แอปบันทึกจริง)
txs.sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));

const payload = {
  app: 'minttracker',
  version: 1,
  exportedAt: new Date().toISOString(),
  _note: 'ข้อมูลจำลองสำหรับทดสอบระบบ — ไม่ใช่ข้อมูลจริง สร้างด้วย scripts/generate-mock-data.mjs',
  data: { wallets, transactions: txs, nickname: 'ผู้ทดสอบ' },
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2) + '\n');

// ---- สรุปผลให้ตรวจ ----
const byMonth = {};
for (const t of txs) {
  const k = t.date.slice(0, 7);
  byMonth[k] ??= { รายการ: 0, รายรับ: 0, รายจ่าย: 0, โอน: 0 };
  byMonth[k].รายการ++;
  if (t.type === 'income') byMonth[k].รายรับ = r2(byMonth[k].รายรับ + t.amount);
  else if (t.type === 'expense') byMonth[k].รายจ่าย = r2(byMonth[k].รายจ่าย - t.amount);
  else byMonth[k].โอน++;
}
console.log(`สร้างแล้ว: ${path.relative(ROOT, OUT)}  (${txs.length} รายการ, ${wallets.length} กระเป๋า)`);
console.table(Object.fromEntries(Object.entries(byMonth).map(([k, v]) => [k, { ...v, คงเหลือ: r2(v.รายรับ - v.รายจ่าย) }])));
const bal = Object.fromEntries(wallets.map((w) => [w.name.slice(0, 20), w.initialBalance]));
for (const t of txs) {
  const nameOf = (id) => wallets.find((w) => w.id === id).name.slice(0, 20);
  if (t.type === 'transfer') { bal[nameOf(t.fromWalletId)] = r2(bal[nameOf(t.fromWalletId)] - t.amount); bal[nameOf(t.toWalletId)] = r2(bal[nameOf(t.toWalletId)] + t.amount); }
  else bal[nameOf(t.walletId)] = r2(bal[nameOf(t.walletId)] + t.amount);
}
console.log('ยอดคงเหลือกระเป๋า:', bal);
