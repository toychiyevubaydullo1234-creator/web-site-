import { Router } from 'express';
import { data, save, uid, today } from './db.js';
import { requireStudent } from './auth.js';
import {
  leaderboard, rankOf, attendanceStats, avgActivity, studentExamResults, periodStats,
  activeRewards, availableCoins, pendingCost, studentProfile,
} from './services.js';
import * as tg from './telegram.js';

/** O'quvchi kabineti: faqat o'z ma'lumotlarini ko'radi */
const r = Router();
r.use(requireStudent);

const isoDaysAgo = (n) => {
  const d = new Date(Date.now() - n * 864e5);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

r.get('/overview', (req, res) => {
  const s = req.student;
  const lb = leaderboard(s.groupId);
  const idx = lb.findIndex((x) => x.id === s.id);
  const rewards = activeRewards();
  const avail = availableCoins(s);
  const nextReward = rewards.find((x) => x.cost > avail && x.stock !== 0) || null;
  const month = periodStats(s.id, today().slice(0, 8) + '01', today());
  const week = periodStats(s.id, isoDaysAgo(6), today());

  res.json({
    profile: studentProfile(s),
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
      .map((a) => ({ date: a.date, status: a.status, score: data.activity.find((x) => x.studentId === s.id && x.date === a.date)?.score || null })),
    coinHistory: data.coinTx.filter((t) => t.studentId === s.id).slice(-25).reverse()
      .map(({ id, amount, reason, createdAt }) => ({ id, amount, reason, createdAt })),
    nextReward,
    exams: studentExamResults(s).slice(0, 5),
  });
});

r.get('/leaderboard', (req, res) => {
  const s = req.student;
  const g = data.groups.find((x) => x.id === s.groupId);
  res.json({
    groupName: g?.name,
    me: s.id,
    rows: leaderboard(s.groupId).map((row) => ({ ...row, attendanceRate: attendanceStats(row.id, 30).rate })),
  });
});

r.get('/exams', (req, res) => res.json(studentExamResults(req.student)));

r.get('/rewards', (req, res) => {
  const s = req.student;
  res.json({
    coins: s.coins || 0,
    availableCoins: availableCoins(s),
    rewards: activeRewards(),
    redemptions: data.redemptions.filter((x) => x.studentId === s.id).slice().reverse(),
  });
});

r.post('/rewards/:id/redeem', (req, res) => {
  const s = req.student;
  const rw = data.rewards.find((x) => x.id === req.params.id && x.active !== false);
  if (!rw) return res.status(404).json({ error: "Sovg'a topilmadi" });
  if (rw.stock === 0) return res.status(400).json({ error: "Bu sovg'a tugagan" });
  const avail = availableCoins(s);
  if (avail < rw.cost) return res.status(400).json({ error: `Coin yetarli emas: yana ${rw.cost - avail} coin kerak` });
  if (data.redemptions.some((x) => x.studentId === s.id && x.rewardId === rw.id && x.status === 'pending')) {
    return res.status(400).json({ error: "Bu sovg'a uchun so'rov allaqachon yuborilgan" });
  }
  const x = {
    id: uid(), studentId: s.id, rewardId: rw.id, title: rw.title, emoji: rw.emoji, cost: rw.cost,
    status: 'pending', source: 'student', createdAt: new Date().toISOString(),
  };
  data.redemptions.push(x);
  save();
  tg.onRedemption(s, x);
  res.status(201).json(x);
});

r.delete('/redemptions/:id', (req, res) => {
  const x = data.redemptions.find((y) => y.id === req.params.id && y.studentId === req.student.id);
  if (!x || x.status !== 'pending') return res.status(400).json({ error: "So'rovni bekor qilib bo'lmaydi" });
  data.redemptions.splice(data.redemptions.indexOf(x), 1);
  save();
  res.json({ ok: true });
});

export default r;
