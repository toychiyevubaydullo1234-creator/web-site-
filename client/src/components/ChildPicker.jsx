import { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { t } from '../i18n';
import { searchKey } from '../accounts';
import { Avatar } from './ui';

const Person = ({ student: s }) => (
  <>
    <Avatar name={s.name} size="sm" />
    <span><b>{s.name}</b><small>{s.groupName || t('Guruhsiz')}</small></span>
  </>
);

/**
 * Ota-onaga farzandlarini biriktirish: tanlanganlari ro'yxatda turadi, yangisi qidirib topiladi.
 * Odatda bitta farzand bo'ladi, shuning uchun tanlangach qidiruv yopiladi.
 */
export default function ChildPicker({ students, value, onChange, error }) {
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);

  const picked = value.map((id) => students.find((s) => s.id === id)).filter(Boolean);
  const key = searchKey(q.trim());
  const found = students
    .filter((s) => !value.includes(s.id) && searchKey(`${s.name} ${s.groupName}`).includes(key))
    .sort((a, b) => a.name.localeCompare(b.name));

  const add = (id) => { onChange([...picked.map((s) => s.id), id]); setQ(''); setMore(false); };
  const onKey = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); // forma yuborilib ketmasin
    if (key && found.length) add(found[0].id);
  };

  return (
    <fieldset className={`kids full ${error ? 'bad' : ''}`}>
      <legend>{picked.length > 1 ? t('Farzandlari') : t('Farzandi')}</legend>
      {picked.length > 0 && (
        <ul className="kids-picked">
          {picked.map((s) => (
            <li key={s.id}>
              <Person student={s} />
              <button type="button" className="icon-btn plain" onClick={() => onChange(picked.filter((x) => x !== s).map((x) => x.id))} aria-label={t('{0}: olib tashlash', s.name)} title={t('Olib tashlash')}><X size={18} /></button>
            </li>
          ))}
        </ul>
      )}
      {more || !picked.length ? (
        <div className="kids-find">
          <div className="input-icon">
            <Search size={18} />
            <input name="childIds" className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
              placeholder={t("O'quvchining ismi")} aria-label={t("O'quvchi qidirish")} autoComplete="off" />
          </div>
          <div className="kids-list">
            {found.map((s) => <button key={s.id} type="button" onClick={() => add(s.id)}><Person student={s} /><Plus size={18} /></button>)}
            {!found.length && <p>{students.length ? t("Bunday o'quvchi topilmadi") : t("Hali o'quvchi yo'q")}</p>}
          </div>
        </div>
      ) : (
        <button type="button" className="kids-more" onClick={() => setMore(true)}><Plus size={17} />{t("Yana farzand qo'shish")}</button>
      )}
      {error && <span className="hint" role="alert">{error}</span>}
    </fieldset>
  );
}
