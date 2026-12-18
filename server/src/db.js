import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { keepAlive } from './runtime.js';

/*
 * Ma'lumotlar xotirada (`data`) turadi, kod ular bilan sinxron ishlaydi.
 * Saqlash ikki xil:
 *  - Fayl (standart): server/data/db.json — kompyuter, VPS, Railway.
 *  - Postgres (DATABASE_URL berilsa, masalan Neon): Vercel kabi serverless muhit uchun.
 *    Har bir yozuv alohida qator; har so'rov boshida boshqa nusxalarning o'zgarishlari
 *    olinadi (sync), oxirida faqat o'zgargan yozuvlar yoziladi (flush).
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Serverda doimiy disk (volume) ulangan bo'lsa DATA_DIR=/data qilib beriladi, aks holda server/data
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');
const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';

/** Postgres rejimi yoqilganmi */
export const remote = !!DB_URL;

const COLLECTIONS = [
  'users', 'groups', 'students', 'attendance', 'activity', 'coinTx', 'notifications',
  'exams', 'rewards', 'redemptions', 'payments', 'botSessions', 'authFails',
  'courses', 'lessons', 'journal', 'termGrades', 'news', 'expenses',
];

const EMPTY = () => ({
  ...Object.fromEntries(COLLECTIONS.map((c) => [c, []])),
  settings: {
    botToken: '',
    botUsername: '',
    instantNotify: true,
    jwtSecret: '',
  },
});

/** Butun dastur shu obyekt bilan ishlaydi (havola o'zgarmaydi) */
export const data = EMPTY();

function replaceAll(parsed) {
  const base = EMPTY();
  for (const c of COLLECTIONS) data[c] = Array.isArray(parsed[c]) ? parsed[c] : [];
  data.settings = { ...base.settings, ...(parsed.settings || {}) };
}

/** Obyektni havolasini saqlagan holda yangilaydi (eski havolalar ham yangi qiymatni ko'radi) */
function assignInPlace(target, source) {
  for (const k of Object.keys(target)) if (!(k in source)) delete target[k];
  Object.assign(target, source);
}

function migrate() {
  let changed = false;
  for (const st of data.students) {
    if (st.active !== false && !st.login) { st.login = makeLogin(st.name, st.id); changed = true; }
  }
  if (changed) save();
}

/* ───────────────────────── Navbat (bitta nusxa ichida) ───────────────────────── */

let chain = Promise.resolve();
/** Ma'lumotni o'zgartiradigan ishlarni ketma-ket bajaradi */
export function exclusive(fn) {
  const run = chain.then(fn);
  chain = run.catch(() => {});
  return run;
}

/* ───────────────────────── Fayl rejimi ───────────────────────── */

function loadFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return replaceAll({});
  try {
    replaceAll(JSON.parse(fs.readFileSync(FILE, 'utf8')));
  } catch (e) {
    console.error('db.json o\'qib bo\'lmadi, zaxira nusxa saqlanadi:', e.message);
    fs.copyFileSync(FILE, FILE + '.broken-' + Date.now());
    replaceAll({});
  }
}

let timer = null;
function writeFile() {
  clearTimeout(timer);
  timer = null;
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE);
}

/* ───────────────────────── Postgres rejimi ───────────────────────── */

const SEP = '\u0000';
const LOCK_ID = 7215034;
const CHUNK = 900_000; // bitta so'rovdagi JSON hajmi (bayt)
let sql = null;
let lastVer = 0;
let dirty = false;
let bgFlush = false;
const snapshot = new Map(); // "col\0id" -> oxirgi saqlangan JSON

async function db() {
  if (!sql) {
    const { neon } = await import('@neondatabase/serverless');
    sql = neon(DB_URL);
  }
  return sql;
}

const lockStmt = (q) => q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);

/**
 * Maktab qo'shilgunga qadar (2026-yil dekabr) chiqqan versiyalar o'zi bilmagan bo'limni bazadan o'chirib yuborardi. Sayt
 * shunday versiyaga qaytarilsa ham jurnal yo'qolmasligi uchun maktab bo'limlari ular o'qimaydigan 'meta' ostida turadi:
 * id = "bo'lim:id". Keyingi versiyalar notanish bo'limga tegmaydi, ularga buni qo'shish shart emas.
 */
const UNDER_META = new Set(['courses', 'lessons', 'journal', 'termGrades', 'news', 'expenses']);
const toRow = (col, id) => (UNDER_META.has(col) ? { c: 'meta', i: `${col}:${id}` } : { c: col, i: id });
/** Bazadagi qator qaysi bo'limniki. meta:seed kabi xizmat yozuvi — null */
function fromRow(row) {
  if (row.col !== 'meta') return row;
  const at = row.id.indexOf(':');
  return at < 0 ? null : { ...row, col: row.id.slice(0, at), id: row.id.slice(at + 1) };
}

async function ensureSchema(q) {
  await q.transaction([
    lockStmt(q),
    q.query('CREATE SEQUENCE IF NOT EXISTS edu_ver_seq'),
    q.query('CREATE SEQUENCE IF NOT EXISTS edu_pos_seq'),
    q.query(`CREATE TABLE IF NOT EXISTS edu_records (
      col TEXT NOT NULL,
      id TEXT NOT NULL,
      data JSONB,
      ver BIGINT NOT NULL DEFAULT nextval('edu_ver_seq'),
      pos BIGINT NOT NULL DEFAULT nextval('edu_pos_seq'),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (col, id))`),
    q.query('CREATE INDEX IF NOT EXISTS edu_records_ver_idx ON edu_records (ver)'),
    // O'chirilgan yozuvlar belgisi 2 kundan keyin tozalanadi
    q.query("DELETE FROM edu_records WHERE data IS NULL AND updated_at < now() - interval '2 days'"),
  ]);
}

async function loadRemote() {
  const q = await db();
  await ensureSchema(q);
  const [[{ v }], rows] = await q.transaction([
    q.query('SELECT COALESCE(MAX(ver), 0)::text AS v FROM edu_records'),
    q.query('SELECT col, id, data FROM edu_records WHERE data IS NOT NULL ORDER BY pos'),
  ], { isolationLevel: 'RepeatableRead', readOnly: true });
  const parsed = {};
  for (const r of rows.map(fromRow)) {
    if (!r) continue;
    if (r.col === 'settings') { parsed.settings = r.data; continue; }
    // Yangiroq versiya qo'shgan bo'lim: tegilmaydi. Aks holda diff() uni «o'chirilgan» deb bazadan olib tashlardi
    if (!COLLECTIONS.includes(r.col)) continue;
    (parsed[r.col] ||= []).push(r.data);
    snapshot.set(r.col + SEP + r.id, JSON.stringify(r.data));
  }
  replaceAll(parsed);
  if (parsed.settings) snapshot.set('settings' + SEP + 'main', JSON.stringify(data.settings));
  data.notifications.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  lastVer = Number(v);
}

/**
 * Bazadan kelgan qatorlarni xotiradagi yozuvlarga qo'llaydi. snapshot da har doim xotiradagi yozuvning o'z matni turadi:
 * Postgres (JSONB) kalitlar tartibini o'zgartirib qaytaradi, o'sha matn saqlansa, diff() hamma yozuvni o'zgargan deb o'ylardi.
 */
function applyRows(rows) {
  const index = new Map(); // bo'lim -> Map(id -> yozuv), faqat kerak bo'lganda tuziladi
  for (const row of rows.map(fromRow)) {
    if (!row) continue;
    const { col, id, data: rec } = row;
    const key = col + SEP + id;
    const known = snapshot.get(key);
    // O'zimiz yozgan yoki o'zgarmagan: matni emas, mazmuni solishtiriladi
    if (known === undefined ? rec == null : rec != null && isDeepStrictEqual(JSON.parse(known), rec)) continue;
    if (col === 'settings') {
      if (!rec) continue;
      assignInPlace(data.settings, { ...EMPTY().settings, ...rec });
      snapshot.set(key, JSON.stringify(data.settings));
      continue;
    }
    if (!COLLECTIONS.includes(col)) continue;
    const list = data[col];
    if (!index.has(col)) index.set(col, new Map(list.map((x) => [String(x.id), x])));
    const byId = index.get(col);
    const old = byId.get(id);
    if (rec == null) {
      snapshot.delete(key);
      byId.delete(id);
      if (old) list.splice(list.indexOf(old), 1);
      continue;
    }
    if (old) assignInPlace(old, rec);
    else {
      byId.set(id, rec);
      if (col === 'notifications') list.unshift(rec); else list.push(rec);
    }
    snapshot.set(key, JSON.stringify(old || rec));
  }
}

/** Boshqa nusxalar (serverless instance) yozgan o'zgarishlarni olib keladi */
export async function sync() {
  if (!remote) return;
  if (dirty) await flushRemote(); // avval o'zimizdagi o'zgarishlar
  const q = await db();
  const rows = await q.query(
    'SELECT col, id, data, ver::text AS ver FROM edu_records WHERE ver > $1 ORDER BY ver',
    [lastVer],
  );
  for (const r of rows) lastVer = Math.max(lastVer, Number(r.ver));
  applyRows(rows);
}

function diff() {
  const upserts = [];
  const seen = new Set();
  const check = (col, id, rec) => {
    const key = col + SEP + id;
    seen.add(key);
    const json = JSON.stringify(rec);
    if (snapshot.get(key) !== json) upserts.push({ key, ...toRow(col, id), json });
  };
  for (const col of COLLECTIONS) {
    for (const rec of data[col]) if (rec && rec.id != null) check(col, String(rec.id), rec);
  }
  check('settings', 'main', data.settings);
  const deletes = [...snapshot.keys()].filter((k) => !seen.has(k));
  return { upserts, deletes };
}

function chunks(items, size) {
  const out = [];
  let cur = [], bytes = 0;
  for (const it of items) {
    const n = (it.json?.length || 0) + 64;
    if (cur.length && bytes + n > size) { out.push(cur); cur = []; bytes = 0; }
    cur.push(it); bytes += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * Postgres (JSONB) nol belgini va juftsiz surrogatni (o'rtasidan kesilgan emoji) qabul qilmaydi: bitta shunday matn
 * butun saqlashni to'xtatib qo'yardi. Ular tushirib qoldiriladi, odam yozgan «\\u0000» kabi oddiy matnga tegilmaydi.
 */
const safeJson = (json) => (json.includes('\\u') ? json.replace(/\\(?:\\|u(?:0000|d[89a-f][0-9a-f]{2}))/gi, (m) => (m === '\\\\' ? m : '')) : json);

async function flushRemote() {
  if (!dirty) return;
  dirty = false;
  const { upserts, deletes } = diff();
  if (!upserts.length && !deletes.length) return;
  try {
    const q = await db();
    for (const part of chunks(upserts, CHUNK)) {
      const payload = '[' + part.map((u) => `{"c":${JSON.stringify(u.c)},"i":${JSON.stringify(u.i)},"d":${safeJson(u.json)}}`).join(',') + ']';
      await q.transaction([
        lockStmt(q),
        q.query(`INSERT INTO edu_records (col, id, data)
          SELECT e->>'c', e->>'i', e->'d' FROM jsonb_array_elements($1::jsonb) AS e
          ON CONFLICT (col, id) DO UPDATE
            SET data = EXCLUDED.data, ver = nextval('edu_ver_seq'), updated_at = now()`, [payload]),
      ]);
      for (const u of part) snapshot.set(u.key, u.json);
    }
    if (deletes.length) {
      const keys = deletes.map((k) => toRow(...k.split(SEP)));
      await q.transaction([
        lockStmt(q),
        q.query(`UPDATE edu_records SET data = NULL, ver = nextval('edu_ver_seq'), updated_at = now()
          WHERE (col, id) IN (SELECT e->>'c', e->>'i' FROM jsonb_array_elements($1::jsonb) AS e)`, [JSON.stringify(keys)]),
      ]);
      for (const k of deletes) snapshot.delete(k);
    }
  } catch (e) {
    dirty = true; // keyingi safar qayta uriniladi
    throw e;
  }
}

/** Birinchi ishga tushishni faqat bitta nusxa bajaradi (bo'sh bazaga namunaviy ma'lumot) */
export async function claimSeed() {
  if (!remote) return true;
  const q = await db();
  const rows = await q.query(
    "INSERT INTO edu_records (col, id, data) VALUES ('meta', 'seed', $1::jsonb) ON CONFLICT DO NOTHING RETURNING id",
    [JSON.stringify({ at: new Date().toISOString() })],
  );
  if (rows.length) return true;
  // Boshqa nusxa to'ldiryapti — tugashini kutamiz (sozlamalar eng oxirida yoziladi)
  for (let i = 0; i < 20 && !data.settings.jwtSecret; i++) {
    await new Promise((r) => setTimeout(r, 500));
    await sync();
  }
  return !data.users.length; // u nusxa to'xtab qolgan bo'lsa — o'zimiz to'ldiramiz
}

/* ───────────────────────── Umumiy API ───────────────────────── */

let readyPromise = null;
/** Ma'lumotlarni yuklaydi (har nusxada bir marta) */
export function initStore() {
  readyPromise ||= (async () => {
    if (remote) await loadRemote();
    else loadFile();
    migrate();
  })().catch((e) => { readyPromise = null; throw e; });
  return readyPromise;
}

/** O'zgarishni saqlashga belgilaydi */
export function save() {
  if (!remote) {
    clearTimeout(timer);
    timer = setTimeout(writeFile, 150);
    return;
  }
  dirty = true;
  // So'rovdan tashqaridagi o'zgarishlar (masalan, bot xabarlari jurnali) ham saqlansin
  if (!bgFlush) {
    bgFlush = true;
    keepAlive(exclusive(async () => { bgFlush = false; await flushRemote(); })
      .catch((e) => console.error('Saqlash xatosi:', e.message)));
  }
}

/** Kutilayotgan o'zgarishlarni darhol yozadi */
export async function flush() {
  if (!remote) { if (timer) writeFile(); return; }
  await flushRemote();
}

export function saveSync() {
  if (!remote) writeFile();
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

// Kirill yozuvidagi ismlar uchun (login faqat lotin harflaridan iborat)
const CYRILLIC = {
  а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q',
  л: 'l', м: 'm', н: 'n', о: 'o', ў: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ҳ: 'h', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

/** Login: ism + familiya bosh harfi, masalan "aziza.t". Band bo'lsa raqam qo'shiladi */
export function makeLogin(name, exceptId = null) {
  const norm = (w = '') => [...w.toLowerCase()].map((c) => CYRILLIC[c] ?? c).join('').replace(/[^a-z0-9]/g, '');
  const parts = String(name).trim().split(/\s+/);
  const initial = norm(parts[1])[0];
  let base = (norm(parts[0]) || 'user') + (initial ? '.' + initial : '');
  base = base.slice(0, 30).padEnd(3, '1');
  const taken = (l) => data.students.some((s) => s.login === l && s.id !== exceptId && s.active !== false)
    || data.users.some((u) => u.username === l && u.id !== exceptId);
  let login = base, n = 2;
  while (taken(login)) login = base + n++;
  return login;
}

/**
 * Tayyor parol. O'quvchi va ota-onaniki 6 xonali raqam: telefondan va Telegram botda oson kiritiladi.
 * Xodimniki uzunroq: k7mq-4xwp (chalkashadigan 0/o, 1/l/i belgilarisiz).
 */
export function makePassword(role = 'student') {
  if (role === 'student' || role === 'parent') return String(crypto.randomInt(100000, 1000000));
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const part = () => Array.from({ length: 4 }, () => abc[crypto.randomInt(abc.length)]).join('');
  return `${part()}-${part()}`;
}

/* ───────────── Sanalar: server qayerda bo'lmasin, o'quv markaz vaqti bilan ───────────── */

const TZ = process.env.APP_TZ || 'Asia/Tashkent';
const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Sana YYYY-MM-DD (o'quv markaz vaqt mintaqasida) */
export const isoDate = (d = new Date()) => dateFmt.format(d);
export const today = () => isoDate();
export const isoDaysAgo = (n) => isoDate(new Date(Date.now() - n * 864e5));
