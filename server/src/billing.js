import { data, isoDate, today } from './db.js';
import { isClass, ofStudent } from './services.js';

/*
 * Oylik to'lov hisobi: narx, to'langan summa, qoldiq. Marshrutlar payments.js da.
 *
 * Narx oyma-oy turadi: group.fees = { '2026-09': 1500000, '2027-01': 1700000 } — har biri o'sha oydan boshlab amal qiladi,
 * shuning uchun yangi narx o'tgan oylardagi hisobni o'zgartirmaydi. O'quvchining o'z narxi (chegirma) student.fees da.
 *
 * data.payments: bitta yozuv = bitta oyga tushgan pul. Bir yo'la bir necha oyga to'lansa, har oyga alohida yozuv ochiladi,
 * chek raqami (no) bir xil bo'ladi. amount yo'q yozuv: summasiz «to'landi» belgisi. status: 'pending' — ota-ona yuborgan,
 * admin hali tekshirmagan; 'rejected' — rad etilgan; canceledAt — admin bekor qilgan. Bularning uchalasi hisobga kirmaydi.
 */

export const METHODS = ['cash', 'uzcard', 'visa', 'app', 'bank'];
const MAX_AMOUNT = 1_000_000_000;
/** So'rovdagi summa: bo'sh — null, noto'g'ri — NaN */
export const readAmount = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Math.round(Number(v));
  return n >= 0 && n <= MAX_AMOUNT ? n : NaN;
};

export const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
export const thisMonth = () => today().slice(0, 7);
export const addMonth = (ym, n = 1) => {
  const k = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1 + n;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
};

const groupOf = (s) => data.groups.find((g) => g.id === s.groupId && g.active !== false);

/* ───────────── To'lov sozlamalari ───────────── */

/** summer: maktab sinflaridan yozda (iyun–avgust) ham pul olinadimi. Qolganlari ota-onaga «Qanday to'lanadi» bo'lib ko'rinadi */
const DEFAULTS = { summer: false, card: '', cardOwner: '', link: '', note: '' };
export const paySettings = () => ({ ...DEFAULTS, ...data.settings.pay });
export const payInfo = () => { const { summer, ...info } = paySettings(); return info; };

/* ───────────── Narx ───────────── */

/** Shu oyda amal qiladigan narx. Birinchi narxdan oldingi oylarga ham o'sha narx */
function priceAt(fees, month) {
  const keys = Object.keys(fees || {}).sort();
  if (!keys.length) return null;
  return fees[keys.filter((k) => k <= month).pop() ?? keys[0]];
}

/** Guruh yoki sinf narxi: son yoki null (belgilanmagan) */
export const groupFee = (g, month = thisMonth()) => priceAt(g?.fees, month);
/** O'quvchining o'z narxi: son (0 — bepul) yoki null (guruhniki amal qiladi) */
export const ownFee = (s, month = thisMonth()) => priceAt(s.fees, month);
export const feeOf = (s, month) => ownFee(s, month) ?? groupFee(groupOf(s), month);

/** Narxni from oyidan boshlab almashtiradi. amount null bo'lsa: o'quvchida guruh narxiga qaytadi, guruhda narx olib tashlanadi */
export function setFee(target, amount, from = thisMonth()) {
  const fees = { ...target.fees };
  for (const k of Object.keys(fees)) if (k >= from) delete fees[k];
  const before = priceAt(fees, from);
  if (before == null && from > thisMonth()) fees[thisMonth()] = null; // keyingi oydan: joriy oyda hali narx yo'q
  if (amount !== before) fees[from] = amount;
  if (Object.values(fees).some((v) => v != null)) target.fees = fees;
  else delete target.fees;
}

/* ───────────── Oy holati ───────────── */

const counts = (p) => !p.canceledAt && !p.status;

export const livePayments = (studentId, month) =>
  ofStudent('payments', studentId).filter((p) => counts(p) && (!month || p.month === month));

/** Yozgi ta'til: maktab sinfidan pul olinmaydigan oy */
const isOff = (s, month) => isClass(groupOf(s)) && !paySettings().summer && ['06', '07', '08'].includes(month.slice(5));

/**
 * Bitta oy: paid — to'liq to'langan, free — bepul o'qiydi, off — bu oyda pul olinmaydi,
 * fee — narxi (null: belgilanmagan), sum — tushgan pul, left — qoldiq, pending — tekshirilayotgan pul.
 */
export function paymentOf(s, month = thisMonth()) {
  const rows = livePayments(s.id, month);
  const fee = feeOf(s, month);
  const sum = rows.reduce((a, p) => a + (p.amount || 0), 0);
  const free = fee === 0;
  const off = !rows.length && !free && isOff(s, month);
  const paid = free || rows.some((p) => p.amount == null) || (rows.length > 0 && (fee == null || sum >= fee));
  const waiting = ofStudent('payments', s.id).filter((p) => p.status === 'pending');
  return {
    month, paid, free, off, fee, sum,
    left: paid || off || fee == null ? 0 : fee - sum,
    paidAt: (paid && rows[rows.length - 1]?.paidAt) || null,
    pending: waiting.reduce((a, p) => a + p.amount, 0),
  };
}

/** To'lovni oylarga bo'ladi: avval tanlangan oy to'ladi, ortgani keyingi oylarga o'tadi */
export function allocate(s, month, amount) {
  const parts = [];
  let rest = amount;
  for (let i = 0, m = month; i < 24 && rest > 0; i++, m = addMonth(m)) {
    const st = paymentOf(s, m);
    if (st.off || st.free || (st.paid && st.fee != null)) continue;
    const part = st.fee == null ? rest : Math.min(rest, st.left);
    parts.push({ month: m, amount: part });
    rest -= part;
  }
  if (rest > 0) parts.push({ month, amount: rest });
  return parts;
}

/** Chek raqami: 1 dan boshlab tartib bilan */
export const nextReceipt = () => data.payments.reduce((max, p) => Math.max(max, p.no || 0), 0) + 1;

/* ───────────── Ko'rinish ───────────── */

/** Bitta chek: bir raqamli yozuvlar birga */
export function receiptOf(rows) {
  const [p] = rows;
  const s = data.students.find((x) => x.id === p.studentId);
  return {
    id: p.id, no: p.no || null, studentId: p.studentId, studentName: s?.name || '', groupName: (s && groupOf(s)?.name) || '',
    amount: rows.every((x) => x.amount == null) ? null : rows.reduce((a, x) => a + (x.amount || 0), 0),
    months: rows.map((x) => ({ month: x.month, amount: x.amount ?? null })),
    method: p.method || null, note: p.note || '', paidAt: p.paidAt,
    by: p.by ? data.users.find((u) => u.id === p.by)?.name || '' : '',
    status: p.canceledAt ? 'canceled' : p.status || 'done',
  };
}

/** Cheklar ro'yxati, yangisi birinchi */
export function receipts(filter) {
  const map = new Map();
  for (const p of data.payments) {
    if (!filter(p)) continue;
    const key = p.no ? `${p.studentId}:${p.no}` : p.id;
    map.set(key, [...(map.get(key) || []), p]);
  }
  return [...map.values()].map(receiptOf).sort((a, b) => b.paidAt.localeCompare(a.paidAt) || (b.no || 0) - (a.no || 0));
}

/** O'quvchi qo'shilgan oy (mahalliy vaqt bilan: oyning birinchi kuni tunda qo'shilgan ham shu oyga tushadi) */
export const joinedMonth = (s) => isoDate(new Date(s.createdAt)).slice(0, 7);

/**
 * O'quvchining oylari: o'qishga kelgan oydan (ko'pi bilan 12 oy oldin) hozirgacha va oldindan to'langan oylar.
 * Yangisi birinchi.
 */
export function monthsOf(s) {
  const now = thisMonth();
  const paidMonths = livePayments(s.id).map((p) => p.month).sort();
  const joined = s.createdAt ? joinedMonth(s) : now;
  const oldest = addMonth(now, -11);
  let from = [joined, paidMonths[0] || joined].sort()[0];
  if (from < oldest) from = oldest;
  if (from > now) from = now;
  const to = [now, paidMonths[paidMonths.length - 1] || now].sort()[1];
  const list = [];
  for (let m = from; m <= to; m = addMonth(m)) list.push(paymentOf(s, m));
  return list.reverse();
}

/** To'lov sahifasi: admin, ota-ona va o'quvchida bir xil */
export function accountOf(s) {
  const months = monthsOf(s);
  const now = thisMonth();
  const due = months.filter((m) => m.month <= now && !m.paid && !m.off);
  return {
    student: { id: s.id, name: s.name, groupName: groupOf(s)?.name || '' },
    current: paymentOf(s), months,
    debt: due.reduce((a, m) => a + m.left, 0),
    dueMonths: due.length,
    receipts: receipts((p) => p.studentId === s.id && !p.canceledAt),
  };
}
