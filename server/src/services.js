import { data, isoDaysAgo, today } from './db.js';

export const STATUS = {
  present: { label: 'Keldi', emoji: '✅' },
  excused: { label: 'Sababli kelmadi', emoji: '🟡' },
  absent: { label: 'Sababsiz kelmadi', emoji: '🔴' },
};

const indexes = {}; // bo'lim -> { list, size, last, map }
/**
 * Bitta o'quvchining yozuvlari (davomat, faollik, coin, to'lov). Katta maktabda har o'quvchi uchun butun ro'yxatni qayta
 * titkilamaslik uchun guruhlab qo'yiladi. Yozuv qo'shilsa davomi qo'shiladi, o'chirilsa qaytadan tuziladi;
 * yozuvning o'zi almashmaydi, shuning uchun ichidagi o'zgarish darrov ko'rinadi. Qaytgan ro'yxatni o'zgartirmang.
 */
export function ofStudent(name, studentId) {
  const list = data[name];
  let x = indexes[name];
  if (!x || x.list !== list || x.size > list.length || list[x.size - 1] !== x.last) x = indexes[name] = { list, size: 0, last: undefined, map: new Map() };
  for (; x.size < list.length; x.size++) {
    x.last = list[x.size];
    const rows = x.map.get(x.last.studentId);
    if (rows) rows.push(x.last); else x.map.set(x.last.studentId, [x.last]);
  }
  return x.map.get(studentId) || [];
}

export const groupStudents = (groupId) =>
  data.students.filter((s) => s.groupId === groupId && s.active !== false);

/** Guruhdagi reyting: coin bo'yicha kamayish tartibida, teng bo'lsa ism bo'yicha */
export function leaderboard(groupId) {
  return groupStudents(groupId)
    .slice()
    .sort((a, b) => (b.coins || 0) - (a.coins || 0) || a.name.localeCompare(b.name))
    .map((s, i) => ({ id: s.id, name: s.name, coins: s.coins || 0, rank: i + 1 }));
}

/** lb: ro'yxat chiqarilayotganda guruh reytingi bir marta hisoblanadi */
export function rankOf(student, lb = leaderboard(student.groupId)) {
  const row = lb.find((r) => r.id === student.id);
  return { rank: row?.rank ?? null, total: lb.length };
}

export function attendanceStats(studentId, days = 30) {
  const since = isoDaysAgo(days);
  const rows = ofStudent('attendance', studentId).filter((a) => a.date >= since);
  const present = rows.filter((r) => r.status === 'present').length;
  const excused = rows.filter((r) => r.status === 'excused').length;
  const absent = rows.filter((r) => r.status === 'absent').length;
  const total = rows.length;
  return { present, excused, absent, total, rate: total ? Math.round((present / total) * 100) : null };
}

export function avgActivity(studentId, days = 30) {
  const since = isoDaysAgo(days);
  const rows = ofStudent('activity', studentId).filter((a) => a.date >= since);
  if (!rows.length) return null;
  return Math.round((rows.reduce((s, r) => s + r.score, 0) / rows.length) * 10) / 10;
}

export const findAttendance = (studentId, date) =>
  ofStudent('attendance', studentId).find((a) => a.date === date);

export const findActivity = (studentId, date) =>
  ofStudent('activity', studentId).find((a) => a.date === date);

export function coinsOnDate(studentId, date) {
  return ofStudent('coinTx', studentId)
    .filter((t) => t.createdAt.slice(0, 10) === date)
    .reduce((s, t) => s + t.amount, 0);
}

/** Maktab sinfi ham guruh: kind 'class'. Davomat, coin, imtihon, ota-ona va bot ikkalasida bir xil ishlaydi */
export const isClass = (g) => g?.kind === 'class';

/** To'liq huquq: admin, guruh o'qituvchisi, sinf rahbari */
export function canAccessGroup(user, groupId) {
  if (user.role === 'admin') return true;
  const g = data.groups.find((x) => x.id === groupId);
  return !!g && g.teacherId === user.id;
}

/** Shu sinfda fan o'tadimi. Fan o'qituvchisi sinfni ko'radi va baholaydi, lekin sinf va o'quvchi ma'lumotini o'zgartirmaydi */
const teachesIn = (user, groupId) => data.courses.some((c) => c.groupId === groupId && c.teacherId === user.id && c.active !== false);

export const canSeeGroup = (user, groupId) => canAccessGroup(user, groupId) || teachesIn(user, groupId);

export function visibleGroups(user) {
  const active = data.groups.filter((g) => g.active !== false);
  return user.role === 'admin' ? active : active.filter((g) => g.teacherId === user.id || teachesIn(user, g.id));
}

/* ───────────── Ota-ona hisobi ───────────── */

/** Ota-ona hisobiga ulangan farzandlar (biriktirilgan tartibda) */
export const childrenOf = (user) =>
  (user.childIds || []).map((id) => data.students.find((s) => s.id === id && s.active !== false)).filter(Boolean);

/** O'quvchining ota-ona hisoblari (onasi va otasida alohida bo'lishi mumkin) */
export const parentsOf = (student) =>
  data.users.filter((u) => u.role === 'parent' && u.active !== false && (u.childIds || []).includes(student.id));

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
    groupId: student.groupId, groupName: g?.name || null, kind: isClass(g) ? 'class' : 'group', subject: g?.subject || '',
    schedule: g?.schedule || '', room: g?.room || '', teacherName: t?.name || null, teacherPhone: t?.phone || '',
    phone: student.phone || '', parentName: student.parentName || '', createdAt: student.createdAt,
  };
}
