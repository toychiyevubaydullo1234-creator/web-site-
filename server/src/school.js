import { data, isoDate, today } from './db.js';
import { findAttendance, groupStudents, isClass } from './services.js';

/*
 * Maktab: fanlar, dars jadvali, jurnal va chorak baholari. Marshrutlar school-routes.js da.
 *
 *  courses    — sinfdagi fan: { id, groupId, subject, teacherId, hours (haftasiga nechta dars) }
 *  lessons    — jadvaldagi bitta katak: { id: 'sinf:kun:dars', groupId, day (1 — dushanba), n (nechanchi dars), courseId }
 *  journal    — fanning bitta kuni: { id: 'fan:sana', courseId, groupId, date, topic, homework, test, marks, at }
 *               marks: { o'quvchi: 2–5 yoki 'n' (darsda bo'lmagan) }, at: baho qo'yilgan vaqt (soniya)
 *  termGrades — fanning chorak baholari: { id: 'fan:yil:chorak', courseId, year, term, grades, at }
 *
 * Jurnalda bir kun bitta yozuv: har baho alohida yozuv bo'lsa, katta maktabda baza yuz minglab qatorga yetadi.
 */

/* ───────────── Sozlamalar ───────────── */

export const MAX_LESSONS = 8;
/** Choraklar oy-kun ko'rinishida: har yili qaytadan kiritish shart emas */
const DEFAULTS = {
  start: '08:30', lesson: 45, pause: 10, longPause: 20, longAfter: 3, saturday: false,
  terms: [{ from: '09-02', to: '11-04' }, { from: '11-11', to: '12-27' }, { from: '01-11', to: '03-20' }, { from: '03-29', to: '05-25' }],
};
export const schoolSettings = () => ({ ...DEFAULTS, ...data.settings.school });
export const schoolDays = () => (schoolSettings().saturday ? 6 : 5);

const clock = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
/** Qo'ng'iroqlar: [{ n, from, to }] */
export function bells() {
  const s = schoolSettings();
  let at = Number(s.start.slice(0, 2)) * 60 + Number(s.start.slice(3));
  return Array.from({ length: MAX_LESSONS }, (_, i) => {
    const bell = { n: i + 1, from: clock(at), to: clock(at + s.lesson) };
    at += s.lesson + (i + 1 === s.longAfter ? s.longPause : s.pause);
    return bell;
  });
}

/* ───────────── Sana va choraklar ───────────── */

const shift = (date, n) => isoDate(new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5));
/** Hafta kuni: 1 — dushanba, 7 — yakshanba */
export const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
export const mondayOf = (date) => shift(date, 1 - weekday(date));
export { shift as shiftDay };

/** O'quv yili avgustdan boshlanadi: 2026 — 2026/27 */
export const schoolYear = (date = today()) => Number(date.slice(0, 4)) - (date.slice(5, 7) < '08' ? 1 : 0);

export function termRange(year, term) {
  const { from, to } = schoolSettings().terms[term - 1];
  const full = (md) => `${md >= '08' ? year : year + 1}-${md}`;
  return { from: full(from), to: full(to) };
}

export function termAt(date = today()) {
  const year = schoolYear(date);
  let term = 1;
  for (const t of [2, 3, 4]) if (date >= termRange(year, t).from) term = t;
  return { year, term };
}

/** Baholar uchun chegara keyingi chorakkacha: ta'tilda qo'yilgan baho ham yo'qolib qolmaydi */
export const termSpan = (year, term) => ({
  from: term === 1 ? `${year}-08-01` : termRange(year, term).from,
  to: term === 4 ? `${year + 1}-07-31` : shift(termRange(year, term + 1).from, -1),
});

/** Ta'til: hech bir chorakka tushmagan kun. Bunday kunda jadval ko'rinmaydi */
export const isHoliday = (date) => [1, 2, 3, 4].every((t) => { const { from, to } = termRange(schoolYear(date), t); return date < from || date > to; });

export const termList = (year) => [1, 2, 3, 4].map((term) => ({ term, ...termRange(year, term) }));

/* ───────────── Fanlar va jadval ───────────── */

export const findClass = (id) => data.groups.find((g) => g.id === id && g.active !== false && isClass(g));
export const classOf = (s) => findClass(s.groupId);
export const findCourse = (id) => data.courses.find((c) => c.id === id && c.active !== false);
export const coursesOf = (groupId) =>
  data.courses.filter((c) => c.groupId === groupId && c.active !== false).sort((a, b) => a.subject.localeCompare(b.subject));

export const teacherOf = (c) => data.users.find((u) => u.id === c?.teacherId && u.active !== false);
export const lessonsOf = (groupId, day) =>
  data.lessons.filter((l) => l.groupId === groupId && (!day || l.day === day)).sort((a, b) => a.day - b.day || a.n - b.n);

/** Faol sinfdagi shu fan darslari */
export const slotsOf = (courseId) => data.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.day - b.day || a.n - b.n);

/** Shu paytda o'qituvchining boshqa sinfda darsi bormi */
export function clash(teacherId, day, n, exceptGroup) {
  if (!teacherId) return null;
  const hit = data.lessons.find((l) => l.day === day && l.n === n && l.groupId !== exceptGroup && findCourse(l.courseId)?.teacherId === teacherId && findClass(l.groupId));
  return hit ? findClass(hit.groupId) : null;
}

/** Sinf yoki fan o'chirilganda jadvalidan ham chiqadi. Jurnaldagi baholar saqlanib qoladi */
export function dropCourses(list) {
  const ids = new Set(list.map((c) => c.id));
  for (const c of list) c.active = false;
  for (let i = data.lessons.length - 1; i >= 0; i--) if (ids.has(data.lessons[i].courseId)) data.lessons.splice(i, 1);
}

/* ───────────── Tayyor o'quv rejasi ───────────── */

// [fan, haftasiga nechta dars]
const PLAN = {
  primary: [['Ona tili', 4], ["O'qish savodxonligi", 4], ['Matematika', 5], ['Ingliz tili', 3], ['Rus tili', 2], ['Tabiiy fan', 2], ['Tarbiya', 1], ['Musiqa', 1], ["Tasviriy san'at", 1], ['Texnologiya', 1], ['Jismoniy tarbiya', 1]],
  middle: [['Ona tili', 4], ['Adabiyot', 2], ['Matematika', 5], ['Ingliz tili', 4], ['Rus tili', 2], ['Tarix', 2], ['Tabiiy fan', 2], ['Informatika', 1], ['Tarbiya', 1], ['Musiqa', 1], ["Tasviriy san'at", 1], ['Texnologiya', 2], ['Jismoniy tarbiya', 2]],
  senior: [['Ona tili', 2], ['Adabiyot', 2], ['Algebra', 3], ['Geometriya', 2], ['Fizika', 2], ['Kimyo', 2], ['Biologiya', 2], ['Geografiya', 2], ['Tarix', 3], ['Ingliz tili', 3], ['Rus tili', 2], ['Informatika', 1], ['Tarbiya', 1], ['Jismoniy tarbiya', 2]],
  top: [['Ona tili', 2], ['Adabiyot', 2], ['Algebra', 4], ['Geometriya', 2], ['Fizika', 3], ['Kimyo', 2], ['Biologiya', 2], ['Geografiya', 1], ['Tarix', 3], ['Huquq', 1], ['Ingliz tili', 4], ['Rus tili', 2], ['Informatika', 2]],
};
export const planFor = (grade) => (grade <= 4 ? PLAN.primary : grade <= 6 ? PLAN.middle : grade <= 9 ? PLAN.senior : PLAN.top);
export const SUBJECTS = [...new Set(Object.values(PLAN).flatMap((p) => p.map(([s]) => s)))].sort();

const same = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Shu fan o'qituvchisi: bir nechta bo'lsa, darsi kami */
export function teacherFor(subject) {
  const load = (u) => data.courses.filter((c) => c.teacherId === u.id && c.active !== false).reduce((a, c) => a + (c.hours || 0), 0);
  return data.users.filter((u) => u.role === 'teacher' && u.active !== false && same(u.subject, subject)).sort((a, b) => load(a) - load(b))[0] || null;
}

/**
 * Sinf jadvalini avtomatik tuzadi: fanlar hafta kunlariga teng bo'linadi, bir kunda bir fan takrorlanmaslikka harakat qiladi,
 * o'qituvchi bir paytda ikki sinfda bo'lib qolmaydi. Sig'magan darslar sonini qaytaradi.
 */
export function buildTimetable(groupId) {
  for (let i = data.lessons.length - 1; i >= 0; i--) if (data.lessons[i].groupId === groupId) data.lessons.splice(i, 1);
  const courses = coursesOf(groupId).sort((a, b) => (b.hours || 0) - (a.hours || 0) || a.subject.localeCompare(b.subject));
  const days = schoolDays();
  const grid = Array.from({ length: days }, () => []); // kun -> [courseId, ...]
  let left = 0;
  const offset = data.groups.findIndex((g) => g.id === groupId); // sinflarda bir fan bir kunga to'planib qolmasin
  for (const [i, c] of courses.entries()) {
    for (let k = 0; k < (c.hours || 0); k++) {
      const order = grid.map((list, d) => ({ list, d }))
        .sort((a, b) => a.list.filter((x) => x === c).length - b.list.filter((x) => x === c).length || a.list.length - b.list.length
          || ((a.d + i * 2 + offset) % days) - ((b.d + i * 2 + offset) % days));
      const day = order.find(({ list, d }) => list.length < MAX_LESSONS && freeSlots(c, d + 1, groupId) > list.filter((x) => x.teacherId && x.teacherId === c.teacherId).length);
      if (day) day.list.push(c); else left++;
    }
  }
  grid.forEach((list, d) => {
    const rest = list.map((c, i) => ({ c, key: (i * 3 + d * 2 + offset) % (list.length || 1) })).sort((a, b) => a.key - b.key).map((x) => x.c);
    let prev = null;
    for (let n = 1; n <= MAX_LESSONS && rest.length; n++) {
      const ok = (c) => !clash(c.teacherId, d + 1, n, groupId);
      // Shu paytda boshqa sinfda band bo'lmaganlardan; keyinroq joyi kamroq qoladigan o'qituvchi oldinroq qo'yiladi
      const best = rest.filter(ok).sort((a, b) => (a === prev) - (b === prev) || later(a, d + 1, n, groupId) - later(b, d + 1, n, groupId))[0];
      if (!best) continue;
      rest.splice(rest.indexOf(best), 1);
      data.lessons.push({ id: `${groupId}:${d + 1}:${n}`, groupId, day: d + 1, n, courseId: best.id });
      prev = best;
    }
    left += rest.length;
  });
  return left;
}

/**
 * Fan boshqa o'qituvchiga berilganda: u band bo'lgan soatlardagi darslarni shu sinfning boshqa darslari bilan almashtiradi.
 * Nechta dars ko'chganini qaytaradi; hech bo'lmasa bittasiga joy topilmasa — null, jadval o'zgarmaydi.
 */
export function moveLessons(c, teacherId) {
  const mine = data.lessons.filter((l) => l.groupId === c.groupId);
  const before = mine.map((l) => [l, l.courseId]);
  const teacher = (id) => (id === c.id ? teacherId : findCourse(id)?.teacherId);
  const repeats = (id, day, except) => mine.filter((l) => l.courseId === id && l.day === day && l !== except).length;
  let moved = 0;
  for (const l of mine.filter((x) => x.courseId === c.id && clash(teacherId, x.day, x.n, c.groupId))) {
    const cost = (x) => repeats(c.id, x.day, l) + repeats(x.courseId, l.day, x) + (x.day === l.day ? 0 : 0.5);
    const swap = mine
      .filter((x) => x.courseId !== c.id && !clash(teacherId, x.day, x.n, c.groupId) && !clash(teacher(x.courseId), l.day, l.n, c.groupId))
      .sort((a, b) => cost(a) - cost(b))[0];
    if (!swap) { for (const [x, id] of before) x.courseId = id; return null; }
    [l.courseId, swap.courseId] = [swap.courseId, l.courseId];
    moved++;
  }
  return moved;
}

const freeSlots = (c, day, groupId) => bells().filter((b) => !clash(c.teacherId, day, b.n, groupId)).length;
const later = (c, day, n, groupId) => bells().filter((b) => b.n > n && !clash(c.teacherId, day, b.n, groupId)).length;

/* ───────────── Jurnal va baholar ───────────── */

export const isMark = (m) => Number.isInteger(m) && m >= 2 && m <= 5;
export const average = (marks) => {
  const nums = marks.filter(isMark);
  return nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100 : null;
};

export const recordOf = (courseId, date) => data.journal.find((x) => x.id === `${courseId}:${date}`);
export const recordsOf = (courseId, { from, to }) =>
  data.journal.filter((x) => x.courseId === courseId && x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date));
export const gradesOf = (courseId, year, term) => data.termGrades.find((x) => x.id === `${courseId}:${year}:${term}`);

/** Shu kuni bu fandan dars bormi */
export const hasLesson = (courseId, date) => !isHoliday(date) && data.lessons.some((l) => l.courseId === courseId && l.day === weekday(date));

/** date dan oldingi yoki keyingi dars kuni (jadval yoki jurnal bo'yicha), 5 hafta ichida */
export function nearLesson(courseId, date, step) {
  for (let i = 1, d = shift(date, step); i <= 35; i++, d = shift(d, step)) if (hasLesson(courseId, d) || recordOf(courseId, d)) return d;
  return null;
}

/**
 * O'quvchining chorakdagi baholari fanlar bo'yicha. Boshqa sinfdan o'tgan bo'lsa, u yerdagi baholari ham shu fan ostida chiqadi.
 */
export function marksOf(s, year, term) {
  const span = termSpan(year, term);
  const subjects = new Map();
  const row = (c) => {
    if (!subjects.has(c.subject)) subjects.set(c.subject, { subject: c.subject, teacher: '', marks: [], missed: 0, final: null });
    return subjects.get(c.subject);
  };
  for (const c of coursesOf(s.groupId)) row(c).teacher = teacherOf(c)?.name || '';
  const byId = new Map(data.courses.map((c) => [c.id, c]));
  for (const rec of data.journal) {
    const mark = rec.marks?.[s.id];
    if (mark == null || rec.date < span.from || rec.date > span.to || !byId.has(rec.courseId)) continue;
    if (mark === 'n') row(byId.get(rec.courseId)).missed++;
    else row(byId.get(rec.courseId)).marks.push({ date: rec.date, mark, topic: rec.topic || '', test: !!rec.test });
  }
  for (const t of data.termGrades) {
    if (t.year === year && t.term === term && t.grades?.[s.id] && byId.has(t.courseId)) row(byId.get(t.courseId)).final = t.grades[s.id];
  }
  return [...subjects.values()]
    .map((x) => ({ ...x, marks: x.marks.sort((a, b) => a.date.localeCompare(b.date)), avg: average(x.marks.map((m) => m.mark)) }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

/** O'quvchining shu chorakdagi umumiy o'rtachasi */
export const overallAvg = (s, { year, term } = termAt()) => average(marksOf(s, year, term).flatMap((x) => x.marks.map((m) => m.mark)));

/** Yillik jadval: har fan bo'yicha 4 chorak va yillik baho */
export function yearOf(s, year) {
  const rows = new Map();
  for (const term of [1, 2, 3, 4]) {
    for (const x of marksOf(s, year, term)) {
      if (!rows.has(x.subject)) rows.set(x.subject, { subject: x.subject, terms: [null, null, null, null] });
      rows.get(x.subject).terms[term - 1] = x.final;
    }
  }
  return [...rows.values()].map((x) => ({ ...x, year: yearGrade(x.terms) })).sort((a, b) => a.subject.localeCompare(b.subject));
}
/** Yillik baho: hamma chorak qo'yilgandan keyin chiqadi */
export const yearGrade = (terms) => (terms.every(isMark) ? Math.round(terms.reduce((a, b) => a + b, 0) / 4) : null);

/* ───────────── Kundalik ───────────── */

/**
 * Bir kunlik darslar: vaqti, fan, mavzu, uyga vazifa, baho. Bugun va kelgusi kunlarda oldingi darsda berilgan vazifa (prepare)
 * ham chiqadi. Jadvaldan tashqari o'tilgan dars (yoki jadval keyin o'zgargan bo'lsa) oxirida, raqamsiz turadi.
 */
export function diaryDay(s, date) {
  const times = bells();
  const view = (c, l) => {
    const rec = recordOf(c.id, date);
    return {
      n: l?.n || null, from: l ? times[l.n - 1].from : '', to: l ? times[l.n - 1].to : '', subject: c.subject, teacher: teacherOf(c)?.name || '',
      topic: rec?.topic || '', homework: rec?.homework || '', test: !!rec?.test, mark: rec?.marks?.[s.id] ?? null,
      prepare: date >= today() ? homeworkFor(c.id, date) : '',
    };
  };
  const holiday = isHoliday(date);
  const slots = holiday ? [] : lessonsOf(s.groupId, weekday(date)).filter((l) => findCourse(l.courseId));
  const planned = new Set(slots.map((l) => l.courseId));
  const extra = data.journal.filter((x) => x.date === date && x.groupId === s.groupId && !planned.has(x.courseId) && findCourse(x.courseId));
  return {
    date, holiday, status: findAttendance(s.id, date)?.status || null,
    lessons: [...slots.map((l) => view(findCourse(l.courseId), l)), ...extra.map((x) => view(findCourse(x.courseId)))],
  };
}
/** Shu kungi darsga berilgan vazifa: faqat fanning bundan oldingi oxirgi darsidan, eski vazifa haftalab takrorlanmasin */
function homeworkFor(courseId, date) {
  const last = data.journal.filter((x) => x.courseId === courseId && x.date < date).reduce((best, x) => (!best || x.date > best.date ? x : best), null);
  return last?.homework || '';
}

export function diaryWeek(s, date) {
  const monday = mondayOf(date);
  return Array.from({ length: schoolDays() }, (_, i) => diaryDay(s, shift(monday, i)));
}

/** Keyingi o'quv kuni (jadvalda darsi bor kun), ta'tildan keyingisi ham */
export function nextSchoolDay(s, date = today()) {
  for (let i = 1, d = shift(date, 1); i <= 30; i++, d = shift(d, 1)) if (!isHoliday(d) && lessonsOf(s.groupId, weekday(d)).length) return diaryDay(s, d);
  return null;
}

/* ───────────── Sinf ko'rsatkichlari ───────────── */

export function classStats(g, date = today()) {
  const { year, term } = termAt(date);
  const { from, to } = termSpan(year, term);
  const courses = coursesOf(g.id);
  const ids = new Set(courses.map((c) => c.id));
  const marks = [];
  const filled = new Set();
  for (const rec of data.journal) {
    if (!ids.has(rec.courseId)) continue;
    if (rec.date === date) filled.add(rec.courseId);
    if (rec.date >= from && rec.date <= to) marks.push(...Object.values(rec.marks || {}));
  }
  const now = isHoliday(date) ? [] : [...new Set(lessonsOf(g.id, weekday(date)).map((l) => l.courseId))];
  const students = groupStudents(g.id);
  return {
    courseCount: courses.length, avg: average(marks),
    lessonsToday: now.length, filledToday: now.filter((id) => filled.has(id)).length,
    absentToday: students.filter((s) => ['absent', 'excused'].includes(findAttendance(s.id, date)?.status)).length,
  };
}
