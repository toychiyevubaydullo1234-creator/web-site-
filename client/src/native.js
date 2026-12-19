/*
 * App Store'dagi iPhone ilovasi: saytni ochadigan Capacitor qobig'i (ios-app/ papkasi).
 * U brauzer nomiga «IEApp-iOS» qo'shib yuboradi (ios-app/capacitor.config.json, appendUserAgent).
 * Android ilovasi (TWA) Chrome ichida ishlaydi va oddiy brauzerdek hisoblanadi.
 */
export const iosApp = /\bIEApp-iOS\b/.test(navigator.userAgent);

/** Faylni yuklab olish (Excel) va chop etish iOS ilova ichida ishlamaydi: bu tugmalar brauzerda va Android'da chiqadi */
export const canSaveFiles = !iosApp;

/**
 * Ilova ochilganda to'q ko'k ochilish rasmi turadi. Sayt chizilishi bilan uni yopamiz;
 * sayt kechiksa yoki eski qobiq bo'lsa, rasm 3 soniyada o'zi yopiladi (capacitor.config.json)
 */
export function hideSplash() {
  if (!iosApp) return;
  try {
    window.Capacitor?.nativePromise?.('SplashScreen', 'hide', {})?.catch(() => {});
  } catch {
    /* qobiqda bu imkoniyat yo'q: rasm vaqt o'tib o'zi yopiladi */
  }
}
