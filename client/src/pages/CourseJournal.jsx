import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, GraduationCap, Lock, NotebookPen, Sigma, UserSquare2 } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { Avatar, Confirm, Empty, Field, Skeleton, Switch, fmtDate, fmtDateLong, useFetch } from '../components/ui';
import { Avg, Grade, SaveState, TermPicker, useSaver } from '../components/School';

const MARKS = [5, 4, 3, 2, 'n'];

/* ───────────── Bitta dars ───────────── */

/** Matn yozilgandan keyin biroz kutib o'zi saqlanadi; sana almashsa yoki sahifadan chiqilsa, darrov */
function AutoText({ value, onSave, as: Tag = 'input', label, hint, ...props }) {
  const [text, setText] = useState(value);
  const pending = useRef({ text: value, saved: value, timer: 0, onSave });
  pending.current.onSave = onSave;
  const commit = useCallback(() => {
    const p = pending.current;
    clearTimeout(p.timer);
    if (p.text.trim() !== p.saved.trim()) { p.saved = p.text; p.onSave(p.text.trim()); }
  }, []);
  useEffect(() => commit, [commit]);
  const change = (e) => {
    const p = pending.current;
    setText(e.target.value);
    p.text = e.target.value;
    clearTimeout(p.timer);
    p.timer = setTimeout(commit, 900);
  };
  return <Field label={label} hint={hint}><Tag {...props} value={text} onChange={change} onBlur={commit} /></Field>;
}

function MarkPicker({ name, value, onChange, disabled }) {
  return (
    <div className="marks" role="group" aria-label={t('{0}: baho', name)}>
      {MARKS.map((m) => (
        <button key={m} type="button" className={`g${m} ${value === m ? 'on' : ''}`} aria-pressed={value === m} disabled={disabled} onClick={() => onChange(value === m ? null : m)}
          title={m === 'n' ? t("Darsda bo'lmagan") : undefined}>{m === 'n' ? t('NB') : m}</button>
      ))}
    </div>
  );
}

// Davomat ochilgan dars kunidagisi: o'tgan kun ochilganda «Bugun» deyilmaydi
const DAY_NOTE = {
  today: { absent: t('Bugun sababsiz kelmadi'), excused: t('Bugun sababli kelmadi') },
  past: { absent: t('Shu kuni sababsiz kelmagan'), excused: t('Shu kuni sababli kelmagan') },
};

function Lesson({ id, onHead }) {
  const [date, setDate] = useState('');
  const { data, setData, error, loading, reload } = useFetch(() => api.get(`/school/courses/${id}?date=${date}`), [id, date]);
  useEffect(() => { if (data) onHead(data.course); }, [data, onHead]);

  const saver = useSaver(
    (day, body) => api.put(`/school/courses/${id}/lesson`, { date: day, ...body }),
    // Yozayotgan matnga tegilmaydi: serverdan faqat o'rtacha baholar olinadi
    (day, res) => setData((d) => (d?.date !== day ? d : { ...d, rows: d.rows.map((r) => { const x = res.rows.find((y) => y.id === r.id); return x ? { ...r, avg: x.avg, count: x.count } : r; }) })),
    () => reload(true),
  );

  if (!data) return error ? <div className="card"><Empty icon={NotebookPen} title={t("Ma'lumot yuklanmadi")} text={error} /></div> : <Skeleton h={460} style={{ borderRadius: 18 }} />;

  const { course, today } = data;
  const canWrite = course.canGrade && data.date <= today;
  const save = (body) => saver.save(data.date, body);
  const setMark = (row, mark) => {
    setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id === row.id ? { ...r, mark } : r)) }));
    save({ marks: { [row.id]: mark } });
  };
  const given = data.rows.filter((r) => r.mark != null).length;
  const notes = DAY_NOTE[data.date === today ? 'today' : 'past'];

  return (
    <div className={`lesson-page ${loading ? 'busy' : ''}`}>
      <section className="card lesson-head">
        <div className="lesson-date">
          <button type="button" className="icon-btn" disabled={!data.prev} onClick={() => setDate(data.prev)} aria-label={t('Oldingi dars')}><ChevronLeft size={20} /></button>
          <label>
            <b>{data.date === today ? t('Bugun, {0}', fmtDate(data.date)) : fmtDateLong(data.date)}</b>
            <span>{data.slots.length ? data.slots.map((s) => `${t('{0}-dars', s.n)} ${s.from}–${s.to}`).join(', ') : t("Jadvalda bu kuni dars yo'q")}</span>
            <input type="date" value={data.date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} onClick={(e) => e.currentTarget.showPicker?.()} aria-label={t('Dars sanasi')} />
          </label>
          <button type="button" className="icon-btn" disabled={!data.next} onClick={() => setDate(data.next)} aria-label={t('Keyingi dars')}><ChevronRight size={20} /></button>
        </div>
        {canWrite ? (
          <div className="fields" key={data.date}>
            <AutoText label={t('Mavzu')} className="input" value={data.topic} onSave={(topic) => save({ topic })} maxLength={200} autoComplete="off" />
            <AutoText as="textarea" label={t('Uyga vazifa')} hint={t("O'quvchi va ota-ona kundalikda ko'radi")} className="textarea" value={data.homework} onSave={(homework) => save({ homework })} maxLength={500} />
            <div className="row between switch-line"><b>{t('Nazorat ishi')}</b><Switch checked={data.test} onChange={(test) => { setData((d) => ({ ...d, test })); save({ test }); }} label={t('Nazorat ishi')} /></div>
          </div>
        ) : (
          <div className="lesson-info">
            {data.test && <span className="badge primary">{t('Nazorat ishi')}</span>}
            <p><b>{t('Mavzu')}:</b> {data.topic || t('yozilmagan')}</p>
            <p><b>{t('Uyga vazifa')}:</b> {data.homework || t('yozilmagan')}</p>
            {!course.canGrade && <small><Lock size={14} />{t("Bahoni shu fan o'qituvchisi qo'yadi")}</small>}
          </div>
        )}
      </section>

      <section className="card marks-card">
        <div className="marks-head"><h2>{t('Baholar')}<span>{given}/{data.rows.length}</span></h2>{canWrite && <SaveState saver={saver} />}</div>
        {!data.rows.length ? <Empty icon={GraduationCap} title={t("Hali o'quvchi yo'q")} text={t("O'quvchilar sinf sahifasida qo'shiladi")} /> : data.rows.map((r, i) => (
          <div key={r.id} className="mark-row">
            <i>{i + 1}</i>
            <div><b>{r.name}</b>{notes[r.day] ? <span className="warn">{notes[r.day]}</span> : r.avg != null ? <span>{t("o'rtacha {0}", r.avg.toFixed(2))}</span> : <span>{t("bahosi yo'q")}</span>}</div>
            {canWrite ? <MarkPicker name={r.name} value={r.mark} onChange={(m) => setMark(r, m)} /> : <Grade value={r.mark} size="lg" />}
          </div>
        ))}
        {canWrite && data.rows.length > 0 && <p className="table-note">{t("NB: darsda bo'lmagan. Qo'yilgan bahoni yana bossangiz, o'chadi.")}</p>}
      </section>
    </div>
  );
}

/* ───────────── Chorak ───────────── */

function Term({ id }) {
  const [term, setTerm] = useState(0); // 0: joriy chorak
  const { data, setData, error, loading, reload } = useFetch(() => api.get(`/school/courses/${id}/term?term=${term || ''}`), [id, term]);
  const [ask, setAsk] = useState(false);
  const saver = useSaver((key, body) => api.put(`/school/courses/${id}/term`, { term: key, ...body }), () => {}, () => reload(true));
  if (!data) return error ? <div className="card"><Empty icon={GraduationCap} title={t("Ma'lumot yuklanmadi")} text={error} /></div> : <Skeleton h={460} style={{ borderRadius: 18 }} />;

  const { canGrade } = data.course;
  const setFinals = (grades) => {
    setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id in grades ? { ...r, final: grades[r.id] } : r)) }));
    saver.save(data.term, { year: data.year, grades });
  };
  const ready = data.rows.filter((r) => !r.final && r.avg != null);
  const fill = () => { setFinals(Object.fromEntries(ready.map((r) => [r.id, Math.max(2, Math.min(5, Math.round(r.avg)))]))); setAsk(false); };

  return (
    <>
      <div className="row between tab-bar">
        <TermPicker value={data.term} current={data.current.term} onChange={setTerm} />
        {canGrade && <div className="row"><SaveState saver={saver} />{ready.length > 0 && <button type="button" className="btn btn-primary" onClick={() => setAsk(true)}><Sigma size={17} />{t("O'rtachadan qo'yish")}</button>}</div>}
      </div>
      <div className={`card ${loading ? 'busy' : ''}`} style={{ overflow: 'hidden' }}>
        {!data.rows.length ? <Empty icon={GraduationCap} title={t("Hali o'quvchi yo'q")} /> : (
          <div className="table-wrap">
            <table className="table matrix term-table">
              <thead>
                <tr>
                  <th>{t("O'quvchi")}</th><th>{t('Chorak')}</th><th>{t("O'rtacha")}</th><th>{t('NB')}</th>
                  {data.dates.map((d) => <th key={d.date} className={d.test ? 'test' : ''} title={[fmtDate(d.date), d.test && t('Nazorat ishi'), d.topic].filter(Boolean).join(' · ')}>{d.date.slice(8)}.{d.date.slice(5, 7)}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td><span className="person"><Avatar name={r.name} size="sm" /><span className="pname">{r.name}</span></span></td>
                    <td>
                      {canGrade ? (
                        <select className={`final ${r.final ? `g${r.final}` : ''}`} value={r.final || ''} onChange={(e) => setFinals({ [r.id]: e.target.value ? Number(e.target.value) : null })} aria-label={t('{0}: chorak bahosi', r.name)}>
                          <option value="">—</option>{[5, 4, 3, 2].map((n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                      ) : <Grade value={r.final} /> }
                    </td>
                    <td><Avg value={r.avg} /></td>
                    <td className="num">{r.missed || ''}</td>
                    {data.dates.map((d) => <td key={d.date}><Grade value={r.cells[d.date]} test={d.test} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!data.dates.length && data.rows.length > 0 && <p className="table-note">{t("Bu chorakda hali baho qo'yilmagan")}</p>}
      </div>
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={fill} title={t("Chorak bahosi o'rtachadan qo'yilsinmi?")} confirmText={t("Qo'yish")}
        text={t("{0} ta o'quvchiga o'rtacha bahosi yaxlitlab qo'yiladi. Qo'yilgan baholar o'zgarmaydi, keyin har birini tuzatishingiz mumkin. Ota-onalarga xabar boradi.", ready.length)} />
    </>
  );
}

/* ───────────── Sahifa ───────────── */

/** Fan jurnali: bitta dars (mavzu, vazifa, baholar) va butun chorak */
export default function CourseJournal() {
  const { id } = useParams();
  const [tab, setTab] = useState('lesson');
  const [head, setHead] = useState(null);
  return (
    <>
      <div className="page-head">
        <div className="row detail-head">
          <Link to={head ? `/school/class/${head.classId}` : '/school'} className="icon-btn" aria-label={t('Orqaga')}><ArrowLeft size={18} /></Link>
          {head ? (
            <div>
              <h1>{t(head.subject)}, {head.className}</h1>
              <p className="detail-facts"><span><UserSquare2 size={14} />{head.teacherName || t("O'qituvchi yo'q")}</span></p>
            </div>
          ) : <Skeleton h={48} w={220} />}
        </div>
      </div>
      <div className="tabs page-tabs">
        <button type="button" className={`tab ${tab === 'lesson' ? 'active' : ''}`} onClick={() => setTab('lesson')}><NotebookPen size={16} />{t('Dars')}</button>
        <button type="button" className={`tab ${tab === 'term' ? 'active' : ''}`} onClick={() => setTab('term')}><CalendarDays size={16} />{t('Chorak')}</button>
      </div>
      {tab === 'lesson' ? <Lesson key={id} id={id} onHead={setHead} /> : <Term key={id} id={id} />}
    </>
  );
}
