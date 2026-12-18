import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { data, save, uid, makeLogin, makePassword } from './db.js';
import { requireAdmin, signToken, tooManyAttempts, registerFail, clearFails } from './auth.js';
import { childrenOf, isClass } from './services.js';

/*
 * Hisoblar: login va parolni faqat administrator qo'yadi va almashtiradi.
 * Login yoki parolni o'zgartiradigan hamma amal shu faylda va requireAdmin ortida turadi.
 * Parol bazada faqat bcrypt xeshi ko'rinishida saqlanadi; ochiq holda faqat
 * yaratilgan yoki almashtirilgan paytdagi javobda bir marta qaytadi.
 */

const ROLES = ['admin', 'teacher', 'parent', 'student'];
const MIN_PASSWORD = { admin: 6, teacher: 6, parent: 6, student: 4 };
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

/** Ota-onaga biriktiriladigan o'quvchilar: kamida bittasi bo'lishi shart, aks holda panel bo'sh turadi */
function validChildren(raw) {
  const ids = [...new Set(Array.isArray(raw) ? raw.map(String) : [])]
    .filter((id) => data.students.some((s) => s.id === id && isActive(s)));
  if (!ids.length) throw new UserError('Farzandini tanlang');
  if (ids.length > 20) throw new UserError("Bitta hisobga 20 tagacha farzand biriktiriladi");
  return ids;
}

/** Administrator, o'qituvchi va ota-ona hisobi (data.users). O'quvchilar alohida: createStudent */
async function createUser(role, body) {
  const name = validName(body.name);
  const childIds = role === 'parent' ? validChildren(body.childIds) : null;
  const username = body.login ? validLogin(body.login) : makeLogin(name);
  const password = body.password ? validPassword(body.password, role) : makePassword(role);
  const record = {
    id: uid(), role, name, username,
    phone: clean(body.phone, 30),
    ...(role === 'teacher' && { subject: clean(body.subject, 60) }),
    ...(childIds && { childIds }),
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

const groupNameOf = (s) => data.groups.find((x) => x.id === s.groupId && isActive(x))?.name || '';

function userView(u, meId) {
  const view = {
    id: u.id, role: u.role, name: u.name, login: u.username, phone: u.phone || '',
    hasPassword: !!u.passwordHash, createdAt: u.createdAt, self: u.id === meId,
  };
  if (u.role === 'parent') {
    const kids = childrenOf(u);
    return {
      ...view,
      childIds: kids.map((s) => s.id),
      children: kids.map((s) => ({ id: s.id, name: s.name, groupName: groupNameOf(s) })),
      inBot: kids.some((s) => (s.parents || []).some((p) => p.accountId === u.id)),
    };
  }
  if (u.role !== 'teacher') return view;
  // O'z guruhlari, rahbar bo'lgan sinfi va fan o'tadigan sinflari
  const courses = data.courses.filter((c) => c.teacherId === u.id && isActive(c));
  const groupIds = new Set(data.groups.filter((g) => isActive(g) && (g.teacherId === u.id || courses.some((c) => c.groupId === g.id))).map((g) => g.id));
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
    groupId: g?.id || null, groupName: g?.name || '', kind: isClass(g) ? 'class' : 'group', parentCount: (s.parents || []).length,
    parentName: s.parentName || '', parentPhone: s.parentPhone || '',
  };
}

const viewOf = (role, record, meId) => (role === 'student' ? studentView(record) : userView(record, meId));

function findAccount(id) {
  const user = data.users.find((u) => u.id === id && isActive(u));
  if (user) return { role: user.role, record: user };
  const student = data.students.find((s) => s.id === id && isActive(s));
  if (student) return { role: 'student', record: student };
  throw new UserError('Hisob topilmadi', 404);
}

/** Login va parol berilmagan o'quvchilar soni (bosh sahifadagi eslatma uchun) */
export const studentsWithoutPassword = () => data.students.filter((s) => isActive(s) && !s.passwordHash).length;

/**
 * Telegram botga ota-ona logini bilan kirgan odam faqat shu hisobdagi farzandlar haqida xabar oladi.
 * Farzandlar ro'yxati o'zgarsa yoki hisob o'chirilsa, bot ulanishi ham moslanadi.
 */
function syncBotLinks(parent, childIds) {
  const mine = (p) => p.accountId === parent.id;
  const chats = new Map(data.students.flatMap((s) => (s.parents || []).filter(mine)).map((p) => [p.chatId, p]));
  if (!chats.size) return;
  for (const s of data.students) {
    if (!childIds.includes(s.id)) {
      if (s.parents?.some(mine)) s.parents = s.parents.filter((p) => !mine(p));
      continue;
    }
    for (const p of chats.values()) {
      if (!(s.parents || []).some((x) => x.chatId === p.chatId)) s.parents = [...(s.parents || []), { ...p, linkedAt: new Date().toISOString() }];
    }
  }
}

/* ───────────────────────── Marshrutlar (faqat admin) ───────────────────────── */

const r = Router();
r.use(requireAdmin);

r.get('/', (req, res) => {
  const byName = (a, b) => a.name.localeCompare(b.name);
  res.json([
    ...data.users.filter(isActive).map((u) => userView(u, req.user.id)).sort(byName),
    ...data.students.filter(isActive).map(studentView).sort(byName),
  ]);
});

r.post('/', wrap(async (req, res) => {
  const { role } = req.body;
  if (!ROLES.includes(role)) throw new UserError('Hisob turini tanlang');
  const { record, password } = role === 'student'
    ? await createStudent(req.body, { credentials: true })
    : await createUser(role, req.body);
  save();
  const account = viewOf(role, record, req.user.id);
  res.status(201).json({ account, credentials: { login: account.login, password } });
}));

/** Ro'yxat bilan qo'shish: butun sinf bir yo'la. Har biriga login va parol tayyorlanadi, parollar faqat shu javobda ko'rinadi */
r.post('/bulk', wrap(async (req, res) => {
  const names = [...new Set((Array.isArray(req.body.names) ? req.body.names : []).map((x) => clean(x).replace(/\s+/g, ' ')).filter(Boolean))];
  if (!names.length) throw new UserError("Kamida bitta ism yozing");
  if (names.length > 40) throw new UserError("Bir yo'la 40 tagacha o'quvchi qo'shiladi");
  // Ro'yxat adashib ikkinchi marta yuborilsa, o'sha o'quvchilar takrorlanmaydi
  const here = new Set(data.students.filter((s) => isActive(s) && s.groupId === req.body.groupId).map((s) => s.name.toLowerCase()));
  const fresh = names.filter((name) => !here.has(name.toLowerCase()));
  if (!fresh.length) throw new UserError("Bu o'quvchilar ro'yxatda allaqachon bor", 409);
  const list = [];
  for (const name of fresh) {
    const { record, password } = await createStudent({ name, groupId: req.body.groupId }, { credentials: true });
    list.push({ id: record.id, name: record.name, login: record.login, password });
  }
  save();
  res.status(201).json({ groupName: groupNameOf(data.students.find((s) => s.id === list[0].id)), list, skipped: names.length - fresh.length });
}));

/** Xodim yoki ota-ona ma'lumotlari. O'quvchi ma'lumotlari /students/:id orqali o'zgaradi */
r.put('/:id', (req, res) => {
  const { role, record } = findAccount(req.params.id);
  if (role === 'student') throw new UserError("O'quvchi ma'lumotlari uning kartasida tahrirlanadi");
  const { name, phone, subject } = req.body;
  // Avval hammasi tekshiriladi, keyin o'zgartiriladi
  const childIds = role === 'parent' && req.body.childIds !== undefined ? validChildren(req.body.childIds) : null;
  if (name !== undefined) record.name = validName(name);
  if (childIds) {
    record.childIds = childIds;
    syncBotLinks(record, childIds);
  }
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
    for (const x of [...data.groups, ...data.courses]) if (x.teacherId === record.id) x.teacherId = null;
    if (role === 'parent') syncBotLinks(record, []);
  }
  save();
  res.json({ ok: true });
});

export default r;
