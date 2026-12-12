import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { saveSync } from './db.js';
import { seed } from './seed.js';
import routes from './routes.js';
import { startBot } from './telegram.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4500;

seed();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
// Hosting va tekshirish uchun: https://server-manzili/api/health → {"ok":true}
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', routes);

// Production: React build fayllarini shu serverdan berish
const dist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Serverda xatolik yuz berdi' });
});

app.listen(PORT, () => {
  console.log(`🚀 Server ishga tushdi: http://localhost:${PORT}`);
  startBot();
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { saveSync(); process.exit(0); });
}
