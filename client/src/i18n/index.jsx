/*
 * Til. Kodda matnlar o'zbekcha yoziladi: t("Saqlash"), t("{0} ta o'quvchi", n). Ruscha va inglizchasi shu matn
 * kaliti bilan ru.json va en.json da turadi; tarjimasi topilmasa, o'zbekchasi chiqadi.
 * Son bilan o'zgaradigan so'zlar ro'yxat bo'lib yoziladi: ru [bitta, 2–4, 5+], en [bitta, ko'p].
 * Tarjimasi yo'q matnlarni topish: npm run i18n --prefix client
 *
 * Til ilova ochilganda bir marta o'qiladi (main.jsx), almashtirilganda sahifa qayta yuklanadi.
 */

import { Fragment } from 'react';

const KEY = 'panel_lang';

export const LANGS = [
  { code: 'uz', short: 'UZ', name: "O'zbekcha" },
  { code: 'ru', short: 'RU', name: 'Русский' },
  { code: 'en', short: 'EN', name: 'English' },
];

const saved = localStorage.getItem(KEY);
export let lang = LANGS.some((l) => l.code === saved) ? saved : 'uz';
let texts = {};

export async function loadTexts() {
  try {
    if (lang === 'ru') texts = (await import('./ru.json')).default;
    if (lang === 'en') texts = (await import('./en.json')).default;
  } catch {
    lang = 'uz'; // tarjima yuklanmadi: hech bo'lmasa o'zbekchasi ochilsin
  }
  document.documentElement.lang = lang;
}

export function setLang(code) {
  if (code === lang) return;
  localStorage.setItem(KEY, code);
  window.location.reload();
}

const FORMS = { ru: ['one', 'few', 'many'], en: ['one', 'other'] };
function pick(forms, args) {
  const n = args.find((a) => a !== '' && Number.isFinite(Number(a))); // birinchi son
  const i = FORMS[lang].indexOf(new Intl.PluralRules(lang).select(Math.abs(Number(n)) || 0));
  return forms[i < 0 ? forms.length - 1 : i];
}
const fill = (text, args) => text.replace(/\{(\d)\}/g, (_, i) => args[i] ?? '');

export function t(text, ...args) {
  if (!text) return text;
  const found = texts[text] ?? text;
  return fill(Array.isArray(found) ? pick(found, args) : found, args);
}

/** Ichida havola yoki kod bo'lgan matn: rich(t("{0} ni oching"), <a…/>) */
export const rich = (text, ...nodes) => text.split(/\{(\d)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[part]}</Fragment> : part));

/** Serverdan kelgan tayyor o'zbekcha matn (xatolar): ichidagi sonlar {0} o'rniga topiladi */
export function tServer(message) {
  if (lang === 'uz' || texts[message]) return t(message);
  for (const key of Object.keys(texts)) {
    if (!key.includes('{0}')) continue;
    const m = message.match(new RegExp(`^${key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)')}$`));
    if (m && (m[1].length < 40 || key.length > 30)) return t(key, ...m.slice(1).map(tServer)); // ichidagi hafta kuni yoki xabar ham tarjima bo'ladi
  }
  return message;
}
