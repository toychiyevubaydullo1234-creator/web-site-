import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, ChevronLeft, ChevronRight, Star, Send, UserPlus, Pencil, CheckCheck, Trophy,
  CalendarDays, ClipboardList, Clock, MapPin, Plus, Users, Coins as CoinsIcon, FileText,
} from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import {
  Avatar, Coin, Empty, Loader, Modal, Field, Skeleton, STATUS, fmtDateLong, monthLabel, shiftDate, todayISO, useFetch,
} from '../components/ui';
import { GroupForm, StudentForm } from '../components/Forms';
import StudentDrawer from '../components/StudentDrawer';
import Exams from '../components/Exams';

// Bazaga o'zbekcha yoziladi, ekranda tarjimasi chiqadi
const REASONS_PLUS = ["Uy vazifasi a'lo", 'Darsda faol', 'Test natijasi', 'Yordam berdi', 'Ijodiy ish'];
const REASONS_MINUS = ['Kechikdi', "Uy vazifasi yo'q", 'Intizom', 'Telefon'];

/* ───────────── Attendance segmented control ───────────── */
function AttendanceSeg({ value, onChange, disabled }) {
  return (
    <div className="att-seg" role="radiogroup" aria-label={t('Davomat')}>
      {Object.entries(STATUS).map(([k, s]) => (
        <button
          key={k} type="button" role="radio" aria-checked={value === k} disabled={disabled}
          className={`att-btn ${k} ${value === k ? 'on' : ''}`}
          onClick={() => onChange(value === k ? null : k)}
          title={s.label}
        >
          <span className="dot" />{s.short}
        </button>
      ))}
    </div>
  );
}

function Stars({ value, onChange, disabled }) {
  return (
    <div className="stars" style={disabled ? { opacity: .35, pointerEvents: 'none' } : undefined} aria-label={t('Darsdagi faollik')}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" className={`star ${value >= n ? 'on' : ''}`} onClick={() => onChange(value === n ? null : n)} aria-label={t('{0} baho', n)}>
          <Star size={19} />
        </button>
      ))}
    </div>
  );
}

/* ───────────── Coin modal ───────────── */
function CoinModal({ student, onClose, onSubmit }) {
  const [amount, setAmount] = useState(5);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (student) { setAmount(5); setReason(''); } }, [student]);
  const submit = async (e) => {
    e?.preventDefault();
    if (!amount) return;
    setSaving(true);
    await onSubmit(student, Number(amount), reason);
    setSaving(false);
    onClose();
  };
  const reasons = amount < 0 ? REASONS_MINUS : REASONS_PLUS;
  return (
    <Modal
      open={!!student} onClose={onClose} title={t('Coin berish / ayirish')} subtitle={student?.name}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary" onClick={submit} disabled={saving || !Number(amount)}>
          {saving ? <span className="spinner" /> : <>{t('{0}{1} coin', amount > 0 ? '+' : '', amount || 0)}</>}
        </button>
      </>}
    >
      <form className="stack-v" style={{ gap: 16 }} onSubmit={submit}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {[-5, -2, -1, 1, 2, 5, 10, 20].map((n) => (
            <button type="button" key={n} className={`coin-btn ${n > 0 ? 'plus' : 'minus'}`}
              style={amount === n ? { background: n > 0 ? 'var(--present-bg)' : 'var(--absent-bg)', borderColor: 'currentColor' } : undefined}
              onClick={() => setAmount(n)}>{n > 0 ? '+' : ''}{n}</button>
          ))}
        </div>
        <Field label={t('Miqdor')} hint={t('Manfiy son kiritsangiz coin ayiriladi')}>
          <input className="input num" type="number" value={amount} onChange={(e) => setAmount(e.target.value === '' ? '' : Number(e.target.value))} min={-1000} max={1000} />
        </Field>
        <Field label={t('Sabab')}>
          <input className="input" value={t(reason)} onChange={(e) => setReason(e.target.value)} placeholder={t("Masalan: Uy vazifasi a'lo")} maxLength={120} />
        </Field>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {reasons.map((r) => (
            <button type="button" key={r} className={`badge ${reason === r ? 'primary' : ''}`} style={{ border: 0, cursor: 'pointer', height: 28 }} onClick={() => setReason(r)}>{t(r)}</button>
          ))}
        </div>
      </form>
    </Modal>
  );
}

/* ───────────── Journal tab ───────────── */
export function Journal({ groupId, onOpenStudent, onAddStudent, refreshKey, onDataChanged }) {
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState(null);
  const [coinFor, setCoinFor] = useState(null);
  const [pulse, setPulse] = useState({});
  const [sending, setSending] = useState(false);

  const load = useCallback(() => api.get(`/groups/${groupId}/journal?date=${date}`).then(setData).catch((e) => toast.error(e.message)), [groupId, date, toast]);
  useEffect(() => { setData(null); load(); }, [load, refreshKey]);

  const patchRow = (id, patch) => setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const isFuture = date > todayISO();

  const setAttendance = async (row, status) => {
    const prev = { attendance: row.attendance, activity: row.activity };
    patchRow(row.id, { attendance: status });
    try {
      await api.put('/attendance', { studentId: row.id, date, status });
      onDataChanged?.();
    } catch (e) { patchRow(row.id, prev); toast.error(e.message); }
  };

  const setActivity = async (row, score) => {
    const prev = row.activity;
    patchRow(row.id, { activity: score });
    try { await api.put('/activity', { studentId: row.id, date, score }); }
    catch (e) { patchRow(row.id, { activity: prev }); toast.error(e.message); }
  };

  const giveCoins = async (row, amount, reason = '') => {
    patchRow(row.id, { coins: row.coins + amount, coinsToday: row.coinsToday + amount });
    setPulse((p) => ({ ...p, [row.id]: (p[row.id] || 0) + 1 }));
    try {
      const res = await api.post('/coins', { studentId: row.id, amount, reason });
      setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id === row.id ? { ...r, coins: res.coins } : r)) }));
      onDataChanged?.();
    } catch (e) {
      patchRow(row.id, { coins: row.coins, coinsToday: row.coinsToday });
      toast.error(e.message);
    }
  };

  const markAll = async () => {
    try {
      const res = await api.post(`/groups/${groupId}/attendance/bulk`, { date, status: 'present', onlyEmpty: true });
      toast.success(res.changed ? t("{0} ta o'quvchi \"Keldi\" deb belgilandi", res.changed) : t('Barcha belgilangan'));
      load();
    } catch (e) { toast.error(e.message); }
  };

  const sendReport = async () => {
    setSending(true);
    try {
      const res = await api.post(`/groups/${groupId}/report`, { date });
      if (res.messages) toast.info(t("Hisobot {0} ta o'quvchining ota-onasiga yuborildi", res.students));
      else toast.error(t("Hech bir o'quvchiga ota-ona ulanmagan"));
    } catch (e) { toast.error(e.message); }
    finally { setSending(false); }
  };

  const summary = useMemo(() => {
    const rows = data?.rows || [];
    return {
      present: rows.filter((r) => r.attendance === 'present').length,
      excused: rows.filter((r) => r.attendance === 'excused').length,
      absent: rows.filter((r) => r.attendance === 'absent').length,
      empty: rows.filter((r) => !r.attendance).length,
    };
  }, [data]);

  // Coin reytingi optimistik o'zgarishda ham to'g'ri ko'rinsin
  const ranks = useMemo(() => {
    const m = {};
    (data?.rows || []).slice().sort((a, b) => b.coins - a.coins || a.name.localeCompare(b.name)).forEach((r, i) => { m[r.id] = i + 1; });
    return m;
  }, [data]);

  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="journal-head">
        <div className="date-nav">
          <button className="icon-btn plain sm" onClick={() => setDate(shiftDate(date, -1))} aria-label={t('Oldingi kun')}><ChevronLeft size={17} /></button>
          <input type="date" value={date} max={todayISO()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={t('Sana')} />
          <button className="icon-btn plain sm" onClick={() => setDate(shiftDate(date, 1))} disabled={date >= todayISO()} aria-label={t('Keyingi kun')}><ChevronRight size={17} /></button>
        </div>
        <div>
          <div style={{ fontWeight: 750 }}>{fmtDateLong(date)}</div>
          {date !== todayISO() && <button className="link" style={{ border: 0, background: 'none', padding: 0, fontSize: 12.5 }} onClick={() => setDate(todayISO())}>{t('Bugunga qaytish')}</button>}
        </div>
        <div className="journal-summary">
          <span className="badge present"><span className="dot" />{summary.present}</span>
          <span className="badge excused"><span className="dot" />{summary.excused}</span>
          <span className="badge absent"><span className="dot" />{summary.absent}</span>
          {summary.empty > 0 && <span className="badge">{t('{0} belgilanmagan', summary.empty)}</span>}
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={markAll} disabled={!summary.empty || isFuture}><CheckCheck size={15} />{t('Barchasi keldi')}</button>
          <button className="btn btn-tg btn-sm" onClick={sendReport} disabled={sending}>{sending ? <span className="spinner" /> : <Send size={15} />}{t('Hisobot yuborish')}</button>
        </div>
      </div>

      {!data ? (
        <div style={{ padding: 20 }} className="stack-v">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={48} />)}</div>
      ) : data.rows.length === 0 ? (
        <Empty icon={Users} title={t("Hali o'quvchi yo'q")} text={onAddStudent && t("Birinchi o'quvchini qo'shing")}
          action={onAddStudent && <button className="btn btn-primary" onClick={onAddStudent}><UserPlus size={16} />{t("O'quvchi qo'shish")}</button>} />
      ) : (
        <>
          <div className="journal-cols"><span>{t("O'quvchi")}</span><span>{t('Davomat')}</span><span>{t('Darsdagi faollik')}</span><span style={{ textAlign: 'right' }}>{t('Coinlar')}</span></div>
          {data.rows.map((r) => {
            const rank = ranks[r.id];
            return (
              <div className="journal-row" key={r.id}>
                <button className="person" style={{ border: 0, background: 'none', padding: 0, textAlign: 'left' }} onClick={() => onOpenStudent(r.id)}>
                  <Avatar name={r.name} />
                  <div style={{ minWidth: 0 }}>
                    <div className="pname">{r.name}</div>
                    <div className="psub row" style={{ gap: 8 }}>
                      <span>{t("{0} {1}-o'rin", rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : '🏅', rank)}</span>
                      {r.parentsCount > 0
                        ? <span style={{ color: 'var(--tg)' }} className="row" title={t('Ota-ona Telegramga ulangan')}><Send size={12} style={{ marginRight: 3 }} />{t('ulangan')}</span>
                        : <span className="subtle">{t('· bot ulanmagan')}</span>}
                    </div>
                  </div>
                </button>
                <AttendanceSeg value={r.attendance} disabled={isFuture} onChange={(st) => setAttendance(r, st)} />
                <Stars value={r.activity} disabled={r.attendance === 'absent' || r.attendance === 'excused'} onChange={(sc) => setActivity(r, sc)} />
                <div className="coin-ctrl">
                  <button className="coin-btn minus" onClick={() => giveCoins(r, -1)} aria-label={t('1 coin ayirish')}>−1</button>
                  <button className="coin-btn plus" onClick={() => giveCoins(r, 1)} aria-label={t("1 coin qo'shish")}>+1</button>
                  <button className="coin-btn plus" onClick={() => giveCoins(r, 5)} aria-label={t("5 coin qo'shish")}>+5</button>
                  <button className="coin-btn" onClick={() => setCoinFor(r)} aria-label={t('Boshqa miqdor')} title={t('Sabab bilan')}><Plus size={14} /></button>
                  <div className="coin-total" style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
                    <span key={pulse[r.id] || 0} className={pulse[r.id] ? 'pop' : ''}><Coin value={r.coins} /></span>
                    {r.coinsToday !== 0 && <span className={`coin-delta ${r.coinsToday > 0 ? 'up' : 'down'}`}>{t('{0}{1} bugun', r.coinsToday > 0 ? '+' : '', r.coinsToday)}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </>
      )}
      <CoinModal student={coinFor} onClose={() => setCoinFor(null)} onSubmit={(row, amount, reason) => giveCoins(data.rows.find((x) => x.id === row.id), amount, reason)} />
    </div>
  );
}

/* ───────────── Leaderboard tab ───────────── */
export function Leaderboard({ groupId, onOpenStudent, refreshKey }) {
  const { data } = useFetch(() => api.get(`/groups/${groupId}/leaderboard`), [groupId, refreshKey]);
  if (!data) return <div className="card" style={{ padding: 20 }}><Skeleton h={300} /></div>;
  if (!data.length) return <div className="card"><Empty icon={Trophy} title={t("Reyting bo'sh")} text={t("Guruhga o'quvchi qo'shing va coin bering")} /></div>;
  const max = Math.max(1, ...data.map((r) => r.coins));
  const podium = [data[1], data[0], data[2]];
  return (
    <div className="card">
      <div className="podium">
        {podium.map((r, i) => r ? (
          <button key={r.id} className={`podium-item podium-${r.rank}`} style={{ border: 0, background: 'none', padding: 0 }} onClick={() => onOpenStudent(r.id)}>
            {r.rank === 1 && <span className="podium-crown">👑</span>}
            <Avatar name={r.name} size={r.rank === 1 ? 'xl' : 'lg'} />
            <span className="pname">{r.name}</span>
            <Coin value={r.coins} />
            <div className="podium-base">{r.rank}</div>
          </button>
        ) : <div key={i} />)}
      </div>
      <div className="table-wrap" style={{ borderTop: '1px solid var(--border)' }}>
        <table className="table">
          <thead><tr><th style={{ width: 60 }}>{t("O'rin")}</th><th>{t("O'quvchi")}</th><th>{t('Coinlar')}</th><th className="hide-sm">{t('Davomat')}</th><th className="hide-sm">{t('Faollik')}</th></tr></thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id} className="clickable" onClick={() => onOpenStudent(r.id)}>
                <td><span className={`rank-num ${r.rank <= 3 ? `r${r.rank}` : ''}`}>{r.rank}</span></td>
                <td><div className="person"><Avatar name={r.name} size="sm" /><span className="pname">{r.name}</span></div></td>
                <td>
                  <div className="row" style={{ gap: 12 }}>
                    <span style={{ minWidth: 60 }}><Coin value={r.coins} /></span>
                    <div className="bar-track hide-sm" style={{ flex: 1, maxWidth: 200 }}><div className="bar-fill" style={{ width: `${(r.coins / max) * 100}%` }} /></div>
                  </div>
                </td>
                <td className="hide-sm num">{r.attendanceRate != null ? <span className={`badge ${r.attendanceRate >= 85 ? 'present' : r.attendanceRate >= 65 ? 'excused' : 'absent'}`}>{r.attendanceRate}%</span> : <span className="subtle">—</span>}</td>
                <td className="hide-sm">{r.activityAvg != null ? <span className="row" style={{ gap: 4, fontWeight: 700 }}><Star size={14} fill="#f5a524" color="#f5a524" />{r.activityAvg}</span> : <span className="subtle">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ───────────── History tab ───────────── */
export function History({ groupId, onOpenStudent, refreshKey }) {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const { data } = useFetch(() => api.get(`/groups/${groupId}/history?month=${month}`), [groupId, month, refreshKey]);
  const shiftMonth = (n) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const LETTER = { present: '✓', excused: 'S', absent: '✕' };
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="journal-head">
        <div className="date-nav">
          <button className="icon-btn plain sm" onClick={() => shiftMonth(-1)} aria-label={t('Oldingi oy')}><ChevronLeft size={17} /></button>
          <span style={{ fontWeight: 750, padding: '0 8px', minWidth: 120, textAlign: 'center' }}>{monthLabel(month)}</span>
          <button className="icon-btn plain sm" onClick={() => shiftMonth(1)} disabled={month >= todayISO().slice(0, 7)} aria-label={t('Keyingi oy')}><ChevronRight size={17} /></button>
        </div>
        <div className="legend" style={{ marginLeft: 'auto' }}>
          <span><i style={{ background: 'var(--present-solid)' }} />{t('Keldi')}</span>
          <span><i style={{ background: 'var(--excused-solid)' }} />{t('Sababli')}</span>
          <span><i style={{ background: 'var(--absent-solid)' }} />{t('Sababsiz')}</span>
        </div>
      </div>
      {!data ? <div style={{ padding: 20 }}><Skeleton h={240} /></div> : data.dates.length === 0 ? (
        <Empty icon={CalendarDays} title={t("Bu oyda davomat yo'q")} text={t('Dars jurnalida davomat belgilang')} />
      ) : (
        <div className="table-wrap">
          <table className="table matrix">
            <thead>
              <tr>
                <th>{t("O'quvchi")}</th>
                {data.dates.map((d) => <th key={d}>{+d.slice(8)}</th>)}
                <th style={{ color: 'var(--present)' }}>✓</th><th style={{ color: 'var(--excused)' }}>S</th><th style={{ color: 'var(--absent)' }}>✕</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id}>
                  <td><button className="person" style={{ border: 0, background: 'none', padding: 0 }} onClick={() => onOpenStudent(r.id)}><Avatar name={r.name} size="sm" /><span className="pname">{r.name}</span></button></td>
                  {data.dates.map((d) => (
                    <td key={d}><span className={`cell ${r.cells[d] || 'none'}`} title={r.cells[d] ? `${d}: ${STATUS[r.cells[d]].label}` : d}>{LETTER[r.cells[d]] || ''}</span></td>
                  ))}
                  <td className="num" style={{ fontWeight: 800, color: 'var(--present)' }}>{r.present}</td>
                  <td className="num" style={{ fontWeight: 800, color: 'var(--excused)' }}>{r.excused}</td>
                  <td className="num" style={{ fontWeight: 800, color: 'var(--absent)' }}>{r.absent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ───────────── Page ───────────── */
export default function GroupDetail() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const { data: group, error, reload } = useFetch(() => api.get(`/groups/${id}`), [id]);
  const [tab, setTab] = useState('journal');
  const [openStudent, setOpenStudent] = useState(null);
  const [addStudent, setAddStudent] = useState(false);
  const [editGroup, setEditGroup] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const bump = () => setRefreshKey((k) => k + 1);

  if (error) return <div className="card"><Empty icon={ClipboardList} title={t('Guruh topilmadi')} action={<Link to="/groups" className="btn btn-secondary">{t('Guruhlarga qaytish')}</Link>} /></div>;
  if (!group) return <Loader />;

  const tabs = [
    ['journal', t('Dars jurnali'), ClipboardList],
    ['rating', t('Reyting'), Trophy],
    ['exams', t('Imtihonlar'), FileText],
    ['history', t('Davomat tarixi'), CalendarDays],
  ];

  return (
    <>
      <div className="page-head">
        <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
          <Link to="/groups" className="icon-btn" aria-label={t('Orqaga')} style={{ marginTop: 2 }}><ArrowLeft size={18} /></Link>
          <div>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              <h1>{group.name}</h1>
              <span className="dot" style={{ width: 10, height: 10, color: `var(--gc-${group.color || 'indigo'})` }} />
            </div>
            <div className="row muted" style={{ gap: 16, marginTop: 6, flexWrap: 'wrap', fontSize: 13.5 }}>
              {group.subject && <span>{group.subject}</span>}
              {group.schedule && <span className="row" style={{ gap: 5 }}><Clock size={14} />{group.schedule}</span>}
              {group.room && <span className="row" style={{ gap: 5 }}><MapPin size={14} />{group.room}</span>}
              {isAdmin && <span>👤 {group.teacherName || t("O'qituvchi yo'q")}</span>}
              <span className="row" style={{ gap: 5 }}><Users size={14} />{t("{0} o'quvchi", group.studentCount)}</span>
              <span className="row" style={{ gap: 5, color: 'var(--tg)' }}><Send size={14} />{t('{0} ulangan', group.linkedCount)}</span>
              <span className="row" style={{ gap: 5, color: 'var(--coin)' }}><CoinsIcon size={14} />{group.totalCoins}</span>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={() => setEditGroup(true)}><Pencil size={16} />{t('Tahrirlash')}</button>
          <button className="btn btn-primary" onClick={() => setAddStudent(true)}><UserPlus size={16} />{t("O'quvchi qo'shish")}</button>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 16 }}>
        {tabs.map(([k, l, Icon]) => (
          <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}><Icon size={16} />{l}</button>
        ))}
      </div>

      {tab === 'journal' && <Journal groupId={id} refreshKey={refreshKey} onOpenStudent={setOpenStudent} onAddStudent={() => setAddStudent(true)} onDataChanged={() => reload(true)} />}
      {tab === 'rating' && <Leaderboard groupId={id} refreshKey={refreshKey} onOpenStudent={setOpenStudent} />}
      {tab === 'exams' && <Exams groupId={id} refreshKey={refreshKey} onOpenStudent={setOpenStudent} />}
      {tab === 'history' && <History groupId={id} refreshKey={refreshKey} onOpenStudent={setOpenStudent} />}

      <StudentDrawer studentId={openStudent} onClose={() => setOpenStudent(null)} onChanged={() => { bump(); reload(true); }} />
      <StudentForm open={addStudent} defaultGroupId={id} onClose={() => setAddStudent(false)} onSaved={() => { bump(); reload(true); }} />
      <GroupForm open={editGroup} group={group} onClose={() => setEditGroup(false)} onSaved={() => reload(true)} />
    </>
  );
}
