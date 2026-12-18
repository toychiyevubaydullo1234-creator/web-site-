import { Router } from 'express';
import { data, isoDate, save, today, uid } from './db.js';
import { requireAdmin } from './auth.js';
import { isClass } from './services.js';
import {
  METHODS, accountOf, addMonth, allocate, feeOf, groupFee, isMonth, joinedMonth, livePayments, nextReceipt, ownFee, paymentOf, paySettings,
  readAmount, receiptOf, receipts, setFee, thisMonth,
} from './billing.js';
import * as tg from './telegram.js';

/*
 * To'lovlar (faqat admin): kim qancha to'ladi, qaysi usulda, kassa va narxlar. Hisob-kitobi billing.js da.
 * To'lovchilarning karta raqami hech qayerda so'ralmaydi va saqlanmaydi: faqat summa, usul va sana yoziladi.
 */

const r = Router();
r.use(requireAdmin);

const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const clean = (s, max = 120) => String(s ?? '').trim().slice(0, max);
const groupOf = (s) => data.groups.find((g) => g.id === s.groupId && g.active !== false);
const findStudent = (id) => data.students.find((x) => x.id === id && x.active !== false);

const rowOf = (s, month) => {
  const g = groupOf(s);
  return {
    id: s.id, name: s.name, groupId: s.groupId, groupName: g?.name || '', kind: isClass(g) ? 'class' : 'group',
    ownFee: ownFee(s, month), methods: [...new Set(livePayments(s.id, month).map((p) => p.method).filter(Boolean))], ...paymentOf(s, month),
  };
};

r.get('/', (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : thisMonth();
  // O'sha oyda hali bu yerda o'qimagan yoki ta'tilda bo'lgan o'quvchi qarzdor bo'lib ko'rinmasin
  const joined = (s) => !s.createdAt || joinedMonth(s) <= month;
  const rows = data.students
    .filter((s) => s.active !== false)
    .map((s) => ({ s, row: rowOf(s, month) }))
    .filter(({ s, row }) => row.paid || row.sum || (!row.off && joined(s)))
    .map((x) => x.row)
    .sort((a, b) => a.name.localeCompare(b.name));
  res.json({
    month, current: thisMonth(), rows,
    got: rows.reduce((a, x) => a + x.sum, 0),
    left: rows.reduce((a, x) => a + x.left, 0),
    noFee: data.groups.filter((g) => g.active !== false && groupFee(g, month) == null).length,
    pending: receipts((p) => p.status === 'pending'),
  });
});

/** Kassa: shu oy ichida kelgan pullar (qaysi oy uchun to'langanidan qat'i nazar) */
r.get('/cash', (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : thisMonth();
  const list = receipts((p) => !p.status && isoDate(new Date(p.paidAt)).startsWith(month)).map((x) => ({ ...x, day: isoDate(new Date(x.paidAt)) }));
  const live = list.filter((x) => x.status === 'done');
  const total = (rows) => rows.reduce((a, x) => a + (x.amount || 0), 0);
  res.json({
    month, current: thisMonth(), today: today(), list,
    total: total(live), todayTotal: total(live.filter((x) => x.day === today())),
    byMethod: METHODS.map((m) => ({ method: m, amount: total(live.filter((x) => x.method === m)), count: live.filter((x) => x.method === m).length })).filter((x) => x.count),
  });
});

r.get('/student/:id', (req, res) => {
  const s = findStudent(req.params.id);
  if (!s) return bad(res, "O'quvchi topilmadi", 404);
  res.json({ ...accountOf(s), ownFee: ownFee(s), groupFee: groupFee(groupOf(s)) });
});

/** Pul qabul qilish. amount bo'sh bo'lsa, oy summasiz «to'landi» deb belgilanadi (narx belgilanmagan guruhlar uchun) */
r.post('/', (req, res) => {
  const s = findStudent(req.body.studentId);
  if (!s) return bad(res, "O'quvchi topilmadi", 404);
  const month = req.body.month ?? thisMonth();
  if (!isMonth(month)) return bad(res, "Oy noto'g'ri");
  const amount = readAmount(req.body.amount);
  if (Number.isNaN(amount) || amount === 0) return bad(res, "Summa noto'g'ri");
  const method = req.body.method ?? 'cash';
  if (!METHODS.includes(method)) return bad(res, "To'lov usulini tanlang");
  if (amount == null && paymentOf(s, month).paid) return bad(res, "Bu oy allaqachon to'langan");
  const rows = addPayment(s, { month, amount, method, note: clean(req.body.note, 200), by: req.user.id });
  save();
  tg.onPayment(s, rows[0].no);
  res.status(201).json({ row: rowOf(s, month), receipt: receiptOf(rows) });
});

/** Yozuvlarni qo'shadi va qaytaradi */
export function addPayment(s, { month, amount, method, note = '', by, no = nextReceipt(), paidAt = new Date().toISOString() }) {
  const parts = amount == null ? [{ month }] : allocate(s, month, amount);
  const rows = parts.map((p) => ({ id: uid(), no, studentId: s.id, month: p.month, ...(p.amount != null && { amount: p.amount }), method, ...(note && { note }), paidAt, by }));
  data.payments.push(...rows);
  return rows;
}

/* ───────────── Narxlar va sozlamalar ───────────── */

const settingsView = () => ({
  ...paySettings(),
  groups: data.groups.filter((g) => g.active !== false)
    .map((g) => ({ id: g.id, name: g.name, kind: isClass(g) ? 'class' : 'group', fee: groupFee(g), nextFee: groupFee(g, addMonth(thisMonth())) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'uz', { numeric: true })),
});

r.get('/settings', (req, res) => res.json(settingsView()));

r.put('/settings', (req, res) => {
  const b = req.body;
  const next = { ...paySettings() };
  if (b.summer !== undefined) next.summer = !!b.summer;
  if (b.card !== undefined) {
    next.card = clean(b.card, 30).replace(/[^\d ]/g, '');
    if (next.card && next.card.replace(/\D/g, '').length !== 16) return bad(res, "Karta raqami 16 ta raqamdan iborat bo'lsin");
  }
  if (b.cardOwner !== undefined) next.cardOwner = clean(b.cardOwner, 80);
  if (b.link !== undefined) {
    next.link = clean(b.link, 300);
    if (next.link && !/^https:\/\/\S+$/.test(next.link)) return bad(res, "Havola https:// bilan boshlansin");
  }
  if (b.note !== undefined) next.note = clean(b.note, 300);
  data.settings.pay = next;
  save();
  return res.json(settingsView());
});

/** Narx: guruhga (groupId) yoki o'quvchining o'ziga (studentId). next — keyingi oydan */
r.put('/fee', (req, res) => {
  const amount = readAmount(req.body.amount);
  if (Number.isNaN(amount)) return bad(res, "Summa noto'g'ri");
  const s = req.body.studentId && findStudent(req.body.studentId);
  const g = !s && data.groups.find((x) => x.id === req.body.groupId && x.active !== false);
  if (!s && !g) return bad(res, 'Guruh topilmadi', 404);
  setFee(s || g, g && amount === 0 ? null : amount, req.body.next ? addMonth(thisMonth()) : thisMonth());
  save();
  return res.json(s ? { ownFee: ownFee(s), fee: feeOf(s, thisMonth()) } : { fee: groupFee(g), nextFee: groupFee(g, addMonth(thisMonth())) });
});

/* ───────────── Bitta to'lov ───────────── */

/** Chekni topadi: bir raqamli yozuvlar birga */
function findReceipt(req, res) {
  const p = data.payments.find((x) => x.id === req.params.id);
  if (!p || p.canceledAt || !data.students.some((s) => s.id === p.studentId)) { bad(res, "To'lov topilmadi", 404); return null; }
  const rows = p.no ? data.payments.filter((x) => x.no === p.no && x.studentId === p.studentId && !x.canceledAt && x.status === p.status) : [p];
  return { p, rows, s: data.students.find((x) => x.id === p.studentId) };
}

/** Ota-ona yuborgan to'lovni tasdiqlash yoki rad etish. Tasdiqlashda admin summani tuzatishi mumkin */
r.put('/:id', (req, res) => {
  const found = findReceipt(req, res);
  if (!found) return undefined;
  const { p, s } = found;
  if (p.status !== 'pending') return bad(res, "Bu to'lov allaqachon ko'rib chiqilgan");
  if (req.body.status === 'rejected') {
    Object.assign(p, { status: 'rejected', note: clean(req.body.note, 200), by: req.user.id, decidedAt: new Date().toISOString() });
    save();
    tg.onPaymentRejected(s, p);
    return res.json({ receipt: receiptOf([p]) });
  }
  if (req.body.status !== 'approved') return bad(res, "Holat noto'g'ri");
  const amount = readAmount(req.body.amount ?? p.amount);
  if (!amount) return bad(res, "Summa noto'g'ri");
  data.payments.splice(data.payments.indexOf(p), 1);
  const rows = addPayment(s, { month: thisDue(s), amount, method: METHODS.includes(req.body.method) ? req.body.method : p.method, note: p.note, by: req.user.id });
  save();
  tg.onPayment(s, rows[0].no);
  return res.json({ receipt: receiptOf(rows) });
});

/** Pul avval eng eski qarzga yoziladi */
export function thisDue(s) {
  const debts = accountOf(s).months.filter((m) => m.month <= thisMonth() && !m.paid && !m.off);
  return debts.length ? debts[debts.length - 1].month : thisMonth();
}

/** To'lovni bekor qilish: yozuv o'chmaydi, kassa tarixida «bekor qilingan» bo'lib qoladi */
r.delete('/:id', (req, res) => {
  const found = findReceipt(req, res);
  if (!found) return undefined;
  if (found.p.status) return bad(res, "Bu to'lov hali tasdiqlanmagan");
  for (const x of found.rows) Object.assign(x, { canceledAt: new Date().toISOString(), canceledBy: req.user.id });
  save();
  return res.json({ row: findStudent(found.s.id) ? rowOf(found.s, isMonth(req.query.month) ? req.query.month : found.p.month) : null });
});

export default r;
