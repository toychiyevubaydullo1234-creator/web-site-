import express from 'express';
import cors from 'cors';
import * as store from './db.js';
import { seed } from './seed.js';
import routes from './routes.js';
import * as tg from './telegram.js';
import { IS_VERCEL, keepAlive } from './runtime.js';

let booted = null;
/** Ma'lumotlarni yuklaydi, baza bo'sh bo'lsa boshlang'ich ma'lumot qo'shadi (har nusxada bir marta) */
export function boot() {
  booted ||= (async () => {
    await store.initStore();
    if (!store.data.users.length && (await store.claimSeed())) seed();
    await store.flush();
  })().catch((e) => { booted = null; throw e; });
  return booted;
}

const app = express();
if (IS_VERCEL) app.set('trust proxy', true); // haqiqiy IP (login urinishlari cheklovi uchun)
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Hosting va tekshirish uchun: /api/health → {"ok":true,"db":"postgres"}
app.get('/api/health', (req, res) => res.json({ ok: true, db: store.remote ? 'postgres' : 'file' }));

// Vercel'da disk saqlanmaydi — baza (DATABASE_URL) majburiy
if (IS_VERCEL && !store.remote) {
  app.use('/api', (req, res) => res.status(503).json({
    error: "Server bazaga ulanmagan: Vercel loyihasiga Neon Postgres (DATABASE_URL) qo'shing",
  }));
}

if (store.remote) {
  // Postgres rejimi: so'rov boshida yangi ma'lumot olinadi, javobdan oldin o'zgarishlar yoziladi.
  // Bitta nusxa ichida so'rovlar ketma-ket bajariladi.
  app.use('/api', (req, res, next) => {
    store.exclusive(() => new Promise((release) => {
      let released = false;
      const done = () => { if (!released) { released = true; release(); } };
      res.on('close', done);
      boot().then(() => store.sync()).then(() => {
        if (IS_VERCEL) keepAlive(tg.ensureBot().catch(() => {}));
        const send = res.json.bind(res);
        res.json = (body) => {
          store.flush().then(() => send(body), (e) => {
            console.error('Saqlash xatosi:', e);
            res.status(500);
            send({ error: "Ma'lumotni saqlab bo'lmadi. Qayta urinib ko'ring." });
          }).finally(done);
          return res;
        };
        next();
      }, (e) => { done(); next(e); });
    }));
  });
} else {
  app.use('/api', (req, res, next) => boot().then(() => next(), next));
}

// Telegram webhook (Vercel'da bot shu orqali ishlaydi). Login talab qilinmaydi — maxfiy sarlavha tekshiriladi.
app.post('/api/telegram/webhook', tg.handleWebhook);

app.use('/api', routes);

app.use((err, req, res, next) => {
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.userMessage || "So'rov noto'g'ri" });
  console.error(err);
  res.status(500).json({ error: 'Serverda xatolik yuz berdi' });
});

export default app;
