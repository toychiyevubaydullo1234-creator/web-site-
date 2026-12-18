/*
 * npm run i18n: koddagi t('...') matnlaridan qaysi biri ru.json yoki en.json da yo'qligini,
 * server xatolari va fan nomlaridan qaysi biri tarjima qilinmaganini va {0} o'rinlari mos kelmaganini ko'rsatadi.
 */
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const files = (dir) => readdirSync(new URL(dir, import.meta.url), { recursive: true }).filter((f) => /\.jsx?$/.test(f)).map((f) => dir + f.replaceAll('\\', '/'));
const unquote = (s) => s.slice(1, -1).replace(/\\(.)/g, '$1');
const STRING = `'(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*"`;

const wanted = new Map(); // matn -> qayerda
for (const f of files('../src/')) {
  if (f.includes('/i18n/')) continue;
  const code = read(f);
  for (const [, s] of code.matchAll(new RegExp(`\\bt\\((${STRING})`, 'g'))) wanted.set(unquote(s), f);
  // Coin sabablari ro'yxatda o'zbekcha turadi, t(sabab) bilan chiqadi
  for (const [, list] of code.matchAll(/const REASONS_\w+ = \[(.*?)\];/g)) for (const [s] of list.matchAll(new RegExp(STRING, 'g'))) wanted.set(unquote(s), f);
}
const dashed = (f) => (f.endsWith('school-routes.js') ? '|return (?=.[^\'"`]* )|=> (?=`)' : ''); // sinf va fan tekshiruvlari matnni qaytaradi
for (const f of files('../../server/src/')) {
  for (const [, s] of read(f).matchAll(new RegExp(`(?:error: |UserError\\(|new Error\\(|throw bad\\(|bad\\(res, ${dashed(f)})(${STRING}|\`[^\`]+\`)`, 'g'))) {
    let n = 0;
    wanted.set(s[0] === '`' ? s.slice(1, -1).replace(/\$\{(?:[^{}]|\{[^}]*\})+\}/g, () => `{${n++}}`) : unquote(s), f);
  }
}

// Fanlar va hafta kunlari bazada va serverda o'zbekcha turadi, t(fan) bilan chiqadi
for (const [, s] of read('../../server/src/school.js').match(/const PLAN = \{[\s\S]*?\n\};/)[0].matchAll(new RegExp(`\\[(${STRING}), \\d`, 'g'))) wanted.set(unquote(s), 'server/src/school.js');
for (const [s] of read('../../server/src/school-routes.js').match(/const DAY_NAMES = .*/)[0].matchAll(/'\w+'/g)) wanted.set(unquote(s), 'server/src/school-routes.js');

const holes = (s) => [...new Set(s.match(/\{\d\}/g))].sort().join();
let bad = 0;
for (const [code, forms] of [['ru', 3], ['en', 2]]) {
  const texts = JSON.parse(read(`../src/i18n/${code}.json`));
  for (const [text, where] of wanted) {
    const found = texts[text];
    if (!found) console.log(`${code}: tarjimasi yo'q: «${text}» (${where})`);
    else if (Array.isArray(found) && found.length !== forms) console.log(`${code}: ${forms} ta shakl kerak: «${text}»`);
    else if ([found].flat().some((v) => holes(v).split(',').some((h) => !holes(text).includes(h)))) console.log(`${code}: {0} o'rni mos emas: «${text}»`);
    else continue;
    bad++;
  }
}
console.log(bad ? `${bad} ta kamchilik` : `${wanted.size} ta matn, hammasi tarjima qilingan`);
process.exitCode = bad ? 1 : 0;
