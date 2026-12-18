import { data, today, isoDate, isoDaysAgo, save, uid } from './db.js';
import {
  leaderboard, rankOf, attendanceStats, avgActivity, findAttendance, findActivity, studentExamResults, periodStats,
  activeRewards, availableCoins, pendingCost, studentProfile,
} from './services.js';
import { METHODS, accountOf, payInfo, paymentOf, readAmount, thisMonth } from './billing.js';
import { classOf, diaryDay, diaryWeek, marksOf, mondayOf, nextSchoolDay, overallAvg, termAt, termList, yearOf } from './school.js';
import { newsFor } from './news.js';

/* Bitta o'quvchi haqidagi sahifalar. O'quvchi kabineti va ota-ona paneli shu yerdan oladi */

export function overview(s) {
  const lb = leaderboard(s.groupId);
  const idx = lb.findIndex((x) => x.id === s.id);
  const avail = availableCoins(s);
  const month = periodStats(s.id, today().slice(0, 8) + '01', today());
  const week = periodStats(s.id, isoDaysAgo(6), today());

  return {
    profile: studentProfile(s),
    payment: paymentOf(s),
    news: newsFor(s),
    school: schoolNow(s),
    coins: s.coins || 0,
    availableCoins: avail,
    pendingCoins: pendingCost(s.id),
    ...rankOf(s),
    toNextRank: idx > 0 ? lb[idx - 1].coins - (s.coins || 0) + 1 : 0,
    attendance: attendanceStats(s.id, 30),
    activityAvg: avgActivity(s.id, 30),
    month: { present: month.present, excused: month.excused, absent: month.absent, rate: month.rate, coinsEarned: month.coinsEarned, activityAvg: month.activityAvg },
    weekCoins: week.coinsEarned + week.coinsLost,
    recentAttendance: data.attendance
      .filter((a) => a.studentId === s.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 14)
      .map((a) => ({ date: a.date, status: a.status, score: findActivity(s.id, a.date)?.score || null })),
    coinHistory: data.coinTx.filter((t) => t.studentId === s.id).slice(-25).reverse()
      .map(({ id, amount, reason, createdAt }) => ({ id, amount, reason, createdAt })),
    nextReward: activeRewards().find((x) => x.cost > avail && x.stock !== 0) || null,
    exams: studentExamResults(s).slice(0, 5),
  };
}

/** Maktab o'quvchisi uchun: bugungi va keyingi o'quv kuni, chorak o'rtachasi. Markaz o'quvchisida null */
function schoolNow(s) {
  if (!classOf(s)) return null;
  const term = termAt();
  return { term: term.term, avg: overallAvg(s, term), today: diaryDay(s, today()), next: nextSchoolDay(s) };
}

/**
 * O'quvchi va ota-onada bir xil sahifalar: kundalik, baholar, to'lovlar. prefix dan oldingi marshrut req.student ni beradi.
 */
export function cabinetRoutes(r, prefix = '') {
  const onlySchool = (req, res, next) => (classOf(req.student) ? next() : res.status(404).json({ error: "Bu bo'lim maktab o'quvchilari uchun" }));

  r.get(`${prefix}/diary`, onlySchool, (req, res) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') && !Number.isNaN(Date.parse(req.query.date)) ? req.query.date : today();
    res.json({ today: today(), monday: mondayOf(date), days: diaryWeek(req.student, date) });
  });

  r.get(`${prefix}/marks`, onlySchool, (req, res) => {
    const current = termAt();
    const term = [1, 2, 3, 4].includes(Number(req.query.term)) ? Number(req.query.term) : current.term;
    res.json({
      year: current.year, term, current: current.term, terms: termList(current.year),
      subjects: marksOf(req.student, current.year, term), yearly: yearOf(req.student, current.year), avg: overallAvg(req.student, { year: current.year, term }),
    });
  });

  r.get(`${prefix}/payments`, (req, res) => res.json({ ...accountOf(req.student), info: payInfo() }));

  /** «To'lov qildim»: pul hisobga kirmaydi, admin tekshirib tasdiqlagandan keyin kiradi */
  r.post(`${prefix}/payments`, (req, res) => {
    const s = req.student;
    const amount = readAmount(req.body.amount);
    if (!amount) return res.status(400).json({ error: "Summa noto'g'ri" });
    if (!METHODS.includes(req.body.method)) return res.status(400).json({ error: "To'lov usulini tanlang" });
    if (data.payments.some((p) => p.studentId === s.id && p.status === 'pending')) return res.status(400).json({ error: "Oldingi to'lovingiz hali tekshirilmoqda" });
    data.payments.push({
      id: uid(), studentId: s.id, month: thisMonth(), amount, method: req.body.method, note: String(req.body.note ?? '').trim().slice(0, 200),
      status: 'pending', paidAt: new Date().toISOString(), from: req.user.id,
    });
    save();
    return res.status(201).json({ ...accountOf(s), info: payInfo() });
  });
}

export const groupRating = (s) => ({
  groupName: data.groups.find((x) => x.id === s.groupId)?.name,
  me: s.id,
  rows: leaderboard(s.groupId),
});

/* ───────────── Kunlar bo'yicha (ota-ona paneli) ───────────── */

/** Bir kunda nima bo'lgani: davomat, faollik, coinlar, imtihonlar. Hech narsa bo'lmagan bo'lsa null */
function dayOf(s, date, coinTx, exams) {
  const att = findAttendance(s.id, date);
  const day = {
    date,
    status: att?.status || null,
    note: att?.note || '',
    score: findActivity(s.id, date)?.score || null,
    coins: coinTx.filter((t) => t.day === date).map(({ id, amount, reason }) => ({ id, amount, reason })),
    exams: exams.filter((e) => e.date === date && e.score != null),
  };
  return day.status || day.score || day.coins.length || day.exams.length ? day : null;
}

const coinsOf = (s) => data.coinTx.filter((t) => t.studentId === s.id).map((t) => ({ ...t, day: isoDate(new Date(t.createdAt)) }));

/** Oxirgi voqealar, yangisi birinchi */
export function recentDays(s, limit) {
  const coinTx = coinsOf(s);
  const exams = studentExamResults(s);
  const dates = new Set([
    ...data.attendance.filter((a) => a.studentId === s.id).map((a) => a.date),
    ...data.activity.filter((a) => a.studentId === s.id).map((a) => a.date),
    ...coinTx.map((t) => t.day),
    ...exams.map((e) => e.date),
  ]);
  const days = [];
  for (const date of [...dates].sort().reverse()) {
    const day = dayOf(s, date, coinTx, exams);
    if (day && days.push(day) === limit) break;
  }
  return days;
}

/** Bir oylik davomat. first: birinchi dars belgilangan oy (undan oldinga o'tib bo'lmaydi) */
export function attendanceMonth(s, month) {
  const dates = data.attendance.filter((a) => a.studentId === s.id).map((a) => a.date).sort();
  const coinTx = coinsOf(s);
  const exams = studentExamResults(s);
  const st = periodStats(s.id, `${month}-01`, `${month}-31`);
  return {
    month,
    first: (dates[0] || today()).slice(0, 7),
    present: st.present, excused: st.excused, absent: st.absent, rate: st.rate, activityAvg: st.activityAvg,
    days: dates.filter((d) => d.startsWith(month)).reverse().map((d) => dayOf(s, d, coinTx, exams)),
  };
}
