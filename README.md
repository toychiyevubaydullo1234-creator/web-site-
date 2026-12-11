# EduPanel — O'quv markaz platformasi

React + Node.js asosidagi o'quv markaz boshqaruv tizimi: admin paneli, o'qituvchi paneli, coin tizimi, rangli davomat va ota-onalarga real vaqtda xabar yuboradigan Telegram bot.

## Imkoniyatlar

**Admin paneli**
- Bosh sahifa: statistika, haftalik davomat grafigi, top o'quvchilar
- O'qituvchilar: qo'shish, tahrirlash, login/parol berish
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

**Login va parol**
- Har bir o'quvchi qo'shilganda login (masalan `aziza.t`) va 6 xonali parol avtomatik yaratiladi
- Parol bazada faqat xesh ko'rinishida saqlanadi va faqat yaratilganda ko'rsatiladi; unutilsa o'quvchi kartasidan "Yangi parol" bosiladi
- Shu login/parol bilan o'quvchi **saytga** (o'quvchi kabineti), ota-ona esa **Telegram botga** kiradi

**O'quvchi kabineti** (mobilga moslashgan)
- Coinlar, guruhdagi reyting, keyingi o'ringa qancha coin kerakligi
- Davomat, faollik, coin tarixi, imtihon natijalari
- Sovg'alar do'koni: coin yetarli bo'lsa sovg'a so'raydi

**Sovg'alar (faqat admin boshqaradi)**
- Katalog: sovg'a / chegirma / imtiyoz, narxi (coin), soni
- O'quvchi so'rovlarini tasdiqlash yoki rad etish; to'g'ridan-to'g'ri sovg'a berish
- Tasdiqlanganda coin yechiladi va ota-onaga xabar boradi

**Imtihonlar**: o'qituvchi imtihon yaratadi va ball kiritadi — ota-onaga natija, foiz va o'rni bilan xabar boradi.

**Telegram bot (ota-onalar uchun)**
- /start → farzandning **logini** → **paroli** (parol yozilgan xabar chatdan avtomatik o'chiriladi; 5 marta xato bo'lsa 10 daqiqa blok)
- Menyu: 📅 Bugun · 🗓 Hafta · 📆 Oy · 🥇 Imtihonlar · 📊 Natijalar · 📈 Reyting · 📋 Ma'lumot · 🏆 Leaderboard · 🎁 Sovg'alar · ➕ Farzand qo'shish · 🚪 Chiqish
- Real vaqtda xabar boradi: davomat, faollik, coin, imtihon natijasi, sovg'a
- O'qituvchi tez-tez bosganda spam bo'lmasligi uchun xabarlar 5–6 soniya kutib, birlashtirib yuboriladi

**Dizayn**: yorug' va qorong'i rejim, mobilga moslashgan, skeleton yuklash, toast xabarlar.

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
- O'quvchi (va botda ota-ona): `aziza.t` / `123456` (barcha demo o'quvchilar paroli `123456`)

Birinchi ishga tushishda namunaviy guruhlar va o'quvchilar yaratiladi (`SEED_DEMO=false` qilsangiz yaratilmaydi). Ma'lumotlar `server/data/db.json` faylida saqlanadi; uni o'chirsangiz hammasi boshidan yaratiladi.

## Telegram botni ulash

1. Telegramda [@BotFather](https://t.me/BotFather) ga `/newbot` yuboring va bot yarating
2. Admin panel → **Telegram bot** → tokenni kiriting → "Saqlash va ulash"
3. O'quvchining login va parolini ota-onaga yuboring — ota-ona botda /start bosib kiradi

Tokenni `server/.env` dagi `TELEGRAM_BOT_TOKEN` ga ham yozishingiz mumkin.

## Production

```bash
npm run build   # client/dist yaratiladi
npm start       # server React build'ni ham 4500-portda beradi
```

Production'da `server/.env` dagi `JWT_SECRET` va admin parolini albatta o'zgartiring.

## Tuzilma

```
server/src/
  index.js           Express server
  routes.js          REST API (admin va o'qituvchi)
  student-routes.js  O'quvchi kabineti API
  telegram.js        Bot: long polling, login/parol, menyu, xabar navbati
  services.js        Reyting, statistika, imtihonlar, coin balansi
  auth.js            JWT, rollar, urinishlar cheklovi
  db.js              JSON fayl ombori
  seed.js            Boshlang'ich ma'lumotlar
client/src/
  pages/        Dashboard, Groups, GroupDetail (jurnal), Students, Teachers,
                Rewards, Telegram, Profile, StudentPages (o'quvchi kabineti)
  components/   Layout, UI kit, formalar, o'quvchi kartasi, imtihonlar, login/parol
  styles.css    Dizayn tizimi (yorug'/qorong'i tokenlar, mobil)
```

## Xavfsizlik

`server/.env` (bot tokeni, JWT kaliti) va `server/data/` (baza) `.gitignore` da — GitHub'ga yuklanmaydi. Yangi kompyuterda `server/.env.example` dan nusxa olib, tokenni qayta kiriting.
