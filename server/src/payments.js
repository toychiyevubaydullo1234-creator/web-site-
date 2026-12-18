import { Router } from 'express';
import { data, isoDate, save, today, uid } from './db.js';
import { requireAdmin } from './auth.js';
import { isClass } from './services.js';
import {
  METHODS, accountOf, addMonth, allocate, feeOf, groupFee, isMonth, joinedMonth, livePayments, monthsOf, nextReceipt, ownFee, paymentOf, paySettings,
  readAmount, receiptOf, receipts, setFee, thisMonth,
} from './billing.js';
import * as tg from './telegram.js';

/*
 * To'lovlar (faqat admin): kim qancha to'ladi, qaysi usulda, kassa (kirim va chiqim), narxlar va qarzdorlarga eslatma.
 * Hisob-kitobi billing.js da. To'lovchilarning karta raqami hech qayerda so'ralmaydi va saqlanmaydi: faqat summa, usul va sana yoziladi.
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

/** Kassa: shu oy ichida kelgan pullar (qaysi oy uchun to'langanidan qat'i nazar) va ketgan pullar (chiqimlar) */
r.get('/cash', (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : thisMonth();
  const list = receipts((p) => !p.status && isoDate(new Date(p.paidAt)).startsWith(month)).map((x) => ({ ...x, day: isoDate(new Date(x.paidAt)) }));
  const live = list.filter((x) => x.status === 'done');
  const total = (rows) => rows.reduce((a, x) => a + (x.amount || 0), 0);
  const expenses = data.expenses.filter((x) => x.date.startsWith(month)).map(expenseView)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const spent = expenses.filter((x) => !x.canceled);
  res.json({
    month, current: thisMonth(), today: today(), list,
    total: total(live), todayTotal: total(live.filter((x) => x.day === today())),
    byMethod: METHODS.map((m) => ({ method: m, amount: total(live.filter((x) => x.method === m)), count: live.filter((x) => x.method === m).length })).filter((x) => x.count),
    expenses, spent: total(spent), net: total(live) - total(spent),
    // Naqd pul alohida: kassadagi naqd shu oyda qanchaga ko'paydi yoki kamaydi
    cashNet: total(live.filter((x) => x.method === 'cash')) - total(spent.filter((x) => x.method === 'cash')),
  });
});

/* ───────────── Chiqimlar: kassadan ketgan pul ───────────── */

/** Kalitlari client/src/pages/Payments.jsx dagi SPEND va SPEND_METHODS bilan bir xil */
export const SPEND_KINDS = ['salary', 'rent', 'utilities', 'supplies', 'marketing', 'tax', 'other'];
export const SPEND_METHODS = ['cash', 'card', 'bank'];
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && isoDate(new Date(`${d}T12:00:00`)) === d;
const nameOf = (id) => (id && data.users.find((u) => u.id === id)?.name) || '';

const expenseView = (x) => ({
  id: x.id, date: x.date, amount: x.amount, kind: x.kind, method: x.method, note: x.note || '',
  teacherId: x.teacherId || null, teacherName: nameOf(x.teacherId), by: nameOf(x.by), createdAt: x.createdAt, canceled: !!x.canceledAt,
});

r.post('/expenses', (req, res) => {
  const b = req.body;
  const amount = readAmount(b.amount);
  if (!amount) return bad(res, "Summa noto'g'ri");
  if (!SPEND_KINDS.includes(b.kind)) return bad(res, 'Chiqim turini tanlang');
  const method = b.method ?? 'cash';
  if (!SPEND_METHODS.includes(method)) return bad(res, "To'lov usulini tanlang");
  const date = b.date || today();
  if (!isDay(date) || date > today() || date < '2020-01-01') return bad(res, "Sana noto'g'ri");
  let teacherId = null;
  if (b.kind === 'salary' && b.teacherId) {
    const u = data.users.find((x) => x.id === b.teacherId && x.active !== false && x.role !== 'parent');
    if (!u) return bad(res, "O'qituvchi topilmadi", 404);
    teacherId = u.id;
  }
  const note = clean(b.note, 200);
  const x = { id: uid(), date, amount, kind: b.kind, method, ...(note && { note }), ...(teacherId && { teacherId }), by: req.user.id, createdAt: new Date().toISOString() };
  data.expenses.push(x);
  save();
  return res.status(201).json({ expense: expenseView(x) });
});

/** Chiqimni bekor qilish: yozuv o'chmaydi, ro'yxatda «bekor qilingan» bo'lib qoladi */
r.delete('/expenses/:id', (req, res) => {
  const x = data.expenses.find((e) => e.id === req.params.id);
  if (!x || x.canceledAt) return bad(res, 'Chiqim topilmadi', 404);
  Object.assign(x, { canceledAt: new Date().toISOString(), canceledBy: req.user.id });
  save();
  return res.json({ expense: expenseView(x) });
});

/* ───────────── Qarzdorlarga eslatma (Telegram) ───────────── */

const REMIND_GAP = 20 * 3600e3; // bitta o'quvchi uchun kuniga bir martadan ko'p bormaydi

/** Oyning qarzdorlari: ota-onasi Telegram'dami, telefoni, oxirgi eslatma qachon ketgani */
function debtors(month) {
  if (month > thisMonth()) return []; // kelgusi oy uchun hali hech kim qarzdor emas
  return data.students
    .filter((s) => s.active !== false && (!s.createdAt || joinedMonth(s) <= month))
    .map((s) => ({ s, st: paymentOf(s, month) }))
    .filter(({ st }) => !st.paid && !st.off && st.left > 0)
    .map(({ s, st }) => {
      const due = monthsOf(s).filter((m) => m.month <= thisMonth() && !m.paid && !m.off);
      const parents = data.users.filter((u) => u.role === 'parent' && u.active !== false && (u.childIds || []).includes(s.id));
      const recent = !!s.remindedAt && Date.now() - Date.parse(s.remindedAt) < REMIND_GAP;
      return {
        s, month, left: st.left, sum: st.sum,
        debt: Math.max(st.left, due.reduce((a, m) => a + m.left, 0)), dueMonths: Math.max(1, due.length),
        view: {
          id: s.id, name: s.name, groupName: groupOf(s)?.name || '', left: st.left, sum: st.sum,
          chats: (s.parents || []).length, recent, remindedAt: s.remindedAt || null,
          parentName: s.parentName || parents[0]?.name || '',
          phones: [...new Set([s.parentPhone, ...parents.map((u) => u.phone), s.phone].map((x) => clean(x, 30)).filter(Boolean))],
        },
      };
    })
    .sort((a, b) => a.s.name.localeCompare(b.s.name));
}

const ready = (list) => list.filter((x) => x.view.chats && !x.view.recent);

r.get('/remind', (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : thisMonth();
  const list = debtors(month);
  const first = ready(list)[0];
  res.json({ month, bot: tg.hasBot(), list: list.map((x) => x.view), preview: first ? tg.reminderText([first]) : null });
});

r.post('/remind', (req, res) => {
  const month = isMonth(req.body.month) ? req.body.month : thisMonth();
  if (month > thisMonth()) return bad(res, 'Kelgusi oy uchun eslatma yuborilmaydi');
  if (!tg.hasBot()) return bad(res, 'Telegram bot ulanmagan');
  const list = ready(debtors(month));
  if (!list.length) return bad(res, "Eslatma yuboriladigan ota-ona yo'q");
  const chats = tg.sendDebtReminders(list);
  const at = new Date().toISOString();
  for (const x of list) x.s.remindedAt = at;
  save();
  return res.json({ chats, students: list.length });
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
