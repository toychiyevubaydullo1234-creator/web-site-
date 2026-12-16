import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import app, { boot } from './app.js';
import { saveSync } from './db.js';
import { startBot } from './telegram.js';

/*
 * Oddiy server (kompyuter, VPS, Railway): doim ishlaydi, bot long polling bilan.
 * Vercel'da bu fayl ishlatilmaydi — u yerda api/index.js app'ni o'zi chaqiradi.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4500;

// Production: React build fayllarini shu serverdan berish
const dist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  // Android ilova (TWA) domenni shu fayl orqali tasdiqlaydi; express.static nuqtali papkalarni o'zi bermaydi
  app.use('/.well-known', express.static(path.join(dist, '.well-known')));
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

await boot();

app.listen(PORT, () => {
  console.log(`🚀 Server ishga tushdi: http://localhost:${PORT}`);
  startBot();
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { saveSync(); process.exit(0); });
}
