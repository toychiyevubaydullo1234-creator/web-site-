import { useEffect, useState } from 'react';
import { Download, EllipsisVertical, Globe, PlusSquare, Share } from 'lucide-react';
import { t } from '../i18n';
import { SheetHead } from './ui';
import { iosApp } from '../native';

/*
 * Ilovani telefonga o'rnatish.
 * iPhone va iPad: App Store'siz, Safari orqali bosh ekranga qo'shiladi va oddiy ilovadek to'liq ekranda ochiladi.
 * Android: Chrome o'zi o'rnatib beradi (beforeinstallprompt), bo'lmasa brauzer menyusidan.
 * Ilova allaqachon o'rnatilgan bo'lsa (bosh ekrandan yoki APK'dan ochilgan), hech narsa ko'rinmaydi.
 */

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPad kompyuter rejimida
const isAndroid = /Android/.test(ua);
const isSafari = isIOS && !/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|Telegram|Instagram|FBAN|FBAV/.test(ua);

let deferred = null; // Chrome bergan «o'rnatish» oynasi
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
window.addEventListener('appinstalled', () => { deferred = null; });

// App Store'dagi ilova ham o'rnatilgan hisoblanadi
const installed = () => iosApp || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** O'rnatish yo'riqnomasini ko'rsatish kerakmi: telefonda brauzerda ochilgan bo'lsa yoki Chrome o'rnatishni taklif qilsa */
export const canInstall = () => !installed() && (isIOS || isAndroid || !!deferred);

/** Bitta qadam: raqami, matni, kerak bo'lsa tugmaning belgisi va telefon menyusidagi nomi */
const Step = ({ n, icon: Icon, text, hint }) => (
  <li>
    <b>{n}</b>
    <div><span>{text}{Icon && <i aria-hidden><Icon size={16} /></i>}</span>{hint && <small>{hint}</small>}</div>
  </li>
);

function IosSteps() {
  const steps = [
    !isSafari && { icon: Globe, text: t('Saytni Safari brauzerida oching'), hint: t("Telegram yoki boshqa ilova ichida ochilgan bo'lsa, «Safari'da ochish» ni tanlang") },
    // iOS 26 Safari'sida bu tugma pastdagi «⋯» menyusi ichida
    { icon: Share, text: t('«Ulashish» tugmasini bosing'), hint: t("iPhone'da pastda, iPad'da tepada. Ko'rinmasa, avval «⋯» ni bosing") },
    { icon: PlusSquare, text: t("«Bosh ekranga qo'shish» ni tanlang"), hint: '«На экран „Домой“» · «Add to Home Screen»' },
    { text: t("«Qo'shish» ni bosing"), hint: '«Добавить» · «Add»' },
  ].filter(Boolean);
  return <ol className="install-steps">{steps.map((s, i) => <Step key={i} n={i + 1} {...s} />)}</ol>;
}

function AndroidSteps() {
  const steps = [
    { icon: Globe, text: t('Saytni Chrome brauzerida oching') },
    { icon: EllipsisVertical, text: t('Yuqoridagi menyuni bosing') },
    { icon: Download, text: t("«Ilovani o'rnatish» yoki «Bosh ekranga qo'shish» ni tanlang"), hint: '«Установить приложение» · «Install app»' },
  ];
  return <ol className="install-steps">{steps.map((s, i) => <Step key={i} n={i + 1} {...s} />)}</ol>;
}

/** Sheet ichidagi qism: sarlavha, qadamlar, Chrome bo'lsa bitta tugma */
export function InstallApp({ onClose, onBack }) {
  const [prompt, setPrompt] = useState(deferred);
  useEffect(() => {
    const take = (e) => setPrompt(e);
    window.addEventListener('beforeinstallprompt', take);
    return () => window.removeEventListener('beforeinstallprompt', take);
  }, []);
  const install = async () => {
    prompt.prompt();
    const { outcome } = await prompt.userChoice.catch(() => ({}));
    deferred = null;
    setPrompt(null);
    if (outcome === 'accepted') onClose();
  };
  return (
    <>
      <SheetHead title={t("Telefonga o'rnatish")} subtitle={t("Ilova bosh ekranda «Interactive» nomi bilan chiqadi va to'liq ekranda ochiladi")} onBack={onBack} onClose={onClose} />
      <div className="modal-body">
        {prompt ? <p className="muted">{t("Bir bosishda o'rnatiladi. Internet bo'lsa, ma'lumotlar har doim yangi bo'ladi.")}</p> : isIOS ? <IosSteps /> : <AndroidSteps />}
        {isIOS && <p className="install-note">{t("App Store kerak emas. O'rnatgandan keyin ilovani bosh ekrandan ochib, login va parolingiz bilan bir marta kiring.")}</p>}
      </div>
      {prompt && (
        <div className="modal-foot">
          <button type="button" className="btn btn-primary btn-lg" onClick={install}><Download size={19} />{t("O'rnatish")}</button>
        </div>
      )}
    </>
  );
}
