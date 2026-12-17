import { data, isoDaysAgo, today } from './db.js';

export const STATUS = {
  present: { label: 'Keldi', emoji: '✅' },
  excused: { label: 'Sababli kelmadi', emoji: '🟡' },
  absent: { label: 'Sababsiz kelmadi', emoji: '🔴' },
};

export const groupStudents = (groupId) =>
  data.students.filter((s) => s.groupId === groupId && s.active !== false);

/** Guruhdagi reyting: coin bo'yicha kamayish tartibida, teng bo'lsa ism bo'yicha */
export function leaderboard(groupId) {
  return groupStudents(groupId)
    .slice()
    .sort((a, b) => (b.coins || 0) - (a.coins || 0) || a.name.localeCompare(b.name))
    .map((s, i) => ({ id: s.id, name: s.name, coins: s.coins || 0, rank: i + 1 }));
}

export function rankOf(student) {
  const lb = leaderboard(student.groupId);
  const row = lb.find((r) => r.id === student.id);
  return { rank: row?.rank ?? null, total: lb.length };
}

export function attendanceStats(studentId, days = 30) {
  const since = isoDaysAgo(days);
  const rows = data.attendance.filter((a) => a.studentId === studentId && a.date >= since);
  const present = rows.filter((r) => r.status === 'present').length;
  const excused = rows.filter((r) => r.status === 'excused').length;
  const absent = rows.filter((r) => r.status === 'absent').length;
  const total = rows.length;
  return { present, excused, absent, total, rate: total ? Math.round((present / total) * 100) : null };
}

export function avgActivity(studentId, days = 30) {
  const since = isoDaysAgo(days);
  const rows = data.activity.filter((a) => a.studentId === studentId && a.date >= since);
  if (!rows.length) return null;
  return Math.round((rows.reduce((s, r) => s + r.score, 0) / rows.length) * 10) / 10;
}

export const findAttendance = (studentId, date) =>
  data.attendance.find((a) => a.studentId === studentId && a.date === date);

export const findActivity = (studentId, date) =>
  data.activity.find((a) => a.studentId === studentId && a.date === date);

export function coinsOnDate(studentId, date) {
  return data.coinTx
    .filter((t) => t.studentId === studentId && t.createdAt.slice(0, 10) === date)
    .reduce((s, t) => s + t.amount, 0);
}

/** O'qituvchi faqat o'z guruhlarini ko'radi, admin hammasini */
export function canAccessGroup(user, groupId) {
  if (user.role === 'admin') return true;
  const g = data.groups.find((x) => x.id === groupId);
  return !!g && g.teacherId === user.id;
}

export function visibleGroups(user) {
  const active = data.groups.filter((g) => g.active !== false);
  return user.role === 'admin' ? active : active.filter((g) => g.teacherId === user.id);
}

/* ───────────── Ota-ona hisobi ───────────── */

/** Ota-ona hisobiga ulangan farzandlar (biriktirilgan tartibda) */
export const childrenOf = (user) =>
  (user.childIds || []).map((id) => data.students.find((s) => s.id === id && s.active !== false)).filter(Boolean);

/** O'quvchining ota-ona hisoblari (onasi va otasida alohida bo'lishi mumkin) */
export const parentsOf = (student) =>
  data.users.filter((u) => u.role === 'parent' && u.active !== false && (u.childIds || []).includes(student.id));

/* ───────────── Oylik to'lov ───────────── */

export const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');

/** Bitta o'quvchining bitta oyi uchun bitta yozuv (payments.js) */
export const paymentId = (studentId, month) => `${studentId}:${month}`;

export function paymentOf(studentId, month = today().slice(0, 7)) {
  const p = data.payments.find((x) => x.id === paymentId(studentId, month));
  return { month, paid: !!p, paidAt: p?.paidAt || null };
}

/* ───────────── Imtihonlar ───────────── */

export const groupExams = (groupId) =>
  data.exams.filter((e) => e.groupId === groupId && e.active !== false).sort((a, b) => b.date.localeCompare(a.date));

/** Imtihondagi o'rin (ball bo'yicha) */
export function examRank(exam, studentId) {
  const scored = Object.entries(exam.results || {}).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
  const idx = scored.findIndex(([id]) => id === studentId);
  return { rank: idx >= 0 ? idx + 1 : null, total: scored.length };
}

export function studentExamResults(student) {
  return groupExams(student.groupId).map((e) => {
    const score = e.results?.[student.id] ?? null;
    return {
      id: e.id, title: e.title, date: e.date, maxScore: e.maxScore, score,
      percent: score != null ? Math.round((score / e.maxScore) * 100) : null,
      ...examRank(e, student.id),
    };
  });
}

/* ───────────── Davr bo'yicha statistika ───────────── */

export function periodStats(studentId, fromISO, toISO) {
  const inRange = (d) => d >= fromISO && d <= toISO;
  const att = data.attendance.filter((a) => a.studentId === studentId && inRange(a.date)).sort((a, b) => a.date.localeCompare(b.date));
  const act = data.activity.filter((a) => a.studentId === studentId && inRange(a.date));
  const coins = data.coinTx.filter((t) => t.studentId === studentId && inRange(t.createdAt.slice(0, 10)));
  const present = att.filter((a) => a.status === 'present').length;
  return {
    attendance: att,
    present,
    excused: att.filter((a) => a.status === 'excused').length,
    absent: att.filter((a) => a.status === 'absent').length,
    rate: att.length ? Math.round((present / att.length) * 100) : null,
    activityAvg: act.length ? Math.round((act.reduce((s, a) => s + a.score, 0) / act.length) * 10) / 10 : null,
    activity: act,
    coinsEarned: coins.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0),
    coinsLost: coins.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0),
    coinTx: coins,
  };
}

/* ───────────── Sovg'alar ───────────── */

export const activeRewards = () => data.rewards.filter((r) => r.active !== false).sort((a, b) => a.cost - b.cost);

export const pendingCost = (studentId) =>
  data.redemptions.filter((r) => r.studentId === studentId && r.status === 'pending').reduce((s, r) => s + r.cost, 0);

export const availableCoins = (student) => (student.coins || 0) - pendingCost(student.id);

export function studentProfile(student) {
  const g = data.groups.find((x) => x.id === student.groupId);
  const t = g && data.users.find((u) => u.id === g.teacherId);
  return {
    id: student.id, name: student.name, login: student.login,
    groupId: student.groupId, groupName: g?.name || null, subject: g?.subject || '',
    schedule: g?.schedule || '', room: g?.room || '', teacherName: t?.name || null, teacherPhone: t?.phone || '',
    phone: student.phone || '', parentName: student.parentName || '', createdAt: student.createdAt,
  };
}
