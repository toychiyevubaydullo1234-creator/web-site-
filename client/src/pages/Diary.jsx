import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, NotebookPen } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth } from '../context';
import { Empty, STATUS, STATUS_ICON, Skeleton, fmtDate, shiftDate, useFetch, weekdayName, weekdayShort } from '../components/ui';
import { LessonLine } from '../components/School';
import { useReturn } from './StudentPages';

/** Kundalik va baholar faqat maktab o'quvchisida. Markazdagi farzand tanlangan bo'lsa, shu ko'rinadi */
export const NotSchool = ({ icon, child }) => (
  <div className="card"><Empty icon={icon} title={t("Bu bo'lim maktab o'quvchilari uchun")} text={child && t("{0} maktab sinfida emas, o'quv markaz guruhida o'qiydi", child.name)} /></div>
);

/** Maktab o'quvchisimi: ota-onada tanlangan farzandga, o'quvchida o'ziga qaraladi */
export function useSchoolCabinet() {
  const { user } = useAuth();
  const cabinet = { base: '/student', ...useOutletContext() };
  return { ...cabinet, inSchool: cabinet.child ? cabinet.child.school : user.school };
}

const DAY_STATUS = { present: t('Darsga keldi'), excused: STATUS.excused.label, absent: STATUS.absent.label };

function DayCard({ day, today, on }) {
  return (
    <section className={`card diary-day ${on ? 'on' : ''} ${day.date === today ? 'now' : ''}`}>
      <div className="card-head">
        <div><h2>{weekdayName(day.date)}</h2><p>{fmtDate(day.date)}{day.date === today && ` · ${t('Bugun').toLowerCase()}`}</p></div>
        {day.status && <span className={`badge ${day.status}`}>{STATUS_ICON[day.status]} {DAY_STATUS[day.status]}</span>}
      </div>
      {day.lessons.length ? <div className="card-body lessons">{day.lessons.map((l, i) => <LessonLine key={i} lesson={l} />)}</div>
        : <p className="card-body subtle row"><CalendarDays size={18} />{day.holiday ? t("Ta'til") : t("Dars yo'q")}</p>}
    </section>
  );
}

/** Kundalik: hafta kunlari, darslar, uyga vazifa va baholar */
export default function Diary() {
  const { base, child, inSchool } = useSchoolCabinet();
  const [date, setDate] = useState('');
  const [day, setDay] = useState(0); // telefonda ochiq turgan kun
  const { data, loading, error, reload } = useFetch(() => (inSchool ? api.get(`${base}/diary?date=${date}`) : Promise.resolve(null)), [base, date, inSchool]);
  useReturn(reload);
  // Hafta ochilganda: bugun dars kuni bo'lsa bugun; dam olish kuni haftaning oxirgi dars kuni
  // (shanba-yakshanba ota-ona haftada nima o'tilganini ko'radi); boshqa haftada dushanba
  useEffect(() => {
    if (!data) return;
    const i = data.days.findIndex((d) => d.date === data.today);
    const weekend = i < 0 && data.today >= data.monday && data.today <= shiftDate(data.monday, 6);
    setDay(weekend ? data.days.length - 1 : Math.max(0, i));
  }, [data?.monday]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!inSchool) return <NotSchool icon={NotebookPen} child={child} />;
  if (!data) return error ? <div className="card"><Empty icon={NotebookPen} title={t("Ma'lumot yuklanmadi")} text={error} /></div> : <Skeleton h={480} style={{ borderRadius: 18 }} />;
  const { days, monday, today } = data;
  const thisWeek = days.some((d) => d.date === today) || (today >= monday && today <= shiftDate(monday, 6));

  return (
    <>
      <div className="page-head diary-head">
        <div><h1>{t('Kundalik')}</h1><p>{child ? child.name : t('Darslar, uyga vazifa va baholar')}</p></div>
        <div className="week-nav">
          <button type="button" className="icon-btn" onClick={() => setDate(shiftDate(monday, -7))} aria-label={t('Oldingi hafta')}><ChevronLeft size={20} /></button>
          <button type="button" className="week-now" disabled={thisWeek} onClick={() => setDate('')}>
            <b>{fmtDate(monday)} – {fmtDate(days[days.length - 1].date)}</b><span>{thisWeek ? t('Shu hafta') : t('Shu haftaga qaytish')}</span>
          </button>
          <button type="button" className="icon-btn" onClick={() => setDate(shiftDate(monday, 7))} aria-label={t('Keyingi hafta')}><ChevronRight size={20} /></button>
        </div>
      </div>
      <div className="day-tabs" role="group" aria-label={t('Hafta kuni')}>
        {days.map((d, i) => (
          <button key={d.date} type="button" className={`${i === day ? 'on' : ''} ${d.date === today ? 'now' : ''}`} aria-pressed={i === day} onClick={() => setDay(i)}>{weekdayShort(d.date)}<b>{+d.date.slice(8)}</b></button>
        ))}
      </div>
      <div className={`diary ${loading ? 'busy' : ''}`}>{days.map((d, i) => <DayCard key={d.date} day={d} today={today} on={i === day} />)}</div>
    </>
  );
}
