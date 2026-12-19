/*
 * O'rnatilgan ilova (bosh ekrandagi sayt, Android APK yoki App Store'dagi iPhone ilovasi) yangilash tugmasisiz kunlab xotirada turadi va saytning
 * eski versiyasi ochiq qoladi. Shuning uchun ilovaga qaytilganda saytda yangi versiya chiqqanmi, tekshiriladi:
 * chiqqan bo'lsa va foydalanuvchi hech narsa yozmayotgan bo'lsa, sahifa o'zi yangilanadi.
 * Versiyani index.html'dagi /assets/ fayllari nomidan bilamiz: Vite har build'da ularga yangi nom beradi.
 */

const AWAY = 60e3; // shuncha vaqt boshqa ilovada bo'lsa, qaytganda tekshiriladi
const GUARD = 'panel_reload_for'; // qaysi versiya uchun yangilangan: yana farq chiqsa, aylanib qolmaydi
const SKIP = new Set(['checkbox', 'radio', 'hidden', 'range', 'color', 'file', 'button', 'submit', 'reset', 'image']);

const assets = (doc) => [...doc.querySelectorAll('script[src], link[href]')]
  .map((el) => el.getAttribute('src') || el.getAttribute('href'))
  .filter((url) => url.startsWith('/assets/'))
  .sort()
  .join(' ');

// Modul o'qilayotgan paytda olinadi: keyin Vite tilga va sahifalarga o'z <link> larini qo'shadi
const mine = assets(document);
const typed = new Set(); // foydalanuvchi o'zi yozgan maydonlar (oldindan to'ldirilganlari hisobga kirmaydi)

function busy() {
  if (document.querySelector('.overlay, .drawer')) return true; // oyna yoki menyu ochiq
  for (const el of typed) {
    if (!el.isConnected) typed.delete(el);
    else if (el.value.trim()) return true; // yozilgan matn yo'qolmasin
  }
  return false;
}

async function check() {
  if (!navigator.onLine) return;
  let live = '';
  try {
    const res = await fetch('/', { cache: 'no-store' });
    if (!res.ok) return;
    live = assets(new DOMParser().parseFromString(await res.text(), 'text/html'));
  } catch {
    return; // internet uzildi: keyingi safar
  }
  // Wi-Fi'ning kirish sahifasi kabi begona HTML'da bizning fayllar bo'lmaydi
  if (!live || live === mine || sessionStorage.getItem(GUARD) === live || document.hidden || busy()) return;
  sessionStorage.setItem(GUARD, live);
  window.location.reload();
}

export function watchUpdates() {
  if (!mine) return; // dev server: fayllar /src/ dan keladi
  let hiddenAt = document.hidden ? Date.now() : 0;
  document.addEventListener('input', (e) => {
    const el = e.target;
    if ((el instanceof HTMLInputElement && !SKIP.has(el.type)) || el instanceof HTMLTextAreaElement) typed.add(el);
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > AWAY) check();
  });
}
