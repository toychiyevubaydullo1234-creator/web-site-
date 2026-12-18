import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Clock, Coins, Send, Star, Trophy, UsersRound, WifiOff } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { firstName } from '../accounts';
import { useAuth } from '../context';
import { PaymentBanner } from '../components/Payment';
import { LessonsCard, NewsCard, TermLink, classTitle } from '../components/School';
import { Avatar, Empty, STATUS, STATUS_ICON, Skeleton, Stat, fmtDate, fmtDateLong, monthLabel, shiftDate, shiftMonth, useFetch, weekdayShort } from '../components/ui';
import { GroupCard, useReturn } from './StudentPages';

const STATUS_TEXT = { present: t('Darsga keldi'), excused: STATUS.excused.label, absent: STATUS.absent.label };
const DAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']; // guruh jadvali o'zbekcha yoziladi
const WEEK = [1, 2, 3, 4, 5, 6, 7].map((n) => weekdayShort(`2024-01-0${n}`)); // dushanbadan boshlab

/**
 * Guruh jadvaliga («Du / Cho / Ju · 14:00», «Toq kunlar 15:00») qaraganda shu kuni dars bormi.
 * Jadval erkin yoziladi: kunlari yo'q yoki «Du-Ju» kabi oraliq bo'lsa, bilib bo'lmaydi (null).
 */
function lessonOn(schedule, date) {
  const day = DAYS[new Date(`${date}T12:00:00`).getDay()];
  if (/\btoq\b/i.test(schedule)) return ['Du', 'Ch', 'Ju'].includes(day);
  if (/\bjuft\b/i.test(schedule)) return ['Se', 'Pa', 'Sh'].includes(day);
  const days = schedule.match(/\b(du(sh)?|se(sh)?|ch(or?)?|pay?|ju(ma?)?|sh(an?)?|yak?|\w*shanba)\b/gi) || [];
  if (!days.length || /[a-z]\s*[-–—]\s*[a-z]/i.test(schedule)) return null;
  return days.some((d) => d.slice(0, 2).toLowerCase() === day.toLowerCase());
}

const LoadError = ({ error, retry }) => (
  <div className="card"><Empty icon={WifiOff} title={t("Ma'lumot yuklanmadi")} text={error} action={<button type="button" className="btn btn-primary" onClick={() => retry()}>{t('Qayta urinish')}</button>} /></div>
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
  const { pathname, state, key } = useLocation();
  useEffect(() => { if (state?.child) pick(state.child); }, [key, state]); // bildirishnoma qaysi farzand haqida bo'lsa, o'sha ochiladi

  if (!kids) return error ? <LoadError error={error} retry={reload} /> : <Skeleton h={220} style={{ borderRadius: 22 }} />;
  if (!child) {
    return <div className="card"><Empty icon={UsersRound} title={t('Farzandingiz hali ulanmagan')} text={t('Administratorga ayting: u hisobingizga farzandingizni biriktiradi.')} /></div>;
  }
  return (
    <>
      {pathname === '/' && kids.map((k) => <PaymentBanner key={k.id} payment={k.payment} name={kids.length > 1 ? k.name : ''} child={k.id} />)}
      {kids.length > 1 && (
        <div className="chips kid-switch" role="group" aria-label={t('Farzandni tanlash')}>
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
  <span className="score" title={t('Darsdagi faollik')}><Star size={15} fill="currentColor" /><span className="sr-only">{t('Faollik:')} </span>{value}/5</span>
);

const Line = ({ mark, title, note, end }) => (
  <div className="day-line">{mark}<div><b>{title}</b>{note && <span>{note}</span>}</div>{end}</div>
);

function dayLabel(date, today) {
  if (date === today) return t('Bugun');
  if (date === shiftDate(today, -1)) return t('Kecha');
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
          title={STATUS_TEXT[day.status] || t('Darsdagi faollik')} note={day.note} end={day.score && <Score value={day.score} />}
        />
      )}
      {day.exams.map((e) => (
        <Line key={e.id} mark={<i className="mark blue"><ClipboardCheck size={17} /></i>} title={e.title} note={t('Imtihon{0}', e.rank ? ' · ' + t("{0}-o'rin", e.rank) : '')}
          end={<b className="num">{e.score}<small>/{e.maxScore}</small></b>} />
      ))}
      {day.coins.map((c) => (
        <Line key={c.id} mark={<i className="mark coin"><Coins size={17} /></i>} title={t(c.reason) || (c.amount > 0 ? t("Coin qo'shildi") : t('Coin ayirildi'))}
          end={<b className={`num ${c.amount > 0 ? 'up' : 'down'}`}>{c.amount > 0 ? '+' : '−'}{Math.abs(c.amount)}</b>} />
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
  // Maktabda dars jadvaldan bilinadi, guruhda esa erkin yozilgan «Du / Cho / Ju» matnidan
  const off = data.school ? !data.school.today.lessons.length : lessonOn(p.schedule || '', today) === false;

  const stats = (
    <div className="grid grid-4 kid-stats">
      <Link to="/attendance"><Stat icon={CalendarCheck} tone="primary" label={t('Davomat')} value={data.attendance.rate != null ? `${data.attendance.rate}%` : '—'} hint={t('Oxirgi 30 kun')} /></Link>
      <Link to="/attendance"><Stat icon={Star} tone="primary" label={t('Faollik')} value={data.activityAvg != null ? `${data.activityAvg}/5` : '—'} hint={t("O'rtacha baho")} /></Link>
      <Link to="/rating"><Stat icon={Trophy} tone="primary" label={t('Reyting')} value={data.rank ? t("{0}-o'rin", data.rank) : '—'} hint={t("{0} o'quvchi ichida", data.total)} /></Link>
      <Link to="/rating"><Stat icon={Coins} tone="coin" label={t('Coinlar')} value={data.coins} hint={t('Shu oy +{0}', data.month.coinsEarned)} /></Link>
    </div>
  );

  return (
    <>
      <section className="hero kid">
        <p>{t('Assalomu alaykum, {0}!', firstName(user.name))}</p>
        <div className="kid-who">
          <Avatar name={p.name} size="lg" />
          <div><h1>{p.name}</h1><span>{p.kind === 'class' ? classTitle(p.groupName) : p.groupName || t('Guruhsiz')}</span></div>
        </div>
        <div className="kid-today">
          {isNow ? <Mark status={isNow} /> : <i className="mark blue">{off ? <CalendarDays size={20} /> : <Clock size={20} />}</i>}
          <div>
            <b>{t('Bugun {0}', isNow ? STATUS_TEXT[isNow].toLowerCase() : off ? t("dars yo'q") : t('hali belgilanmagan'))}</b>
            <span>{isNow ? now.note || fmtDateLong(today) : last ? t('Oxirgi dars: {0}, {1}', fmtDate(last.date), STATUS[last.status].label.toLowerCase()) : fmtDateLong(today)}</span>
          </div>
          {now?.score && <Score value={now.score} />}
        </div>
      </section>

      <NewsCard news={data.news} />
      {data.school ? (
        <div className="grid school-home">
          <LessonsCard school={data.school} today={today} />
          <div className="stack-v"><TermLink school={data.school} />{stats}</div>
        </div>
      ) : stats}

      {botUsername && !data.inBot && (
        <div className="card tg-card tg-promo">
          <span className="stat-icon tone-tg"><Send size={20} /></span>
          <div>
            <b>{t('Xabarlarni Telegramda ham oling')}</b>
            <p>{t('Davomat, coin yoki imtihon natijasi belgilansa, darhol xabar keladi. Botga ham shu login va parol bilan kirasiz.')}</p>
          </div>
          <a className="btn btn-tg" href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer">{t('Botni ochish')}</a>
        </div>
      )}

      <div className="grid grid-dash">
        <div className="card">
          <div className="card-head"><div><h2>{t("So'nggi darslar")}</h2></div><Link to="/attendance" className="link">{t('Hammasi')}</Link></div>
          <div className="card-body days">
            {days.length ? days.slice(0, 4).map((d) => <Day key={d.date} day={d} today={today} />) : <p className="subtle">{t('Hali dars belgilanmagan')}</p>}
          </div>
        </div>
        <div className="stack-v kid-side">
          {data.upcoming.length > 0 && (
            <div className="card">
              <div className="card-head"><div><h2>{t('Yaqin imtihon')}</h2></div></div>
              <div className="card-body days">
                {data.upcoming.map((e) => <Line key={e.id} mark={<i className="mark blue"><ClipboardCheck size={17} /></i>} title={e.title} note={fmtDateLong(e.date)} />)}
              </div>
            </div>
          )}
          <GroupCard title={p.kind === 'class' ? t('Sinf va sinf rahbari') : t("Guruh va o'qituvchi")} profile={p} phone />
          {next && (
            <div className="card">
              <div className="card-head"><div><h2>{t("Keyingi sovg'a")}</h2></div></div>
              <div className="card-body next-reward">
                <span aria-hidden>{next.emoji}</span>
                <div>
                  <b>{next.title}</b>
                  <div className="progress light"><div style={{ width: `${Math.min(100, (data.availableCoins / next.cost) * 100)}%` }} /></div>
                  <small>{t("{0} coindan {1} tasi yig'ildi", next.cost, data.availableCoins)}</small>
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
  const totals = [['present', t('Keldi')], ['excused', t('Sababli')], ['absent', t('Sababsiz')]];

  return (
    <>
      <div className="page-head"><div><h1>{t('Davomat')}</h1><p>{child.name}</p></div></div>
      <div className={`grid att-page ${loading ? 'busy' : ''}`}>
        <section className="card cal-card">
          <div className="cal-head">
            <button type="button" className="icon-btn" disabled={data.month <= data.first} onClick={() => go(-1)} aria-label={t('Oldingi oy')}><ChevronLeft size={20} /></button>
            <div><h2>{monthLabel(data.month)}</h2><span>{data.days.length ? t('Davomat {0}%', data.rate) : t('Dars belgilanmagan')}</span></div>
            <button type="button" className="icon-btn" disabled={data.month >= data.today.slice(0, 7)} onClick={() => go(1)} aria-label={t('Keyingi oy')}><ChevronRight size={20} /></button>
          </div>
          <Calendar month={data.month} days={data.days} today={data.today} onPick={showDay} />
          <div className="cal-sum">
            {totals.map(([k, label]) => <div key={k}><Mark status={k} /><span>{label}</span><b>{data[k]}</b></div>)}
          </div>
        </section>
        <section className="card">
          <div className="card-head"><div><h2>{t('Darslar')}</h2></div></div>
          <div className="card-body days">
            {data.days.length ? data.days.map((d) => <Day key={d.date} day={d} today={data.today} />) : <Empty icon={CalendarCheck} title={t('Bu oyda dars belgilanmagan')} />}
          </div>
        </section>
      </div>
    </>
  );
}
