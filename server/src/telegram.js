import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { data, save, uid, today, isoDaysAgo, exclusive, sync } from './db.js';
import { IS_VERCEL, keepAlive } from './runtime.js';
import {
  STATUS, leaderboard, rankOf, attendanceStats, avgActivity, findAttendance, findActivity, coinsOnDate,
  groupExams, examRank, studentExamResults, periodStats, activeRewards, availableCoins, studentProfile, childrenOf, isClass,
} from './services.js';
import { payInfo, paymentOf, receiptOf } from './billing.js';
import { average, bells, classOf, diaryDay, findCourse, marksOf, nextSchoolDay, recordOf, termAt } from './school.js';

const API = 'https://api.telegram.org/bot';

const state = { generation: 0, running: false, connected: false, lastError: '', botName: '', mode: '' };

/*
 * Ikki rejim:
 *  - polling: oddiy server doim ishlaydi va Telegram'dan xabarlarni o'zi so'raydi (kompyuter, VPS).
 *  - webhook: Vercel — Telegram har bir xabarni /api/telegram/webhook manziliga yuboradi.
 */
const WEBHOOK_MODE = IS_VERCEL || process.env.TELEGRAM_MODE === 'webhook';
export const WEBHOOK_PATH = '/api/telegram/webhook';
const publicUrl = () => (process.env.PUBLIC_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/+$/, '');
/** Telegram webhook so'rovlarini tekshirish uchun maxfiy kalit (tokendan hosil qilinadi) */
const webhookSecret = () => crypto.createHash('sha256').update('edu-webhook:' + currentToken()).digest('hex').slice(0, 48);

const currentToken = () => data.settings.botToken || process.env.TELEGRAM_BOT_TOKEN || '';

export const botStatus = () => ({
  running: state.running,
  connected: state.connected,
  lastError: state.lastError,
  botUsername: data.settings.botUsername || '',
  botName: state.botName,
  hasToken: !!currentToken(),
  mode: state.mode || (WEBHOOK_MODE ? 'webhook' : 'polling'),
});

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmtDate = (iso) => iso.slice(0, 10).split('-').reverse().join('.');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const medal = (rank) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '🏅');
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
const BLANK = '⁣';
const SEP = '\n\n───────────\n\n';
const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const monthName = (ym) => `${MONTHS[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
const wd = (iso) => WEEKDAYS[new Date(iso + 'T12:00:00').getDay()];
const WD_SHORT = ['Ya', 'Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha'];
const wdShort = (iso) => WD_SHORT[new Date(iso + 'T12:00:00').getDay()];
const bar = (pct, len = 10) => {
  const f = Math.round(((pct || 0) / 100) * len);
  return '▓'.repeat(f) + '░'.repeat(len - f);
};

async function api(method, body, signal) {
  const token = currentToken();
  if (!token) throw new Error('Bot tokeni kiritilmagan');
  const res = await fetch(`${API}${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
    signal,
  });
  const json = await res.json().catch(() => ({}));
  if (!json.ok) throw new Error(json.description || `Telegram xatosi (${res.status})`);
  return json.result;
}

/* ───────────────────────── Klaviaturalar ───────────────────────── */

export const BTN = {
  today: '📅 Bugun', week: '🗓 Hafta', month: '📆 Oy', exams: '🥇 Imtihonlar',
  results: '📊 Natijalar', rating: '📈 Reyting', info: "📋 Ma'lumot", leaderboard: '🏆 Leaderboard',
  diary: '📒 Kundalik', marks: '🏫 Baholar',
  rewards: "🎁 Sovg'alar", add: "➕ Farzand qo'shish", logout: '🚪 Chiqish',
};

/** Farzandlaridan biri maktab sinfida bo'lsa, kundalik va baholar tugmasi ham chiqadi */
const mainKeyboard = (chatId) => ({
  keyboard: [
    ...(linkedStudents(chatId).some(classOf) ? [[{ text: BTN.diary }, { text: BTN.marks }]] : []),
    [{ text: BTN.today }, { text: BTN.week }],
    [{ text: BTN.month }, { text: BTN.exams }],
    [{ text: BTN.results }, { text: BTN.rating }],
    [{ text: BTN.info }, { text: BTN.leaderboard }],
    [{ text: BTN.rewards }, { text: BTN.add }],
    [{ text: BTN.logout }],
  ],
  resize_keyboard: true,
  is_persistent: true,
});
const REMOVE_KEYBOARD = { remove_keyboard: true };
const CANCEL_KEYBOARD = { keyboard: [[{ text: '❌ Bekor qilish' }]], resize_keyboard: true };

/* ───────────────────────── Yuborish navbati ───────────────────────── */

const queue = [];
let draining = null;

function logNotification(entry) {
  data.notifications.unshift({ id: uid(), createdAt: new Date().toISOString(), ...entry });
  if (data.notifications.length > 1000) data.notifications.length = 1000;
  save();
}

/** Telegram bitta xabarda 4096 belgidan ko'pini qabul qilmaydi: uzuni qator oxiridan bo'linadi (teglar bir qatorda yopiladi) */
function split(text, max = 3900) {
  const parts = [];
  let rest = text;
  while (rest.length > max) {
    const at = [rest.lastIndexOf(SEP, max), rest.lastIndexOf('\n', max), max].find((i) => i > 0);
    parts.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^\s*─*\s*/, '');
  }
  return [...parts, rest];
}

/** markup: 'main' | 'remove' | 'cancel' | undefined */
export function sendMessage(chatId, text, { studentId = null, type = 'info', markup } = {}) {
  const parts = split(text);
  parts.forEach((part, i) => queue.push({ chatId, text: part, studentId, type, ...(i === parts.length - 1 && { markup }) }));
  keepAlive(drain());
}

const MARKUPS = { main: mainKeyboard, remove: () => REMOVE_KEYBOARD, cancel: () => CANCEL_KEYBOARD };

function drain() {
  draining ||= drainLoop().finally(() => {
    draining = null;
    if (queue.length) keepAlive(drain());
  });
  return draining;
}

async function drainLoop() {
  while (queue.length) {
    const job = queue.shift();
    try {
      await api('sendMessage', {
        chat_id: job.chatId,
        text: job.text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        ...(job.markup ? { reply_markup: MARKUPS[job.markup](job.chatId) } : {}),
      });
      if (job.studentId) logNotification({ studentId: job.studentId, chatId: job.chatId, type: job.type, text: job.text, status: 'sent' });
    } catch (e) {
      if (job.studentId) logNotification({ studentId: job.studentId, chatId: job.chatId, type: job.type, text: job.text, status: 'failed', error: e.message });
      if (/blocked|chat not found|deactivated/i.test(e.message)) {
        for (const s of data.students) s.parents = (s.parents || []).filter((p) => p.chatId !== job.chatId);
        save();
      }
    }
    await sleep(45);
  }
}

export function notifyParents(student, text, type) {
  const parents = student.parents || [];
  if (!currentToken() || !parents.length) return 0;
  for (const p of parents) sendMessage(p.chatId, text, { studentId: student.id, type });
  return parents.length;
}

/* ───────────── Debounce: o'qituvchi tez-tez bosganda spam bo'lmasin ───────────── */

const pending = new Map();
function debounce(key, ms, fn) {
  let entry = pending.get(key);
  if (entry) clearTimeout(entry.timer);
  else {
    entry = {};
    entry.done = new Promise((resolve) => { entry.resolve = resolve; });
    pending.set(key, entry);
  }
  entry.timer = setTimeout(() => {
    pending.delete(key);
    exclusive(async () => { await sync(); fn(entry); })
      .catch((e) => console.error('Bildirishnoma xatosi:', e.message))
      .then(() => drain())
      .finally(entry.resolve);
  }, ms);
  keepAlive(entry.done);
  return entry;
}

const header = (student) => {
  const g = data.groups.find((x) => x.id === student.groupId);
  return `👤 <b>${esc(student.name)}</b>${g ? `\n${isClass(g) ? '🏫 Sinf' : '👥 Guruh'}: ${esc(g.name)}` : ''}`;
};

const rankLine = (student) => {
  const { rank, total } = rankOf(student);
  return rank ? `${medal(rank)} ${classOf(student) ? 'Sinfdagi' : 'Guruhdagi'} o'rni: <b>${rank}</b> / ${total}` : '';
};

export function onAttendance(student, date) {
  if (!data.settings.instantNotify) return;
  debounce(`att:${student.id}:${date}`, 6000, () => {
    const rec = findAttendance(student.id, date);
    if (!rec) return;
    const st = STATUS[rec.status];
    const text = [
      `📋 <b>Davomat</b> · ${fmtDate(date)}`, BLANK, header(student),
      `${st.emoji} Holat: <b>${st.label}</b>`,
      rec.note ? `📝 Izoh: ${esc(rec.note)}` : '',
    ].filter(Boolean).join('\n');
    notifyParents(student, text, 'attendance');
  });
}

export function onActivity(student, date) {
  if (!data.settings.instantNotify) return;
  debounce(`act:${student.id}:${date}`, 6000, () => {
    const rec = findActivity(student.id, date);
    if (!rec) return;
    const labels = ['', 'Juda past', 'Past', "O'rtacha", 'Yaxshi', "A'lo"];
    notifyParents(student, [
      `⭐ <b>Darsdagi faollik</b> · ${fmtDate(date)}`, BLANK, header(student),
      `${stars(rec.score)}  <b>${rec.score}/5</b> — ${labels[rec.score]}`,
    ].join('\n'), 'activity');
  });
}

export function onCoins(student, amount, reason) {
  if (!data.settings.instantNotify) return;
  const entry = debounce(`coin:${student.id}`, 5000, (e) => {
    const sum = e.sum;
    if (sum === 0) return;
    notifyParents(student, [
      `🪙 <b>Coin ${sum >= 0 ? "qo'shildi" : 'ayirildi'}</b>`, BLANK, header(student),
      `${sum >= 0 ? '➕' : '➖'} <b>${signed(sum)} coin</b>${e.reasons.length ? ` — ${esc([...new Set(e.reasons)].join(', '))}` : ''}`,
      `💰 Jami: <b>${student.coins} coin</b>`,
      rankLine(student),
    ].filter(Boolean).join('\n'), 'coins');
  });
  entry.sum = (entry.sum || 0) + amount;
  entry.reasons = [...(entry.reasons || []), ...(reason ? [reason] : [])];
}

export function onExamResult(student, exam) {
  if (!data.settings.instantNotify) return;
  debounce(`exam:${student.id}:${exam.id}`, 6000, () => {
    const score = exam.results?.[student.id];
    if (score == null) return;
    const pct = Math.round((score / exam.maxScore) * 100);
    const { rank, total } = examRank(exam, student.id);
    notifyParents(student, [
      `📝 <b>Imtihon natijasi</b>`, BLANK, header(student),
      `📚 ${esc(exam.title)} · ${fmtDate(exam.date)}`,
      `🎯 Ball: <b>${score} / ${exam.maxScore}</b>  (${pct}%)`,
      `${bar(pct)} ${pct}%`,
      rank ? `${medal(rank)} Imtihondagi o'rni: <b>${rank}</b> / ${total}` : '',
    ].filter(Boolean).join('\n'), 'exam');
  });
}

const money = (n) => `${String(n).replace(/\B(?=(\d{3})+$)/g, ' ')} so'm`;
const METHOD = { cash: 'Naqd', uzcard: 'Uzcard / Humo', visa: 'Visa / Mastercard', app: 'Payme / Click', bank: "Bank o'tkazmasi" };

/** To'lov qabul qilindi (no — chek raqami). Admin adashib kiritib, darrov bekor qilsa, xabar ketmaydi */
export function onPayment(student, no) {
  if (!data.settings.instantNotify) return;
  debounce(`pay:${student.id}:${no}`, 6000, () => {
    const rows = data.payments.filter((p) => p.studentId === student.id && p.no === no && !p.canceledAt);
    if (!rows.length) return;
    const x = receiptOf(rows);
    const left = paymentOf(student, rows[0].month).left;
    notifyParents(student, [
      "💳 <b>Oylik to'lov</b>", BLANK, header(student),
      `✅ ${x.months.map((m) => monthName(m.month)).join(', ')} uchun to'lov qabul qilindi`,
      x.amount != null ? `💰 Summa: <b>${money(x.amount)}</b> (${METHOD[x.method]})` : '',
      left ? `🔴 Yana <b>${money(left)}</b> qoldi` : '',
      `🧾 Chek № ${x.no}`,
    ].filter(Boolean).join('\n'), 'payment');
  });
}

/** Bot tokeni kiritilganmi: eslatma yuborsa bo'ladimi */
export const hasBot = () => !!currentToken();

const cardText = (card) => card.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');

/**
 * Oylik to'lov eslatmasi (admin «Qarzdorlarga eslatma» ni bosadi). items: bitta ota-onaning qarzdor farzandlari,
 * har biri { s, month, left, sum, debt, dueMonths }. Pastida markaz kiritgan karta, havola va izoh turadi.
 */
export function reminderText(items) {
  const { card, cardOwner, link, note } = payInfo();
  const site = publicUrl();
  const kids = items.map(({ s, month, left, sum, debt, dueMonths }) => [
    header(s),
    sum ? `🔴 ${monthName(month)}: yana <b>${money(left)}</b> qoldi` : `🔴 ${monthName(month)}: <b>${money(left)}</b> to'lanmagan`,
    debt > left ? `📌 Jami qarz: <b>${money(debt)}</b> (${dueMonths} oy)` : '',
  ].filter(Boolean).join('\n'));
  const how = [
    card && `💳 Karta: <code>${cardText(card)}</code>${cardOwner ? ` · ${esc(cardOwner)}` : ''}`,
    link && `📲 Payme / Click: ${esc(link)}`,
    note && `📝 ${esc(note)}`,
    site && `🌐 Batafsil: ${site}/payments`,
  ].filter(Boolean);
  return [
    "🔔 <b>Oylik to'lov eslatmasi</b>", BLANK, kids.join(`\n${BLANK}\n`),
    ...(how.length ? [BLANK, ...how] : []),
    BLANK, "To'lagan bo'lsangiz, bu xabarga e'tibor bermang.",
  ].join('\n');
}

/** Eslatmani yuboradi: bir ota-onaga bitta xabar, nechta farzandi qarzdor bo'lsa ham. Nechta chatga ketganini qaytaradi */
export function sendDebtReminders(items) {
  if (!currentToken()) return 0;
  const chats = new Map();
  for (const it of items) for (const p of it.s.parents || []) chats.set(p.chatId, [...(chats.get(p.chatId) || []), it]);
  for (const [chatId, kids] of chats) sendMessage(chatId, reminderText(kids), { studentId: kids[0].s.id, type: 'payment' });
  return chats.size;
}

/** Ota-ona yuborgan to'lov tasdiqlanmadi */
export function onPaymentRejected(student, p) {
  notifyParents(student, [
    "💳 <b>To'lov tasdiqlanmadi</b>", BLANK, header(student),
    `❌ ${money(p.amount)} (${METHOD[p.method]})`,
    p.note ? `📝 ${esc(p.note)}` : '',
  ].filter(Boolean).join('\n'), 'payment');
}

/* ───────────── Maktab ───────────── */

const MARK_ICON = { 5: '🟢', 4: '🔵', 3: '🟡', 2: '🔴' };

/** Jurnalga baho yoki «darsda bo'lmadi» qo'yildi */
export function onMark(student, courseId, date) {
  if (!data.settings.instantNotify) return;
  debounce(`mark:${student.id}:${courseId}:${date}`, 8000, () => {
    const rec = recordOf(courseId, date);
    const mark = rec?.marks?.[student.id];
    if (mark == null) return;
    const subject = esc(findCourse(courseId)?.subject || '');
    notifyParents(student, [
      mark === 'n' ? `🔴 <b>Darsda bo'lmadi</b> · ${fmtDate(date)}` : `📒 <b>Yangi baho</b> · ${fmtDate(date)}`, BLANK, header(student),
      mark === 'n' ? `📚 ${subject}` : `📚 ${subject}: ${MARK_ICON[mark]} <b>${mark}</b>${rec.test ? ' (nazorat ishi)' : ''}`,
      rec.topic ? `📖 Mavzu: ${esc(rec.topic)}` : '',
      rec.homework ? `🏠 Uyga vazifa: ${esc(rec.homework)}` : '',
    ].filter(Boolean).join('\n'), 'mark');
  });
}

/** Chorak baholari: o'qituvchi hammasini ketma-ket qo'yadi, ota-onaga fanlar bitta xabarda boradi */
export function onTermGrade(student, year, term) {
  if (!data.settings.instantNotify) return;
  debounce(`term:${student.id}:${year}:${term}`, 15000, () => {
    const rows = marksOf(student, year, term).filter((x) => x.final);
    if (!rows.length) return;
    notifyParents(student, [
      `🎓 <b>${term}-chorak baholari</b>`, BLANK, header(student), BLANK,
      ...rows.map((x) => `${MARK_ICON[x.final]} ${esc(x.subject)}: <b>${x.final}</b>`),
    ].join('\n'), 'mark');
  });
}

/** E'lon: bir ota-onaga bir marta, nechta farzandi bo'lsa ham. Yuborilganlar sonini qaytaradi */
export function sendNews(students, n) {
  if (!currentToken()) return 0;
  const chats = new Map();
  for (const s of students) for (const p of s.parents || []) if (!chats.has(p.chatId)) chats.set(p.chatId, s.id);
  for (const [chatId, studentId] of chats) sendMessage(chatId, [`📢 <b>${esc(n.title)}</b>`, n.text ? `\n${esc(n.text)}` : ''].filter(Boolean).join('\n'), { studentId, type: 'news' });
  return chats.size;
}

const lessonLine = (l) => [
  `${l.n ? `<b>${l.n}.</b> ${l.from} ` : '▫️ '}${esc(l.subject)}${l.mark === 'n' ? " — 🔴 bo'lmadi" : l.mark ? ` — ${MARK_ICON[l.mark]} <b>${l.mark}</b>` : ''}`,
  l.topic ? `     📖 ${esc(l.topic)}` : '',
  l.homework ? `     🏠 Uyga: ${esc(l.homework)}` : '',
].filter(Boolean).join('\n');
const NO_SCHOOL = "Bu bo'lim maktab o'quvchilari uchun.";

export function onRedemption(student, redemption) {
  const map = {
    pending: ["🎁 <b>Sovg'a so'raldi</b>", "⏳ So'rov admin tasdig'ini kutmoqda."],
    approved: ["🎉 <b>Sovg'a berildi!</b>", `✅ Tabriklaymiz! <b>−${redemption.cost} coin</b> sarflandi.`],
    rejected: ["🎁 <b>Sovg'a so'rovi rad etildi</b>", '❌ Coinlar saqlanib qoldi.'],
  };
  const [title, line] = map[redemption.status];
  notifyParents(student, [
    title, BLANK, header(student),
    `${redemption.emoji || '🎁'} ${esc(redemption.title)} — <b>${redemption.cost} coin</b>`,
    line,
    redemption.note ? `📝 ${esc(redemption.note)}` : '',
    `💰 Qolgan coin: <b>${student.coins || 0}</b>`,
  ].filter(Boolean).join('\n'), 'reward');
}

/** Kunlik to'liq hisobot */
export function dailyReport(student, date = today()) {
  const att = findAttendance(student.id, date);
  const act = findActivity(student.id, date);
  const coins = coinsOnDate(student.id, date);
  const stats = attendanceStats(student.id, 30);
  return [
    `📊 <b>Kunlik hisobot</b> · ${fmtDate(date)}`, BLANK, header(student), BLANK,
    `📋 Davomat: ${att ? `${STATUS[att.status].emoji} <b>${STATUS[att.status].label}</b>` : '— belgilanmagan'}`,
    `⭐ Faollik: ${act ? `${stars(act.score)} <b>${act.score}/5</b>` : '— baholanmagan'}`,
    `🪙 Bugun: <b>${signed(coins)} coin</b>  ·  Jami: <b>${student.coins || 0}</b>`,
    rankLine(student),
    ...(classOf(student) ? diaryDay(student, date).lessons.filter((l) => l.mark).map((l) => `📚 ${esc(l.subject)}: ${l.mark === 'n' ? "🔴 bo'lmadi" : `${MARK_ICON[l.mark]} <b>${l.mark}</b>`}`) : []),
    stats.total ? `${BLANK}\n📈 Oxirgi 30 kun: ✅ ${stats.present}  🟡 ${stats.excused}  🔴 ${stats.absent}  (${stats.rate}%)` : '',
  ].filter(Boolean).join('\n');
}

/* ───────────────────────── Menyu bo'limlari ───────────────────────── */

const SECTIONS = {
  [BTN.diary]: (s) => {
    if (!classOf(s)) return [header(s), BLANK, NO_SCHOOL].join('\n');
    const day = diaryDay(s, today());
    const next = nextSchoolDay(s);
    return [
      `📒 <b>Kundalik</b> · ${wd(day.date)}, ${fmtDate(day.date)}`, BLANK, header(s), BLANK,
      ...(day.lessons.length ? day.lessons.map(lessonLine) : [day.holiday ? "🏖 Ta'til" : "Bugun dars yo'q."]),
      ...(next ? [BLANK, `<b>📅 ${wd(next.date)}, ${fmtDate(next.date)}</b>`,
        ...next.lessons.map((l) => `${l.n}. ${esc(l.subject)}${l.prepare ? `\n     🏠 ${esc(l.prepare)}` : ''}`)] : []),
    ].join('\n');
  },

  [BTN.marks]: (s) => {
    if (!classOf(s)) return [header(s), BLANK, NO_SCHOOL].join('\n');
    const { year, term } = termAt();
    const rows = marksOf(s, year, term);
    const all = average(rows.flatMap((x) => x.marks.map((m) => m.mark)));
    return [
      `🏫 <b>Baholar</b> · ${term}-chorak`, BLANK, header(s), BLANK,
      ...rows.map((x) => `📚 <b>${esc(x.subject)}</b>${x.final ? `: chorak bahosi ${MARK_ICON[x.final]} <b>${x.final}</b>` : ''}\n     ${x.marks.length ? `${x.marks.slice(-12).map((m) => m.mark).join(' ')}  ·  o'rtacha <b>${x.avg}</b>` : "hali baho yo'q"}`),
      all ? `${BLANK}\n📈 Umumiy o'rtacha: <b>${all}</b>` : '',
    ].filter(Boolean).join('\n');
  },

  [BTN.today]: (s) => {
    const d = today();
    const att = findAttendance(s.id, d);
    const act = findActivity(s.id, d);
    const tx = data.coinTx.filter((t) => t.studentId === s.id && t.createdAt.slice(0, 10) === d);
    const exams = groupExams(s.groupId).filter((e) => e.date === d);
    return [
      `📅 <b>Bugun</b> · ${wd(d)}, ${fmtDate(d)}`, BLANK, header(s), BLANK,
      `📋 Davomat: ${att ? `${STATUS[att.status].emoji} <b>${STATUS[att.status].label}</b>` : '⏳ hali belgilanmagan'}`,
      `⭐ Faollik: ${act ? `${stars(act.score)} <b>${act.score}/5</b>` : '— baholanmagan'}`,
      `🪙 Bugungi coin: <b>${signed(tx.reduce((a, t) => a + t.amount, 0))}</b>`,
      ...tx.map((t) => `   ${t.amount > 0 ? '🟢' : '🔴'} ${signed(t.amount)} — ${esc(t.reason || 'Izohsiz')}`),
      ...exams.map((e) => `📝 Imtihon: ${esc(e.title)}${e.results?.[s.id] != null ? ` — <b>${e.results[s.id]}/${e.maxScore}</b>` : ''}`),
      `💰 Jami: <b>${s.coins || 0} coin</b>`,
    ].join('\n');
  },

  [BTN.week]: (s) => {
    const st = periodStats(s.id, isoDaysAgo(6), today());
    const actByDate = Object.fromEntries(st.activity.map((a) => [a.date, a.score]));
    return [
      `🗓 <b>Haftalik hisobot</b> · ${fmtDate(isoDaysAgo(6))} – ${fmtDate(today())}`, BLANK, header(s), BLANK,
      st.attendance.length
        ? st.attendance.map((a) => `${STATUS[a.status].emoji} ${wdShort(a.date)}, ${fmtDate(a.date).slice(0, 5)} — ${STATUS[a.status].label}${actByDate[a.date] ? `  ⭐${actByDate[a.date]}` : ''}`).join('\n')
        : "Bu hafta dars belgilanmagan.",
      BLANK,
      st.rate != null ? `📈 Davomat: <b>${st.rate}%</b>  ${bar(st.rate)}` : '',
      st.activityAvg != null ? `⭐ O'rtacha faollik: <b>${st.activityAvg}/5</b>` : '',
      `🪙 Coin: <b>+${st.coinsEarned}</b>${st.coinsLost ? ` / <b>${st.coinsLost}</b>` : ''}`,
    ].filter(Boolean).join('\n');
  },

  [BTN.month]: (s) => {
    const d = today();
    const from = d.slice(0, 8) + '01';
    const st = periodStats(s.id, from, d);
    return [
      `📆 <b>${MONTHS[+d.slice(5, 7) - 1]} oyi hisoboti</b>`, BLANK, header(s), BLANK,
      `📚 Darslar soni: <b>${st.attendance.length}</b>`,
      `✅ Keldi: <b>${st.present}</b>`,
      `🟡 Sababli: <b>${st.excused}</b>`,
      `🔴 Sababsiz: <b>${st.absent}</b>`,
      st.rate != null ? `📈 Davomat: <b>${st.rate}%</b>  ${bar(st.rate)}` : '',
      BLANK,
      st.activityAvg != null ? `⭐ O'rtacha faollik: <b>${st.activityAvg}/5</b>` : '',
      `🪙 Shu oy topilgan: <b>+${st.coinsEarned}</b>${st.coinsLost ? `  ·  ayirilgan: <b>${st.coinsLost}</b>` : ''}`,
      `💰 Jami coin: <b>${s.coins || 0}</b>`,
      rankLine(s),
    ].filter(Boolean).join('\n');
  },

  [BTN.exams]: (s) => {
    const list = groupExams(s.groupId);
    const upcoming = list.filter((e) => e.date > today()).reverse();
    const past = list.filter((e) => e.date <= today()).slice(0, 8);
    if (!list.length) return ['🥇 <b>Imtihonlar</b>', BLANK, header(s), BLANK, "Hozircha imtihonlar yo'q."].join('\n');
    return [
      '🥇 <b>Imtihonlar</b>', BLANK, header(s),
      upcoming.length ? `${BLANK}\n<b>⏳ Yaqinlashayotgan:</b>` : '',
      ...upcoming.map((e) => `🔜 ${fmtDate(e.date)} — ${esc(e.title)} (max ${e.maxScore})`),
      past.length ? `${BLANK}\n<b>✅ O'tkazilgan:</b>` : '',
      ...past.map((e) => {
        const sc = e.results?.[s.id];
        return `• ${fmtDate(e.date)} — ${esc(e.title)}: ${sc != null ? `<b>${sc}/${e.maxScore}</b>` : '<i>natija kiritilmagan</i>'}`;
      }),
    ].filter(Boolean).join('\n');
  },

  [BTN.results]: (s) => {
    const res = studentExamResults(s).filter((r) => r.score != null);
    if (!res.length) return ['📊 <b>Natijalar</b>', BLANK, header(s), BLANK, "Hali imtihon natijalari yo'q."].join('\n');
    const avg = Math.round(res.reduce((a, r) => a + r.percent, 0) / res.length);
    const best = res.reduce((a, r) => (r.percent > a.percent ? r : a));
    return [
      '📊 <b>Imtihon natijalari</b>', BLANK, header(s), BLANK,
      ...res.slice(0, 10).map((r) => `📝 <b>${esc(r.title)}</b> · ${fmtDate(r.date)}\n   🎯 ${r.score}/${r.maxScore} (${r.percent}%)  ${bar(r.percent, 8)}${r.rank ? `  ${medal(r.rank)} ${r.rank}/${r.total}` : ''}`),
      BLANK,
      `📈 O'rtacha natija: <b>${avg}%</b>`,
      `🏅 Eng yaxshi: <b>${esc(best.title)}</b> — ${best.percent}%`,
    ].join('\n');
  },

  [BTN.rating]: (s) => {
    const { rank } = rankOf(s);
    const lb = leaderboard(s.groupId);
    const idx = lb.findIndex((r) => r.id === s.id);
    const above = idx > 0 ? lb[idx - 1] : null;
    const st = attendanceStats(s.id, 30);
    const avg = avgActivity(s.id, 30);
    return [
      '📈 <b>Reyting</b>', BLANK, header(s), BLANK,
      rankLine(s),
      `💰 Coinlar: <b>${s.coins || 0}</b>`,
      above ? `⬆️ ${rank - 1}-o'ringa chiqish uchun yana <b>${above.coins - (s.coins || 0) + 1}</b> coin kerak` : rank === 1 ? `👑 ${classOf(s) ? 'Sinfda' : 'Guruhda'} birinchi o'rinda!` : '',
      BLANK,
      st.total ? `📋 Davomat (30 kun): <b>${st.rate}%</b>  ${bar(st.rate)}` : '',
      avg != null ? `⭐ Faollik (30 kun): <b>${avg}/5</b>` : '',
    ].filter(Boolean).join('\n');
  },

  [BTN.info]: (s) => {
    const p = studentProfile(s);
    const pay = paymentOf(s);
    const cls = classOf(s);
    return [
      "📋 <b>Ma'lumot</b>", BLANK,
      `👤 O'quvchi: <b>${esc(p.name)}</b>`,
      `${cls ? '🏫 Sinf' : '👥 Guruh'}: <b>${esc(p.groupName || '—')}</b>`,
      p.subject ? `📚 Fan: ${esc(p.subject)}` : '',
      p.teacherName ? `👨‍🏫 ${cls ? 'Sinf rahbari' : "O'qituvchi"}: ${esc(p.teacherName)}${p.teacherPhone ? ` (${esc(p.teacherPhone)})` : ''}` : '',
      p.schedule ? `🕒 Dars vaqti: ${esc(p.schedule)}` : '',
      p.room ? `🚪 Xona: ${esc(p.room)}` : '',
      cls ? `🕒 Darslar: ${bells()[0].from} dan` : '',
      pay.off ? '' : `💳 ${monthName(pay.month)} to'lovi: <b>${pay.paid ? "✅ to'langan" : pay.sum ? `🔴 yana ${money(pay.left)}` : "🔴 to'lanmagan"}</b>${!pay.paid && !pay.sum && pay.left ? ` (${money(pay.left)})` : ''}`,
      `🔑 Login: <code>${esc(p.login)}</code>`,
      `📅 O'qishni boshlagan: ${fmtDate(p.createdAt)}`,
    ].filter(Boolean).join('\n');
  },

  [BTN.leaderboard]: (s) => {
    const g = data.groups.find((x) => x.id === s.groupId);
    const lb = leaderboard(s.groupId);
    const me = lb.find((r) => r.id === s.id);
    const lines = lb.slice(0, 10).map((r) => {
      const row = `${r.rank <= 3 ? medal(r.rank) : `${r.rank}.`} ${esc(r.name)} — ${r.coins} 🪙`;
      return r.id === s.id ? `<b>${row}  ◀️</b>` : row;
    });
    if (me && me.rank > 10) lines.push('…', `<b>${me.rank}. ${esc(me.name)} — ${me.coins} 🪙  ◀️</b>`);
    return `🏆 <b>${esc(g?.name || 'Guruh')} — Leaderboard</b>\n${BLANK}\n${lines.join('\n')}`;
  },

  [BTN.rewards]: (s) => {
    const list = activeRewards();
    const avail = availableCoins(s);
    const mine = data.redemptions.filter((r) => r.studentId === s.id).slice(-5).reverse();
    const ST = { pending: '⏳', approved: '✅', rejected: '❌' };
    return [
      "🎁 <b>Sovg'alar va chegirmalar</b>", BLANK, header(s),
      `💰 Mavjud coin: <b>${avail}</b>`, BLANK,
      ...(list.length ? list.map((r) => {
        const ok = avail >= r.cost;
        return `${r.emoji || '🎁'} <b>${esc(r.title)}</b> — ${r.cost} 🪙 ${ok ? '✅' : `<i>(yana ${r.cost - avail})</i>`}`;
      }) : ["Hozircha sovg'alar yo'q."]),
      mine.length ? `${BLANK}\n<b>So'rovlar:</b>` : '',
      ...mine.map((r) => `${ST[r.status]} ${esc(r.title)} — ${r.cost} 🪙 · ${fmtDate(r.createdAt)}`),
      BLANK,
      "<i>Sovg'ani o'quvchi o'z kabinetidan so'raydi, admin tasdiqlaydi.</i>",
    ].filter(Boolean).join('\n');
  },
};

/* ───────────────────────── Login / parol orqali kirish ───────────────────────── */

// chatId -> { step: 'login'|'password', login, fails, blockedUntil } — bazada saqlanadi
const sessions = {
  get(chatId) {
    const s = data.botSessions.find((x) => x.id === String(chatId));
    if (!s) return undefined;
    const { id, updatedAt, ...rest } = s;
    return rest;
  },
  set(chatId, value) {
    const rec = { ...value, id: String(chatId), updatedAt: new Date().toISOString() };
    const i = data.botSessions.findIndex((x) => x.id === rec.id);
    if (i >= 0) data.botSessions[i] = rec; else data.botSessions.push(rec);
    // 30 kundan eski sessiyalarni tozalash
    const old = new Date(Date.now() - 30 * 864e5).toISOString();
    for (let k = data.botSessions.length - 1; k >= 0; k--) if (data.botSessions[k].updatedAt < old) data.botSessions.splice(k, 1);
    save();
  },
  delete(chatId) {
    const i = data.botSessions.findIndex((x) => x.id === String(chatId));
    if (i >= 0) { data.botSessions.splice(i, 1); save(); }
  },
};

const linkedStudents = (chatId) =>
  data.students.filter((s) => s.active !== false && (s.parents || []).some((p) => p.chatId === chatId));

function askLogin(chatId, again = false) {
  const prev = sessions.get(chatId) || {};
  sessions.set(chatId, { ...prev, step: 'login' });
  sendMessage(chatId, again
    ? '👤 <b>Loginni</b> kiriting:'
    : [
      '👋 <b>Assalomu alaykum!</b>', BLANK,
      "Bu bot orqali farzandingizning o'qishini real vaqtda kuzatasiz:",
      '• 📋 Davomat (keldi / sababli / sababsiz)',
      '• 📒 Maktabdagi baholar va uyga vazifa',
      '• ⭐ Darsdagi faollik va 🥇 imtihonlar',
      '• 🪙 Coinlar, 🏆 reyting va 🎁 sovg\'alar', BLANK,
      "🔐 Kirish uchun administrator bergan <b>login</b> va <b>parol</b> kerak.",
      "O'zingizning loginingiz ham, farzandingizniki ham bo'ladi.", BLANK,
      '👤 <b>Loginni</b> kiriting:',
    ].join('\n'), { markup: linkedStudents(chatId).length ? 'cancel' : 'remove' });
}

function welcomeLinked(chatId, students) {
  sendMessage(chatId, [
    '✅ <b>Muvaffaqiyatli kirdingiz!</b>', BLANK,
    students.map(SECTIONS[BTN.rating]).join(SEP), BLANK,
    "Endi davomat, faollik, coin va imtihon natijalari haqida xabarlar shu yerga <b>real vaqtda</b> keladi.",
    "Quyidagi menyudan kerakli bo'limni tanlang 👇",
  ].join('\n'), { markup: 'main' });
}

async function handleLoginFlow(msg, sess) {
  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();

  if (sess.blockedUntil && Date.now() < sess.blockedUntil) {
    const min = Math.ceil((sess.blockedUntil - Date.now()) / 60000);
    sendMessage(chatId, `⛔ Juda ko'p noto'g'ri urinish. ${min} daqiqadan so'ng qayta urinib ko'ring.`);
    return;
  }

  if (sess.step === 'login') {
    sessions.set(chatId, { ...sess, step: 'password', login: text.toLowerCase() });
    sendMessage(chatId, '🔑 Endi <b>parolni</b> kiriting:');
    return;
  }

  if (sess.step === 'password') {
    // Parol yozilgan xabarni chatdan o'chiramiz (xavfsizlik uchun)
    api('deleteMessage', { chat_id: chatId, message_id: msg.message_id }).catch(() => {});
    const student = data.students.find((s) => s.active !== false && s.login === sess.login);
    const parent = !student && data.users.find((u) => u.role === 'parent' && u.active !== false && u.username === sess.login);
    const hash = (student || parent)?.passwordHash;
    if (!hash || !(await bcrypt.compare(text, hash))) {
      const fails = (sess.fails || 0) + 1;
      const blockedUntil = fails >= 5 ? Date.now() + 10 * 60e3 : 0;
      sessions.set(chatId, { step: 'login', fails: blockedUntil ? 0 : fails, blockedUntil });
      sendMessage(chatId, blockedUntil
        ? "⛔ 5 marta noto'g'ri kiritildi. 10 daqiqadan so'ng qayta urinib ko'ring."
        : `❌ Login yoki parol noto'g'ri (${fails}/5).\n\n👤 Loginni qaytadan kiriting:`);
      return;
    }
    sessions.delete(chatId);
    const students = student ? [student] : childrenOf(parent);
    if (!students.length) {
      sendMessage(chatId, "ℹ️ Hisobingizga hali farzand biriktirilmagan. O'quv markaz administratoriga ayting.", { markup: 'remove' });
      return;
    }
    for (const s of students) {
      s.parents = s.parents || [];
      if (s.parents.some((p) => p.chatId === chatId)) continue;
      s.parents.push({
        chatId,
        name: [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' '),
        username: msg.from?.username || '',
        linkedAt: new Date().toISOString(),
        ...(parent && { accountId: parent.id }), // hisobdagi farzandlar o'zgarsa, accounts.js shu belgi bo'yicha moslaydi
      });
    }
    save();
    welcomeLinked(chatId, students);
  }
}

async function handleMessage(msg) {
  if (msg.chat.type !== 'private') return;
  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();
  if (!text) return;

  const kids = linkedStudents(chatId);

  if (text === '/start' || text.startsWith('/start ')) {
    if (kids.length) {
      sessions.delete(chatId);
      sendMessage(chatId, `👋 Xush kelibsiz!\n${BLANK}\n${kids.map((s) => SECTIONS[BTN.rating](s)).join(SEP)}`, { markup: 'main' });
    } else askLogin(chatId);
    return;
  }

  if (text === '❌ Bekor qilish' || text === '/cancel') {
    sessions.delete(chatId);
    if (kids.length) sendMessage(chatId, 'Bekor qilindi.', { markup: 'main' });
    else askLogin(chatId, true);
    return;
  }

  if (text === BTN.add || text === '/add') {
    askLogin(chatId, true);
    sendMessage(chatId, "Boshqa farzandingizni qo'shish uchun uning login va parolini kiriting.", { markup: 'cancel' });
    return;
  }

  if (text === BTN.logout || text === '/logout' || text === '/stop') {
    for (const s of kids) s.parents = s.parents.filter((p) => p.chatId !== chatId);
    save();
    sessions.delete(chatId);
    sendMessage(chatId, "🚪 Siz tizimdan chiqdingiz va xabarnomalar to'xtatildi.\n\nQayta kirish uchun /start bosing.", { markup: 'remove' });
    return;
  }

  const sess = sessions.get(chatId);
  if (sess?.step || !kids.length) {
    if (!sess) return askLogin(chatId);
    return handleLoginFlow(msg, sess);
  }

  const section = SECTIONS[text];
  if (section) {
    sendMessage(chatId, kids.map(section).join(SEP), { markup: 'main' });
    return;
  }

  sendMessage(chatId, "Quyidagi menyudan kerakli bo'limni tanlang 👇", { markup: 'main' });
}

/* ───────────────────────── Long polling ───────────────────────── */

const COMMANDS = {
  commands: [
    { command: 'start', description: 'Boshlash / kirish' },
    { command: 'add', description: "Farzand qo'shish" },
    { command: 'logout', description: 'Chiqish' },
  ],
};

async function identify() {
  const me = await api('getMe');
  state.botName = me.first_name;
  if (data.settings.botUsername !== me.username) {
    data.settings.botUsername = me.username;
    save();
  }
  return me;
}

/** Webhook rejimi: Telegram xabarlarni shu serverga yuboradi */
async function startWebhook() {
  state.mode = 'webhook';
  const base = publicUrl();
  try {
    if (process.env.VERCEL_ENV === 'preview') throw new Error("Preview deploy: bot faqat production'da ulanadi");
    if (!base) throw new Error('Sayt manzili aniqlanmadi (PUBLIC_URL)');
    const me = await identify();
    const url = base + WEBHOOK_PATH;
    await api('setWebhook', {
      url, secret_token: webhookSecret(), allowed_updates: ['message'], max_connections: 20,
    });
    await api('setMyCommands', COMMANDS).catch(() => {});
    state.connected = true;
    state.running = true;
    console.log(`🤖 Telegram bot (webhook): @${me.username} → ${url}`);
  } catch (e) {
    state.lastError = e.message;
    console.error('Telegram bot xatosi:', e.message);
  }
  return botStatus();
}

let ensured = null;
/** Vercel: har nusxada bir marta — webhook to'g'ri o'rnatilganini tekshiradi */
export function ensureBot() {
  if (!WEBHOOK_MODE) return Promise.resolve(botStatus());
  ensured ||= (async () => {
    if (!currentToken()) { state.running = state.connected = false; return botStatus(); }
    try {
      const info = await api('getWebhookInfo');
      if (info.url && info.url === publicUrl() + WEBHOOK_PATH) {
        await identify();
        state.mode = 'webhook';
        state.running = state.connected = true;
        const recent = info.last_error_date && Date.now() / 1000 - info.last_error_date < 600;
        state.lastError = recent ? info.last_error_message || '' : '';
        return botStatus();
      }
    } catch (e) {
      state.lastError = e.message;
      return botStatus();
    }
    return startWebhook();
  })();
  ensured.then((st) => { if (!st.running) ensured = null; }); // xato bo'lsa keyingi safar qayta urinadi
  return ensured;
}

/** POST /api/telegram/webhook */
export async function handleWebhook(req, res) {
  if (!currentToken() || req.get('x-telegram-bot-api-secret-token') !== webhookSecret()) {
    return res.status(401).json({ ok: false });
  }
  const update = req.body || {};
  if (update.message) {
    try { await handleMessage(update.message); } catch (e) { console.error('Bot handler:', e); }
  }
  res.json({ ok: true });
}

export async function startBot() {
  const gen = ++state.generation;
  state.running = false;
  state.connected = false;
  state.lastError = '';
  ensured = null;
  if (!currentToken()) return botStatus();
  if (WEBHOOK_MODE) {
    const st = await startWebhook();
    if (st.running) ensured = Promise.resolve(st);
    return st;
  }

  state.mode = 'polling';
  try {
    const me = await identify();
    // Bot internetdagi serverda (webhook) ishlayotgan bo'lsa, uni buzmaymiz
    const info = await api('getWebhookInfo');
    if (info.url && process.env.TELEGRAM_FORCE_POLLING !== 'true') {
      state.lastError = `Bot internetdagi serverda ishlayapti (${new URL(info.url).host}). Bu yerda bot o'chiq.`;
      console.log('🤖 ' + state.lastError);
      return botStatus();
    }
    if (info.url) await api('deleteWebhook', { drop_pending_updates: false });
    await api('setMyCommands', COMMANDS).catch(() => {});
    state.connected = true;
    state.running = true;
    console.log(`🤖 Telegram bot ishga tushdi: @${me.username}`);
  } catch (e) {
    state.lastError = e.message;
    console.error('Telegram bot xatosi:', e.message);
    return botStatus();
  }

  (async () => {
    let offset = 0;
    while (gen === state.generation) {
      try {
        const updates = await api('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] });
        state.connected = true;
        state.lastError = '';
        for (const u of updates) {
          offset = u.update_id + 1;
          if (gen !== state.generation) break;
          if (u.message) handleMessage(u.message).catch((e) => console.error('Bot handler:', e));
        }
      } catch (e) {
        if (gen !== state.generation) break;
        state.connected = false;
        state.lastError = e.message;
        // Bot internetdagi serverga (webhook) o'tkazilgan — bu yerda to'xtaymiz
        if (/webhook is active/i.test(e.message)) {
          state.running = false;
          state.lastError = "Bot internetdagi serverda ishlayapti. Bu yerda bot o'chiq.";
          console.log('🤖 ' + state.lastError);
          break;
        }
        // 409: boshqa joyda ham shu bot ishlayapti
        await sleep(/409|Conflict/.test(e.message) ? 10000 : 4000);
      }
    }
  })();

  return botStatus();
}

export function stopBot() {
  state.generation++;
  state.running = false;
  state.connected = false;
}
