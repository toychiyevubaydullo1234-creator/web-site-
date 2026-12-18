# Interactive Education: o'quv markaz va maktab platformasi

React + Node.js asosidagi o'quv markaz va xususiy maktab boshqaruv tizimi: admin, o'qituvchi, ota-ona va o'quvchi panellari, elektron jurnal, kundalik, oylik to'lov va kassa, coin tizimi, rangli davomat va ota-onalarga real vaqtda xabar yuboradigan Telegram bot.

## Imkoniyatlar

**Admin paneli**
- Bosh sahifa: statistika, haftalik davomat grafigi, top o'quvchilar
- **Hisoblar**: o'quvchi, ota-ona, o'qituvchi va admin hisobini qo'shish, login va parolni almashtirish, o'chirish; qidiruv va filtrlar
- **Ota-onalar**: ota-ona hisoblari va ota-onasiga hali hisob ochilmagan o'quvchilar ro'yxati
- **Maktab**: sinflar, fanlar, dars jadvali, jurnal va choraklar (pastda batafsil)
- **To'lovlar**: kim to'lagan, kim qarzdor, kassa va cheklar (pastda batafsil). O'qituvchiga ko'rinmaydi
- **E'lonlar**: hammaga, faqat maktabga, faqat o'quv markazga yoki bitta sinfga
- O'qituvchilar: guruhlari va o'quvchilari soni bilan ro'yxat
- Guruhlar: yaratish, o'qituvchi biriktirish, rang, jadval, xona
- O'quvchilar: qidiruv, filtr, saralash
- Telegram bot: tokenni kiritish, real vaqt xabarlarini yoqish/o'chirish, xabarlar jurnali

**Maktab** (xususiy maktablardagidek)
- Sinf qo'shish: 1–11-sinf, harfi, sinf rahbari, xona, oylik narxi. Shu sinfning odatdagi fanlari va haftalik dars jadvali o'zi tayyor chiqadi
- Dars jadvali: katak bosib almashtiriladi. O'qituvchi bir paytda ikki sinfda bo'lib qolmaydi; fanga boshqa o'qituvchi berilsa, to'g'ri kelmagan darslar o'zi bo'sh vaqtga ko'chadi
- Jurnal: mavzu, uyga vazifa, nazorat ishi, baho (5, 4, 3, 2) va NB. O'zi saqlanadi, internet uzilsa yo'qolmaydi
- Chorak bahosi: o'rtachadan bir bosishda qo'yiladi, keyin tuzatsa bo'ladi. Yillik baho to'rt chorakdan chiqadi. Tabel Excel'ga yuklanadi
- O'quvchilarni ro'yxat bilan qo'shish (40 tagacha): login va parollari chop etishga tayyor chiqadi, qog'ozda sayt manzili va telefonga o'rnatish yo'li ham yoziladi. Sinfda bor o'quvchi takrorlanmaydi
- Sozlamalar: dars vaqtlari, tanaffuslar, shanba, choraklar sanasi
- Bahoni fan o'qituvchisi qo'yadi, sinf rahbari o'z sinfidagi hamma fanni ko'radi
- O'quvchi va ota-ona: kundalik (hafta bo'yicha mavzu, uyga vazifa, baho), fanlar bo'yicha baholar, bugungi darslar

**To'lovlar va kassa**
- Guruh yoki sinf narxi oyma-oy turadi: yangi narx o'tgan oylarni o'zgartirmaydi. Ayrim o'quvchiga chegirma yoki bepul
- Qabul qilish: naqd pul, Uzcard / Humo, Visa / Mastercard, Payme / Click, bank o'tkazmasi. Qisman to'lasa, qolgani ko'rinadi; ko'p to'lasa, keyingi oylarga o'tadi
- Chek: raqami bilan, chop etish va ulashish mumkin. Kassa: oy va kun bo'yicha, usullar bo'yicha jami, Excel
- Chiqimlar: maosh (o'qituvchi tanlanadi), ijara, kommunal, jihoz, reklama, soliq. Kassada oy bo'yicha **Kirim / Chiqim / Qoldiq** va alohida naqd pul qoldig'i. Xato yozilgan chiqim bekor qilinadi, ro'yxatda «bekor qilingan» bo'lib qoladi
- **Qarzdorlarga eslatma**: «Oylik» bo'limidagi bitta tugma Telegram'ga ulangan ota-onalarga muloyim eslatma yuboradi. Xabarda qarz, karta yoki Payme / Click havolasi bo'ladi. Aka-uka bitta xabarda boradi. Bitta o'quvchiga kuniga bir martadan ko'p yuborilmaydi. Telegram'da yo'qlar telefon raqami bilan ro'yxatda turadi
- Ota-ona «To'lov qildim» deb yuboradi, admin pul tushganini tekshirib tasdiqlaydi
- Markaz kartasi yoki Payme / Click havolasi kiritilsa, ota-ona qanday to'lashni ko'radi
- To'lovchining karta raqami hech qayerda so'ralmaydi va saqlanmaydi. Kartadan avtomatik pul yechish uchun bank, Payme yoki Click bilan shartnoma kerak: u hali ulanmagan

**O'qituvchi paneli** (faqat o'z guruh va sinflarini ko'radi)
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

**Ota-ona paneli** (o'z login va paroli bilan). Faqat ko'radi, yozadigani bitta: «To'lov qildim» xabari
- Eng tepada joriy oy to'lovi: yashil «Oylik to'langan» yoki qizil «Oylik to'lanmagan»; «To'lovlar» bo'limida oylar, qarz va cheklar
- Maktab o'quvchisida: kundalik, baholar va bugungi darslar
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
- Real vaqtda xabar boradi: davomat, faollik, baho, coin, imtihon natijasi, oylik to'lov, sovg'a, e'lon. Admin bosganda oylik to'lov eslatmasi
- O'qituvchi tez-tez bosganda spam bo'lmasligi uchun xabarlar 5–6 soniya kutib, birlashtirib yuboriladi

**Bildirishnomalar**: yuqoridagi qo'ng'iroqchada oxirgi 30 kun yangiliklari: davomat, baho, coin, imtihon, to'lov, sovg'a, e'lon. Ilova yopiq paytda telefonga faqat Telegram bot xabar yuboradi.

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
- Maktab: o'qituvchi `gulbahor` / `teacher123`, ota-ona `nargiza.o` / `123456` (5-A va 9-B sinfda)
- O'quvchi: `aziza.t` / `123456` (barcha demo o'quvchilar paroli `123456`)

Birinchi ishga tushishda namunaviy guruhlar, sinflar va o'quvchilar yaratiladi (`SEED_DEMO=false` qilsangiz yaratilmaydi). Ma'lumotlar `server/data/db.json` faylida saqlanadi; uni o'chirsangiz hammasi boshidan yaratiladi.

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

Yangi versiyada xato chiqsa, Vercel'da **Deployments → Instant Rollback** bilan oldingisiga qaytarsa bo'ladi: maktab bo'limi yo'q eski versiya ham jurnal va jadvalga tegmaydi (`db.js` dagi `UNDER_META`).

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
Chrome dvigateli, manzil satrisiz. Saytdagi o'zgarishlar ilovaga avtomatik tushadi: ilova ochiq qolib ketgan bo'lsa ham,
unga qaytilganda saytda yangi versiya chiqqan bo'lsa, sahifa o'zi yangilanadi (`client/src/update.js`). Biror narsa yozilayotgan
yoki oyna ochiq bo'lsa, tegmaydi.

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

## iPhone va iPad

iPhone APK o'rnatmaydi. App Store'siz ham ilovadek ishlaydi: Safari'da sayt ochiladi, **Ulashish → «На экран „Домой“» (Add to Home Screen)**.
Shundan keyin bosh ekranda «Interactive» ikonkasi chiqadi va sayt manzil satrisiz, to'liq ekranda ochiladi.
Kirish sahifasida va avatar menyusida **«Telefonga o'rnatish»** yo'riqnomasi bor (`components/InstallApp.jsx`); Android'da Chrome o'rnatish tugmasini ko'rsatadi.

- `index.html`: `viewport-fit=cover` va `apple-mobile-web-app-*` teglari, ikonka `apple-touch-icon.png` (180×180, shaffof joysiz)
- `styles.css` dagi «iPhone: ekran chetlari»: pastki chiziq va yotqizilgan telefondagi kamera o'yig'i tugmalarni to'smaydi
- `client/public/splash/`: ilova ochilayotganda oq ekran o'rniga logotip. iOS faqat o'lchami ekranga aniq mos rasmni oladi,
  shuning uchun har bir iPhone ekrani uchun bittadan (iPad uchun yo'q, u yerda oq ekran qoladi)
- Bosh ekrandagi ilova Safari'dan alohida saqlanadi: unda bir marta login va parol bilan kiriladi
- U kunlab xotirada turadi: yangi versiyani Android ilovasidagidek `update.js` o'zi oladi

App Store'ga chiqarish uchun Apple Developer hisobi (yiliga 99 $) va Xcode o'rnatilgan Mac kerak; Apple faqat saytni ochadigan ilovani rad etishi mumkin.

## Tuzilma

```
api/index.js         Vercel serverless funksiyasi
server/src/
  app.js             Express ilova (umumiy)
  index.js           Oddiy server (kompyuter, VPS)
  routes.js          REST API (admin va o'qituvchi)
  accounts.js        Hisoblar: login va parolni o'zgartiradigan yagona joy (faqat admin)
  school.js          Maktab: dars jadvali, jurnal, choraklar, kundalik hisobi
  school-routes.js   Maktab API (sinf, fan, jadval, baho)
  billing.js         Oylik to'lov hisobi: narx, qarz, cheklar
  payments.js        To'lovlar, kassa, chiqimlar va qarz eslatmasi API (faqat admin)
  news.js            E'lonlar
  notices.js         Qo'ng'iroqchadagi bildirishnomalar
  student-routes.js  O'quvchi kabineti API
  parent-routes.js   Ota-ona paneli API (faqat o'z farzandlari)
  cabinet.js         Bitta o'quvchi haqidagi ma'lumotlar: ikkala panel shu yerdan oladi
  telegram.js        Bot: long polling, login/parol, menyu, xabar navbati
  services.js        Reyting, statistika, imtihonlar, coin balansi
  auth.js            JWT, rollar, urinishlar cheklovi
  db.js              Ma'lumotlar: JSON fayl yoki Postgres (Neon)
  runtime.js         Vercel yordamchilari
  seed.js            Boshlang'ich ma'lumotlar (maktabniki seed-school.js da)
client/src/
  pages/        Dashboard, Groups, GroupDetail (jurnal), Students, Accounts (hisoblar), Teachers,
                Rewards, Telegram, Profile, StudentPages (o'quvchi kabineti), ParentPages (ota-ona paneli)
                Maktab: School, ClassDetail, CourseJournal, Diary (kundalik), Marks (baholar)
                Pul va xabar: Payments (admin), CabinetPayments (ota-ona va o'quvchi), News
  components/   Layout, Logo, UI kit, formalar, o'quvchi kartasi, imtihonlar, hisob oynasi, kirish kartasi,
                School va SchoolForms (maktab), Payment (to'lov oynasi va chek), InstallApp (telefonga o'rnatish)
  accounts.js   Login/parol yasash, nusxalash, hisob oynasining manzildagi holati
  update.js     O'rnatilgan ilovaga qaytilganda saytning yangi versiyasini o'zi oladi
  styles.css    Dizayn tizimi (yorug'/qorong'i tokenlar, mobil)
```

## Xavfsizlik

`server/.env` (bot tokeni, JWT kaliti) va `server/data/` (baza) `.gitignore` da — GitHub'ga yuklanmaydi. Yangi kompyuterda `server/.env.example` dan nusxa olib, tokenni qayta kiriting.
