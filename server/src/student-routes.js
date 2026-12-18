import { Router } from 'express';
import { data, save, uid } from './db.js';
import { requireStudent } from './auth.js';
import { studentExamResults, activeRewards, availableCoins } from './services.js';
import { cabinetRoutes, groupRating, overview } from './cabinet.js';
import * as tg from './telegram.js';

/** O'quvchi kabineti: faqat o'z ma'lumotlarini ko'radi */
const r = Router();
r.use(requireStudent);

r.get('/overview', (req, res) => res.json(overview(req.student)));

r.get('/leaderboard', (req, res) => res.json(groupRating(req.student)));

r.get('/exams', (req, res) => res.json(studentExamResults(req.student)));

cabinetRoutes(r);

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
