import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, ChevronRight, CircleAlert, Megaphone, NotebookPen } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useToast } from '../context';
import { fmtDate, fmtDateLong, useFetch, weekdayName, weekdayShort } from './ui';

/* Maktab sahifalarida takrorlanadigan qismlar: baho belgisi, chorak tanlash, dars qatori, e'lonlar */

/** Hafta kunlari dushanbadan: DAYS[0] — dushanba */
export const DAYS = [1, 2, 3, 4, 5, 6].map((n) => ({ day: n, name: weekdayName(`2024-01-0${n}`), short: weekdayShort(`2024-01-0${n}`) }));

/** «5-A sinfi». Harfi yo'q sinfning nomi «5-sinf», bunga «sinfi» qo'shilmaydi */
export function classTitle(name) {
  const plain = /^(\d+)-sinf$/.exec(name || '');
  return plain ? t('{0}-sinf', plain[1]) : t('{0} sinfi', name);
}

/** Baho: 5 yashil, 4 ko'k, 3 sariq, 2 qizil, «n» — darsda bo'lmagan. Rang doim raqam bilan birga */
export function Grade({ value, size = '', test, title }) {
  if (value == null) return null;
  return <b className={`grade g${value} ${size} ${test ? 'test' : ''}`} title={title || (value === 'n' ? t("Darsda bo'lmagan") : test ? t('Nazorat ishi') : undefined)}>{value === 'n' ? t('NB') : value}</b>;
}

/** O'rtacha baho: 4.33. Rangi yaxlitlangan bahoga qarab */
export const Avg = ({ value }) => (value == null ? <span className="avg none">—</span> : <span className={`avg g${Math.max(2, Math.round(value))}`}>{value.toFixed(2)}</span>);

/** Chorak: 1–4 va (yearly) yillik */
export function TermPicker({ value, current, onChange, yearly }) {
  return (
    <div className="tabs terms" role="group" aria-label={t('Chorak')}>
      {[1, 2, 3, 4].map((n) => (
        <button key={n} type="button" className={`tab ${value === n ? 'active' : ''}`} aria-pressed={value === n} onClick={() => onChange(n)}>
          {t('{0}-chorak', n)}{n === current && <i className="now-dot" title={t('Hozirgi chorak')} />}
        </button>
      ))}
      {yearly && <button type="button" className={`tab ${value === 5 ? 'active' : ''}`} aria-pressed={value === 5} onClick={() => onChange(5)}>{t('Yillik')}</button>}
    </div>
  );
}

/* ───────────── Saqlash navbati ───────────── */

const merge = (a, b) => {
  const out = { ...a, ...b };
  for (const k of ['marks', 'grades']) if (a[k] || b[k]) out[k] = { ...a[k], ...b[k] };
  return out;
};

/**
 * Jurnalda baholar ketma-ket tez qo'yiladi. So'rovlar bir vaqtda ketsa, kech kelgani oldingisini o'chirib yuborishi mumkin,
 * shuning uchun bittadan ketadi, kutib turganlari birlashtiriladi. key — bir xil yozuv (sana yoki chorak).
 * Internet uzilsa, yozilmagan baholar navbatda qoladi va «Qayta urinish» bosilganda ketadi.
 */
export function useSaver(send, onSaved, onReject) {
  const toast = useToast();
  const queue = useRef([]);
  const busy = useRef(false);
  const latest = useRef({});
  latest.current = { send, onSaved, onReject, toast };
  const [state, setState] = useState(''); // '' | 'saving' | 'saved' | 'error'
  const [error, setError] = useState('');

  const flush = useCallback(async () => {
    if (busy.current || !queue.current.length) return;
    busy.current = true;
    setState('saving');
    while (queue.current.length) {
      const job = queue.current.shift();
      try {
        const res = await latest.current.send(job.key, job.body);
        if (!queue.current.length) latest.current.onSaved(job.key, res);
      } catch (e) {
        latest.current.toast.error(e.message); // sahifadan chiqib ketgan bo'lsa ham ko'rinadi
        if (e.status && e.status < 500) { latest.current.onReject(); continue; } // server qabul qilmadi: qayta yuborish befoyda
        // Keyin qo'shilgani ustun turadi
        const next = queue.current.find((x) => x.key === job.key);
        if (next) next.body = merge(job.body, next.body);
        else queue.current.unshift(job);
        busy.current = false;
        setError(e.message);
        setState('error');
        return;
      }
    }
    busy.current = false;
    setState('saved');
  }, []);

  const save = useCallback((key, body) => {
    const last = queue.current[queue.current.length - 1];
    if (last?.key === key) last.body = merge(last.body, body);
    else queue.current.push({ key, body });
    flush();
  }, [flush]);

  useEffect(() => {
    const onLeave = (e) => { if (busy.current || queue.current.length) e.preventDefault(); };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, []);

  return { save, retry: flush, state, error };
}

export function SaveState({ saver }) {
  const { state, error, retry } = saver;
  if (state === 'error') return <button type="button" className="save-state bad" onClick={retry} title={error}><CircleAlert size={16} />{t('Saqlanmadi. Qayta urinish')}</button>;
  return (
    <span className="save-state" role="status">
      {state === 'saving' ? <><span className="spinner" />{t('Saqlanmoqda')}</> : state === 'saved' ? <><Check size={16} />{t('Saqlandi')}</> : ''}
    </span>
  );
}

/* ───────────── O'qituvchining bugungi darslari ───────────── */

export function TodayLessons({ data }) {
  const { lessons, holiday, today } = data;
  return (
    <section className="card today-lessons">
      <div className="card-head"><div><h2>{t('Bugungi darslarim')}</h2><p>{fmtDateLong(today)}</p></div></div>
      {!lessons.length ? <p className="card-body subtle">{holiday ? t("Hozir ta'til") : t("Bugun darsingiz yo'q")}</p> : (
        <div className="card-body tl-lessons">
          {lessons.map((l) => (
            <Link key={l.n} to={`/school/course/${l.courseId}`}>
              <i>{l.n}</i>
              <div><b>{t(l.subject)} · {l.className}</b><span>{l.from}–{l.to}{l.room && ` · ${l.room}`}</span></div>
              {l.filled ? <span className="badge present"><Check size={14} />{t("{0} ta baho", l.marks)}</span> : <span className="badge excused">{t("To'ldirilmagan")}</span>}
              <ChevronRight size={18} />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

/** O'qituvchining bosh sahifasida */
export function MyDay() {
  const { data } = useFetch(() => api.get('/school'), []);
  return data && (data.courses.length > 0 || data.lessons.length > 0) ? <TodayLessons data={data} /> : null;
}

/* ───────────── O'quvchi va ota-ona bosh sahifasi ───────────── */

/** Bitta dars: raqami, fan, mavzu yoki vazifa, baho */
export function LessonLine({ lesson: l, short }) {
  const done = l.topic || l.homework || l.mark != null;
  const task = done ? l.homework : l.prepare;
  return (
    <div className="lesson">
      <i>{l.n || '+'}</i>
      <div>
        <b>{t(l.subject)}{l.test && <span className="badge primary">{t('Nazorat ishi')}</span>}</b>
        <span>{[l.from && `${l.from}–${l.to}`, !short && l.teacher].filter(Boolean).join(' · ')}</span>
        {!short && l.topic && <span>{t('Mavzu: {0}', l.topic)}</span>}
        {task && <p><NotebookPen size={15} aria-hidden /><span><em>{done ? t('Uyga vazifa') : t('Tayyorlash kerak')}:</em> {task}</span></p>}
      </div>
      <Grade value={l.mark} size="lg" test={l.test} />
    </div>
  );
}

/** Bugungi darslar; kun tugagan yoki dars bo'lmasa, keyingi o'quv kuni */
export function LessonsCard({ school, today }) {
  const { today: now, next } = school;
  const last = now.lessons[now.lessons.length - 1];
  const clock = new Date().toTimeString().slice(0, 5);
  const over = !now.lessons.length || (last?.to && clock > last.to && !now.lessons.some((l) => l.mark != null));
  const day = over && next ? next : now;
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>{day === now ? t('Bugungi darslar') : t('Keyingi darslar')}</h2><p>{day.date === today ? fmtDateLong(day.date) : `${weekdayName(day.date)}, ${fmtDate(day.date)}`}</p></div>
        <Link to="/diary" className="link">{t('Kundalik')}</Link>
      </div>
      {day.lessons.length ? <div className="card-body lessons">{day.lessons.map((l, i) => <LessonLine key={i} lesson={l} short />)}</div>
        : <p className="card-body subtle row"><CalendarDays size={18} />{day.holiday ? t("Hozir ta'til") : t("Bugun dars yo'q")}</p>}
    </div>
  );
}

/** Oxirgi e'lonlar (bosh sahifada) */
export function NewsCard({ news }) {
  if (!news?.length) return null;
  return (
    <section className="card news-card">
      {news.map((n) => (
        <article key={n.id}>
          <span className="stat-icon tone-primary"><Megaphone size={18} /></span>
          <div><b>{n.title}</b>{n.text && <p>{n.text}</p>}<small>{fmtDate(n.createdAt)}</small></div>
        </article>
      ))}
    </section>
  );
}

/** Chorak o'rtachasi: bosh sahifadan baholarga */
export function TermLink({ school }) {
  return (
    <Link to="/marks" className="card term-link">
      <Avg value={school.avg} />
      <div><b>{t("{0}-chorak o'rtacha bahosi", school.term)}</b><span>{school.avg == null ? t("Hali baho qo'yilmagan") : t("Fanlar bo'yicha baholarni ko'rish")}</span></div>
      <ArrowRight size={18} />
    </Link>
  );
}
