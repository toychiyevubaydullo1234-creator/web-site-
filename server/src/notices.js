import { Router } from 'express';
import { data, isoDate, save, today } from './db.js';
import { childrenOf, examRank, groupStudents, visibleGroups } from './services.js';
import { paymentOf, receipts } from './billing.js';
import { isFor } from './news.js';

/*
 * Ilova ichidagi bildirishnomalar (tepadagi qo'ng'iroqcha). Alohida saqlanmaydi: davomat, baho, coin, imtihon,
 * e'lon va to'lov yozuvlaridan yig'iladi, shuning uchun biror narsa bekor qilinsa, xabari ham yo'qoladi.
 * Matnni mijoz tanlangan tilda yasaydi (client/src/components/Notices.jsx), bu yerda faqat turi va raqamlari.
 */

const LIMIT = 40;
const DAYS = 30;
const FRESH = 3 * 864e5; // hali bir marta ham ochmagan odamga oxirgi 3 kundagilar yangi hisoblanadi
const noon = (date) => `${date}T07:00:00.000Z`; // Toshkentda tush payti
const since = () => new Date(Date.now() - DAYS * 864e5).toISOString();
const MANY = 3; // bir kunda bitta sinfga bundan ko'p o'quvchi qo'shilsa (ro'yxat bilan), hammasi bitta xabar bo'ladi

/** O'quvchi haqidagi voqealar: o'zi va ota-onasi ko'radi */
function aboutStudent(s) {
  const mine = (x) => x.studentId === s.id;
  const month = today().slice(0, 7);
  const subject = new Map(data.courses.map((c) => [c.id, c.subject]));
  const at = (sec, date) => (sec ? new Date(sec * 1000).toISOString() : noon(date));
  const from = since();
  const list = [
    ...data.attendance.filter(mine).map((a) => ({ id: `att:${a.id}:${a.status}`, type: 'attendance', at: a.updatedAt || noon(a.date), date: a.date, status: a.status, note: a.note || '' })),
    ...data.activity.filter(mine).map((a) => ({ id: `act:${a.id}`, type: 'activity', at: a.updatedAt || noon(a.date), date: a.date, score: a.score })),
    ...data.coinTx.filter(mine).map((t) => ({ id: `coin:${t.id}`, type: 'coins', at: t.createdAt, amount: t.amount, reason: t.reason })),
    ...data.redemptions.filter((x) => mine(x) && x.decidedAt).map((x) => ({ id: `gift:${x.id}`, type: x.status, at: x.decidedAt, title: x.title })),
    ...receipts((p) => mine(p) && !p.canceledAt && p.paidAt >= from).filter((x) => x.status !== 'pending')
      .map((x) => ({ id: `pay:${x.id}`, type: x.status === 'rejected' ? 'payRejected' : 'paid', at: x.paidAt, month: x.months[0].month, amount: x.amount, method: x.method, note: x.note })),
    ...data.journal.filter((x) => x.marks?.[s.id] != null).map((x) => ({
      id: `mark:${x.id}:${x.marks[s.id]}`, type: x.marks[s.id] === 'n' ? 'missed' : 'mark', at: at(x.at?.[s.id], x.date), date: x.date, subject: subject.get(x.courseId), mark: x.marks[s.id], test: !!x.test,
    })),
    ...data.termGrades.filter((x) => x.grades?.[s.id]).map((x) => ({
      id: `term:${x.id}:${x.grades[s.id]}`, type: 'termGrade', at: at(x.at?.[s.id], today()), subject: subject.get(x.courseId), term: x.term, mark: x.grades[s.id],
    })),
    ...data.news.filter((n) => isFor(n, s)).map((n) => ({ id: `news:${n.id}`, type: 'news', at: n.createdAt, title: n.title, text: n.text })),
    ...data.exams.filter((e) => e.active !== false && e.results?.[s.id] != null).map((e) => ({
      id: `exam:${e.id}`, type: 'exam', at: e.resultAt?.[s.id] || noon(e.date), title: e.title, score: e.results[s.id], max: e.maxScore, rank: examRank(e, s.id).rank,
    })),
  ];
  const pay = paymentOf(s, month);
  if (!pay.paid && !pay.off) {
    const start = new Date(`${month}-01T04:00:00.000Z`).toISOString();
    list.push({ id: `due:${s.id}:${month}`, type: 'unpaid', at: s.createdAt > start ? s.createdAt : start, month, left: pay.left });
  }
  return list;
}

/** Yangi o'quvchilar: bittalab qo'shilgani ismi bilan, ro'yxat bilan qo'shilgani «5-A: 25 ta» bo'lib chiqadi */
function newcomers(students) {
  const lists = new Map();
  for (const s of students) {
    if (!s.createdAt) continue;
    const key = `${s.groupId}:${isoDate(new Date(s.createdAt))}`;
    lists.set(key, [...(lists.get(key) || []), s]);
  }
  return [...lists].flatMap(([key, list]) => {
    const group = data.groups.find((g) => g.id === list[0].groupId)?.name;
    if (list.length > MANY) return [{ id: `new:${key}`, type: 'newStudents', at: list.map((s) => s.createdAt).sort().pop(), count: list.length, group }];
    return list.map((s) => ({ id: `new:${s.id}`, type: 'newStudent', at: s.createdAt, group, student: { id: s.id, name: s.name } }));
  });
}

function feedOf(user, student) {
  if (student) return aboutStudent(student);
  if (user.role === 'parent') {
    const kids = childrenOf(user);
    const list = kids.flatMap((s) => aboutStudent(s).map((n) => ({ ...n, id: n.type === 'news' ? n.id : `${s.id}:${n.id}`, ...(n.type !== 'news' && { student: { id: s.id, name: s.name } }) })));
    return [...new Map(list.map((n) => [n.id, n])).values()]; // hamma farzandiga kelgan bitta e'lon bir marta chiqadi
  }
  const students = new Map(visibleGroups(user).flatMap((g) => groupStudents(g.id)).map((s) => [s.id, s]));
  const who = (id) => ({ student: { id, name: students.get(id).name } });
  const list = newcomers(students.values());
  if (user.role === 'admin') {
    list.push(
      ...data.redemptions.filter((x) => x.source === 'student' && students.has(x.studentId))
        .map((x) => ({ id: `ask:${x.id}`, type: 'giftAsked', at: x.createdAt, title: x.title, ...who(x.studentId) })),
      ...data.payments.filter((p) => p.status === 'pending' && students.has(p.studentId))
        .map((p) => ({ id: `check:${p.id}`, type: 'payCheck', at: p.paidAt, amount: p.amount, method: p.method, ...who(p.studentId) })),
      ...data.attendance.filter((a) => a.status === 'absent' && students.has(a.studentId))
        .map((a) => ({ id: `abs:${a.id}`, type: 'absent', at: a.updatedAt || noon(a.date), date: a.date, ...who(a.studentId) })),
    );
  } else {
    list.push(...data.news.filter((n) => !n.groupId && n.by !== user.id).map((n) => ({ id: `news:${n.id}`, type: 'news', at: n.createdAt, title: n.title, text: n.text })));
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
