import { Router } from 'express';
import { today } from './db.js';
import { requireParent } from './auth.js';
import { childrenOf, studentExamResults } from './services.js';
import { paymentOf } from './billing.js';
import { classOf } from './school.js';
import { attendanceMonth, cabinetRoutes, groupRating, overview, recentDays } from './cabinet.js';

/** Ota-ona paneli: faqat o'z farzandlarining ma'lumotlarini ko'radi. O'zi yozadigan yagona narsa — «To'lov qildim» xabari */
const r = Router();
r.use(requireParent);

r.get('/children', (req, res) => {
  res.json(childrenOf(req.user).map((s) => ({ id: s.id, name: s.name, school: !!classOf(s), payment: paymentOf(s) })));
});

r.param('id', (req, res, next, id) => {
  req.student = childrenOf(req.user).find((s) => s.id === id);
  if (!req.student) return res.status(404).json({ error: 'Bu farzand hisobingizga ulanmagan' });
  next();
});

r.get('/children/:id/overview', (req, res) => {
  const s = req.student;
  const days = recentDays(s, 6);
  res.json({
    ...overview(s),
    today: today(),
    days,
    upcoming: studentExamResults(s).filter((e) => e.date > today()).reverse(),
    inBot: (s.parents || []).some((p) => p.accountId === req.user.id),
  });
});

r.get('/children/:id/attendance', (req, res) => {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month || '') ? req.query.month : today().slice(0, 7);
  res.json({ ...attendanceMonth(req.student, month), today: today() });
});

r.get('/children/:id/exams', (req, res) => res.json(studentExamResults(req.student)));

r.get('/children/:id/leaderboard', (req, res) => res.json(groupRating(req.student)));

cabinetRoutes(r, '/children/:id');

export default r;
