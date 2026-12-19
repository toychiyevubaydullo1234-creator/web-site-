import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { loadTexts } from './i18n';
import { watchUpdates } from './update';
import { hideSplash } from './native';
import './styles.css';

// Avval til: sahifalardagi matnlar fayl o'qilayotganda tarjima qilinadi, shuning uchun ilova lug'atdan keyin yuklanadi
async function start() {
  await loadTexts();
  const [{ default: App }, { AuthProvider, ThemeProvider, ToastProvider }] = await Promise.all([import('./App'), import('./context')]);
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <BrowserRouter>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </BrowserRouter>
    </React.StrictMode>,
  );
  // iPhone ilovasi: birinchi kadr ekranga chiqqach ochilish rasmi yopiladi
  requestAnimationFrame(() => requestAnimationFrame(hideSplash));
}
start();

// O'rnatilgan ilovaga qaytilganda saytning yangi versiyasi bo'lsa, o'zi yangilanadi (update.js)
if (import.meta.env.PROD) watchUpdates();

// Service worker: internet yo'q paytda "Internet yo'q" sahifasini ko'rsatadi (faqat production build'da)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
