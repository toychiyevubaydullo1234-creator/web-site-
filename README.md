# Interactive Education: o'quv markaz platformasi

React + Node.js asosidagi o'quv markaz boshqaruv tizimi: admin, o'qituvchi, ota-ona va o'quvchi panellari, coin tizimi, rangli davomat va ota-onalarga real vaqtda xabar yuboradigan Telegram bot.

## Imkoniyatlar

**Admin paneli**
- Bosh sahifa: statistika, haftalik davomat grafigi, top o'quvchilar
- **Hisoblar**: o'quvchi, ota-ona, o'qituvchi va admin hisobini qo'shish, login va parolni almashtirish, o'chirish; qidiruv va filtrlar
- **Ota-onalar**: ota-ona hisoblari va ota-onasiga hali hisob ochilmagan o'quvchilar ro'yxati
- **To'lovlar**: oy bo'yicha kim to'lagan, kim to'lamagan; «To'landi» bir bosishda belgilaydi, bekor qilsa bo'ladi. O'qituvchiga ko'rinmaydi
- O'qituvchilar: guruhlari va o'quvchilari soni bilan ro'yxat
- Guruhlar: yaratish, o'qituvchi biriktirish, rang, jadval, xona
- O'quvchilar: qidiruv, filtr, saralash
- Telegram bot: tokenni kiritish, real vaqt xabarlarini yoqish/o'chirish, xabarlar jurnali

**O'qituvchi paneli** (faqat o'z guruhlarini ko'radi)
- **Dars jurnali**: har bir o'quvchi uchun bitta qatorda
  - Davomat: 🟢 Keldi · 🟡 Sababli · 🔴 Sababsiz
  - Darsdagi faollik: 1–5 yulduz
  - Coin: −1 / +1 / +5 yoki sabab bilan istalgan miqdor
- "Barchasi keldi": belgilanmaganlarni bir bosishda "Keldi" qiladi
- Reyting: shohsupa (top 3) va to'liq jadval
- Davomat tarixi: oylik rangli jadval
- Yangi guruh va o'quvchi qo'shish

**Login va parol** (faqat administrator beradi va almashtiradi)
- Admin panel → **Hisoblar** → "Hisob qo'shish": ism yozilganda login (masalan `aziza.t`) va parol tayyor chiqadi, o'zgartirsa ham bo'ladi
- Tayyor login va parolni "Ulashish" yoki "Nusxalash" orqali egasiga yuborish mumkin
- Parol bazada faqat xesh ko'rinishida saqlanadi va faqat berilgan paytda ko'rsatiladi; unutilsa "Yangi parol berish" bosiladi
- Parol almashganda hisob ochiq turgan qurilmalardan chiqib ketadi. Admin o'z login yoki parolini almashtirsa, hozirgi paroli so'raladi
- O'qituvchi o'quvchi qo'sha oladi, lekin parol bera olmaydi: bunday o'quvchilar admin bosh sahifasida va "Parolsiz" filtrida ko'rinadi
- Ota-ona hisobiga farzandi (yoki bir nechta farzandi) biriktiriladi. Ismi va telefoni o'quvchi kartasidan tayyor olinadi

**Ota-ona paneli** (o'z login va paroli bilan, faqat ko'radi)
- Eng tepada joriy oy to'lovi: yashil «Oylik to'langan» yoki qizil «Oylik to'lanmagan»
- Bugun darsga keldimi, oxirgi darslar, o'qituvchi bilan bog'lanish
- Davomat taqvimi: oy bo'yicha, har bir darsdagi faollik, coin va imtihon bilan
- Imtihon natijalari, coinlar va guruhdagi reyting
- Bir nechta farzandi bo'lsa, tepadan almashtiradi. Boshqa o'quvchilarning ma'lumoti berilmaydi (reytingda faqat ism va coin)

**O'quvchi kabineti** (mobilga moslashgan)
- Eng tepada joriy oy to'lovi (ota-onadagi kabi)
- Coinlar, guruhdagi reyting, keyingi o'ringa qancha coin kerakligi
- Davomat, faollik, coin tarixi, imtihon natijalari
- Sovg'alar do'koni: coin yetarli bo'lsa sovg'a so'raydi

**Sovg'alar (faqat admin boshqaradi)**
- Katalog: sovg'a / chegirma / imtiyoz, narxi (coin), soni
- O'quvchi so'rovlarini tasdiqlash yoki rad etish; to'g'ridan-to'g'ri sovg'a berish
- Tasdiqlanganda coin yechiladi va ota-onaga xabar boradi

**Imtihonlar**: o'qituvchi imtihon yaratadi va ball kiritadi — ota-onaga natija, foiz va o'rni bilan xabar boradi.

**Telegram bot (ota-onalar uchun)**
- /start → **login** → **parol**: ota-onaning o'z hisobi (hamma farzandi ulanadi) yoki farzandining logini (parol yozilgan xabar chatdan avtomatik o'chiriladi; 5 marta xato bo'lsa 10 daqiqa blok)
- Menyu: 📅 Bugun · 🗓 Hafta · 📆 Oy · 🥇 Imtihonlar · 📊 Natijalar · 📈 Reyting · 📋 Ma'lumot · 🏆 Leaderboard · 🎁 Sovg'alar · ➕ Farzand qo'shish · 🚪 Chiqish
- Real vaqtda xabar boradi: davomat, faollik, coin, imtihon natijasi, oylik to'lov, sovg'a
- O'qituvchi tez-tez bosganda spam bo'lmasligi uchun xabarlar 5–6 soniya kutib, birlashtirib yuboriladi

**Bildirishnomalar**: yuqoridagi qo'ng'iroqchada oxirgi 30 kun yangiliklari: davomat, coin, imtihon, to'lov, sovg'a. Ilova yopiq paytda telefonga faqat Telegram bot xabar yuboradi.

**Tillar**: o'zbekcha, ruscha, inglizcha (yuqoridagi UZ / RU / EN tugmasi). Kodda matn o'zbekcha yoziladi: t('Saqlash'), tarjimasi client/src/i18n/ru.json va en.json da. Tarjimasi yo'q matnlarni npm run i18n --prefix client ko'rsatadi. Telegram bot o'zbekcha.

**Dizayn**: logotip ranglarida (oq va ko'k), yorug' va qorong'i rejim, mobilga moslashgan.

## Ishga tushirish

Node.js 18 yoki undan yangi versiya kerak.

```bash
git clone <repo-manzili> && cd <papka-nomi>
npm install            # concurrently
npm run install:all    # server + client paketlari
cp server/.env.example server/.env   # Windows: copy server\.env.example server\.env
npm run dev
```

- Frontend: http://localhost:3100
- API: http://localhost:4500

Demo hisoblar:
- Admin: `admin` / `admin123`
- O'qituvchi: `teacher` / `teacher123`
- Ota-ona: `malika.t` / `123456` (ikki farzandi bor)
- O'quvchi: `aziza.t` / `123456` (barcha demo o'quvchilar paroli `123456`)

Birinchi ishga tushishda namunaviy guruhlar va o'quvchilar yaratiladi (`SEED_DEMO=false` qilsangiz yaratilmaydi). Ma'lumotlar `server/data/db.json` faylida saqlanadi; uni o'chirsangiz hammasi boshidan yaratiladi.

## Telegram botni ulash

1. Telegramda [@BotFather](https://t.me/BotFather) ga `/newbot` yuboring va bot yarating
2. Admin panel → **Telegram bot** → tokenni kiriting → "Saqlash va ulash"
3. **Ota-onalar** bo'limida hisob ochib, login va parolini ota-onaga yuboring. U botda /start bosib, shu login va parol bilan kiradi

Tokenni `server/.env` dagi `TELEGRAM_BOT_TOKEN` ga ham yozishingiz mumkin.

## Internetga joylash (Vercel)

Butun platforma — sayt, API va Telegram bot — bitta Vercel loyihasida ishlaydi:
- **Sayt**: `client/dist` (statik fayllar).
- **API**: `api/index.js` serverless funksiyasi (`server/src/app.js` ni ishga tushiradi).
- **Baza**: Neon Postgres (`DATABASE_URL`). Vercel'da disk saqlanmaydi, shuning uchun baza majburiy.
- **Bot**: webhook rejimida — Telegram xabarlarni `/api/telegram/webhook` ga yuboradi. Webhook birinchi so'rovda o'zi o'rnatiladi.

Sozlash (bir marta):
1. Vercel'da loyiha: **Root Directory** bo'sh (repo ildizi), qolgan sozlamalar `vercel.json` da.
2. **Storage → Create Database → Neon** (Free), loyihaga ulang — `DATABASE_URL` o'zi qo'shiladi.
3. **Settings → Environment Variables** (Production):

   | O'zgaruvchi | Qiymat |
   |---|---|
   | `TELEGRAM_BOT_TOKEN` | bot tokeni |
   | `ADMIN_PASSWORD` | kuchli parol (`admin123` emas!) |
   | `JWT_SECRET` | uzun tasodifiy matn |
   | `SEED_DEMO` | `true` — demo ma'lumotlar, `false` — bo'sh baza |

4. Deploy: `vercel deploy --prod` (yoki GitHub ulangan bo'lsa — `git push`).
5. Tekshirish: `https://<sayt>/api/health` → `{"ok":true,"db":"postgres"}`.

Funksiyalar va baza Frankfurt'da (`fra1`) — O'zbekistonga yaqin. Sanalar `Asia/Tashkent` vaqti bilan hisoblanadi (`APP_TZ` bilan o'zgartiriladi).

Bitta bot tokeni bilan faqat bitta joyda ishlaydi. Bot internetda (webhook) ishlayotganda kompyuterdagi `npm run dev` botni ishga tushirmaydi — saytning o'zi esa lokal ishlayveradi.

### Boshqa hosting (VPS, Railway)
Doim ishlaydigan serverda baza faylda saqlanadi, bot long polling bilan ishlaydi:

```bash
npm run install:all && npm run build   # client/dist yaratiladi
npm start                              # sayt + API bitta portda (4500)
```

Railway'da: Root Directory `server`, volume `/data` va `DATA_DIR=/data`. `DATABASE_URL` berilsa, istalgan joyda Postgres ishlatiladi.

## Android ilova (Google Play)

Sayt PWA sifatida ham ishlaydi. Undan Bubblewrap yordamida **Trusted Web Activity** ilova yig'iladi:
Chrome dvigateli, manzil satrisiz. Saytdagi o'zgarishlar ilovaga avtomatik tushadi.

| Fayl | Vazifasi |
|---|---|
| `client/public/manifest.webmanifest` | Ilova nomi, ranglar, ikonkalar |
| `client/public/logo.svg` | To'liq logotip (kirish sahifasi). Belgisi `components/Logo.jsx` va `favicon.svg` da |
| `client/public/icons/` | 192/512 ikonkalar (oddiy, maskable, monochrome) |
| `client/public/sw.js` | Internet yo'q paytda `offline.html` ni ko'rsatadi; API keshlanmaydi |
| `client/public/.well-known/assetlinks.json` | Domen tasdig'i: paket `uz.edupanel.oquvmarkaz` va imzo kalitlarining SHA-256 izlari |
| `client/public/privacy.html` | Maxfiylik siyosati (Play talabi) |

Play Console'ga AAB yuklangandan keyin **App integrity → App signing** dagi SHA-256
barmoq izini `assetlinks.json` ga qo'shing. Aks holda Play'dan o'rnatilgan ilovada manzil satri chiqadi.

Imzo kaliti (`*.keystore`) hech qachon repo'ga qo'shilmaydi.

## Tuzilma

```
api/index.js         Vercel serverless funksiyasi
server/src/
  app.js             Express ilova (umumiy)
  index.js           Oddiy server (kompyuter, VPS)
  routes.js          REST API (admin va o'qituvchi)
  accounts.js        Hisoblar: login va parolni o'zgartiradigan yagona joy (faqat admin)
  student-routes.js  O'quvchi kabineti API
  parent-routes.js   Ota-ona paneli API (faqat o'z farzandlari, faqat o'qish)
  cabinet.js         Bitta o'quvchi haqidagi ma'lumotlar: ikkala panel shu yerdan oladi
  telegram.js        Bot: long polling, login/parol, menyu, xabar navbati
  services.js        Reyting, statistika, imtihonlar, coin balansi
  auth.js            JWT, rollar, urinishlar cheklovi
  db.js              Ma'lumotlar: JSON fayl yoki Postgres (Neon)
  runtime.js         Vercel yordamchilari
  seed.js            Boshlang'ich ma'lumotlar
client/src/
  pages/        Dashboard, Groups, GroupDetail (jurnal), Students, Accounts (hisoblar), Teachers,
                Rewards, Telegram, Profile, StudentPages (o'quvchi kabineti), ParentPages (ota-ona paneli)
  components/   Layout, Logo, UI kit, formalar, o'quvchi kartasi, imtihonlar, hisob oynasi, kirish kartasi
  accounts.js   Login/parol yasash, nusxalash, hisob oynasining manzildagi holati
  styles.css    Dizayn tizimi (yorug'/qorong'i tokenlar, mobil)
```

## Xavfsizlik

`server/.env` (bot tokeni, JWT kaliti) va `server/data/` (baza) `.gitignore` da — GitHub'ga yuklanmaydi. Yangi kompyuterda `server/.env.example` dan nusxa olib, tokenni qayta kiriting.
