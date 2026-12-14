// Vercel serverless funksiyasi: barcha /api/* so'rovlari shu yerga keladi (vercel.json → rewrites).
// Ma'lumotlar DATABASE_URL (Neon Postgres) da saqlanadi, Telegram bot webhook orqali ishlaydi.
import app from '../server/src/app.js';

export default app;
