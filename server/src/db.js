import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Serverda doimiy disk (volume) ulangan bo'lsa DATA_DIR=/data qilib beriladi, aks holda server/data
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');

const EMPTY = () => ({
  users: [],
  groups: [],
  students: [],
  attendance: [],
  activity: [],
  coinTx: [],
  notifications: [],
  exams: [],
  rewards: [],
  redemptions: [],
  settings: {
    botToken: '',
    botUsername: '',
    instantNotify: true,
    jwtSecret: '',
  },
});

function load() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return EMPTY();
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    const base = EMPTY();
    return { ...base, ...parsed, settings: { ...base.settings, ...(parsed.settings || {}) } };
  } catch (e) {
    console.error('db.json o\'qib bo\'lmadi, zaxira nusxa saqlanadi:', e.message);
    fs.copyFileSync(FILE, FILE + '.broken-' + Date.now());
    return EMPTY();
  }
}

export const data = load();
for (const st of data.students) {
  if (st.active !== false && !st.login) st.login = makeStudentLogin(st.name, st.id);
}

let timer = null;
function writeNow() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE);
}

/** Saqlashni 150ms ga kechiktirib, ketma-ket o'zgarishlarni bitta yozuvga birlashtiradi */
export function save() {
  clearTimeout(timer);
  timer = setTimeout(writeNow, 150);
}

export function saveSync() {
  clearTimeout(timer);
  writeNow();
}

export const uid = () => crypto.randomUUID();

/** Telegram ulash kodi: 6 belgili, chalkashmaydigan harf/raqamlar */
export function makeLinkCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from(crypto.randomBytes(6), (b) => alphabet[b % alphabet.length]).join('');
  } while (data.students.some((s) => s.linkCode === code));
  return code;
}

/** O'quvchi logini: ism + familiya bosh harfi, masalan "aziza.t" */
export function makeStudentLogin(name, exceptId = null) {
  const norm = (w = '') => w.toLowerCase().replace(/[ʻʼ'`‘’]/g, '').replace(/[^a-z0-9]/g, '');
  const parts = String(name).trim().split(/\s+/);
  const initial = norm(parts[1])[0];
  const base = (norm(parts[0]) || 'student') + (initial ? '.' + initial : '');
  const taken = (l) => data.students.some((s) => s.login === l && s.id !== exceptId && s.active !== false)
    || data.users.some((u) => u.username === l);
  let login = base, n = 2;
  while (taken(login)) login = base + n++;
  return login;
}

/** 6 xonali oson parol (ota-onalar telefondan oson kiritishi uchun) */
export const makePassword = () => String(crypto.randomInt(100000, 1000000));

export const today = () => {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
};
