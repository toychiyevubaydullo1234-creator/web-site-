import { Router } from 'express';
import { data, save, today, uid } from './db.js';
import { requireAdmin } from './auth.js';
import { canAccessGroup, canSeeGroup, findAttendance, groupStudents, isClass, visibleGroups } from './services.js';
import { groupFee, readAmount, setFee } from './billing.js';
import {
  MAX_LESSONS, SUBJECTS, average, bells, buildTimetable, moveLessons, clash, classStats, coursesOf, dropCourses, findClass, findCourse, gradesOf, hasLesson,
  isHoliday, isMark, lessonsOf, marksOf, nearLesson, planFor, recordOf, recordsOf, schoolDays, schoolSettings, schoolYear, slotsOf, teacherFor, teacherOf,
  termAt, termList, termSpan, weekday, yearGrade,
} from './school.js';
import * as tg from './telegram.js';

/*
 * Maktab (xodimlar uchun). Sinf, fan va jadvalni admin tuzadi; jurnal va chorak bahosini fan o'qituvchisi (va admin) qo'yadi;
 * sinf rahbari o'z sinfidagi hamma fanni ko'radi, lekin birovning faniga baho qo'ymaydi.
 */

const r = Router();
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const clean = (s, max = 120) => String(s ?? '').trim().slice(0, max);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s));
const now = () => new Date().toISOString();
const teacherId = (id) => (data.users.some((u) => u.id === id && u.role === 'teacher' && u.active !== false) ? id : null);

const canGrade = (user, c) => user.role === 'admin' || c.teacherId === user.id;
const byName = (a, b) => a.name.localeCompare(b.name);
const byClass = (a, b) => a.grade - b.grade || a.name.localeCompare(b.name);

function getClass(req, res) {
  const g = findClass(req.params.id);
  if (!g || !canSeeGroup(req.user, g.id)) { bad(res, 'Sinf topilmadi', 404); return null; }
  return g;
}
/** Fan: admin, shu fan o'qituvchisi va sinf rahbari ko'radi */
function getCourse(req, res) {
  const c = findCourse(req.params.id);
  if (!c || !findClass(c.groupId) || !(canGrade(req.user, c) || canAccessGroup(req.user, c.groupId))) { bad(res, 'Fan topilmadi', 404); return null; }
  return c;
}

const DAY_NAMES = ['', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const clashText = (id, day, n, g) => `${DAY_NAMES[day]}, ${n}-dars: ${data.users.find((u) => u.id === id)?.name} band (${g.name})`;

/* ───────────── Maktab bosh sahifasi ───────────── */

const classView = (g, user) => ({
  id: g.id, name: g.name, grade: g.grade, letter: g.letter, room: g.room || '', color: g.color || 'indigo',
  teacherId: g.teacherId || null, teacherName: teacherOf(g)?.name || null, mine: g.teacherId === user.id,
  studentCount: groupStudents(g.id).length, ...(user.role === 'admin' && { fee: groupFee(g) }),
});

const termNow = () => { const { year, term } = termAt(); return { year, term, ...termList(year)[term - 1] }; };

r.get('/', (req, res) => {
  const { user } = req;
  const date = today();
  const times = bells();
  const classes = visibleGroups(user).filter(isClass).sort(byClass);
  // Dars jadvali: o'qituvchining o'z darslari
  const lessons = data.lessons
    .filter((l) => !isHoliday(date) && l.day === weekday(date) && findCourse(l.courseId)?.teacherId === user.id && findClass(l.groupId))
    .sort((a, b) => a.n - b.n)
    .map((l) => {
      const c = findCourse(l.courseId);
      const rec = recordOf(c.id, date);
      return { n: l.n, from: times[l.n - 1].from, to: times[l.n - 1].to, courseId: c.id, subject: c.subject, className: findClass(l.groupId).name, room: findClass(l.groupId).room || '', filled: !!rec, marks: Object.keys(rec?.marks || {}).length };
    });
  const mine = data.courses.filter((c) => c.active !== false && c.teacherId === user.id && findClass(c.groupId))
    .map((c) => ({ id: c.id, subject: c.subject, className: findClass(c.groupId).name, grade: findClass(c.groupId).grade, hours: slotsOf(c.id).length }))
    .sort((a, b) => a.grade - b.grade || a.className.localeCompare(b.className) || a.subject.localeCompare(b.subject));
  res.json({ today: date, holiday: isHoliday(date), term: termNow(), classes: classes.map((g) => ({ ...classView(g, user), ...classStats(g, date) })), lessons, courses: mine });
});

/* ───────────── Sozlamalar ───────────── */

const settingsView = () => ({ ...schoolSettings(), year: schoolYear(), dates: termList(schoolYear()), bells: bells() });

r.get('/settings', (req, res) => res.json(settingsView()));

r.put('/settings', requireAdmin, (req, res) => {
  const b = req.body;
  const next = { ...schoolSettings() };
  const int = (v, min, max) => (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : null);
  if (b.start !== undefined) {
    if (!/^(0[5-9]|1\d|2[0-1]):[0-5]\d$/.test(b.start)) return bad(res, "Birinchi dars vaqti noto'g'ri");
    next.start = b.start;
  }
  for (const [k, min, max] of [['lesson', 20, 120], ['pause', 0, 60], ['longPause', 0, 120], ['longAfter', 1, MAX_LESSONS]]) {
    if (b[k] === undefined) continue;
    const v = int(b[k], min, max);
    if (v == null) return bad(res, "Dars va tanaffus daqiqalari noto'g'ri");
    next[k] = v;
  }
  if (b.saturday !== undefined) next.saturday = !!b.saturday;
  if (b.dates !== undefined) {
    const list = Array.isArray(b.dates) ? b.dates : [];
    const flat = list.flatMap((t) => [t?.from, t?.to]);
    const year = schoolYear();
    const inYear = (d) => isDate(d) && d >= `${year}-08-01` && d <= `${year + 1}-07-31`;
    if (list.length !== 4 || !flat.every(inYear)) return bad(res, "Chorak sanalari shu o'quv yili ichida bo'lsin");
    if (flat.some((d, i) => i && d <= flat[i - 1])) return bad(res, "Chorak sanalari ketma-ket bo'lsin");
    next.terms = list.map((t) => ({ from: t.from.slice(5), to: t.to.slice(5) }));
  }
  if (!next.saturday) {
    const lost = data.lessons.filter((l) => l.day === 6).length;
    if (lost && schoolSettings().saturday) return bad(res, `Shanba kuniga ${lost} ta dars qo'yilgan. Avval ularni jadvaldan oling`);
  }
  data.settings.school = next;
  save();
  return res.json(settingsView());
});

/* ───────────── Sinflar (admin) ───────────── */

/** Tekshirilgan sinf maydonlari yoki xato matni */
function classPayload(b, existing) {
  const grade = b.grade !== undefined ? Number(b.grade) : existing?.grade;
  const letter = b.letter !== undefined ? clean(b.letter, 3).toUpperCase() : existing?.letter || '';
  if (!Number.isInteger(grade) || grade < 1 || grade > 11) return 'Sinfni tanlang (1–11)';
  const name = letter ? `${grade}-${letter}` : `${grade}-sinf`;
  if (data.groups.some((g) => isClass(g) && g.active !== false && g.name === name && g !== existing)) return `Bunday sinf bor: ${name}`;
  const out = { grade, letter, name };
  if (b.room !== undefined) out.room = clean(b.room, 40);
  if (b.color !== undefined) out.color = clean(b.color, 20) || 'indigo';
  if (b.teacherId !== undefined) out.teacherId = teacherId(b.teacherId);
  return out;
}

r.post('/classes', requireAdmin, (req, res) => {
  const p = classPayload(req.body);
  if (typeof p === 'string') return bad(res, p);
  const fee = readAmount(req.body.fee);
  if (Number.isNaN(fee)) return bad(res, "Summa noto'g'ri");
  const g = { id: uid(), kind: 'class', color: 'indigo', room: '', teacherId: null, subject: '', schedule: '', createdAt: now(), ...p };
  if (fee) setFee(g, fee);
  data.groups.push(g);
  let left = 0;
  if (req.body.starter) {
    for (const [subject, hours] of planFor(g.grade)) {
      data.courses.push({ id: uid(), groupId: g.id, subject, hours, teacherId: teacherFor(subject)?.id || null, createdAt: now() });
    }
    left = buildTimetable(g.id);
  }
  save();
  return res.status(201).json({ ...classView(g, req.user), left });
});

r.put('/classes/:id', requireAdmin, (req, res) => {
  const g = getClass(req, res);
  if (!g) return undefined;
  const p = classPayload(req.body, g);
  if (typeof p === 'string') return bad(res, p);
  Object.assign(g, p);
  save();
  return res.json(classView(g, req.user));
});

const courseView = (c, user) => ({
  id: c.id, subject: c.subject, hours: c.hours || 0, placed: slotsOf(c.id).length,
  teacherId: c.teacherId || null, teacherName: teacherOf(c)?.name || null, canGrade: canGrade(user, c), canOpen: canGrade(user, c) || canAccessGroup(user, c.groupId),
});

function classPage(g, user) {
  return {
    ...classView(g, user), canEdit: user.role === 'admin', subjects: SUBJECTS,
    courses: coursesOf(g.id).map((c) => courseView(c, user)),
    lessons: lessonsOf(g.id).map(({ day, n, courseId }) => ({ day, n, courseId })),
    bells: bells(), days: schoolDays(), term: termNow(), terms: termList(schoolYear()),
  };
}

r.get('/classes/:id', (req, res) => {
  const g = getClass(req, res);
  return g && res.json(classPage(g, req.user));
});

/* ───────────── Fanlar (admin) ───────────── */

function coursePayload(b, g, existing) {
  const subject = b.subject !== undefined ? clean(b.subject, 60) : existing?.subject;
  if (!subject) return 'Fan nomini yozing';
  if (coursesOf(g.id).some((c) => c !== existing && c.subject.toLowerCase() === subject.toLowerCase())) return 'Bu sinfda bunday fan bor';
  const hours = b.hours !== undefined ? Number(b.hours) : existing?.hours ?? 1;
  if (!Number.isInteger(hours) || hours < 0 || hours > 20) return "Haftalik darslar soni 0 dan 20 gacha bo'lsin";
  return { subject, hours, teacherId: b.teacherId !== undefined ? teacherId(b.teacherId) : existing?.teacherId || null };
}

r.post('/classes/:id/courses', requireAdmin, (req, res) => {
  const g = getClass(req, res);
  if (!g) return undefined;
  const p = coursePayload(req.body, g);
  if (typeof p === 'string') return bad(res, p);
  data.courses.push({ id: uid(), groupId: g.id, createdAt: now(), ...p });
  save();
  return res.status(201).json(classPage(g, req.user));
});

r.put('/courses/:id', requireAdmin, (req, res) => {
  const c = getCourse(req, res);
  if (!c) return undefined;
  const g = findClass(c.groupId);
  const p = coursePayload(req.body, g, c);
  if (typeof p === 'string') return bad(res, p);
  let moved = 0;
  if (p.teacherId && p.teacherId !== c.teacherId) {
    const busy = slotsOf(c.id).find((l) => clash(p.teacherId, l.day, l.n, g.id));
    moved = moveLessons(c, p.teacherId);
    if (moved == null) return bad(res, `${clashText(p.teacherId, busy.day, busy.n, clash(p.teacherId, busy.day, busy.n, g.id))}. Avval jadvalda joyini almashtiring`, 409);
  }
  Object.assign(c, p);
  save();
  return res.json({ ...classPage(g, req.user), moved });
});

r.delete('/courses/:id', requireAdmin, (req, res) => {
  const c = getCourse(req, res);
  if (!c) return undefined;
  dropCourses([c]);
  save();
  return res.json(classPage(findClass(c.groupId), req.user));
});

/* ───────────── Dars jadvali (admin) ───────────── */

r.put('/classes/:id/lessons', requireAdmin, (req, res) => {
  const g = getClass(req, res);
  if (!g) return undefined;
  const day = Number(req.body.day), n = Number(req.body.n);
  if (!(Number.isInteger(day) && day >= 1 && day <= schoolDays() && Number.isInteger(n) && n >= 1 && n <= MAX_LESSONS)) return bad(res, "Dars vaqti noto'g'ri");
  const id = `${g.id}:${day}:${n}`;
  const i = data.lessons.findIndex((l) => l.id === id);
  const { courseId } = req.body;
  if (!courseId) { if (i >= 0) data.lessons.splice(i, 1); }
  else {
    const c = findCourse(courseId);
    if (!c || c.groupId !== g.id) return bad(res, 'Fan topilmadi', 404);
    const other = clash(c.teacherId, day, n, g.id);
    if (other) return bad(res, clashText(c.teacherId, day, n, other), 409);
    if (i >= 0) data.lessons[i].courseId = c.id;
    else data.lessons.push({ id, groupId: g.id, day, n, courseId: c.id });
  }
  save();
  return res.json(classPage(g, req.user));
});

r.post('/classes/:id/lessons/auto', requireAdmin, (req, res) => {
  const g = getClass(req, res);
  if (!g) return undefined;
  if (!coursesOf(g.id).some((c) => c.hours)) return bad(res, "Avval fanlarni va haftalik darslar sonini kiriting");
  const left = buildTimetable(g.id);
  save();
  return res.json({ ...classPage(g, req.user), left });
});

/* ───────────── Tabel: sinfning hamma fani ───────────── */

/** Chorak: so'rovda bo'lmasa, joriysi. term 5 — yillik */
function askedTerm(req) {
  const cur = termAt();
  const year = Number(req.query.year ?? req.body?.year) || cur.year;
  const term = Number(req.query.term ?? req.body?.term) || cur.term;
  return { year: year >= 2000 && year <= 2100 ? year : cur.year, term: term >= 1 && term <= 5 ? Math.trunc(term) : cur.term };
}

r.get('/classes/:id/grades', (req, res) => {
  const g = getClass(req, res);
  if (!g) return undefined;
  const { year, term } = askedTerm(req);
  const courses = coursesOf(g.id);
  const rows = groupStudents(g.id).slice().sort(byName).map((s) => {
    const terms = term === 5 ? [1, 2, 3, 4].map((x) => marksOf(s, year, x)) : [marksOf(s, year, term)];
    const cells = {};
    const finals = [];
    for (const c of courses) {
      const rows_ = terms.map((list) => list.find((x) => x.subject === c.subject));
      const final = term === 5 ? yearGrade(rows_.map((x) => x?.final)) : rows_[0]?.final || null;
      cells[c.id] = { avg: term === 5 ? null : rows_[0]?.avg ?? null, final };
      if (final) finals.push(final);
    }
    return { id: s.id, name: s.name, cells, avg: finals.length ? average(finals) : null };
  });
  return res.json({ year, term, current: termAt(), terms: termList(year), courses: courses.map((c) => ({ id: c.id, subject: c.subject })), rows });
});

/* ───────────── Fan jurnali ───────────── */

const courseHead = (c, user) => {
  const g = findClass(c.groupId);
  return { id: c.id, subject: c.subject, teacherName: teacherOf(c)?.name || null, classId: g.id, className: g.name, room: g.room || '', canGrade: canGrade(user, c) };
};

function lessonView(c, date, user) {
  const rec = recordOf(c.id, date);
  const { year, term } = termAt(date);
  const recs = recordsOf(c.id, termSpan(year, term));
  const next = nearLesson(c.id, date, 1);
  const slots = slotsOf(c.id).filter((l) => l.day === weekday(date));
  return {
    course: courseHead(c, user), date, today: today(), term,
    slots: slots.map((l) => bells()[l.n - 1]), planned: hasLesson(c.id, date),
    prev: nearLesson(c.id, date, -1), next: next && next <= today() ? next : null, upcoming: next,
    topic: rec?.topic || '', homework: rec?.homework || '', test: !!rec?.test,
    rows: groupStudents(c.groupId).slice().sort(byName).map((s) => {
      const marks = recs.map((x) => x.marks?.[s.id]).filter((m) => m != null);
      return { id: s.id, name: s.name, mark: rec?.marks?.[s.id] ?? null, day: findAttendance(s.id, date)?.status || null, avg: average(marks), count: marks.filter(isMark).length };
    }),
  };
}

r.get('/courses/:id', (req, res) => {
  const c = getCourse(req, res);
  if (!c) return undefined;
  let date = isDate(req.query.date) ? req.query.date : null;
  // Sana berilmasa: bugungi dars, bugun dars bo'lmasa oxirgi o'tgan dars
  date ||= hasLesson(c.id, today()) || recordOf(c.id, today()) ? today() : nearLesson(c.id, today(), -1) || today();
  return res.json(lessonView(c, date, req.user));
});

/** Dars: mavzu, uyga vazifa, nazorat ishi va baholar. marks faqat o'zgargan o'quvchilarniki, null — o'chirish */
r.put('/courses/:id/lesson', (req, res) => {
  const c = getCourse(req, res);
  if (!c) return undefined;
  if (!canGrade(req.user, c)) return bad(res, "Bahoni shu fan o'qituvchisi qo'yadi", 403);
  const { date, marks } = req.body;
  if (!isDate(date)) return bad(res, "Sana noto'g'ri");
  if (date > today()) return bad(res, "Kelajakdagi darsni hali to'ldirib bo'lmaydi");
  const students = new Map(groupStudents(c.groupId).map((s) => [s.id, s]));
  const changes = Object.entries(marks || {});
  for (const [id, m] of changes) {
    if (!students.has(id)) return bad(res, "O'quvchi topilmadi", 404);
    if (m !== null && m !== 'n' && !isMark(m)) return bad(res, "Baho 2 dan 5 gacha bo'lsin");
  }

  const id = `${c.id}:${date}`;
  let rec = recordOf(c.id, date);
  if (!rec) { rec = { id, courseId: c.id, groupId: c.groupId, date, topic: '', homework: '', test: false, marks: {}, at: {} }; data.journal.push(rec); }
  if (req.body.topic !== undefined) rec.topic = clean(req.body.topic, 200);
  if (req.body.homework !== undefined) rec.homework = clean(req.body.homework, 500);
  if (req.body.test !== undefined) rec.test = !!req.body.test;
  for (const [sid, m] of changes) {
    if ((rec.marks[sid] ?? null) === m) continue;
    if (m === null) { delete rec.marks[sid]; delete rec.at[sid]; continue; }
    rec.marks = { ...rec.marks, [sid]: m };
    rec.at = { ...rec.at, [sid]: Math.floor(Date.now() / 1000) };
    tg.onMark(students.get(sid), c.id, date);
  }
  rec.by = req.user.id;
  rec.updatedAt = now();
  if (!rec.topic && !rec.homework && !rec.test && !Object.keys(rec.marks).length) data.journal.splice(data.journal.indexOf(rec), 1);
  save();
  return res.json(lessonView(c, date, req.user));
});

/** Chorak jurnali: sanalar bo'yicha baholar, o'rtacha va chorak bahosi */
function termView(c, { year, term }, user) {
  const recs = recordsOf(c.id, termSpan(year, term));
  const grades = gradesOf(c.id, year, term)?.grades || {};
  return {
    course: courseHead(c, user), year, term, current: termAt(), terms: termList(year),
    dates: recs.map((x) => ({ date: x.date, test: !!x.test, topic: x.topic || '' })),
    rows: groupStudents(c.groupId).slice().sort(byName).map((s) => {
      const cells = Object.fromEntries(recs.filter((x) => x.marks?.[s.id] != null).map((x) => [x.date, x.marks[s.id]]));
      return { id: s.id, name: s.name, cells, avg: average(Object.values(cells)), missed: Object.values(cells).filter((m) => m === 'n').length, final: grades[s.id] || null };
    }),
  };
}

r.get('/courses/:id/term', (req, res) => {
  const c = getCourse(req, res);
  if (!c) return undefined;
  const asked = askedTerm(req);
  return res.json(termView(c, asked.term === 5 ? termAt() : asked, req.user));
});

r.put('/courses/:id/term', (req, res) => {
  const c = getCourse(req, res);
  if (!c) return undefined;
  if (!canGrade(req.user, c)) return bad(res, "Bahoni shu fan o'qituvchisi qo'yadi", 403);
  const { year, term } = askedTerm(req);
  if (term === 5) return bad(res, "Yillik baho choraklardan o'zi chiqadi");
  const students = new Map(groupStudents(c.groupId).map((s) => [s.id, s]));
  const changes = Object.entries(req.body.grades || {});
  for (const [id, m] of changes) {
    if (!students.has(id)) return bad(res, "O'quvchi topilmadi", 404);
    if (m !== null && !isMark(m)) return bad(res, "Baho 2 dan 5 gacha bo'lsin");
  }
  let rec = gradesOf(c.id, year, term);
  if (!rec) { rec = { id: `${c.id}:${year}:${term}`, courseId: c.id, groupId: c.groupId, year, term, grades: {}, at: {} }; data.termGrades.push(rec); }
  for (const [sid, m] of changes) {
    if ((rec.grades[sid] ?? null) === m) continue;
    const { [sid]: _, ...rest } = rec.grades;
    rec.grades = m === null ? rest : { ...rest, [sid]: m };
    rec.at = { ...rec.at, [sid]: Math.floor(Date.now() / 1000) };
    if (m !== null) tg.onTermGrade(students.get(sid), year, term);
  }
  save();
  return res.json(termView(c, { year, term }, req.user));
});

export default r;
