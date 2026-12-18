import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookMarked, CalendarX, ChevronRight, GraduationCap, NotebookPen, Plus, School as SchoolIcon, Settings, WifiOff } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth } from '../context';
import { Empty, Skeleton, Stat, fmtDate, useFetch } from '../components/ui';
import { Avg, TodayLessons } from '../components/School';
import { ClassForm, SchoolSettings } from '../components/SchoolForms';

function ClassCard({ cls: c }) {
  return (
    <Link to={`/school/class/${c.id}`} className="card group-card class-card" style={{ '--gc': `var(--gc-${c.color})` }}>
      <div className="gc-top">
        <span className="class-name">{c.name}</span>
        <div>
          <b>{c.teacherName || t("Sinf rahbari yo'q")}</b>
          <span>{c.mine ? t('Siz sinf rahbarisiz') : t('Sinf rahbari')}{c.room && ` · ${c.room}`}</span>
        </div>
      </div>
      <p className="class-today">
        {c.lessonsToday ? <span className={c.filledToday === c.lessonsToday ? 'ok' : ''}><NotebookPen size={15} />{t("Jurnal {0}/{1}", c.filledToday, c.lessonsToday)}</span> : <span><NotebookPen size={15} />{t("Bugun dars yo'q")}</span>}
        {c.absentToday > 0 && <span className="bad"><CalendarX size={15} />{t('{0} ta kelmadi', c.absentToday)}</span>}
      </p>
      <div className="gc-foot">
        <div><b>{c.studentCount}</b><span>{t("O'quvchi")}</span></div>
        <div><b>{c.courseCount}</b><span>{t('Fan')}</span></div>
        <div><Avg value={c.avg} /><span>{t("O'rtacha")}</span></div>
      </div>
    </Link>
  );
}

/** Maktab: sinflar, o'qituvchining bugungi darslari va fanlari */
export default function School() {
  const { isAdmin } = useAuth();
  const nav = useNavigate();
  const { data, error, reload } = useFetch(() => api.get('/school'), []);
  const [form, setForm] = useState(''); // 'class' | 'settings'

  if (!data) {
    return error ? <div className="card"><Empty icon={WifiOff} title={t("Ma'lumot yuklanmadi")} text={error} action={<button type="button" className="btn btn-primary" onClick={() => reload()}>{t('Qayta urinish')}</button>} /></div>
      : <div className="stack-v" style={{ gap: 16 }}><Skeleton h={120} style={{ borderRadius: 18 }} /><Skeleton h={360} style={{ borderRadius: 18 }} /></div>;
  }
  const { classes, courses, term, holiday } = data;
  const sum = (k) => classes.reduce((a, c) => a + c[k], 0);

  return (
    <>
      <div className="page-head">
        <div><h1>{t('Maktab')}</h1><p>{holiday ? t("Hozir ta'til") : t('{0}-chorak: {1} – {2}', term.term, fmtDate(term.from), fmtDate(term.to))}</p></div>
        {isAdmin && (
          <div className="page-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setForm('settings')}><Settings size={17} />{t('Sozlamalar')}</button>
            <button type="button" className="btn btn-primary" onClick={() => setForm('class')}><Plus size={17} />{t("Sinf qo'shish")}</button>
          </div>
        )}
      </div>

      {isAdmin && classes.length > 0 && (
        <div className="grid grid-4" style={{ marginBottom: 18 }}>
          <Stat icon={SchoolIcon} tone="primary" label={t('Sinflar')} value={classes.length} />
          <Stat icon={GraduationCap} tone="primary" label={t("O'quvchilar")} value={sum('studentCount')} />
          <Stat icon={NotebookPen} tone="primary" label={t("Bugun to'ldirilgan jurnal")} value={sum('lessonsToday') ? `${sum('filledToday')}/${sum('lessonsToday')}` : '—'} />
          <Stat icon={CalendarX} tone="absent" label={t('Bugun kelmadi')} value={sum('absentToday')} />
        </div>
      )}

      {courses.length > 0 && <TodayLessons data={data} />}

      {classes.length ? (
        <>
          {courses.length > 0 && <h2 className="block-title">{t('Sinflar')}</h2>}
          <div className="grid grid-3">{classes.map((c) => <ClassCard key={c.id} cls={c} />)}</div>
        </>
      ) : (
        <div className="card">
          {isAdmin ? <Empty icon={SchoolIcon} title={t("Birinchi sinfni qo'shing")} text={t("Fanlar va dars jadvali tayyor qo'shiladi. Keyin o'quvchilarni ro'yxat bilan kiritasiz.")}
            action={<button type="button" className="btn btn-primary btn-lg" onClick={() => setForm('class')}><Plus size={18} />{t("Sinf qo'shish")}</button>} />
            : <Empty icon={SchoolIcon} title={t("Sizga sinf biriktirilmagan")} text={t("Administrator sizni fanga yoki sinfga biriktirgandan keyin shu yerda chiqadi")} />}
        </div>
      )}

      {courses.length > 0 && (
        <>
          <h2 className="block-title">{t('Mening fanlarim')}</h2>
          <div className="card acc-list">
            {courses.map((c) => (
              <Link key={c.id} to={`/school/course/${c.id}`} className="list-row">
                <span className="stat-icon tone-primary"><BookMarked size={18} /></span>
                <div><b>{t(c.subject)}</b><span>{c.className} · {t('haftasiga {0} dars', c.hours)}</span></div>
                <ChevronRight size={18} />
              </Link>
            ))}
          </div>
        </>
      )}

      <ClassForm open={form === 'class'} onClose={() => setForm('')} onSaved={(c) => nav(`/school/class/${c.id}`)} />
      <SchoolSettings open={form === 'settings'} onClose={() => setForm('')} onSaved={() => reload(true)} />
    </>
  );
}
