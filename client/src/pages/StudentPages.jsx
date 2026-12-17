import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Trophy, Gift, Star, CalendarCheck, TrendingUp, ClipboardCheck, ArrowRight, Clock, MapPin, Phone, UserSquare2, X } from 'lucide-react';
import { api } from '../api';
import { firstName } from '../accounts';
import { useAuth, useToast } from '../context';
import { Avatar, Coin, Empty, Skeleton, Stat, fmtDate, fmtTime, useFetch, weekdayShort } from '../components/ui';
import { REWARD_TYPES } from './Rewards';

const STATUS_COLOR = { present: 'var(--present-solid)', excused: 'var(--excused-solid)', absent: 'var(--absent-solid)' };
export const STATUS_ICON = { present: '✓', excused: 'S', absent: '✕' };
const ringColor = (p) => (p >= 85 ? 'var(--present-solid)' : p >= 60 ? 'var(--excused-solid)' : 'var(--absent-solid)');

/** Reyting va natijalar ota-onada ham shu sahifalar: u tanlangan farzandini ko'radi (ParentCabinet base va child beradi) */
const useCabinet = () => ({ base: '/student', ...useOutletContext() });

/** Ilova fonda turib qayta ochilganda ma'lumot yangilanadi: «Bugun» kechagi kunni ko'rsatib qolmasin */
export function useReturn(reload) {
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === 'visible') reload(true); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [reload]);
}

/** Guruh, o'qituvchi, dars vaqti. phone: ota-ona o'qituvchiga qo'ng'iroq qila oladi */
export function GroupCard({ title, profile: p, phone }) {
  const rows = [
    [UserSquare2, "O'qituvchi", p.teacherName || 'Hali biriktirilmagan'],
    [Clock, 'Dars vaqti', p.schedule],
    [MapPin, 'Xona', p.room],
  ].filter(([, , value]) => value);
  return (
    <div className="card">
      <div className="card-head"><div><h2>{title}</h2></div></div>
      <div className="card-body facts">
        {rows.map(([Icon, label, value]) => (
          <div key={label}>
            <span className="stat-icon tone-primary"><Icon size={17} /></span>
            <div><span>{label}</span><b>{value}</b></div>
            {phone && Icon === UserSquare2 && p.teacherPhone && <a className="btn btn-secondary btn-sm" href={`tel:${p.teacherPhone.replace(/[^\d+]/g, '')}`}><Phone size={15} />Qo'ng'iroq</a>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────────── Bosh sahifa ───────────── */
export function StudentHome() {
  const { user } = useAuth();
  const { data, reload } = useFetch(() => api.get('/student/overview'), []);
  useReturn(reload);
  if (!data) return <div className="stack-v" style={{ gap: 16 }}><Skeleton h={200} style={{ borderRadius: 22 }} /><Skeleton h={120} /><Skeleton h={220} /></div>;
  const p = data.profile;
  const next = data.nextReward;
  const toNext = next ? next.cost - data.availableCoins : 0;

  return (
    <>
      <div className="page-head"><div><h1>Salom, {firstName(user.name)}! 👋</h1><p>{p.groupName}{p.schedule ? ` · ${p.schedule}` : ''}</p></div></div>

      <div className="hero" style={{ marginBottom: 18 }}>
        <div style={{ fontWeight: 700, opacity: .85 }}>Mening coinlarim</div>
        <div className="hero-coins"><span className="coin-ico">C</span><b>{data.coins}</b></div>
        <div className="hero-pills">
          <span className="hero-pill">🏆 {data.rank}-o'rin / {data.total}</span>
          {data.toNextRank > 0 && <span className="hero-pill">⬆️ Keyingi o'ringa {data.toNextRank} coin</span>}
          {data.rank === 1 && <span className="hero-pill">👑 Guruhda birinchi!</span>}
          {data.pendingCoins > 0 && <span className="hero-pill">⏳ {data.pendingCoins} coin so'rovda</span>}
        </div>
        {next && (
          <div style={{ marginTop: 18 }}>
            <div className="row between" style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
              <span>{next.emoji} {next.title}</span><span>yana {toNext} coin</span>
            </div>
            <div className="progress"><div style={{ width: `${Math.min(100, (data.availableCoins / next.cost) * 100)}%` }} /></div>
          </div>
        )}
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <Stat icon={CalendarCheck} tone="primary" label="Davomat" value={data.attendance.rate != null ? `${data.attendance.rate}%` : '—'} hint="Oxirgi 30 kun" />
        <Stat icon={Star} tone="primary" label="Faollik" value={data.activityAvg != null ? `${data.activityAvg}/5` : '—'} hint="O'rtacha baho" />
        <Stat icon={TrendingUp} tone="coin" label="Shu oy" value={`+${data.month.coinsEarned}`} hint="Topilgan coin" />
        <Stat icon={Trophy} tone="primary" label="Reyting" value={`${data.rank}/${data.total}`} hint="Guruhdagi o'rin" />
      </div>

      <div className="grid grid-dash" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-head"><div><h3>Oxirgi darslar</h3><p>Davomat va faollik</p></div></div>
          <div className="card-body">
            {data.recentAttendance.length === 0 ? <p className="subtle">Hali davomat yo'q</p> : (
              <div className="att-dots">
                {data.recentAttendance.slice().reverse().map((a) => (
                  <div key={a.date} className="att-dot" title={`${fmtDate(a.date)}${a.score ? ` · faollik ${a.score}/5` : ''}`}>
                    <i style={{ background: STATUS_COLOR[a.status] }}>{STATUS_ICON[a.status]}</i>
                    <span>{weekdayShort(a.date)}</span>
                    <span style={{ marginTop: -4 }}>{+a.date.slice(8)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="legend" style={{ marginTop: 14 }}>
              <span><i style={{ background: 'var(--present-solid)' }} />Keldi: {data.month.present}</span>
              <span><i style={{ background: 'var(--excused-solid)' }} />Sababli: {data.month.excused}</span>
              <span><i style={{ background: 'var(--absent-solid)' }} />Sababsiz: {data.month.absent}</span>
              <span className="subtle">(shu oy)</span>
            </div>
          </div>
        </div>
        <GroupCard title="Mening guruhim" profile={p} />
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head"><div><h3>Coin tarixi</h3><p>Oxirgi amallar</p></div></div>
          <div className="card-body" style={{ paddingTop: 8 }}>
            {data.coinHistory.length === 0 ? <Empty icon={Gift} title="Hali coin yo'q" text="Darsda faol bo'ling va coin to'plang!" /> : (
              <div className="timeline">
                {data.coinHistory.slice(0, 10).map((t) => (
                  <div key={t.id} className="tl-item">
                    <span className={`badge ${t.amount > 0 ? 'present' : 'absent'} num`} style={{ minWidth: 46, justifyContent: 'center' }}>{t.amount > 0 ? '+' : ''}{t.amount}</span>
                    <span style={{ fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.reason || 'Izohsiz'}</span>
                    <span className="when">{fmtTime(t.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="card">
          <div className="card-head"><div><h3>Imtihonlar</h3><p>Oxirgi natijalar</p></div><Link to="/results" className="link" style={{ fontSize: 13 }}>Barchasi</Link></div>
          <div className="card-body" style={{ paddingTop: 8 }}>
            {data.exams.length === 0 ? <Empty icon={ClipboardCheck} title="Imtihonlar yo'q" /> : (
              <div className="timeline">
                {data.exams.map((e) => (
                  <div key={e.id} className="tl-item">
                    <div className="pct-ring" style={{ '--p': e.percent ?? 0, '--ring': ringColor(e.percent ?? 0), width: 40, height: 40, fontSize: 11 }}>{e.percent != null ? `${e.percent}%` : '—'}</div>
                    <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700 }}>{e.title}</div><div className="subtle" style={{ fontSize: 12 }}>{fmtDate(e.date)}{e.rank ? ` · ${e.rank}-o'rin` : ''}</div></div>
                    <span className="when num" style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>{e.score != null ? `${e.score}/${e.maxScore}` : '—'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/* ───────────── Reyting ───────────── */
export function StudentRating() {
  const { base, child } = useCabinet();
  const { data } = useFetch(() => api.get(`${base}/leaderboard`), [base]);
  if (!data) return <Skeleton h={400} />;
  const rows = data.rows;
  const max = Math.max(1, ...rows.map((r) => r.coins));
  const podium = [rows[1], rows[0], rows[2]];
  return (
    <>
      <div className="page-head"><div><h1>Reyting</h1><p>{data.groupName} · coin bo'yicha</p></div></div>
      <div className="card">
        <div className="podium">
          {podium.map((r, i) => r ? (
            <div key={r.id} className={`podium-item podium-${r.rank}`}>
              {r.rank === 1 && <span className="podium-crown">👑</span>}
              <Avatar name={r.name} size={r.rank === 1 ? 'xl' : 'lg'} />
              <span className="pname" style={r.id === data.me ? { color: 'var(--primary-text)' } : undefined}>{r.id === data.me && !child ? 'Siz' : r.name}</span>
              <Coin value={r.coins} />
              <div className="podium-base">{r.rank}</div>
            </div>
          ) : <div key={i} />)}
        </div>
        <div style={{ borderTop: '1px solid var(--border)' }}>
          {rows.map((r) => (
            <div key={r.id} className={`row ${r.id === data.me ? 'me-row' : ''}`} style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', gap: 12 }}>
              <span className={`rank-num ${r.rank <= 3 ? `r${r.rank}` : ''}`}>{r.rank}</span>
              <Avatar name={r.name} size="sm" />
              <span className="pname" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}{r.id === data.me && !child && ' (siz)'}</span>
              <div className="bar-track hide-sm" style={{ width: 160 }}><div className="bar-fill" style={{ width: `${(r.coins / max) * 100}%` }} /></div>
              <span style={{ minWidth: 56, textAlign: 'right' }}><Coin value={r.coins} /></span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* ───────────── Sovg'alar ───────────── */
export function StudentRewards() {
  const toast = useToast();
  const { data, reload } = useFetch(() => api.get('/student/rewards'), []);
  const [busy, setBusy] = useState('');
  if (!data) return <Skeleton h={400} />;

  const redeem = async (r) => {
    setBusy(r.id);
    try { await api.post(`/student/rewards/${r.id}/redeem`); toast.success("So'rov yuborildi! Admin tasdiqlashini kuting"); reload(true); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(''); }
  };
  const cancel = async (x) => {
    try { await api.del(`/student/redemptions/${x.id}`); toast.success("So'rov bekor qilindi"); reload(true); }
    catch (e) { toast.error(e.message); }
  };
  const pendingIds = new Set(data.redemptions.filter((x) => x.status === 'pending').map((x) => x.rewardId));
  const ST = { pending: ['excused', 'Kutilmoqda'], approved: ['present', 'Berildi'], rejected: ['absent', 'Rad etildi'] };

  return (
    <>
      <div className="page-head">
        <div><h1>Sovg'alar do'koni</h1><p>Coinlaringizni sovg'a va chegirmalarga almashtiring</p></div>
        <div className="card row" style={{ padding: '10px 16px', gap: 10 }}>
          <span className="subtle" style={{ fontWeight: 700, fontSize: 13 }}>Mavjud:</span><Coin value={data.availableCoins} size={18} />
        </div>
      </div>

      {data.rewards.length === 0 ? <div className="card"><Empty icon={Gift} title="Hozircha sovg'alar yo'q" text="Tez orada qo'shiladi!" /></div> : (
        <div className="grid grid-3" style={{ marginBottom: 18 }}>
          {data.rewards.map((r) => {
            const enough = data.availableCoins >= r.cost;
            const out = r.stock === 0;
            const pend = pendingIds.has(r.id);
            return (
              <div key={r.id} className="card reward-card" style={out ? { opacity: .6 } : undefined}>
                <div className="reward-top">
                  <div className="reward-emoji">{r.emoji}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span className={`badge reward-type ${REWARD_TYPES[r.type]?.cls}`}>{REWARD_TYPES[r.type]?.label}</span>
                    <h3 style={{ marginTop: 6 }}>{r.title}</h3>
                    {r.description && <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>{r.description}</p>}
                  </div>
                </div>
                <div className="reward-foot">
                  <div className="row between"><Coin value={r.cost} size={17} />{r.stock != null && <span className="subtle" style={{ fontSize: 12.5 }}>{out ? 'Tugagan' : `${r.stock} ta qoldi`}</span>}</div>
                  {!enough && !out && <>
                    <div className="progress light"><div style={{ width: `${Math.min(100, (data.availableCoins / r.cost) * 100)}%` }} /></div>
                    <span className="subtle" style={{ fontSize: 12.5 }}>Yana <b>{r.cost - data.availableCoins}</b> coin kerak</span>
                  </>}
                  <button className={`btn ${enough && !out && !pend ? 'btn-primary' : 'btn-secondary'}`} disabled={!enough || out || pend || busy === r.id} onClick={() => redeem(r)}>
                    {busy === r.id ? <span className="spinner" /> : pend ? "⏳ So'rov yuborilgan" : out ? 'Tugagan' : enough ? <><Gift size={16} />Olish</> : 'Coin yetarli emas'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {data.redemptions.length > 0 && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head" style={{ paddingBottom: 12 }}><div><h3>Mening so'rovlarim</h3></div></div>
          {data.redemptions.map((x) => (
            <div key={x.id} className="row" style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', gap: 12 }}>
              <span style={{ fontSize: 22 }}>{x.emoji}</span>
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700 }}>{x.title}</div><div className="subtle" style={{ fontSize: 12.5 }}>{fmtTime(x.createdAt)}{x.note ? ` · ${x.note}` : ''}</div></div>
              <Coin value={x.cost} />
              <span className={`badge ${ST[x.status][0]}`}>{ST[x.status][1]}</span>
              {x.status === 'pending' && <button className="icon-btn sm plain" onClick={() => cancel(x)} aria-label="Bekor qilish" title="Bekor qilish"><X size={15} /></button>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ───────────── Imtihon natijalari ───────────── */
export function StudentResults() {
  const { base } = useCabinet();
  const { data } = useFetch(() => api.get(`${base}/exams`), [base]);
  if (!data) return <Skeleton h={300} />;
  const done = data.filter((e) => e.score != null);
  const avg = done.length ? Math.round(done.reduce((a, e) => a + e.percent, 0) / done.length) : null;
  return (
    <>
      <div className="page-head"><div><h1>Imtihon natijalari</h1><p>{done.length ? `${done.length} ta imtihon · o'rtacha ${avg}%` : "Natijalar shu yerda ko'rinadi"}</p></div></div>
      {data.length === 0 ? <div className="card"><Empty icon={ClipboardCheck} title="Hali imtihon yo'q" /></div> : (
        <div className="stack-v" style={{ gap: 10 }}>
          {data.map((e) => (
            <div key={e.id} className="card row" style={{ padding: '16px 18px', gap: 14 }}>
              <div className="pct-ring" style={{ '--p': e.percent ?? 0, '--ring': ringColor(e.percent ?? 0), width: 54, height: 54, fontSize: 13 }}>{e.percent != null ? `${e.percent}%` : '—'}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15 }}>{e.title}</div>
                <div className="subtle" style={{ fontSize: 12.5 }}>{fmtDate(e.date)} {e.date.slice(0, 4)}{e.rank ? ` · ${e.rank <= 3 ? ['🥇', '🥈', '🥉'][e.rank - 1] : '🏅'} ${e.rank}-o'rin / ${e.total}` : ''}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, fontSize: 18 }} className="num">{e.score != null ? e.score : '—'}<span className="subtle" style={{ fontSize: 13 }}> / {e.maxScore}</span></div>
                {e.score == null && <span className="subtle" style={{ fontSize: 12 }}>{e.date > new Date().toISOString().slice(0, 10) ? 'Kutilmoqda' : 'Kiritilmagan'}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      <Link to="/" className="btn btn-ghost" style={{ marginTop: 16 }}><ArrowRight size={16} style={{ transform: 'rotate(180deg)' }} />Bosh sahifa</Link>
    </>
  );
}
