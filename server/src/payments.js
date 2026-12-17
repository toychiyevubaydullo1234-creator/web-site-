import { Router } from 'express';
import { data, isoDate, save, today } from './db.js';
import { requireAdmin } from './auth.js';
import { isMonth, paymentId, paymentOf } from './services.js';
import * as tg from './telegram.js';

/*
 * Oylik to'lov: admin har bir o'quvchiga «to'landi» deb belgilaydi.
 * data.payments da faqat to'langan oylar turadi: yozuv bo'lmasa, o'sha oy to'lanmagan.
 * O'quvchi va ota-ona joriy oyni o'z panelining tepasida ko'radi (cabinet.js, parent-routes.js).
 */

const r = Router();
r.use(requireAdmin);

const groupName = (s) => data.groups.find((g) => g.id === s.groupId && g.active !== false)?.name || '';

r.get('/', (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : today().slice(0, 7);
  const rows = data.students
    .filter((s) => s.active !== false)
    .map((s) => ({ s, pay: paymentOf(s.id, month) }))
    // O'sha oyda hali markazda bo'lmagan o'quvchi qarzdor bo'lib ko'rinmasin
    .filter(({ s, pay }) => pay.paid || !s.createdAt || isoDate(new Date(s.createdAt)).slice(0, 7) <= month)
    .map(({ s, pay }) => ({ id: s.id, name: s.name, groupId: s.groupId, groupName: groupName(s), ...pay }))
    .sort((a, b) => a.name.localeCompare(b.name));
  res.json({ month, current: today().slice(0, 7), rows });
});

r.put('/', (req, res) => {
  const { studentId, month, paid } = req.body;
  const s = data.students.find((x) => x.id === studentId && x.active !== false);
  if (!s) return res.status(404).json({ error: "O'quvchi topilmadi" });
  if (!isMonth(month)) return res.status(400).json({ error: "Oy noto'g'ri" });
  const id = paymentId(s.id, month);
  const i = data.payments.findIndex((p) => p.id === id);
  if (paid && i < 0) {
    data.payments.push({ id, studentId: s.id, month, paidAt: new Date().toISOString(), by: req.user.id });
    tg.onPayment(s, month);
  } else if (!paid && i >= 0) data.payments.splice(i, 1);
  save();
  res.json(paymentOf(s.id, month));
});

export default r;
