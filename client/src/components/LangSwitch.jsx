import { useState } from 'react';
import { Check } from 'lucide-react';
import { LANGS, lang, setLang, t } from '../i18n';
import { Sheet, SheetHead } from './ui';

/** Uchta til yonma-yon: kirish sahifasi va sozlamalarda */
export function LangTabs() {
  return (
    <div className="lang-tabs" role="group" aria-label={t('Til')}>
      {LANGS.map((l) => (
        <button key={l.code} type="button" lang={l.code} className={l.code === lang ? 'on' : ''} aria-pressed={l.code === lang} title={l.name} onClick={() => setLang(l.code)}>{l.short}</button>
      ))}
    </div>
  );
}

/** Yuqori paneldagi til tugmasi */
export function LangButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="icon-btn lang-btn" onClick={() => setOpen(true)} aria-label={t('Tilni almashtirish')} title={t('Tilni almashtirish')} aria-haspopup="dialog">
        {LANGS.find((l) => l.code === lang).short}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={t('Til')}>
        <SheetHead title={t('Tilni tanlang')} onClose={() => setOpen(false)} />
        <div className="modal-body">
          <div className="menu langs">
            {LANGS.map((l) => (
              <button key={l.code} type="button" lang={l.code} aria-pressed={l.code === lang} onClick={() => (l.code === lang ? setOpen(false) : setLang(l.code))}>
                <i aria-hidden>{l.short}</i><span>{l.name}</span>{l.code === lang && <Check size={20} />}
              </button>
            ))}
          </div>
        </div>
      </Sheet>
    </>
  );
}
