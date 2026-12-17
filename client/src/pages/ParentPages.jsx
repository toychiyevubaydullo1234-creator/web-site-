import { useState } from 'react';
import { Link, Outlet, useOutletContext } from 'react-router-dom';
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Clock, Coins, Send, Star, Trophy, UsersRound, WifiOff } from 'lucide-react';
import { api } from '../api';
import { firstName } from '../accounts';
import { useAuth } from '../context';
import { Avatar, Empty, STATUS, Skeleton, Stat, fmtDate, fmtDateLong, monthLabel, shiftDate, useFetch, weekdayShort } from '../components/ui';
import { GroupCard, STATUS_ICON, useReturn } from './StudentPages';

const STATUS_TEXT = { present: 'Darsga keldi', excused: STATUS.excused.label, absent: STATUS.absent.label };
const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

/**
 * Guruh jadvaliga («Du / Cho / Ju · 14:00», «Toq kunlar 15:00») qaraganda shu kuni dars bormi.
 * Jadval erkin yoziladi: kunlari yo'q yoki «Du-Ju» kabi oraliq bo'lsa, bilib bo'lmaydi (null).
 */
function lessonOn(schedule, date) {
  const day = weekdayShort(date);
  if (/\btoq\b/i.test(schedule)) return ['Du', 'Ch', 'Ju'].includes(day);
  if (/\bjuft\b/i.test(schedule)) return ['Se', 'Pa', 'Sh'].includes(day);
  const days = schedule.match(/\b(du(sh)?|se(sh)?|ch(or?)?|pay?|ju(ma?)?|sh(an?)?|yak?|\w*shanba)\b/gi) || [];
  if (!days.length || /[a-z]\s*[-–—]\s*[a-z]/i.test(schedule)) return null;
  return days.some((d) => d.slice(0, 2).toLowerCase() === day.toLowerCase());
}

const LoadError = ({ error, retry }) => (
  <div className="card"><Empty icon={WifiOff} title="Ma'lumot yuklanmadi" text={error} action={<button type="button" className="btn btn-primary" onClick={() => retry()}>Qayta urinish</button>} /></div>
);

/* ───────────── Farzand tanlash ───────────── */

/** Ota-ona sahifalari tanlangan farzand haqida: manzil (base) va farzand ularga Outlet orqali beriladi */
export function ParentCabinet() {
  const layout = useOutletContext();
  const { data: kids, error, reload } = useFetch(() => api.get('/parent/children'), []);
  useReturn(reload);
  const [picked, setPicked] = useState(() => localStorage.getItem('child'));
  const child = kids?.find((k) => k.id === picked) || kids?.[0];
  const pick = (id) => { localStorage.setItem('child', id); setPicked(id); };

  if (!kids) return error ? <LoadError error={error} retry={reload} /> : <Skeleton h={220} style={{ borderRadius: 22 }} />;
  if (!child) {
    return <div className="card"><Empty icon={UsersRound} title="Farzandingiz hali ulanmagan" text="O'quv markaz administratoriga ayting: u hisobingizga farzandingizni biriktiradi." /></div>;
  }
  return (
    <>
      {kids.length > 1 && (
        <div className="chips kid-switch" role="group" aria-label="Farzandni tanlash">
          {kids.map((k) => (
            <button key={k.id} type="button" className={`chip ${k === child ? 'on' : ''}`} aria-pressed={k === child} onClick={() => pick(k.id)}>
              <Avatar name={k.name} size="sm" />{firstName(k.name)}
            </button>
          ))}
        </div>
      )}
      <Outlet key={child.id} context={{ ...layout, child, base: `/parent/children/${child.id}` }} />
    </>
  );
}

/* ───────────── Bir kun ───────────── */

const Mark = ({ status }) => <i className={`mark ${status}`}>{STATUS_ICON[status]}</i>;

const Score = ({ value }) => (
  <span className="score" title="Darsdagi faollik"><Star size={15} fill="currentColor" /><span className="sr-only">Faollik: </span>{value}/5</span>
);

const Line = ({ mark, title, note, end }) => (
  <div className="day-line">{mark}<div><b>{title}</b>{note && <span>{note}</span>}</div>{end}</div>
);

function dayLabel(date, today) {
  if (date === today) return 'Bugun';
  if (date === shiftDate(today, -1)) return 'Kecha';
  return fmtDateLong(date);
}

/** Bir kunda nima bo'lgani: davomat va faollik, coinlar, imtihon natijasi */
function Day({ day, today }) {
  return (
    <section className="day" id={`day-${day.date}`}>
      <h3>{dayLabel(day.date, today)}</h3>
      {(day.status || day.score) && (
        <Line
          mark={day.status ? <Mark status={day.status} /> : <i className="mark blue"><Star size={16} /></i>}
          title={STATUS_TEXT[day.status] || 'Darsdagi faollik'} note={day.note} end={day.score && <Score value={day.score} />}
        />
      )}
      {day.exams.map((e) => (
        <Line key={e.id} mark={<i className="mark blue"><ClipboardCheck size={17} /></i>} title={e.title} note={`Imtihon${e.rank ? ` · ${e.rank}-o'rin` : ''}`}
          end={<b className="num">{e.score}<small>/{e.maxScore}</small></b>} />
      ))}
      {day.coins.map((t) => (
        <Line key={t.id} mark={<i className="mark coin"><Coins size={17} /></i>} title={t.reason || (t.amount > 0 ? "Coin qo'shildi" : 'Coin ayirildi')}
          end={<b className={`num ${t.amount > 0 ? 'up' : 'down'}`}>{t.amount > 0 ? '+' : '−'}{Math.abs(t.amount)}</b>} />
      ))}
    </section>
  );
}

/* ───────────── Bosh sahifa ───────────── */

export function ParentHome() {
  const { user, botUsername } = useAuth();
  const { base } = useOutletContext();
  const { data, error, reload } = useFetch(() => api.get(`${base}/overview`), [base]);
  useReturn(reload);
  if (!data) {
    return error ? <LoadError error={error} retry={reload} />
      : <div className="stack-v" style={{ gap: 16 }}><Skeleton h={220} style={{ borderRadius: 22 }} /><Skeleton h={120} /><Skeleton h={260} /></div>;
  }

  const { profile: p, today, days, nextReward: next } = data;
  const now = days.find((d) => d.date === today);
  const last = days.find((d) => d.status);
  const isNow = now?.status;
  const off = lessonOn(p.schedule || '', today) === false;

  return (
    <>
      <section className="hero kid">
        <p>Assalomu alaykum, {firstName(user.name)}!</p>
        <div className="kid-who">
          <Avatar name={p.name} size="lg" />
          <div><h1>{p.name}</h1><span>{p.groupName || 'Guruhsiz'}</span></div>
        </div>
        <div className="kid-today">
          {isNow ? <Mark status={isNow} /> : <i className="mark blue">{off ? <CalendarDays size={20} /> : <Clock size={20} />}</i>}
          <div>
            <b>Bugun {isNow ? STATUS_TEXT[isNow].toLowerCase() : off ? "dars yo'q" : 'hali belgilanmagan'}</b>
            <span>{isNow ? now.note || fmtDateLong(today) : last ? `Oxirgi dars: ${fmtDate(last.date)}, ${STATUS[last.status].label.toLowerCase()}` : fmtDateLong(today)}</span>
          </div>
          {now?.score && <Score value={now.score} />}
        </div>
      </section>

      <div className="grid grid-4 kid-stats">
        <Link to="/attendance"><Stat icon={CalendarCheck} tone="primary" label="Davomat" value={data.attendance.rate != null ? `${data.attendance.rate}%` : '—'} hint="Oxirgi 30 kun" /></Link>
        <Link to="/attendance"><Stat icon={Star} tone="primary" label="Faollik" value={data.activityAvg != null ? `${data.activityAvg}/5` : '—'} hint="O'rtacha baho" /></Link>
        <Link to="/rating"><Stat icon={Trophy} tone="primary" label="Reyting" value={data.rank ? `${data.rank}-o'rin` : '—'} hint={`${data.total} o'quvchi ichida`} /></Link>
        <Link to="/rating"><Stat icon={Coins} tone="coin" label="Coinlar" value={data.coins} hint={`Shu oy +${data.month.coinsEarned}`} /></Link>
      </div>

      {botUsername && !data.inBot && (
        <div className="card tg-card tg-promo">
          <span className="stat-icon tone-tg"><Send size={20} /></span>
          <div>
            <b>Xabarlarni Telegramda ham oling</b>
            <p>Davomat, coin yoki imtihon natijasi belgilansa, darhol xabar keladi. Botga ham shu login va parol bilan kirasiz.</p>
          </div>
          <a className="btn btn-tg" href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer">Botni ochish</a>
        </div>
      )}

      <div className="grid grid-dash">
        <div className="card">
          <div className="card-head"><div><h2>So'nggi darslar</h2></div><Link to="/attendance" className="link">Hammasi</Link></div>
          <div className="card-body days">
            {days.length ? days.slice(0, 4).map((d) => <Day key={d.date} day={d} today={today} />) : <p className="subtle">Hali dars belgilanmagan</p>}
          </div>
        </div>
        <div className="stack-v kid-side">
          {data.upcoming.length > 0 && (
            <div className="card">
              <div className="card-head"><div><h2>Yaqin imtihon</h2></div></div>
              <div className="card-body days">
                {data.upcoming.map((e) => <Line key={e.id} mark={<i className="mark blue"><ClipboardCheck size={17} /></i>} title={e.title} note={fmtDateLong(e.date)} />)}
              </div>
            </div>
          )}
          <GroupCard title="Guruh va o'qituvchi" profile={p} phone />
          {next && (
            <div className="card">
              <div className="card-head"><div><h2>Keyingi sovg'a</h2></div></div>
              <div className="card-body next-reward">
                <span aria-hidden>{next.emoji}</span>
                <div>
                  <b>{next.title}</b>
                  <div className="progress light"><div style={{ width: `${Math.min(100, (data.availableCoins / next.cost) * 100)}%` }} /></div>
                  <small>{next.cost} coindan {data.availableCoins} tasi yig'ildi</small>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ───────────── Davomat ───────────── */

const shiftMonth = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  const k = y * 12 + m - 1 + n;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
};

function Calendar({ month, days, today, onPick }) {
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // hafta dushanbadan boshlanadi
  const byDate = new Map(days.map((d) => [d.date, d]));
  return (
    <div className="cal">
      {WEEK.map((d) => <span key={d} className="cal-wd" aria-hidden>{d}</span>)}
      {Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`;
        const day = byDate.get(date);
        const props = { style: i ? undefined : { gridColumnStart: lead + 1 }, className: `cal-day ${day?.status || ''} ${date === today ? 'now' : ''} ${date > today ? 'later' : ''}` };
        return day
          ? <button key={date} type="button" {...props} title={STATUS_TEXT[day.status]} aria-label={`${fmtDate(date)}: ${STATUS_TEXT[day.status]}`} onClick={() => onPick(date)}>{i + 1}<i aria-hidden>{STATUS_ICON[day.status]}</i></button>
          : <span key={date} {...props}>{i + 1}</span>;
      })}
    </div>
  );
}

export function ParentAttendance() {
  const { base, child } = useOutletContext();
  const [month, setMonth] = useState(''); // bo'sh: joriy oy
  const { data, error, loading, reload } = useFetch(() => api.get(`${base}/attendance?month=${month}`), [base, month]);
  useReturn(reload);
  if (!data) return error ? <LoadError error={error} retry={reload} /> : <Skeleton h={420} style={{ borderRadius: 18 }} />;

  const go = (n) => setMonth(shiftMonth(data.month, n));
  // Taqvimda bosilgan kun ro'yxatda ko'rsatiladi
  const showDay = (date) => {
    const el = document.getElementById(`day-${date}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.animate([{ backgroundColor: 'var(--primary-soft)' }, { backgroundColor: 'transparent' }], { duration: 1600, easing: 'ease-in' });
  };
  const totals = [['present', 'Keldi'], ['excused', 'Sababli'], ['absent', 'Sababsiz']];

  return (
    <>
      <div className="page-head"><div><h1>Davomat</h1><p>{child.name}</p></div></div>
      <div className={`grid att-page ${loading ? 'busy' : ''}`}>
        <section className="card cal-card">
          <div className="cal-head">
            <button type="button" className="icon-btn" disabled={data.month <= data.first} onClick={() => go(-1)} aria-label="Oldingi oy"><ChevronLeft size={20} /></button>
            <div><h2>{monthLabel(data.month)}</h2><span>{data.days.length ? `Davomat ${data.rate}%` : 'Dars belgilanmagan'}</span></div>
            <button type="button" className="icon-btn" disabled={data.month >= data.today.slice(0, 7)} onClick={() => go(1)} aria-label="Keyingi oy"><ChevronRight size={20} /></button>
          </div>
          <Calendar month={data.month} days={data.days} today={data.today} onPick={showDay} />
          <div className="cal-sum">
            {totals.map(([k, label]) => <div key={k}><Mark status={k} /><span>{label}</span><b>{data[k]}</b></div>)}
          </div>
        </section>
        <section className="card">
          <div className="card-head"><div><h2>Darslar</h2></div></div>
          <div className="card-body days">
            {data.days.length ? data.days.map((d) => <Day key={d.date} day={d} today={data.today} />) : <Empty icon={CalendarCheck} title="Bu oyda dars belgilanmagan" />}
          </div>
        </section>
      </div>
    </>
  );
}
