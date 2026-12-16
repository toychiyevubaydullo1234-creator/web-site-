import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { data, save, uid, makeLogin, makePassword } from './db.js';
import { requireAdmin, signToken, tooManyAttempts, registerFail, clearFails } from './auth.js';

/*
 * Hisoblar: login va parolni faqat administrator qo'yadi va almashtiradi.
 * Login yoki parolni o'zgartiradigan hamma amal shu faylda va requireAdmin ortida turadi.
 * Parol bazada faqat bcrypt xeshi ko'rinishida saqlanadi; ochiq holda faqat
 * yaratilgan yoki almashtirilgan paytdagi javobda bir marta qaytadi.
 */

const ROLES = ['admin', 'teacher', 'student'];
const MIN_PASSWORD = { admin: 6, teacher: 6, student: 4 };
const LOGIN_RE = /^[a-z0-9_.]{3,40}$/;

const isActive = (x) => x.active !== false;
const clean = (s, max = 120) => String(s ?? '').trim().slice(0, max);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Foydalanuvchiga matni ko'rsatiladigan xato (app.js dagi xato ushlagich qaytaradi) */
class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
    this.userMessage = message;
  }
}

/* ───────────────────────── Tekshiruvlar ───────────────────────── */

const loginTaken = (login, exceptId) =>
  data.users.some((u) => isActive(u) && u.username === login && u.id !== exceptId)
  || data.students.some((s) => isActive(s) && s.login === login && s.id !== exceptId);

function validLogin(raw, exceptId) {
  const login = clean(raw, 60).toLowerCase();
  if (!LOGIN_RE.test(login)) throw new UserError("Login faqat lotin harflari, raqam, _ va . dan iborat bo'lsin (kamida 3 ta)");
  if (loginTaken(login, exceptId)) throw new UserError('Bu login band, boshqasini tanlang', 409);
  return login;
}

function validPassword(raw, role) {
  const password = String(raw ?? '');
  if (password.length < MIN_PASSWORD[role]) throw new UserError(`Parol kamida ${MIN_PASSWORD[role]} belgidan iborat bo'lsin`);
  if (Buffer.byteLength(password) > 72) throw new UserError('Parol juda uzun'); // bcrypt chegarasi
  // Telegram bot yozilgan matnning chetidagi bo'sh joyni olib tashlaydi, bunday parol bilan kirib bo'lmaydi
  if (password !== password.trim()) throw new UserError("Parol boshida yoki oxirida bo'sh joy bo'lmasin");
  return password;
}

/** Yangi parol. Versiya oshadi, shuning uchun eski parol bilan ochilgan sessiyalar bekor bo'ladi */
async function setPassword(record, password) {
  record.passwordHash = await bcrypt.hash(password, 10);
  record.pwVersion = (record.pwVersion || 0) + 1;
}

/** O'z hisobini o'zgartirishda joriy parol so'raladi: ochiq qolgan telefondan hisobni egallab bo'lmasin */
async function confirmSelf(user, currentPassword) {
  const key = `self|${user.id}`;
  if (tooManyAttempts(key)) throw new UserError("Juda ko'p urinish. 15 daqiqadan so'ng qayta urinib ko'ring.", 429);
  if (!(await bcrypt.compare(String(currentPassword || ''), user.passwordHash))) {
    registerFail(key);
    throw new UserError("Joriy parol noto'g'ri");
  }
  clearFails(key);
}

/* ───────────────────────── Yaratish ───────────────────────── */

function validName(raw) {
  const name = clean(raw);
  if (!name) throw new UserError('Ism familiya majburiy');
  return name;
}

async function createStaff(role, body) {
  const name = validName(body.name);
  const username = body.login ? validLogin(body.login) : makeLogin(name);
  const password = body.password ? validPassword(body.password, role) : makePassword(role);
  const record = {
    id: uid(), role, name, username,
    phone: clean(body.phone, 30),
    ...(role === 'teacher' && { subject: clean(body.subject, 60) }),
    createdAt: new Date().toISOString(),
  };
  await setPassword(record, password);
  data.users.push(record);
  return { record, password };
}

/**
 * O'quvchi qo'shish. Login va parolni faqat admin beradi (credentials: true).
 * O'qituvchi qo'shgan o'quvchi parolsiz yaratiladi va admin «Hisoblar» bo'limida parol beradi.
 */
export async function createStudent(body, { credentials }) {
  const name = validName(body.name);
  if (!body.groupId || !data.groups.some((g) => g.id === body.groupId && isActive(g))) throw new UserError('Guruhni tanlang');
  const login = credentials && body.login ? validLogin(body.login) : makeLogin(name);
  const password = !credentials ? null : body.password ? validPassword(body.password, 'student') : makePassword('student');
  const record = {
    id: uid(), name, groupId: body.groupId, login,
    phone: clean(body.phone, 30),
    parentName: clean(body.parentName),
    parentPhone: clean(body.parentPhone, 30),
    birthDate: isDate(body.birthDate) ? body.birthDate : '',
    note: clean(body.note, 500),
    coins: 0, parents: [], createdAt: new Date().toISOString(),
  };
  if (password) await setPassword(record, password);
  data.students.push(record);
  return { record, password };
}

/* ───────────────────────── Ko'rinish ───────────────────────── */

function staffView(u, meId) {
  const view = {
    id: u.id, role: u.role, name: u.name, login: u.username, phone: u.phone || '',
    hasPassword: !!u.passwordHash, createdAt: u.createdAt, self: u.id === meId,
  };
  if (u.role !== 'teacher') return view;
  const groupIds = new Set(data.groups.filter((g) => g.teacherId === u.id && isActive(g)).map((g) => g.id));
  return {
    ...view,
    subject: u.subject || '',
    groupCount: groupIds.size,
    studentCount: data.students.filter((s) => isActive(s) && groupIds.has(s.groupId)).length,
  };
}

function studentView(s) {
  const g = data.groups.find((x) => x.id === s.groupId && isActive(x));
  return {
    id: s.id, role: 'student', name: s.name, login: s.login, phone: s.phone || '',
    hasPassword: !!s.passwordHash, createdAt: s.createdAt, self: false,
    groupId: g?.id || null, groupName: g?.name || '', parentCount: (s.parents || []).length,
  };
}

const viewOf = (role, record, meId) => (role === 'student' ? studentView(record) : staffView(record, meId));

function findAccount(id) {
  const user = data.users.find((u) => u.id === id && isActive(u));
  if (user) return { role: user.role, record: user };
  const student = data.students.find((s) => s.id === id && isActive(s));
  if (student) return { role: 'student', record: student };
  throw new UserError('Hisob topilmadi', 404);
}

/** Login va parol berilmagan o'quvchilar soni (bosh sahifadagi eslatma uchun) */
export const studentsWithoutPassword = () => data.students.filter((s) => isActive(s) && !s.passwordHash).length;

/* ───────────────────────── Marshrutlar (faqat admin) ───────────────────────── */

const r = Router();
r.use(requireAdmin);

r.get('/', (req, res) => {
  const byName = (a, b) => a.name.localeCompare(b.name);
  res.json([
    ...data.users.filter(isActive).map((u) => staffView(u, req.user.id)).sort(byName),
    ...data.students.filter(isActive).map(studentView).sort(byName),
  ]);
});

r.post('/', wrap(async (req, res) => {
  const { role } = req.body;
  if (!ROLES.includes(role)) throw new UserError('Hisob turini tanlang');
  const { record, password } = role === 'student'
    ? await createStudent(req.body, { credentials: true })
    : await createStaff(role, req.body);
  save();
  const account = viewOf(role, record, req.user.id);
  res.status(201).json({ account, credentials: { login: account.login, password } });
}));

/** Xodim ma'lumotlari. O'quvchi ma'lumotlari /students/:id orqali o'zgaradi */
r.put('/:id', (req, res) => {
  const { role, record } = findAccount(req.params.id);
  if (role === 'student') throw new UserError("O'quvchi ma'lumotlari uning kartasida tahrirlanadi");
  const { name, phone, subject } = req.body;
  if (name !== undefined) record.name = validName(name);
  if (phone !== undefined) record.phone = clean(phone, 30);
  if (subject !== undefined && role === 'teacher') record.subject = clean(subject, 60);
  save();
  res.json({ account: viewOf(role, record, req.user.id) });
});

/** Login va/yoki parolni almashtirish */
r.put('/:id/credentials', wrap(async (req, res) => {
  const { role, record } = findAccount(req.params.id);
  const self = record.id === req.user.id;
  // Avval hammasi tekshiriladi, keyin o'zgartiriladi: xato bo'lsa hisob yarim o'zgarib qolmaydi
  const login = req.body.login !== undefined ? validLogin(req.body.login, record.id) : null;
  const password = req.body.password !== undefined ? validPassword(req.body.password, role) : null;
  if (!login && !password) throw new UserError('Yangi login yoki parol kiriting');
  if (self) await confirmSelf(record, req.body.currentPassword);

  if (login) record[role === 'student' ? 'login' : 'username'] = login;
  if (password) await setPassword(record, password);
  save();
  const account = viewOf(role, record, req.user.id);
  res.json({
    account,
    credentials: { login: account.login, password },
    // O'z paroli almashganda shu qurilma tizimda qoladi
    ...(self && password && { token: signToken(record) }),
  });
}));

r.delete('/:id', (req, res) => {
  const { role, record } = findAccount(req.params.id);
  if (record.id === req.user.id) throw new UserError("O'z hisobingizni o'chira olmaysiz");
  record.active = false;
  if (role === 'student') {
    record.linkCode = null;
  } else {
    record.username = `${record.username}#deleted-${Date.now()}`;
    data.groups.forEach((g) => { if (g.teacherId === record.id) g.teacherId = null; });
  }
  save();
  res.json({ ok: true });
});

export default r;
