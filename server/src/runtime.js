import { waitUntil } from '@vercel/functions';

/** Vercel'da ishlayaptimi (serverless) */
export const IS_VERCEL = !!process.env.VERCEL;

/**
 * Javob yuborilgandan keyin ham ish tugaguncha funksiyani tirik saqlaydi (Vercel).
 * Oddiy serverda hech narsa qilmaydi.
 */
export function keepAlive(promise) {
  try { waitUntil(promise); } catch { /* Vercel'dan tashqarida */ }
  return promise;
}
