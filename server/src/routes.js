import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { data, save, uid, today, isoDaysAgo } from './db.js';
import {
  signToken, signStudentToken, publicUser, requireAuth, requireAdmin, requireStaff,
  tooManyAttempts, registerFail, clearFails,
} from './auth.js';
import studentRoutes from './student-routes.js';
import parentRoutes from './parent-routes.js';
import paymentRoutes from './payments.js';
import noticeRoutes from './notices.js';
import schoolRoutes from './school-routes.js';
import newsRoutes from './news.js';
import accountRoutes, { createStudent, studentsWithoutPassword } from './accounts.js';
import {
  groupStudents, leaderboard, rankOf, attendanceStats, avgActivity,
  findAttendance, findActivity, coinsOnDate, canAccessGroup, canSeeGroup, visibleGroups,
  groupExams, availableCoins, childrenOf, parentsOf, isClass,
} from './services.js';
import { groupFee, ownFee, paymentOf, readAmount, setFee } from './billing.js';
import { classOf, coursesOf, dropCourses } from './school.js';
import * as tg from './telegram.js';

const r = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const clean = (s, max = 120) => String(s ?? '').trim().slice(0, max);

/* ───────────────────────── Auth ───────────────────────── */

r.post('/auth/login', wrap(async (req, res) => {
  const username = clean(req.body.username).toLowerCase();
  const password = String(req.body.password || '');
  const key = `${req.ip}|${username}`;
  if (tooManyAttempts(key)) return bad(res, "Juda ko'p urinish. 15 daqiqadan so'ng qayta urinib ko'ring.", 429);

  const user = data.users.find((u) => u.username === username && u.active !== false);
  if (user && (await bcrypt.compare(password, user.passwordHash))) {
    clearFails(key);
    return res.json({ token: signToken(user), user: publicUser(user) });
  }
  const st = data.students.find((x) => x.login === username && x.active !== false);
  if (st?.passwordHash && (await bcrypt.compare(password, st.passwordHash))) {
    clearFails(key);
    return res.json({ token: signStudentToken(st), user: { id: st.id, role: 'student', name: st.name } });
  }
  registerFail(key);
  bad(res, "Login yoki parol noto'g'ri", 401);
}));

r.use(requireAuth);

/** Menyuda qaysi bo'limlar chiqadi: maktab (sinflar), markaz (guruhlar) */
function areasOf(req) {
  const { user } = req;
  if (user.role === 'admin') return { school: true, center: true };
  const groups = user.role === 'teacher' ? visibleGroups(user) : (req.student ? [req.student] : childrenOf(user)).map((s) => data.groups.find((g) => g.id === s.groupId)).filter(Boolean);
  const school = groups.some(isClass);
  return { school, center: !school || groups.some((g) => !isClass(g)) };
}

r.get('/auth/me', (req, res) => {
  const botUsername = data.settings.botUsername || '';
  const areas = areasOf(req);
  if (req.user.role === 'student') {
    const g = data.groups.find((x) => x.id === req.student.groupId);
    return res.json({ user: { id: req.student.id, role: 'student', name: req.student.name, username: req.student.login, groupName: g?.name, ...areas }, botUsername });
  }
  res.json({ user: { ...publicUser(req.user), ...areas }, botUsername });
});

r.use('/notices', noticeRoutes);
r.use('/student', studentRoutes);
r.use('/parent', parentRoutes);

// Quyidagi barcha marshrutlar faqat admin va o'qituvchilar uchun
r.use(requireStaff);

r.use('/accounts', accountRoutes);
r.use('/payments', paymentRoutes);
r.use('/school', schoolRoutes);
r.use('/news', newsRoutes);

r.put('/auth/me', (req, res) => {
  const { name, newPassword } = req.body;
  if (newPassword !== undefined) return bad(res, "Login va parolni administrator «Hisoblar» bo'limida almashtiradi", 403);
  if (name) req.user.name = clean(name);
  save();
  res.json({ user: { ...publicUser(req.user), ...areasOf(req) } });
});

/* ───────────────────────── Dashboard ───────────────────────── */

r.get('/dashboard', (req, res) => {
  const groups = visibleGroups(req.user);
  const gIds = new Set(groups.map((g) => g.id));
  const students = data.students.filter((s) => s.active !== false && gIds.has(s.groupId));
  const sIds = new Set(students.map((s) => s.id));
  const d = today();

  const todayAtt = data.attendance.filter((a) => a.date === d && sIds.has(a.studentId));
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const iso = isoDaysAgo(i);
    const rows = data.attendance.filter((a) => a.date === iso && sIds.has(a.studentId));
    days.push({
      date: iso,
      total: rows.length,
      present: rows.filter((x) => x.status === 'present').length,
      rate: rows.length ? Math.round((rows.filter((x) => x.status === 'present').length / rows.length) * 100) : null,
    });
  }

  const top = students
    .slice()
    .sort((a, b) => (b.coins || 0) - (a.coins || 0))
    .slice(0, 6)
    .map((s) => ({ id: s.id, name: s.name, coins: s.coins || 0, group: groups.find((g) => g.id === s.groupId)?.name }));

  const recentCoins = data.coinTx
    .filter((t) => sIds.has(t.studentId))
    .slice(-8)
    .reverse()
    .map((t) => ({ ...t, studentName: data.students.find((s) => s.id === t.studentId)?.name }));

  res.json({
    counts: {
      groups: groups.filter((g) => !isClass(g)).length,
      classes: groups.filter(isClass).length,
      students: students.length,
      teachers: req.user.role === 'admin' ? data.users.filter((u) => u.role === 'teacher' && u.active !== false).length : null,
      linkedParents: students.filter((s) => (s.parents || []).length).length,
      totalCoins: students.reduce((s, x) => s + (x.coins || 0), 0),
    },
    today: {
      date: d,
      present: todayAtt.filter((a) => a.status === 'present').length,
      excused: todayAtt.filter((a) => a.status === 'excused').length,
      absent: todayAtt.filter((a) => a.status === 'absent').length,
    },
    week: days,
    top,
    recentCoins,
    bot: tg.botStatus(),
    // To'lovni faqat admin ko'radi
    payments: req.user.role === 'admin' ? payStats(students) : null,
    pendingRedemptions: req.user.role === 'admin' ? data.redemptions.filter((x) => x.status === 'pending').length : 0,
    noPassword: req.user.role === 'admin' ? studentsWithoutPassword() : 0,
  });
});

function payStats(students) {
  const rows = students.map((s) => paymentOf(s)).filter((p) => !p.off);
  return {
    month: today().slice(0, 7), total: rows.length, paid: rows.filter((p) => p.paid).length,
    got: rows.reduce((a, p) => a + p.sum, 0), left: rows.reduce((a, p) => a + p.left, 0),
    pending: new Set(data.payments.filter((p) => p.status === 'pending').map((p) => p.id)).size,
  };
}

/* Guruhga o'qituvchi biriktirish ro'yxati. Qo'shish va tahrirlash — accounts.js da */
r.get('/teachers', (req, res) => {
  res.json(data.users.filter((u) => u.role === 'teacher' && u.active !== false)
    .map((u) => ({ id: u.id, name: u.name, ...(req.user.role === 'admin' && { subject: u.subject || '' }) })));
});

/* ───────────────────────── Guruhlar ───────────────────────── */

/** Narxni faqat admin ko'radi. canManage: sinfda fan o'tadigan o'qituvchi ko'radi, lekin o'zgartirmaydi */
const groupView = (g, user) => {
  const students = groupStudents(g.id);
  const t = data.users.find((u) => u.id === g.teacherId);
  const { fees, ...rest } = g;
  return {
    ...rest,
    kind: isClass(g) ? 'class' : 'group',
    canManage: canAccessGroup(user, g.id),
    ...(user.role === 'admin' && { fee: groupFee(g) }),
    teacherName: t && t.active !== false ? t.name : null,
    studentCount: students.length,
    linkedCount: students.filter((s) => (s.parents || []).length).length,
    totalCoins: students.reduce((s, x) => s + (x.coins || 0), 0),
  };
};

r.get('/groups', (req, res) => res.json(visibleGroups(req.user).map((g) => groupView(g, req.user))));

/** manage: o'zgartirish huquqi kerak (admin, guruh o'qituvchisi, sinf rahbari), aks holda ko'rish va belgilash yetadi */
function findGroup(req, res, manage = false) {
  const g = data.groups.find((x) => x.id === req.params.id && x.active !== false);
  if (!g || !(manage ? canAccessGroup : canSeeGroup)(req.user, g.id)) { bad(res, 'Guruh topilmadi', 404); return null; }
  return g;
}

r.get('/groups/:id', (req, res) => {
  const g = findGroup(req, res);
  if (!g) return;
  res.json(groupView(g, req.user));
});

function groupPayload(body, user, existing) {
  const out = {};
  if (body.name !== undefined) out.name = clean(body.name, 80);
  if (body.subject !== undefined) out.subject = clean(body.subject, 60);
  if (body.schedule !== undefined) out.schedule = clean(body.schedule, 80);
  if (body.room !== undefined) out.room = clean(body.room, 40);
  if (body.color !== undefined) out.color = clean(body.color, 20);
  if (user.role === 'admin' && body.teacherId !== undefined) {
    out.teacherId = data.users.some((u) => u.id === body.teacherId && u.role === 'teacher') ? body.teacherId : null;
  } else if (!existing) {
    out.teacherId = user.role === 'teacher' ? user.id : null;
  }
  return out;
}

/** Formadagi oylik narx: faqat admindan qabul qilinadi. undefined — o'zgarmaydi, NaN — xato */
const feeFrom = (req) => (req.user.role === 'admin' && req.body.fee !== undefined ? readAmount(req.body.fee) : undefined);

r.post('/groups', (req, res) => {
  const payload = groupPayload(req.body, req.user);
  const fee = feeFrom(req);
  if (!payload.name) return bad(res, 'Guruh nomi majburiy');
  if (Number.isNaN(fee)) return bad(res, "Summa noto'g'ri");
  const g = { id: uid(), color: 'indigo', createdAt: new Date().toISOString(), ...payload };
  if (fee) setFee(g, fee);
  data.groups.push(g);
  save();
  res.status(201).json(groupView(g, req.user));
});

r.put('/groups/:id', (req, res) => {
  const g = findGroup(req, res, true);
  if (!g) return;
  if (isClass(g)) return bad(res, "Sinf ma'lumotlarini administrator «Maktab» bo'limida o'zgartiradi", 403);
  const payload = groupPayload(req.body, req.user, g);
  const fee = feeFrom(req);
  if (payload.name === '') return bad(res, "Guruh nomi bo'sh bo'lmasin");
  if (Number.isNaN(fee)) return bad(res, "Summa noto'g'ri");
  Object.assign(g, payload);
  if (fee !== undefined && (fee || null) !== groupFee(g)) setFee(g, fee || null);
  save();
  res.json(groupView(g, req.user));
});

r.delete('/groups/:id', (req, res) => {
  const g = findGroup(req, res, true);
  if (!g) return;
  if (isClass(g) && req.user.role !== 'admin') return bad(res, 'Faqat admin uchun', 403);
  if (groupStudents(g.id).length) return bad(res, "Avval guruhdagi o'quvchilarni boshqa guruhga o'tkazing yoki o'chiring");
  if (isClass(g)) dropCourses(coursesOf(g.id));
  g.active = false;
  save();
  res.json({ ok: true });
});

/* Dars jurnali: bitta sana uchun davomat + faollik + coin */
r.get('/groups/:id/journal', (req, res) => {
  const g = findGroup(req, res);
  if (!g) return;
  const date = isDate(req.query.date) ? req.query.date : today();
  const lb = leaderboard(g.id);
  const rows = groupStudents(g.id)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => ({
      id: s.id,
      name: s.name,
      coins: s.coins || 0,
      rank: lb.find((x) => x.id === s.id)?.rank,
      parentsCount: (s.parents || []).length,
      attendance: findAttendance(s.id, date)?.status || null,
      note: findAttendance(s.id, date)?.note || '',
      activity: findActivity(s.id, date)?.score || null,
      coinsToday: coinsOnDate(s.id, date),
    }));
  res.json({ date, group: groupView(g, req.user), rows });
});

r.get('/groups/:id/leaderboard', (req, res) => {
  const g = findGroup(req, res);
  if (!g) return;
  res.json(leaderboard(g.id).map((row) => ({
    ...row,
    attendanceRate: attendanceStats(row.id, 30).rate,
    activityAvg: avgActivity(row.id, 30),
  })));
});

/* Oylik davomat matritsasi */
r.get('/groups/:id/history', (req, res) => {
  const g = findGroup(req, res);
  if (!g) return;
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : today().slice(0, 7);
  const students = groupStudents(g.id).slice().sort((a, b) => a.name.localeCompare(b.name));
  const ids = new Set(students.map((s) => s.id));
  const recs = data.attendance.filter((a) => ids.has(a.studentId) && a.date.startsWith(month));
  const dates = [...new Set(recs.map((a) => a.date))].sort();
  res.json({
    month,
    dates,
    rows: students.map((s) => {
      const cells = {};
      recs.filter((a) => a.studentId === s.id).forEach((a) => { cells[a.date] = a.status; });
      const vals = Object.values(cells);
      return {
        id: s.id, name: s.name, cells,
        present: vals.filter((v) => v === 'present').length,
        excused: vals.filter((v) => v === 'excused').length,
        absent: vals.filter((v) => v === 'absent').length,
      };
    }),
  });
});

/* Barchani "keldi" qilish */
r.post('/groups/:id/attendance/bulk', (req, res) => {
  const g = findGroup(req, res);
  if (!g) return;
  const date = isDate(req.body.date) ? req.body.date : today();
  const status = ['present', 'excused', 'absent'].includes(req.body.status) ? req.body.status : 'present';
  const onlyEmpty = req.body.onlyEmpty !== false;
  let changed = 0;
  for (const s of groupStudents(g.id)) {
    const rec = findAttendance(s.id, date);
    if (rec && onlyEmpty) continue;
    if (rec) { if (rec.status === status) continue; rec.status = status; rec.updatedAt = new Date().toISOString(); }
    else data.attendance.push({ id: uid(), studentId: s.id, groupId: g.id, date, status, note: '', by: req.user.id, updatedAt: new Date().toISOString() });
    changed++;
    tg.onAttendance(s, date);
  }
  save();
  res.json({ changed });
});

/* Kunlik hisobotni barcha ota-onalarga yuborish */
r.post('/groups/:id/report', (req, res) => {
  const g = findGroup(req, res);
  if (!g) return;
  if (!tg.botStatus().hasToken) return bad(res, 'Telegram bot sozlanmagan. Admin paneldan bot tokenini kiriting.');
  const date = isDate(req.body.date) ? req.body.date : today();
  let messages = 0, students = 0;
  for (const s of groupStudents(g.id)) {
    const n = tg.notifyParents(s, tg.dailyReport(s, date), 'report');
    if (n) { messages += n; students++; }
  }
  res.json({ messages, students });
});

/* ───────────────────────── O'quvchilar ───────────────────────── */

/** Admin joriy oy to'lovi va o'quvchining o'z narxini ham ko'radi, o'qituvchiga ular berilmaydi */
const studentView = (s, user, board) => {
  const g = data.groups.find((x) => x.id === s.groupId);
  const { passwordHash, pwVersion, linkCode, noticesSeenAt, fees, ...rest } = s;
  return {
    ...rest,
    ...(user.role === 'admin' && { payment: paymentOf(s), ownFee: ownFee(s) }),
    school: !!classOf(s),
    canManage: canAccessGroup(user, s.groupId),
    hasPassword: !!passwordHash,
    availableCoins: availableCoins(s),
    coins: s.coins || 0,
    parents: s.parents || [],
    groupName: g?.name || null,
    ...rankOf(s, board),
    attendance: attendanceStats(s.id, 30),
    activityAvg: avgActivity(s.id, 30),
  };
};

function findStudent(req, res, manage = false) {
  const s = data.students.find((x) => x.id === req.params.id && x.active !== false);
  if (!s || !(manage ? canAccessGroup : canSeeGroup)(req.user, s.groupId)) { bad(res, "O'quvchi topilmadi", 404); return null; }
  return s;
}

r.get('/students', (req, res) => {
  const gIds = new Set(visibleGroups(req.user).map((g) => g.id));
  let list = data.students.filter((s) => s.active !== false && gIds.has(s.groupId));
  if (req.query.groupId) list = list.filter((s) => s.groupId === req.query.groupId);
  const boards = new Map([...gIds].map((id) => [id, leaderboard(id)]));
  res.json(list.map((s) => studentView(s, req.user, boards.get(s.groupId))).sort((a, b) => a.name.localeCompare(b.name)));
});

r.get('/students/:id', (req, res) => {
  const s = findStudent(req, res);
  if (!s) return;
  const att = data.attendance.filter((a) => a.studentId === s.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
  const act = data.activity.filter((a) => a.studentId === s.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
  const coins = data.coinTx.filter((t) => t.studentId === s.id).slice(-50).reverse()
    .map((t) => ({ ...t, by: data.users.find((u) => u.id === t.teacherId)?.name }));
  // Ota-onaga ketgan to'lov xabarlarida summa bor: ularni faqat admin ko'radi
  const notifications = data.notifications.filter((n) => n.studentId === s.id && (req.user.role === 'admin' || n.type !== 'payment')).slice(0, 20);
  res.json({
    ...studentView(s, req.user),
    ...(req.user.role === 'admin' && { parentAccounts: parentsOf(s).map((u) => ({ id: u.id, name: u.name, login: u.username })) }),
    history: { attendance: att, activity: act, coins, notifications },
  });
});

r.post('/students', wrap(async (req, res) => {
  if (req.body.groupId && !canAccessGroup(req.user, req.body.groupId)) return bad(res, "Bu guruhga ruxsatingiz yo'q", 403);
  const { record, password } = await createStudent(req.body, { credentials: req.user.role === 'admin' });
  save();
  // Parol faqat bir marta va faqat adminga ko'rsatiladi
  res.status(201).json({ ...studentView(record, req.user), ...(password && { credentials: { login: record.login, password } }) });
}));

r.put('/students/:id', (req, res) => {
  const s = findStudent(req, res, true);
  if (!s) return;
  const b = req.body;
  if (b.name !== undefined) s.name = clean(b.name) || s.name;
  for (const k of ['phone', 'parentPhone']) if (b[k] !== undefined) s[k] = clean(b[k], 30);
  if (b.parentName !== undefined) s.parentName = clean(b.parentName);
  if (b.note !== undefined) s.note = clean(b.note, 500);
  if (b.birthDate !== undefined) s.birthDate = isDate(b.birthDate) ? b.birthDate : '';
  if (b.groupId && b.groupId !== s.groupId) {
    if (!canAccessGroup(req.user, b.groupId)) return bad(res, "Bu guruhga ruxsatingiz yo'q", 403);
    s.groupId = b.groupId;
  }
  save();
  res.json(studentView(s, req.user));
});

r.delete('/students/:id', (req, res) => {
  const s = findStudent(req, res, true);
  if (!s) return;
  s.active = false;
  s.linkCode = null;
  save();
  res.json({ ok: true });
});

r.delete('/students/:id/parents/:chatId', (req, res) => {
  const s = findStudent(req, res, true);
  if (!s) return;
  s.parents = (s.parents || []).filter((p) => String(p.chatId) !== req.params.chatId);
  save();
  res.json(studentView(s, req.user));
});

r.post('/students/:id/report', (req, res) => {
  const s = findStudent(req, res);
  if (!s) return;
  if (!tg.botStatus().hasToken) return bad(res, 'Telegram bot sozlanmagan');
  if (!(s.parents || []).length) return bad(res, "Bu o'quvchiga ota-ona ulanmagan");
  const n = tg.notifyParents(s, tg.dailyReport(s, isDate(req.body.date) ? req.body.date : today()), 'report');
  res.json({ messages: n });
});

/* ───────────────────────── Davomat, faollik, coin ───────────────────────── */

r.put('/attendance', (req, res) => {
  const { studentId, date, status, note } = req.body;
  const s = data.students.find((x) => x.id === studentId && x.active !== false);
  if (!s || !canSeeGroup(req.user, s.groupId)) return bad(res, "O'quvchi topilmadi", 404);
  if (!isDate(date)) return bad(res, "Sana noto'g'ri");
  if (date > today()) return bad(res, 'Kelajak sana uchun davomat belgilab bo\'lmaydi');
  let rec = findAttendance(s.id, date);
  if (status === null) {
    if (rec) data.attendance.splice(data.attendance.indexOf(rec), 1);
    save();
    return res.json({ status: null });
  }
  if (!['present', 'excused', 'absent'].includes(status)) return bad(res, "Holat noto'g'ri");
  const changed = !rec || rec.status !== status || (note !== undefined && rec.note !== clean(note, 200));
  if (!rec) {
    rec = { id: uid(), studentId: s.id, groupId: s.groupId, date, status, note: '', by: req.user.id };
    data.attendance.push(rec);
  }
  rec.status = status;
  if (note !== undefined) rec.note = clean(note, 200);
  rec.updatedAt = new Date().toISOString();
  save();
  if (changed) tg.onAttendance(s, date);
  res.json(rec);
});

r.put('/activity', (req, res) => {
  const { studentId, date } = req.body;
  const score = req.body.score === null ? null : Number(req.body.score);
  const s = data.students.find((x) => x.id === studentId && x.active !== false);
  if (!s || !canSeeGroup(req.user, s.groupId)) return bad(res, "O'quvchi topilmadi", 404);
  if (!isDate(date)) return bad(res, "Sana noto'g'ri");
  let rec = findActivity(s.id, date);
  if (score === null) {
    if (rec) data.activity.splice(data.activity.indexOf(rec), 1);
    save();
    return res.json({ score: null });
  }
  if (!Number.isInteger(score) || score < 1 || score > 5) return bad(res, "Baho 1 dan 5 gacha bo'lsin");
  if (!rec) {
    rec = { id: uid(), studentId: s.id, groupId: s.groupId, date, score, by: req.user.id };
    data.activity.push(rec);
  }
  const changed = rec.score !== score || !rec.updatedAt;
  rec.score = score;
  rec.updatedAt = new Date().toISOString();
  save();
  if (changed) tg.onActivity(s, date);
  res.json(rec);
});

r.post('/coins', (req, res) => {
  const { studentId } = req.body;
  const amount = Math.trunc(Number(req.body.amount));
  const s = data.students.find((x) => x.id === studentId && x.active !== false);
  if (!s || !canSeeGroup(req.user, s.groupId)) return bad(res, "O'quvchi topilmadi", 404);
  if (!amount || Math.abs(amount) > 1000) return bad(res, "Coin miqdori noto'g'ri");
  const reason = clean(req.body.reason, 120);
  const tx = { id: uid(), studentId: s.id, groupId: s.groupId, amount, reason, teacherId: req.user.id, createdAt: new Date().toISOString() };
  data.coinTx.push(tx);
  s.coins = (s.coins || 0) + amount;
  save();
  tg.onCoins(s, amount, reason);
  res.status(201).json({ tx, coins: s.coins, ...rankOf(s) });
});

/* ───────────────────────── Imtihonlar ───────────────────────── */

const examView = (e) => {
  const scores = Object.values(e.results || {}).filter((v) => v != null);
  return {
    ...e,
    results: e.results || {},
    resultCount: scores.length,
    avg: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
    best: scores.length ? Math.max(...scores) : null,
  };
};

function findExam(req, res) {
  const e = data.exams.find((x) => x.id === req.params.id && x.active !== false);
  if (!e || !canSeeGroup(req.user, e.groupId)) { bad(res, 'Imtihon topilmadi', 404); return null; }
  return e;
}

r.get('/groups/:id/exams', (req, res) => {
  if (!canSeeGroup(req.user, req.params.id)) return bad(res, 'Guruh topilmadi', 404);
  res.json(groupExams(req.params.id).map(examView));
});

r.post('/groups/:id/exams', (req, res) => {
  const g = findGroup(req, res);
  if (!g) return;
  const title = clean(req.body.title, 100);
  const maxScore = Number(req.body.maxScore) || 100;
  if (!title) return bad(res, 'Imtihon nomi majburiy');
  if (maxScore < 1 || maxScore > 1000) return bad(res, "Maksimal ball 1–1000 oralig'ida bo'lsin");
  const e = {
    id: uid(), groupId: g.id, title, maxScore,
    date: isDate(req.body.date) ? req.body.date : today(),
    results: {}, by: req.user.id, createdAt: new Date().toISOString(),
  };
  data.exams.push(e);
  save();
  res.status(201).json(examView(e));
});

r.put('/exams/:id', (req, res) => {
  const e = findExam(req, res);
  if (!e) return;
  if (req.body.title !== undefined) e.title = clean(req.body.title, 100) || e.title;
  if (isDate(req.body.date)) e.date = req.body.date;
  if (req.body.maxScore !== undefined) {
    const m = Number(req.body.maxScore);
    if (!(m >= 1 && m <= 1000)) return bad(res, "Maksimal ball 1–1000 oralig'ida bo'lsin");
    e.maxScore = m;
  }
  save();
  res.json(examView(e));
});

r.delete('/exams/:id', (req, res) => {
  const e = findExam(req, res);
  if (!e) return;
  e.active = false;
  save();
  res.json({ ok: true });
});

r.put('/exams/:id/results', (req, res) => {
  const e = findExam(req, res);
  if (!e) return;
  const s = data.students.find((x) => x.id === req.body.studentId && x.groupId === e.groupId && x.active !== false);
  if (!s) return bad(res, "O'quvchi topilmadi", 404);
  e.results = e.results || {};
  if (req.body.score === null || req.body.score === '') {
    delete e.results[s.id];
  } else {
    const score = Number(req.body.score);
    if (!Number.isFinite(score) || score < 0 || score > e.maxScore) return bad(res, `Ball 0 dan ${e.maxScore} gacha bo'lsin`);
    const changed = e.results[s.id] !== score;
    e.results[s.id] = Math.round(score * 10) / 10;
    if (changed) {
      e.resultAt = { ...e.resultAt, [s.id]: new Date().toISOString() }; // bildirishnoma vaqti
      tg.onExamResult(s, e);
    }
  }
  save();
  res.json(examView(e));
});

/* ───────────────────────── Sovg'alar (faqat admin boshqaradi) ───────────────────────── */

const REWARD_TYPES = ['gift', 'discount', 'privilege'];
const rewardView = (rw) => ({
  ...rw,
  redeemed: data.redemptions.filter((x) => x.rewardId === rw.id && x.status === 'approved').length,
});

r.get('/rewards', (req, res) => {
  res.json(data.rewards.filter((x) => x.active !== false).sort((a, b) => a.cost - b.cost).map(rewardView));
});

function rewardPayload(b, out = {}) {
  if (b.title !== undefined) out.title = clean(b.title, 80);
  if (b.description !== undefined) out.description = clean(b.description, 300);
  if (b.emoji !== undefined) out.emoji = clean(b.emoji, 8) || '🎁';
  if (b.type !== undefined) out.type = REWARD_TYPES.includes(b.type) ? b.type : 'gift';
  if (b.cost !== undefined) out.cost = Math.trunc(Number(b.cost));
  if (b.stock !== undefined) out.stock = b.stock === '' || b.stock === null ? null : Math.max(0, Math.trunc(Number(b.stock)));
  return out;
}

r.post('/rewards', requireAdmin, (req, res) => {
  const p = rewardPayload(req.body);
  if (!p.title) return bad(res, "Sovg'a nomi majburiy");
  if (!(p.cost > 0)) return bad(res, "Narx (coin) musbat son bo'lsin");
  const rw = { id: uid(), emoji: '🎁', type: 'gift', stock: null, description: '', ...p, createdAt: new Date().toISOString() };
  data.rewards.push(rw);
  save();
  res.status(201).json(rewardView(rw));
});

r.put('/rewards/:id', requireAdmin, (req, res) => {
  const rw = data.rewards.find((x) => x.id === req.params.id && x.active !== false);
  if (!rw) return bad(res, "Sovg'a topilmadi", 404);
  const p = rewardPayload(req.body);
  if (p.title === '') return bad(res, "Sovg'a nomi bo'sh bo'lmasin");
  if (p.cost !== undefined && !(p.cost > 0)) return bad(res, "Narx musbat son bo'lsin");
  Object.assign(rw, p);
  save();
  res.json(rewardView(rw));
});

r.delete('/rewards/:id', requireAdmin, (req, res) => {
  const rw = data.rewards.find((x) => x.id === req.params.id);
  if (!rw) return bad(res, "Sovg'a topilmadi", 404);
  rw.active = false;
  save();
  res.json({ ok: true });
});

const redemptionView = (x) => {
  const st = data.students.find((s) => s.id === x.studentId);
  return {
    ...x,
    studentName: st?.name, studentCoins: st?.coins || 0,
    groupName: data.groups.find((g) => g.id === st?.groupId)?.name,
  };
};

r.get('/redemptions', requireAdmin, (req, res) => {
  let list = data.redemptions.slice().reverse();
  if (req.query.status) list = list.filter((x) => x.status === req.query.status);
  res.json(list.slice(0, 300).map(redemptionView));
});

function applyApproval(x, student, rw, adminId) {
  data.coinTx.push({
    id: uid(), studentId: student.id, groupId: student.groupId, amount: -x.cost,
    reason: `🎁 ${x.title}`, teacherId: adminId, createdAt: new Date().toISOString(),
  });
  student.coins = (student.coins || 0) - x.cost;
  if (rw && rw.stock != null) rw.stock = Math.max(0, rw.stock - 1);
  x.status = 'approved';
  x.decidedAt = new Date().toISOString();
  x.decidedBy = adminId;
}

/* Admin to'g'ridan-to'g'ri sovg'a beradi */
r.post('/redemptions', requireAdmin, (req, res) => {
  const st = data.students.find((s) => s.id === req.body.studentId && s.active !== false);
  const rw = data.rewards.find((x) => x.id === req.body.rewardId && x.active !== false);
  if (!st || !rw) return bad(res, "O'quvchi yoki sovg'a topilmadi", 404);
  if (rw.stock === 0) return bad(res, "Bu sovg'a tugagan");
  if (availableCoins(st) < rw.cost) return bad(res, `Coin yetarli emas: ${availableCoins(st)} / ${rw.cost}`);
  const x = {
    id: uid(), studentId: st.id, rewardId: rw.id, title: rw.title, emoji: rw.emoji, cost: rw.cost,
    note: clean(req.body.note, 200), source: 'admin', createdAt: new Date().toISOString(),
  };
  applyApproval(x, st, rw, req.user.id);
  data.redemptions.push(x);
  save();
  tg.onRedemption(st, x);
  res.status(201).json(redemptionView(x));
});

r.put('/redemptions/:id', requireAdmin, (req, res) => {
  const x = data.redemptions.find((y) => y.id === req.params.id);
  if (!x) return bad(res, "So'rov topilmadi", 404);
  if (x.status !== 'pending') return bad(res, "Bu so'rov allaqachon ko'rib chiqilgan");
  const st = data.students.find((s) => s.id === x.studentId);
  if (!st) return bad(res, "O'quvchi topilmadi", 404);
  x.note = clean(req.body.note, 200);
  if (req.body.status === 'approved') {
    const rw = data.rewards.find((y) => y.id === x.rewardId);
    if (rw && rw.stock === 0) return bad(res, "Bu sovg'a tugagan");
    if ((st.coins || 0) < x.cost) return bad(res, `O'quvchida coin yetarli emas: ${st.coins || 0} / ${x.cost}`);
    applyApproval(x, st, rw, req.user.id);
  } else if (req.body.status === 'rejected') {
    x.status = 'rejected';
    x.decidedAt = new Date().toISOString();
    x.decidedBy = req.user.id;
  } else return bad(res, "Holat noto'g'ri");
  save();
  tg.onRedemption(st, x);
  res.json(redemptionView(x));
});

/* ───────────────────────── Telegram (admin) ───────────────────────── */

r.get('/telegram', requireAdmin, wrap(async (req, res) => {
  await tg.ensureBot().catch(() => {});
  const token = data.settings.botToken || process.env.TELEGRAM_BOT_TOKEN || '';
  res.json({
    status: tg.botStatus(),
    settings: {
      instantNotify: data.settings.instantNotify,
      tokenMasked: token ? `${token.slice(0, 6)}••••••${token.slice(-4)}` : '',
      fromEnv: !data.settings.botToken && !!process.env.TELEGRAM_BOT_TOKEN,
    },
    logs: data.notifications.slice(0, 100).map((n) => ({
      ...n,
      studentName: data.students.find((s) => s.id === n.studentId)?.name,
    })),
    stats: {
      sent: data.notifications.filter((n) => n.status === 'sent').length,
      failed: data.notifications.filter((n) => n.status === 'failed').length,
      linkedParents: data.students.reduce((s, x) => s + (x.active !== false ? (x.parents || []).length : 0), 0),
    },
  });
}));

r.put('/telegram', requireAdmin, wrap(async (req, res) => {
  if (req.body.instantNotify !== undefined) data.settings.instantNotify = !!req.body.instantNotify;
  let status = tg.botStatus();
  if (req.body.botToken !== undefined) {
    const token = String(req.body.botToken).trim();
    if (token && !/^\d+:[\w-]{30,}$/.test(token)) return bad(res, "Token formati noto'g'ri. @BotFather bergan tokenni to'liq kiriting.");
    data.settings.botToken = token;
    if (!token) data.settings.botUsername = '';
    save();
    tg.stopBot();
    status = await tg.startBot();
    if (token && !status.connected) return bad(res, `Botga ulanib bo'lmadi: ${status.lastError}`);
  }
  save();
  res.json({ status, instantNotify: data.settings.instantNotify });
}));

r.post('/telegram/restart', requireAdmin, wrap(async (req, res) => {
  tg.stopBot();
  res.json({ status: await tg.startBot() });
}));

export default r;
