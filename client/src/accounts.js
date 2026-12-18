import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { GraduationCap, ShieldCheck, UserSquare2, UsersRound } from 'lucide-react';
import { t } from './i18n';
import { api } from './api';
import { BRAND } from './components/Logo';
import { useFetch } from './components/ui';

/** Hisob turlari (ro'yxatdagi tartibda). minPassword server/src/accounts.js bilan bir xil */
export const ROLES = {
  admin: { label: t('Administrator'), plural: t('Administratorlar'), short: t('Admin'), icon: ShieldCheck, minPassword: 6 },
  teacher: { label: t("O'qituvchi"), plural: t("O'qituvchilar"), short: t("O'qituvchi"), icon: UserSquare2, minPassword: 6 },
  parent: { label: t('Ota-ona'), plural: t('Ota-onalar'), short: t('Ota-ona'), icon: UsersRound, minPassword: 6 },
  student: { label: t("O'quvchi"), plural: t("O'quvchilar"), short: t("O'quvchi"), icon: GraduationCap, minPassword: 4 },
};

export const firstName = (name) => name.trim().split(/\s+/)[0];

/** Ism yonidagi qisqa izoh: guruh, fan, farzandlari yoki telefon */
export function contextOf(a) {
  if (a.role === 'student') return a.groupName || t('Guruhsiz');
  if (a.role === 'teacher') return a.subject || '';
  if (a.role === 'parent') return a.children.length === 1 ? a.children[0].name : a.children.map((c) => firstName(c.name)).join(', ') || t('Farzandi biriktirilmagan');
  return a.phone || '';
}

export const isTouch = window.matchMedia('(pointer: coarse)').matches;

/* ───────────── Login va parol ───────────── */

const CYRILLIC = {
  а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q',
  л: 'l', м: 'm', н: 'n', о: 'o', ў: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ҳ: 'h', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
};
const latin = (s = '') => [...s.toLowerCase()].map((c) => CYRILLIC[c] ?? c).join('');

/** Qidiruv uchun: katta-kichik harf, kirill-lotin va o' belgisi farq qilmaydi */
export const searchKey = (s) => latin(s).replace(/['`‘’ʻʼ]/g, '');

/** Ismdan tayyor login: "Ali Valiyev" -> "ali.v", band bo'lsa "ali.v2" (serverdagi makeLogin qoidasi) */
export function suggestLogin(name, taken) {
  const word = (w) => latin(w).replace(/[^a-z0-9]/g, '');
  const parts = name.trim().split(/\s+/);
  const first = word(parts[0]);
  if (!first) return '';
  const initial = word(parts[1])[0];
  const base = (first + (initial ? '.' + initial : '')).slice(0, 30).padEnd(3, '1');
  let login = base, n = 2;
  while (taken?.has(login)) login = base + n++;
  return login;
}

/** Yozish paytida loginni ruxsat etilgan belgilarga keltiradi */
export const cleanLogin = (v) => latin(v).replace(/\s+/g, '.').replace(/[^a-z0-9_.]/g, '').slice(0, 40);

export function loginProblem(login, taken) {
  if (login.length < 3) return t('Kamida 3 ta belgi');
  if (taken?.has(login)) return t('Bu login band');
  return '';
}

export function passwordProblem(password, role) {
  if (password.length < ROLES[role].minPassword) return t('Kamida {0} ta belgi', ROLES[role].minPassword);
  if (password !== password.trim()) return t("Boshida yoki oxirida bo'sh joy bor");
  return '';
}

/** Tayyor parol: o'quvchi va ota-onaga 6 xonali raqam, xodimga k7mq-4xwp ko'rinishida */
export function makePassword(role) {
  const pick = (abc, n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => abc[x % abc.length]).join('');
  if (role === 'student' || role === 'parent') return pick('123456789', 1) + pick('0123456789', 5);
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return `${pick(abc, 4)}-${pick(abc, 4)}`;
}

/** Topish oson parol haqida ogohlantirish uchun (taqiqlamaydi) */
export const isEasyPassword = (password, login) =>
  /^(.)\1+$/.test(password)
  || '01234567890 09876543210'.includes(password)
  || /^(parol|password|qwerty|admin|teacher|student|parent)/i.test(password)
  || password.toLowerCase() === login;

/* ───────────── Ulashish ───────────── */

export function credentialsText({ name, role, login, password, self }, botUsername) {
  return [
    `${BRAND}: ${name} (${ROLES[role].label.toLowerCase()})`,
    t('Login: {0}', login),
    password && t('Parol: {0}', password),
    t('Kirish: {0}', window.location.origin),
    role === 'parent' && botUsername && t('Telegram bot: https://t.me/{0} (login va parol shu)', botUsername),
    !self && t("Telefonga o'rnatish: saytni oching va «Telefonga ilova qilib o'rnatish» tugmasini bosing"),
  ].filter(Boolean).join('\n');
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // http manzil yoki eski brauzer: clipboard API yo'q
    const el = Object.assign(document.createElement('textarea'), { value: text });
    el.style.cssText = 'position:fixed;opacity:0';
    document.body.append(el);
    el.select();
    document.execCommand('copy');
    el.remove();
  }
}

/* ───────────── Ma'lumot va oyna holati ───────────── */

export function useAccounts() {
  const { data, setData, error, reload } = useFetch(() => api.get('/accounts'), []);
  return {
    accounts: data,
    error,
    reload,
    put: (a) => setData((list) => [...(list || []).filter((x) => x.id !== a.id), a]),
    // O'quvchi o'chsa, u ota-onasining hisobidan ham chiqadi: ro'yxat serverdan yangilanadi
    drop: (id) => { setData((list) => list.filter((x) => x.id !== id)); reload(true); },
  };
}

/**
 * Ochiq oyna manzilda turadi: ?new=teacher, ?new=parent&child=..., ?id=..., ?id=...&do=password.
 * Shuning uchun telefondagi "orqaga" tugmasi ilovadan chiqarmaydi, bir qadam orqaga qaytaradi.
 * Nechta qadam ochilgani tarixda state.sheet da sanaladi; boshqa sahifadan havola state={{ sheet: 1 }} bilan beriladi.
 */
export function useSheet() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { key, state } = useLocation();
  const depth = state?.sheet || 0;
  const id = params.get('id');
  const role = params.get('new');
  const step = params.get('do');
  const url = (next) => {
    const p = new URLSearchParams(params);
    ['new', 'child', 'id', 'do'].forEach((k) => p.delete(k));
    Object.entries(next).forEach(([k, v]) => p.set(k, v));
    return { search: p.toString() };
  };
  return {
    key, id, step,
    child: params.get('child'), // ota-ona hisobi shu o'quvchi uchun ochilyapti
    create: role && (ROLES[role] ? role : 'student'),
    open: (next) => nav(url(next), { state: { sheet: depth + 1 } }),
    back: () => (depth ? nav(-1) : nav(url(step ? { id } : {}), { replace: true })),
    close: () => (depth ? nav(-depth) : nav(url({}), { replace: true })),
  };
}
