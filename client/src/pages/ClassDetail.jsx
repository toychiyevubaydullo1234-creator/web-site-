import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, BookMarked, CalendarCheck, CalendarDays, ChevronRight, Clock, Download, FileText, GraduationCap, ListPlus, MapPin, NotebookPen, Pencil,
  Plus, School as SchoolIcon, Trash2, Trophy, UserPlus, UserSquare2, Users, Wand2,
} from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { Avatar, Confirm, Empty, Loader, Sheet, SheetHead, Skeleton, todayISO, useFetch } from '../components/ui';
import { Avg, DAYS, Grade, TermPicker, classTitle } from '../components/School';
import { BulkForm, ClassForm, CourseForm } from '../components/SchoolForms';
import { StudentForm } from '../components/Forms';
import { money } from '../components/Payment';
import StudentDrawer from '../components/StudentDrawer';
import Exams from '../components/Exams';
import { saveCsv } from '../csv';
import { canSaveFiles } from '../native';
import { History, Journal, Leaderboard } from './GroupDetail';

/* ───────────── Dars jadvali ───────────── */

const todayNumber = () => new Date(`${todayISO()}T12:00:00`).getDay();

/** Katak: admin bosib o'zgartiradi, o'qituvchi o'z fanining jurnalini ochadi */
function Slot({ lesson, course: c, onEdit, label }) {
  const body = c ? <><b>{t(c.subject)}</b><span>{c.teacherName || t("O'qituvchi yo'q")}</span></> : onEdit ? <Plus size={17} /> : null;
  const props = { className: `slot ${c ? '' : 'free'}`, 'aria-label': label };
  if (onEdit) return <button type="button" {...props} onClick={() => onEdit(lesson)}>{body}</button>;
  if (c?.canOpen) return <Link {...props} to={`/school/course/${c.id}`}>{body}</Link>;
  return <div {...props}>{body}</div>;
}

function Timetable({ cls, onEdit }) {
  const { bells, courses, lessons } = cls;
  const days = DAYS.slice(0, cls.days);
  const now = todayNumber();
  const [day, setDay] = useState(now >= 1 && now <= cls.days ? now : 1); // telefonda bitta kun ko'rinadi
  const byId = new Map(courses.map((c) => [c.id, c]));
  const at = (d, n) => byId.get(lessons.find((l) => l.day === d && l.n === n)?.courseId);
  const last = Math.max(0, ...lessons.map((l) => l.n));
  const rows = bells.slice(0, Math.min(bells.length, onEdit ? Math.max(6, last + 1) : last));
  return (
    <>
      <div className="day-tabs" role="group" aria-label={t('Hafta kuni')}>
        {days.map((d) => <button key={d.day} type="button" className={d.day === day ? 'on' : ''} aria-pressed={d.day === day} onClick={() => setDay(d.day)}>{d.short}</button>)}
      </div>
      <div className="card timetable" style={{ '--days': days.length }}>
        <div className="tt-row tt-head" aria-hidden><span />{days.map((d) => <b key={d.day} className={`${d.day === day ? 'on' : ''} ${d.day === now ? 'now' : ''}`}>{d.name}</b>)}</div>
        {rows.map((b) => (
          <div key={b.n} className="tt-row">
            <div className="tt-time"><b>{b.n}</b><span>{b.from}<br />{b.to}</span></div>
            {days.map((d) => {
              const c = at(d.day, b.n);
              return <div key={d.day} className={`tt-cell ${d.day === day ? 'on' : ''}`}><Slot lesson={{ day: d.day, n: b.n }} course={c} onEdit={onEdit} label={`${d.name}, ${t('{0}-dars', b.n)}: ${c ? t(c.subject) : t("bo'sh")}`} /></div>;
            })}
          </div>
        ))}
      </div>
    </>
  );
}

/** Jadval katagiga fan qo'yish: bosilgan zahoti saqlanadi */
function SlotSheet({ cls, slot, onClose, onSaved }) {
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState(null);
  const now = slot && cls.lessons.find((l) => l.day === slot.day && l.n === slot.n)?.courseId;
  const put = async (courseId) => {
    setBusy(courseId || 'none');
    try { onSaved(await api.put(`/school/classes/${cls.id}/lessons`, { ...slot, courseId })); onClose(); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(null); }
  };
  const bell = slot && cls.bells[slot.n - 1];
  return (
    <Sheet open={!!slot} onClose={onClose} label={t('Dars')}>
      {slot && (
        <>
          <SheetHead title={`${DAYS[slot.day - 1].name}, ${t('{0}-dars', slot.n)}`} subtitle={`${bell.from}–${bell.to}`} onClose={onClose} />
          <div className="modal-body">
            <div className="menu" style={{ marginTop: 0 }}>
              {now && <button type="button" onClick={() => nav(`/school/course/${now}`)}><NotebookPen size={20} /><span>{t('Jurnalni ochish')}</span><ChevronRight size={18} /></button>}
              {now && <button type="button" className="danger" disabled={!!busy} onClick={() => put(null)}><Trash2 size={20} /><span>{t('Jadvaldan olish')}</span></button>}
            </div>
            <h3 className="fields-title" style={{ margin: '10px 0 4px' }}>{now ? t('Boshqa fanga almashtirish') : t('Fanni tanlang')}</h3>
            <div className="menu" style={{ marginTop: 0 }}>
              {cls.courses.filter((c) => c.id !== now).sort((a, b) => (b.hours > b.placed) - (a.hours > a.placed)).map((c) => (
                <button key={c.id} type="button" disabled={!!busy} onClick={() => put(c.id)}>
                  <span>{t(c.subject)}<small>{c.teacherName || t("O'qituvchi biriktirilmagan")}</small></span>
                  {busy === c.id ? <span className="spinner" /> : <em className={`badge ${c.placed < c.hours ? 'excused' : ''}`}>{c.placed}/{c.hours}</em>}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}

function TimetableTab({ cls, setCls, goCourses }) {
  const toast = useToast();
  const [slot, setSlot] = useState(null);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const auto = async () => {
    setBusy(true);
    try {
      const { left, ...page } = await api.post(`/school/classes/${cls.id}/lessons/auto`);
      setCls(page);
      if (left) toast.error(t("{0} ta dars sig'madi: o'qituvchi band yoki haftada joy yo'q", left));
      else toast.success(t('Dars jadvali tuzildi'));
      setAsk(false);
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  const left = cls.courses.reduce((a, c) => a + Math.max(0, c.hours - c.placed), 0);

  if (!cls.lessons.length) {
    const empty = !cls.courses.length;
    return (
      <>
        <div className="card">
          <Empty icon={CalendarDays} title={t('Dars jadvali hali tuzilmagan')} text={!cls.canEdit ? '' : empty ? t("Avval fanlarni qo'shing, keyin jadval bir bosishda tuziladi") : t("Haftalik darslar soniga qarab o'zi tuziladi, keyin qo'lda o'zgartirasiz")}
            action={cls.canEdit && (empty ? <button type="button" className="btn btn-primary" onClick={goCourses}><Plus size={17} />{t("Fan qo'shish")}</button>
              : <button type="button" className="btn btn-primary" disabled={busy} onClick={auto}>{busy ? <span className="spinner" /> : <Wand2 size={17} />}{t('Avtomatik tuzish')}</button>)} />
        </div>
      </>
    );
  }
  return (
    <>
      {cls.canEdit && (
        <div className="row between tab-bar">
          <p className="muted">{left ? t("Jadvalga qo'yilmagan {0} ta dars bor", left) : t("O'zgartirish uchun katakni bosing")}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setAsk(true)}><Wand2 size={16} />{t('Qaytadan tuzish')}</button>
        </div>
      )}
      <Timetable cls={cls} onEdit={cls.canEdit ? setSlot : null} />
      <SlotSheet cls={cls} slot={slot} onClose={() => setSlot(null)} onSaved={setCls} />
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={auto} loading={busy} title={t('Jadvalni qaytadan tuzasizmi?')} confirmText={t('Qaytadan tuzish')}
        text={t("Hozirgi dars jadvali o'chadi va yangisi avtomatik tuziladi. Jurnal va baholar o'zgarmaydi.")} />
    </>
  );
}

/* ───────────── Fanlar ───────────── */

function Courses({ cls, setCls }) {
  const toast = useToast();
  const [form, setForm] = useState({ open: false, course: null });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const close = () => setForm((f) => ({ ...f, open: false }));
  const remove = async () => {
    setBusy(true);
    try { setCls(await api.del(`/school/courses/${del.id}`)); toast.success(t("{0} o'chirildi", t(del.subject))); setDel(null); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  const add = cls.canEdit && <button type="button" className="btn btn-primary" onClick={() => setForm({ open: true, course: null })}><Plus size={17} />{t("Fan qo'shish")}</button>;
  const total = cls.courses.reduce((a, c) => a + c.hours, 0);
  return (
    <>
      {cls.courses.length > 0 && <div className="row between tab-bar"><p className="muted">{t('{0} ta fan, haftasiga {1} soat', cls.courses.length, total)}</p>{add}</div>}
      <div className="card acc-list">
        {!cls.courses.length ? <Empty icon={BookMarked} title={t("Hali fan yo'q")} text={cls.canEdit ? t("Fan, o'qituvchi va haftalik darslar sonini kiriting") : ''} action={add} />
          : cls.courses.map((c) => (
            <div key={c.id} className="list-row">
              <span className="stat-icon tone-primary"><BookMarked size={18} /></span>
              <div>
                <b>{t(c.subject)}</b>
                <span>{c.teacherName || <em className="warn">{t("O'qituvchi biriktirilmagan")}</em>} · {t('haftasiga {0} dars', c.hours)}{c.placed !== c.hours && <em className="warn"> · {t('jadvalda {0} ta', c.placed)}</em>}</span>
              </div>
              {cls.canEdit && <button type="button" className="icon-btn plain" onClick={() => setForm({ open: true, course: c })} aria-label={t('{0}: tahrirlash', t(c.subject))}><Pencil size={17} /></button>}
              {c.canOpen && <Link to={`/school/course/${c.id}`} className="btn btn-secondary btn-sm"><NotebookPen size={15} />{t('Jurnal')}</Link>}
            </div>
          ))}
      </div>
      <CourseForm open={form.open} cls={cls} course={form.course} onClose={close} onSaved={setCls} onDelete={(c) => { close(); setDel(c); }} />
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy} title={t("Fanni o'chirasizmi?")}
        text={del && t("{0} fani sinfdan va dars jadvalidan olinadi. Qo'yilgan baholar o'quvchida saqlanib qoladi.", t(del.subject))} />
    </>
  );
}

/* ───────────── Baholar (tabel) ───────────── */

function Grades({ cls, onOpenStudent, refreshKey }) {
  const [term, setTerm] = useState(cls.term.term);
  const { data, loading } = useFetch(() => api.get(`/school/classes/${cls.id}/grades?term=${term}`), [cls.id, term, refreshKey]);
  const csv = () => saveCsv(`baholar-${cls.name}-${data.term === 5 ? 'yillik' : `${data.term}-chorak`}`, [
    [t("O'quvchi"), ...data.courses.map((c) => t(c.subject)), t("O'rtacha")],
    ...data.rows.map((r) => [r.name, ...data.courses.map((c) => r.cells[c.id].final ?? ''), r.avg ?? '']),
  ]);
  return (
    <>
      <div className="row between tab-bar">
        <TermPicker value={term} current={cls.term.term} onChange={setTerm} yearly />
        {canSaveFiles && data?.rows.length > 0 && data.courses.length > 0 && <button type="button" className="btn btn-secondary" onClick={csv}><Download size={16} />Excel</button>}
      </div>
      <div className={`card ${loading ? 'busy' : ''}`} style={{ overflow: 'hidden' }}>
        {!data ? <div style={{ padding: 20 }}><Skeleton h={320} /></div>
          : !data.rows.length || !data.courses.length ? <Empty icon={GraduationCap} title={data.rows.length ? t("Hali fan yo'q") : t("Hali o'quvchi yo'q")} />
            : (
              <>
                <div className="table-wrap">
                  <table className="table matrix grades">
                    <thead><tr><th>{t("O'quvchi")}</th>{data.courses.map((c) => <th key={c.id} className="tall"><span>{t(c.subject)}</span></th>)}<th className="tall"><span>{t("O'rtacha")}</span></th></tr></thead>
                    <tbody>
                      {data.rows.map((r) => (
                        <tr key={r.id}>
                          <td><button type="button" className="person" onClick={() => onOpenStudent(r.id)}><Avatar name={r.name} size="sm" /><span className="pname">{r.name}</span></button></td>
                          {data.courses.map((c) => {
                            const { avg, final } = r.cells[c.id];
                            return <td key={c.id}>{final ? <Grade value={final} title={`${t(c.subject)}: ${final}`} /> : avg != null ? <span className="grade-avg" title={t("{0}: hozirgi o'rtacha", t(c.subject))}>{avg.toFixed(1)}</span> : <span className="subtle">·</span>}</td>;
                          })}
                          <td><Avg value={r.avg} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="table-note">{term === 5 ? t("Yillik baho to'rtala chorak bahosi qo'yilgandan keyin chiqadi") : t("Rangli raqam: chorak bahosi. Kulrang raqam: hozirgi o'rtacha, chorak bahosi hali qo'yilmagan.")}</p>
              </>
            )}
      </div>
    </>
  );
}

/* ───────────── Sahifa ───────────── */

export default function ClassDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const { data: cls, setData: setCls, error, reload } = useFetch(() => api.get(`/school/classes/${id}`), [id]);
  const [tab, setTab] = useState('timetable');
  const [student, setStudent] = useState(null);
  const [form, setForm] = useState(''); // 'edit' | 'student' | 'bulk' | 'delete'
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const changed = () => { setRefreshKey((k) => k + 1); reload(true); };

  if (error && !cls) return <div className="card"><Empty icon={SchoolIcon} title={t('Sinf topilmadi')} action={<Link to="/school" className="btn btn-secondary">{t('Maktabga qaytish')}</Link>} /></div>;
  if (!cls) return <Loader />;

  const remove = async () => {
    setBusy(true);
    try { await api.del(`/groups/${cls.id}`); toast.success(t("Sinf o'chirildi")); nav('/school', { replace: true }); }
    catch (e) { toast.error(e.message); setForm(''); }
    finally { setBusy(false); }
  };
  const canAdd = isAdmin || cls.mine;
  const tabs = [
    ['timetable', t('Dars jadvali'), CalendarDays],
    ['courses', t('Fanlar'), BookMarked],
    ['grades', t('Baholar'), GraduationCap],
    ['attendance', t('Davomat'), CalendarCheck],
    ['exams', t('Imtihonlar'), FileText],
    ['rating', t('Reyting'), Trophy],
    ['history', t('Davomat tarixi'), Clock],
  ];

  return (
    <>
      <div className="page-head">
        <div className="row detail-head">
          <Link to="/school" className="icon-btn" aria-label={t('Orqaga')}><ArrowLeft size={18} /></Link>
          <div>
            <h1>{classTitle(cls.name)}</h1>
            <p className="detail-facts">
              <span><UserSquare2 size={14} />{cls.teacherName || t("Sinf rahbari yo'q")}</span>
              <span><Users size={14} />{t("{0} o'quvchi", cls.studentCount)}</span>
              {cls.room && <span><MapPin size={14} />{cls.room}</span>}
              {isAdmin && <span>{cls.fee ? t('oyiga {0}', money(cls.fee)) : t('Oylik narxi yo\'q')}</span>}
            </p>
          </div>
        </div>
        {canAdd && (
          <div className="page-actions">
            {isAdmin && <button type="button" className="icon-btn" onClick={() => setForm('edit')} aria-label={t('Sinfni tahrirlash')} title={t('Sinfni tahrirlash')}><Pencil size={17} /></button>}
            {isAdmin && !cls.studentCount && <button type="button" className="icon-btn" onClick={() => setForm('delete')} aria-label={t("Sinfni o'chirish")} title={t("Sinfni o'chirish")}><Trash2 size={17} /></button>}
            {isAdmin && <button type="button" className="btn btn-secondary" onClick={() => setForm('bulk')}><ListPlus size={17} />{t("Ro'yxat bilan")}</button>}
            <button type="button" className="btn btn-primary" onClick={() => setForm('student')}><UserPlus size={17} />{t("O'quvchi qo'shish")}</button>
          </div>
        )}
      </div>

      <div className="tabs page-tabs">
        {tabs.map(([k, label, Icon]) => <button key={k} type="button" className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}><Icon size={16} />{label}</button>)}
      </div>

      {tab === 'timetable' && <TimetableTab cls={cls} setCls={setCls} goCourses={() => setTab('courses')} />}
      {tab === 'courses' && <Courses cls={cls} setCls={setCls} />}
      {tab === 'grades' && <Grades cls={cls} onOpenStudent={setStudent} refreshKey={refreshKey} />}
      {tab === 'attendance' && <Journal groupId={id} refreshKey={refreshKey} onOpenStudent={setStudent} onAddStudent={canAdd ? () => setForm('student') : null} />}
      {tab === 'exams' && <Exams groupId={id} refreshKey={refreshKey} onOpenStudent={setStudent} />}
      {tab === 'rating' && <Leaderboard groupId={id} refreshKey={refreshKey} onOpenStudent={setStudent} />}
      {tab === 'history' && <History groupId={id} refreshKey={refreshKey} onOpenStudent={setStudent} />}

      <StudentDrawer studentId={student} onClose={() => setStudent(null)} onChanged={changed} />
      <StudentForm open={form === 'student'} defaultGroupId={id} onClose={() => setForm('')} onSaved={changed} />
      <ClassForm open={form === 'edit'} cls={cls} onClose={() => setForm('')} onSaved={() => reload(true)} />
      <BulkForm open={form === 'bulk'} group={cls} onClose={() => setForm('')} onSaved={changed} />
      <Confirm open={form === 'delete'} onClose={() => setForm('')} onConfirm={remove} loading={busy} title={t("Sinfni o'chirasizmi?")}
        text={t("{0}: sinfning fanlari va dars jadvali ham o'chadi.", cls.name)} />
    </>
  );
}
