import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { data, save } from './db.js';

function secret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET !== 'change-me-to-a-long-random-string') {
    return process.env.JWT_SECRET;
  }
  if (!data.settings.jwtSecret) {
    data.settings.jwtSecret = crypto.randomBytes(48).toString('hex');
    save();
  }
  return data.settings.jwtSecret;
}

export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role, v: user.pwVersion || 0 }, secret(), { expiresIn: '30d' });
}

export function signStudentToken(st) {
  return jwt.sign({ id: st.id, role: 'student', v: st.pwVersion || 0 }, secret(), { expiresIn: '30d' });
}

/** Oddiy brute-force himoyasi: 15 daqiqada 8 ta xato urinish (bazada — serverless nusxalar uchun ham) */
const WINDOW = 15 * 60e3;
const findFail = (key) => data.authFails.find((f) => f.id === key);
function dropFail(key) {
  const i = data.authFails.findIndex((f) => f.id === key);
  if (i >= 0) { data.authFails.splice(i, 1); save(); }
}
export function tooManyAttempts(key) {
  const f = findFail(key);
  if (!f) return false;
  if (Date.now() - f.first > WINDOW) { dropFail(key); return false; }
  return f.count >= 8;
}
export function registerFail(key) {
  for (let i = data.authFails.length - 1; i >= 0; i--) {
    if (Date.now() - data.authFails[i].first > WINDOW) data.authFails.splice(i, 1);
  }
  const f = findFail(key);
  if (f) f.count++;
  else data.authFails.push({ id: key, count: 1, first: Date.now() });
  save();
}
export const clearFails = (key) => dropFail(key);

export function publicUser(u) {
  if (!u) return null;
  const { passwordHash, pwVersion, noticesSeenAt, ...rest } = u;
  return rest;
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
  try {
    const payload = jwt.verify(token, secret());
    if (payload.role === 'student') {
      const st = data.students.find((s) => s.id === payload.id && s.active !== false);
      // Parol yangilansa eski sessiyalar bekor bo'ladi
      if (!st || (st.pwVersion || 0) !== (payload.v || 0)) return res.status(401).json({ error: 'Sessiya muddati tugagan' });
      req.user = { id: st.id, role: 'student', name: st.name };
      req.student = st;
      return next();
    }
    const user = data.users.find((u) => u.id === payload.id);
    if (!user || user.active === false) return res.status(401).json({ error: 'Foydalanuvchi topilmadi' });
    if ((user.pwVersion || 0) !== (payload.v || 0)) return res.status(401).json({ error: 'Sessiya muddati tugagan' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Sessiya muddati tugagan' });
  }
}

export function requireStaff(req, res, next) {
  if (req.user?.role !== 'admin' && req.user?.role !== 'teacher') return res.status(403).json({ error: "Ruxsat yo'q" });
  next();
}

export function requireStudent(req, res, next) {
  if (req.user?.role !== 'student') return res.status(403).json({ error: "Faqat o'quvchilar uchun" });
  next();
}

export function requireParent(req, res, next) {
  if (req.user?.role !== 'parent') return res.status(403).json({ error: 'Faqat ota-onalar uchun' });
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Faqat admin uchun' });
  next();
}
