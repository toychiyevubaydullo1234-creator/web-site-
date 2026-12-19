import { useEffect, useState } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { copyText } from '../accounts';
import { useAuth, useToast } from '../context';
import { Field, GROUP_COLORS, Sheet, SheetHead, Skeleton, Switch, useFetch } from './ui';
import { canSaveFiles } from '../native';
import { digits, shownDigits } from './Payment';
import { BRAND } from './Logo';

/* Maktab formalari (faqat admin): sinf, fan, dars vaqtlari va choraklar, ro'yxat bilan o'quvchi qo'shish */

const GRADES = Array.from({ length: 11 }, (_, i) => i + 1);

function Foot({ busy, error, onClose, label = t('Saqlash'), busyText, disabled }) {
  return (
    <div className="modal-foot">
      {error && <p className="error-text" role="alert">{error}</p>}
      <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
      <button className="btn btn-primary btn-lg" disabled={busy || disabled}>{busy ? <><span className="spinner" />{busyText}</> : label}</button>
    </div>
  );
}

/** Formani yuborish: xato bo'lsa matni ostida chiqadi */
function useSubmit(send) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await send(); } catch (err) { setError(err.message); setBusy(false); }
  };
  return { submit, busy, error };
}

/** Funksiya, komponent emas: Field ichida <select> ekanini ko'rib, yorliqni qutining ichiga qo'yadi */
const teacherSelect = (teachers, value, onChange) => (
  <select className="select" value={teachers.data ? value : ''} onChange={onChange}>
    <option value="">{t('Biriktirilmagan')}</option>
    {(teachers.data || []).map((x) => <option key={x.id} value={x.id}>{x.name}{x.subject ? ` · ${t(x.subject)}` : ''}</option>)}
  </select>
);

/* ───────────── Sinf ───────────── */

function ClassFields({ cls, onClose, onSaved }) {
  const toast = useToast();
  const teachers = useFetch(() => api.get('/teachers'), []);
  const [f, setF] = useState({
    grade: cls?.grade || 1, letter: cls?.letter ?? 'A', teacherId: cls?.teacherId || '', room: cls?.room || '', color: cls?.color || 'indigo',
    fee: cls?.fee ?? '', starter: true,
  });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const { submit, busy, error } = useSubmit(async () => {
    const { fee, starter, ...body } = f;
    let saved;
    if (cls) {
      saved = await api.put(`/school/classes/${cls.id}`, body);
      if (String(fee) !== String(cls.fee ?? '')) await api.put('/payments/fee', { groupId: cls.id, amount: fee === '' ? null : fee });
      toast.success(t('Sinf saqlandi'));
    } else {
      saved = await api.post('/school/classes', { ...body, fee: fee === '' ? null : fee, starter });
      if (saved.left) toast.error(t("{0} ta dars jadvalga sig'madi. Dars jadvalida qo'lda joylang", saved.left));
      else toast.success(t("{0} qo'shildi", saved.name));
    }
    onSaved(saved);
    onClose();
  });
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={cls ? t('Sinfni tahrirlash') : t('Yangi sinf')} subtitle={cls?.name} onClose={onClose} />
      <div className="modal-body fields two pairs">
        <Field label={t('Sinf')}><select className="select" value={f.grade} onChange={set('grade')}>{GRADES.map((n) => <option key={n} value={n}>{t('{0}-sinf', n)}</option>)}</select></Field>
        <Field label={t('Harfi')}><input className="input" value={f.letter} onChange={set('letter')} maxLength={3} autoCapitalize="characters" autoComplete="off" placeholder="A" /></Field>
        <Field label={t('Sinf rahbari')} className="full">{teacherSelect(teachers, f.teacherId, set('teacherId'))}</Field>
        <Field label={t('Xona')}><input className="input" value={f.room} onChange={set('room')} placeholder={t('201-xona')} maxLength={40} autoComplete="off" /></Field>
        <Field label={t("Oylik to'lov, so'm")}><input className="input num" inputMode="numeric" value={shownDigits(f.fee)} onChange={(e) => setF((x) => ({ ...x, fee: digits(e.target.value) }))} placeholder="0" autoComplete="off" /></Field>
        <Field label={t('Rang')} className="full">
          <div className="color-pick">
            {Object.entries(GROUP_COLORS).map(([k, c]) => <button type="button" key={k} className={f.color === k ? 'on' : ''} style={{ background: c }} onClick={() => setF((x) => ({ ...x, color: k }))} aria-label={k} aria-pressed={f.color === k} />)}
          </div>
        </Field>
        {!cls && (
          <div className="row between switch-line full">
            <div><b>{t("Tayyor fanlar va dars jadvali")}</b><p>{t("Shu sinfning odatdagi fanlari qo'shiladi va haftalik jadval o'zi tuziladi. Keyin o'zgartirasiz.")}</p></div>
            <Switch checked={f.starter} onChange={(v) => setF((x) => ({ ...x, starter: v }))} label={t("Tayyor fanlar va dars jadvali")} />
          </div>
        )}
      </div>
      <Foot busy={busy} error={error} onClose={onClose} label={cls ? t('Saqlash') : t("Sinf qo'shish")} />
    </form>
  );
}

/** cls bo'lsa tahrirlash, bo'lmasa yangi sinf */
export function ClassForm({ open, cls, onClose, onSaved }) {
  return <Sheet open={open} onClose={onClose} label={cls ? t('Sinfni tahrirlash') : t('Yangi sinf')}>{open && <ClassFields cls={cls} onClose={onClose} onSaved={onSaved} />}</Sheet>;
}

/* ───────────── Fan ───────────── */

function CourseFields({ cls, course, onClose, onSaved, onDelete }) {
  const toast = useToast();
  const teachers = useFetch(() => api.get('/teachers'), []);
  const [f, setF] = useState({ subject: t(course?.subject) || '', hours: String(course?.hours ?? 2), teacherId: course?.teacherId || '' });
  const used = new Set(cls.courses.filter((c) => c !== course).map((c) => c.subject));
  // Bazaga o'zbekcha nomi yoziladi: boshqa tilda ishlaydiganlar ham o'z tilida ko'radi
  const subject = cls.subjects.find((s) => t(s).toLowerCase() === f.subject.trim().toLowerCase()) || f.subject.trim();
  const { submit, busy, error } = useSubmit(async () => {
    const body = { subject, hours: Number(f.hours) || 0, teacherId: f.teacherId || null };
    const { moved, ...page } = course ? await api.put(`/school/courses/${course.id}`, body) : await api.post(`/school/classes/${cls.id}/courses`, body);
    toast.success(!course ? t("{0} qo'shildi", t(subject)) : moved ? t("Fan saqlandi. O'qituvchi band edi, {0} ta darsning vaqti almashdi", moved) : t('Fan saqlandi'));
    onSaved(page);
    onClose();
  });
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={course ? t('Fanni tahrirlash') : t("Fan qo'shish")} subtitle={cls.name} onClose={onClose} />
      <div className="modal-body fields">
        <Field label={t('Fan nomi')}>
          <input className="input" list="subjects" value={f.subject} onChange={(e) => setF((x) => ({ ...x, subject: e.target.value }))} maxLength={60} autoComplete="off" autoFocus={!course} />
        </Field>
        <datalist id="subjects">{cls.subjects.filter((s) => !used.has(s)).map((s) => <option key={s} value={t(s)} />)}</datalist>
        <Field label={t("O'qituvchi")}>{teacherSelect(teachers, f.teacherId, (e) => setF((x) => ({ ...x, teacherId: e.target.value })))}</Field>
        <Field label={t('Haftasiga nechta dars')}>
          <select className="select" value={f.hours} onChange={(e) => setF((x) => ({ ...x, hours: e.target.value }))}>{Array.from({ length: 13 }, (_, n) => <option key={n} value={n}>{n}</option>)}</select>
        </Field>
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        {course && <button type="button" className="btn btn-ghost btn-lg more" style={{ color: 'var(--absent)' }} onClick={() => onDelete(course)}>{t("Fanni o'chirish")}</button>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !subject}>{busy ? <span className="spinner" /> : t('Saqlash')}</button>
      </div>
    </form>
  );
}

export function CourseForm({ open, ...props }) {
  return <Sheet open={open} onClose={props.onClose} label={t('Fan')}>{open && <CourseFields {...props} />}</Sheet>;
}

/* ───────────── Dars vaqtlari va choraklar ───────────── */

/** Serverdagi bells() bilan bir xil hisob: saqlashdan oldin qo'ng'iroqlar ko'rinib turadi */
function previewBells(f) {
  const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  let at = Number(f.start.slice(0, 2)) * 60 + Number(f.start.slice(3));
  return Array.from({ length: 7 }, (_, i) => {
    const from = at;
    at += Number(f.lesson) + Number(i + 1 === Number(f.longAfter) ? f.longPause : f.pause);
    return { n: i + 1, from: clock(from), to: clock(from + Number(f.lesson)) };
  });
}

function SettingsFields({ onClose, onSaved }) {
  const toast = useToast();
  const { data, error: failed } = useFetch(() => api.get('/school/settings'), []);
  const [f, setF] = useState(null);
  useEffect(() => { if (data) setF(data); }, [data]);
  const { submit, busy, error } = useSubmit(async () => {
    const { start, lesson, pause, longPause, longAfter, saturday, dates } = f;
    onSaved(await api.put('/school/settings', { start, lesson, pause, longPause, longAfter, saturday, dates }));
    toast.success(t('Saqlandi'));
    onClose();
  });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setDate = (i, k) => (e) => setF((x) => ({ ...x, dates: x.dates.map((d, j) => (j === i ? { ...d, [k]: e.target.value } : d)) }));
  const number = (k, label) => <Field label={label}><input className="input num" type="number" inputMode="numeric" value={f[k]} onChange={set(k)} /></Field>;
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t('Maktab sozlamalari')} subtitle={f && t("{0}/{1} o'quv yili", f.year, f.year + 1)} onClose={onClose} />
      <div className="modal-body">
        {!f ? (failed ? <p className="error-text">{failed}</p> : <Skeleton h={320} />) : (
          <>
            <div className="fields two pairs">
              <h3 className="fields-title full">{t('Dars vaqtlari')}</h3>
              <Field label={t('Birinchi dars boshlanadi')}><input className="input" type="time" value={f.start} onChange={set('start')} /></Field>
              {number('lesson', t('Bitta dars, daqiqa'))}
              {number('pause', t('Tanaffus, daqiqa'))}
              {number('longPause', t('Katta tanaffus, daqiqa'))}
              <Field label={t('Katta tanaffus')} className="full"><select className="select" value={f.longAfter} onChange={set('longAfter')}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{t('{0}-darsdan keyin', n)}</option>)}</select></Field>
              <div className="row between switch-line full"><b>{t('Shanba ham dars kuni')}</b><Switch checked={f.saturday} onChange={(v) => setF((x) => ({ ...x, saturday: v }))} label={t('Shanba ham dars kuni')} /></div>
            </div>
            {f.start && <ol className="bells">{previewBells(f).map((b) => <li key={b.n}><b>{b.n}</b>{b.from}–{b.to}</li>)}</ol>}
            <h3 className="fields-title" style={{ marginTop: 18 }}>{t('Choraklar')}</h3>
            <div className="term-dates">
              {f.dates.map((d, i) => (
                <div key={d.term}>
                  <b>{t('{0}-chorak', d.term)}</b>
                  <input className="input" type="date" value={d.from} onChange={setDate(i, 'from')} aria-label={t('{0}-chorak boshlanishi', d.term)} />
                  <input className="input" type="date" value={d.to} onChange={setDate(i, 'to')} aria-label={t('{0}-chorak tugashi', d.term)} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <Foot busy={busy} error={error} onClose={onClose} disabled={!f} />
    </form>
  );
}

export function SchoolSettings({ open, onClose, onSaved }) {
  return <Sheet open={open} onClose={onClose} label={t('Maktab sozlamalari')}>{open && <SettingsFields onClose={onClose} onSaved={onSaved} />}</Sheet>;
}

/* ───────────── Ro'yxat bilan o'quvchi qo'shish ───────────── */

function BulkFields({ group, onClose, onSaved, onDone, issued }) {
  const { botUsername } = useAuth();
  const toast = useToast();
  const [text, setText] = useState('');
  const names = [...new Set(text.split(/[\n,;]+/).map((x) => x.replace(/^\s*\d+[.)]?\s*/, '').replace(/\s+/g, ' ').trim()).filter(Boolean))];
  const { submit, busy, error } = useSubmit(async () => {
    const res = await api.post('/accounts/bulk', { groupId: group.id, names });
    onDone(res);
    onSaved();
  });
  if (issued) {
    const lines = issued.list.map((x) => `${x.name}: ${x.login} / ${x.password}`);
    const install = t("Telefonga o'rnatish: saytni oching va «Telefonga ilova qilib o'rnatish» tugmasini bosing");
    const copy = async () => {
      await copyText([`${BRAND} · ${issued.groupName}`, t('Sayt: {0}', window.location.origin), ...(botUsername ? [`Telegram: @${botUsername}`] : []), '', ...lines, '', install].join('\n'));
      toast.success(t('Nusxalandi'));
    };
    return (
      <>
        <SheetHead title={t("{0} ta o'quvchi qo'shildi", issued.list.length)} subtitle={t("Parollar faqat hozir ko'rinadi. Nusxalab oling yoki chop eting.")} onClose={onClose} />
        <div className="modal-body">
          {issued.skipped > 0 && <p className="muted issued-note">{t("{0} ta o'quvchi ro'yxatda bor edi, qaytadan qo'shilmadi", issued.skipped)}</p>}
          <div className="receipt issued">
            <h3>{BRAND} · {issued.groupName}</h3>
            {/* Qog'ozda ham kirish manzili turishi kerak: o'quvchi uni telefoniga o'zi yozadi */}
            <p className="issued-where">
              <span>{t('Sayt: {0}', window.location.host)}</span>
              {botUsername && <span>Telegram: @{botUsername}</span>}
            </p>
            <table>
              <thead><tr><th>{t("O'quvchi")}</th><th>{t('Login')}</th><th>{t('Parol')}</th></tr></thead>
              <tbody>{issued.list.map((x) => <tr key={x.id}><td>{x.name}</td><td><code>{x.login}</code></td><td><code>{x.password}</code></td></tr>)}</tbody>
            </table>
            <p className="issued-tip">{install}</p>
          </div>
        </div>
        <div className="modal-foot">
          {canSaveFiles && <button type="button" className="btn btn-secondary btn-lg" onClick={() => window.print()}><Printer size={18} />{t('Chop etish')}</button>}
          <button type="button" className="btn btn-primary btn-lg" onClick={copy}><Copy size={18} />{t('Nusxalash')}</button>
        </div>
      </>
    );
  }
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t("Ro'yxat bilan qo'shish")} subtitle={group.name} onClose={onClose} />
      <div className="modal-body fields">
        <Field label={t("O'quvchilar, har qatorda bitta ism")} hint={t("Excel yoki Word'dan ko'chirib qo'ysangiz ham bo'ladi. Har biriga login va parol tayyor chiqadi.")}>
          <textarea className="textarea" style={{ minHeight: 220 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Ali Valiyev\nMadina Karimova\nJasur Toshmatov'} autoFocus />
        </Field>
        {names.length > 40 && <p className="error-text">{t("Bir yo'la 40 tagacha o'quvchi qo'shiladi")}</p>}
      </div>
      <Foot busy={busy} error={error} onClose={onClose} disabled={!names.length || names.length > 40} busyText={t('Tayyorlanmoqda')} label={<><Check size={18} />{names.length ? t("{0} ta o'quvchini qo'shish", names.length) : t("Qo'shish")}</>} />
    </form>
  );
}

export function BulkForm({ open, group, onClose, onSaved }) {
  const [issued, setIssued] = useState(null);
  useEffect(() => { if (open) setIssued(null); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} label={t("Ro'yxat bilan qo'shish")} dismissible={!issued}>
      {open && <BulkFields group={group} onClose={onClose} onSaved={onSaved} issued={issued} onDone={setIssued} />}
    </Sheet>
  );
}
