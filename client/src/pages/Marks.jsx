import { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { Empty, Skeleton, fmtDate, useFetch } from '../components/ui';
import { Avg, Grade, TermPicker } from '../components/School';
import { NotSchool, useSchoolCabinet } from './Diary';
import { useReturn } from './StudentPages';

function Subject({ subject: s }) {
  return (
    <section className="card subject">
      <div className="subject-head">
        <div><h2>{t(s.subject)}</h2>{s.teacher && <span>{s.teacher}</span>}</div>
        {s.final ? <div className="subject-final"><span>{t('Chorak bahosi')}</span><Grade value={s.final} size="lg" /></div> : <div className="subject-final"><span>{t("O'rtacha")}</span><Avg value={s.avg} /></div>}
      </div>
      {s.marks.length ? (
        <ul>
          {s.marks.map((m, i) => (
            <li key={i}><Grade value={m.mark} test={m.test} title={[m.test && t('Nazorat ishi'), m.topic].filter(Boolean).join(': ') || undefined} /><span>{m.date.slice(8)}.{m.date.slice(5, 7)}</span></li>
          ))}
        </ul>
      ) : <p className="subtle">{t("Hali baho qo'yilmagan")}</p>}
      {(s.missed > 0 || (s.final && s.avg != null)) && <p className="subject-note">{[s.final && s.avg != null && t("o'rtacha {0}", s.avg.toFixed(2)), s.missed > 0 && t("{0} ta dars o'tkazib yuborilgan", s.missed)].filter(Boolean).join(' · ')}</p>}
    </section>
  );
}

/** Baholar: chorak bo'yicha har fandagi baholar va yillik jadval */
export default function Marks() {
  const { base, child, inSchool } = useSchoolCabinet();
  const [term, setTerm] = useState(0); // 0: joriy chorak, 5: yillik
  const { data, error, loading, reload } = useFetch(() => (inSchool ? api.get(`${base}/marks?term=${term === 5 ? '' : term || ''}`) : Promise.resolve(null)), [base, term, inSchool]);
  useReturn(reload);
  if (!inSchool) return <NotSchool icon={GraduationCap} child={child} />;
  if (!data) return error ? <div className="card"><Empty icon={GraduationCap} title={t("Ma'lumot yuklanmadi")} text={error} /></div> : <Skeleton h={480} style={{ borderRadius: 18 }} />;

  const yearly = term === 5;
  const { from, to } = data.terms[data.term - 1];
  const lessons = data.subjects.filter((s) => s.marks.length || s.final || s.missed);
  const empty = data.subjects.filter((s) => !lessons.includes(s));
  return (
    <>
      <div className="page-head"><div><h1>{t('Baholar')}</h1><p>{child ? child.name : t("{0}/{1} o'quv yili", data.year, data.year + 1)}</p></div></div>
      <div className="row between tab-bar"><TermPicker value={yearly ? 5 : data.term} current={data.current} onChange={setTerm} yearly /></div>

      {yearly ? (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="table-wrap">
            <table className="table matrix year-table">
              <thead><tr><th>{t('Fan')}</th>{[1, 2, 3, 4].map((n) => <th key={n} title={t('{0}-chorak', n)}>{['I', 'II', 'III', 'IV'][n - 1]}</th>)}<th>{t('Yillik')}</th></tr></thead>
              <tbody>{data.yearly.map((y) => <tr key={y.subject}><td><b>{t(y.subject)}</b></td>{y.terms.map((g, i) => <td key={i}>{g ? <Grade value={g} /> : <span className="subtle">·</span>}</td>)}<td>{y.year ? <Grade value={y.year} /> : <span className="subtle">·</span>}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="table-note">{t("Yillik baho to'rtala chorak bahosi qo'yilgandan keyin chiqadi")}</p>
        </div>
      ) : (
        <div className={loading ? 'busy' : ''}>
          <div className="card marks-sum">
            <Avg value={data.avg} />
            <div><b>{t("{0}-chorak o'rtacha bahosi", data.term)}</b><span>{fmtDate(from)} – {fmtDate(to)}</span></div>
          </div>
          {lessons.length ? <div className="subjects">{lessons.map((s) => <Subject key={s.subject} subject={s} />)}</div>
            : <div className="card"><Empty icon={GraduationCap} title={t("Bu chorakda hali baho yo'q")} /></div>}
          {lessons.length > 0 && empty.length > 0 && <p className="table-note plain">{t("Hali baho yo'q: {0}", empty.map((s) => t(s.subject)).join(', '))}</p>}
        </div>
      )}
    </>
  );
}
