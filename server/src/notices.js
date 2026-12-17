import { Router } from 'express';
import { data, isoDate, save, today } from './db.js';
import { childrenOf, examRank, groupStudents, paymentOf, visibleGroups } from './services.js';

/*
 * Ilova ichidagi bildirishnomalar (tepadagi qo'ng'iroqcha). Alohida saqlanmaydi: davomat, coin, imtihon va
 * to'lov yozuvlaridan yig'iladi, shuning uchun biror narsa bekor qilinsa, xabari ham yo'qoladi.
 * Matnni mijoz tanlangan tilda yasaydi (client/src/components/Notices.jsx), bu yerda faqat turi va raqamlari.
 */

const LIMIT = 40;
const DAYS = 30;
const FRESH = 3 * 864e5; // hali bir marta ham ochmagan odamga oxirgi 3 kundagilar yangi hisoblanadi
const noon = (date) => `${date}T07:00:00.000Z`; // Toshkentda tush payti
const since = () => new Date(Date.now() - DAYS * 864e5).toISOString();

/** O'quvchi haqidagi voqealar: o'zi va ota-onasi ko'radi */
function aboutStudent(s) {
  const mine = (x) => x.studentId === s.id;
  const month = today().slice(0, 7);
  const list = [
    ...data.attendance.filter(mine).map((a) => ({ id: `att:${a.id}:${a.status}`, type: 'attendance', at: a.updatedAt || noon(a.date), date: a.date, status: a.status, note: a.note || '' })),
    ...data.activity.filter(mine).map((a) => ({ id: `act:${a.id}`, type: 'activity', at: a.updatedAt || noon(a.date), date: a.date, score: a.score })),
    ...data.coinTx.filter(mine).map((t) => ({ id: `coin:${t.id}`, type: 'coins', at: t.createdAt, amount: t.amount, reason: t.reason })),
    ...data.redemptions.filter((x) => mine(x) && x.decidedAt).map((x) => ({ id: `gift:${x.id}`, type: x.status, at: x.decidedAt, title: x.title })),
    ...data.payments.filter(mine).map((p) => ({ id: `pay:${p.id}`, type: 'paid', at: p.paidAt, month: p.month })),
    ...data.exams.filter((e) => e.active !== false && e.results?.[s.id] != null).map((e) => ({
      id: `exam:${e.id}`, type: 'exam', at: e.resultAt?.[s.id] || noon(e.date), title: e.title, score: e.results[s.id], max: e.maxScore, rank: examRank(e, s.id).rank,
    })),
  ];
  if (!paymentOf(s.id, month).paid) {
    const start = new Date(`${month}-01T04:00:00.000Z`).toISOString();
    list.push({ id: `due:${s.id}:${month}`, type: 'unpaid', at: s.createdAt > start ? s.createdAt : start, month });
  }
  return list;
}

function feedOf(user, student) {
  if (student) return aboutStudent(student);
  if (user.role === 'parent') {
    const kids = childrenOf(user);
    return kids.flatMap((s) => aboutStudent(s).map((n) => ({ ...n, id: `${s.id}:${n.id}`, student: { id: s.id, name: s.name } })));
  }
  const students = new Map(visibleGroups(user).flatMap((g) => groupStudents(g.id)).map((s) => [s.id, s]));
  const who = (id) => ({ student: { id, name: students.get(id).name } });
  const list = data.students
    .filter((s) => students.has(s.id))
    .map((s) => ({ id: `new:${s.id}`, type: 'newStudent', at: s.createdAt, group: data.groups.find((g) => g.id === s.groupId)?.name, ...who(s.id) }));
  if (user.role === 'admin') {
    list.push(
      ...data.redemptions.filter((x) => x.source === 'student' && students.has(x.studentId))
        .map((x) => ({ id: `ask:${x.id}`, type: 'giftAsked', at: x.createdAt, title: x.title, ...who(x.studentId) })),
      ...data.attendance.filter((a) => a.status === 'absent' && students.has(a.studentId))
        .map((a) => ({ id: `abs:${a.id}`, type: 'absent', at: a.updatedAt || noon(a.date), date: a.date, ...who(a.studentId) })),
    );
  } else {
    list.push(...data.redemptions.filter((x) => x.status === 'approved' && students.has(x.studentId))
      .map((x) => ({ id: `gift:${x.id}`, type: 'giftGiven', at: x.decidedAt, title: x.title, ...who(x.studentId) })));
  }
  return list;
}

const r = Router();
const recordOf = (req) => req.student || req.user;

r.get('/', (req, res) => {
  const from = since();
  const now = new Date().toISOString();
  const seen = recordOf(req).noticesSeenAt || new Date(Date.now() - FRESH).toISOString();
  const items = feedOf(req.user, req.student)
    .filter((n) => n.at >= from && n.at <= now)
    .sort((a, b) => b.at.localeCompare(a.at) || (b.date || '').localeCompare(a.date || ''))
    .slice(0, LIMIT)
    .map((n) => ({ ...n, unread: n.at > seen }));
  res.json({ items, unread: items.filter((n) => n.unread).length, today: isoDate() });
});

r.post('/seen', (req, res) => {
  recordOf(req).noticesSeenAt = new Date().toISOString();
  save();
  res.json({ ok: true });
});

export default r;
