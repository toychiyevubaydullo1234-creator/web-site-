import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, UserSquare2, Send, Coins, Trophy, ArrowRight, CalendarCheck, AlertCircle, Gift, Hourglass, KeyRound, School, UserPlus, Wallet } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context';
import { lang, t } from '../i18n';
import { MyDay } from '../components/School';
import { money } from '../components/Payment';
import { Avatar, Coin, Empty, Skeleton, Stat, fmtDateLong, fmtTime, monthName, useFetch, weekdayShort } from '../components/ui';

function WeekChart({ week }) {
  return (
    <div className="bars" role="img" aria-label={t('Oxirgi 7 kunlik davomat foizi')}>
      <div className="bars-grid">
        <div><span>100%</span></div><div><span>50%</span></div><div><span>0%</span></div>
      </div>
      {week.map((d, i) => (
        <div className="bar-col" key={d.date}>
          <div className="bar-hit">
            <div className={`bar ${d.rate == null ? 'bar-none' : ''}`} style={{ height: d.rate == null ? 3 : `${Math.max(d.rate, 2)}%` }} />
            <div className={`tip ${i === 0 ? 'start' : i > 3 ? 'end' : ''}`}>
              {d.rate == null ? t("{0} · dars yo'q", fmtDateLong(d.date)) : `${fmtDateLong(d.date)} · ${d.rate}% (${d.present}/${d.total})`}
            </div>
          </div>
          <div className="bar-label">{weekdayShort(d.date)}</div>
        </div>
      ))}
    </div>
  );
}

function TodayAttendance({ today }) {
  const total = today.present + today.excused + today.absent;
  const items = [
    { key: 'present', label: t('Keldi'), value: today.present, color: 'var(--present-solid)' },
    { key: 'excused', label: t('Sababli'), value: today.excused, color: 'var(--excused-solid)' },
    { key: 'absent', label: t('Sababsiz'), value: today.absent, color: 'var(--absent-solid)' },
  ];
  return (
    <div className="stack-v" style={{ gap: 16 }}>
      <div className="stack" aria-hidden>
        {total ? items.filter((i) => i.value).map((i) => <div key={i.key} style={{ width: `${(i.value / total) * 100}%`, background: i.color }} />) : null}
      </div>
      <div className="mini-stats">
        {items.map((i) => (
          <div key={i.key} className="mini-stat">
            <span className="row" style={{ gap: 6 }}><i style={{ width: 9, height: 9, borderRadius: 3, background: i.color, display: 'inline-block' }} />{i.label}</span>
            <b>{i.value}</b>
          </div>
        ))}
      </div>
      {!total && <p className="subtle" style={{ fontSize: 13 }}>{t('Bugun hali davomat belgilanmagan.')}</p>}
    </div>
  );
}

/** Yuqoridagi raqamlar: bor bo'limlarigina chiqadi, bosilsa o'sha bo'lim ochiladi */
const tiles = (n, isAdmin, user) => [
  (n.classes > 0) && { to: '/school', icon: School, tone: 'primary', label: t('Sinflar'), value: n.classes, hint: t('Maktab sinflari') },
  (n.groups > 0 || !n.classes) && user.center && { to: '/groups', icon: BookOpen, tone: 'primary', label: t('Guruhlar'), value: n.groups, hint: t('Faol guruhlar') },
  { to: '/students', icon: GraduationCap, tone: 'primary', label: t("O'quvchilar"), value: n.students, hint: t('{0} tasi Telegramga ulangan', n.linkedParents) },
  isAdmin ? { to: '/teachers', icon: UserSquare2, tone: 'primary', label: t("O'qituvchilar"), value: n.teachers, hint: t("Faol o'qituvchilar") }
    : { icon: Send, tone: 'tg', label: t('Ota-onalar'), value: n.linkedParents, hint: t('Botga ulangan') },
  { icon: Coins, tone: 'coin', label: t('Jami coinlar'), value: n.totalCoins.toLocaleString(lang), hint: t("Barcha o'quvchilarda") },
].filter(Boolean).slice(0, 4);

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { data, loading } = useFetch(() => api.get('/dashboard'), []);
  const groups = useFetch(() => api.get('/groups'), []);

  const hour = new Date().getHours();
  const greet = hour < 12 ? t('Xayrli tong') : hour < 18 ? t('Xayrli kun') : t('Xayrli kech');

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greet}, {user.name.split(' ')[0]}!</h1>
          <p>{t('{0} · Bugungi umumiy holat', fmtDateLong(new Date().toISOString().slice(0, 10)))}</p>
        </div>
        <div className="page-actions">
          {isAdmin && <Link to="/accounts?new=student" state={{ sheet: 1 }} className="btn btn-secondary"><UserPlus size={17} />{t("Hisob qo'shish")}</Link>}
          {user.center || !user.school
            ? <Link to="/groups" className="btn btn-primary"><CalendarCheck size={17} />{t('Davomat qilish')}</Link>
            : <Link to="/school" className="btn btn-primary"><School size={17} />{t('Sinflar va jurnal')}</Link>}
        </div>
      </div>

      {isAdmin && data && !data.bot.hasToken && (
        <div className="card tg-card row" style={{ marginBottom: 18, flexWrap: 'wrap' }}>
          <span className="stat-icon tone-tg"><AlertCircle size={20} /></span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <b>{t('Telegram bot hali ulanmagan')}</b>
            <p className="muted" style={{ fontSize: 13 }}>{t('Ota-onalarga real vaqtda xabar yuborish uchun bot tokenini kiriting.')}</p>
          </div>
          <Link to="/telegram" className="btn btn-tg btn-sm"><Send size={15} />{t('Botni ulash')}</Link>
        </div>
      )}

      {data?.payments?.total > 0 && (
        <Link to="/payments" className="card dash-pay">
          <span className="stat-icon tone-primary"><Wallet size={20} /></span>
          <div>
            <b>{t('{0} oyligi', monthName(data.payments.month))}{data.payments.got > 0 && `: ${money(data.payments.got)}`}</b>
            <p><span className="paid">{t("{0} ta to'langan", data.payments.paid)}</span><span className="due">{t("{0} ta to'lanmagan", data.payments.total - data.payments.paid)}{data.payments.left > 0 && ` (${money(data.payments.left)})`}</span></p>
          </div>
          <ArrowRight size={18} />
        </Link>
      )}

      {data?.payments?.pending > 0 && (
        <Link to="/payments" className="card dash-note warn">
          <span className="stat-icon tone-excused"><Hourglass size={20} /></span>
          <div><b>{t("{0} ta to'lov tekshirishni kutyapti", data.payments.pending)}</b><p>{t("Ota-onalar «To'lov qildim» deb yubordi")}</p></div>
          <ArrowRight size={18} />
        </Link>
      )}

      {!isAdmin && user.school && <MyDay />}

      {isAdmin && data?.pendingRedemptions > 0 && (
        <Link to="/rewards" className="card row" style={{ marginBottom: 18, padding: 16, gap: 12, borderColor: 'color-mix(in srgb, var(--excused) 40%, transparent)', background: 'var(--excused-bg)' }}>
          <span className="stat-icon tone-excused"><Gift size={20} /></span>
          <div style={{ flex: 1 }}><b>{t("{0} ta sovg'a so'rovi kutmoqda", data.pendingRedemptions)}</b><p className="muted" style={{ fontSize: 13 }}>{t("O'quvchilar coin evaziga sovg'a so'radi — ko'rib chiqing")}</p></div>
          <ArrowRight size={18} />
        </Link>
      )}

      {data?.noPassword > 0 && (
        <Link to="/accounts?f=nopass" className="card row" style={{ marginBottom: 18, padding: 16, gap: 12 }}>
          <span className="stat-icon tone-primary"><KeyRound size={20} /></span>
          <div style={{ flex: 1 }}><b>{t("{0} ta o'quvchiga parol berilmagan", data.noPassword)}</b><p className="muted" style={{ fontSize: 13 }}>{t("Ular o'z kabinetiga kira olmaydi")}</p></div>
          <ArrowRight size={18} />
        </Link>
      )}

      <div className="grid grid-4 dash-stats" style={{ marginBottom: 18 }}>
        {loading || !data ? [0, 1, 2, 3].map((i) => <div key={i} className="card stat"><Skeleton h={58} /></div>) : <>
          {tiles(data.counts, isAdmin, user).map(({ to, ...x }) => (to ? <Link key={x.label} to={to} className="stat-link"><Stat {...x} /></Link> : <Stat key={x.label} {...x} />))}
        </>}
      </div>

      <div className="grid grid-dash" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-head">
            <div><h3>{t('Haftalik davomat')}</h3><p>{t('Har kuni darsga kelganlar ulushi')}</p></div>
          </div>
          <div className="card-body">{data ? <WeekChart week={data.week} /> : <Skeleton h={190} />}</div>
        </div>
        <div className="card">
          <div className="card-head"><div><h3>{t('Bugungi davomat')}</h3><p>{t("Belgilangan o'quvchilar soni")}</p></div></div>
          <div className="card-body">{data ? <TodayAttendance today={data.today} /> : <Skeleton h={120} />}</div>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card">
          <div className="card-head"><div><h3>{t("Top o'quvchilar")}</h3><p>{t("Eng ko'p coin to'plaganlar")}</p></div><Trophy size={18} color="var(--coin)" /></div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {!data ? <Skeleton h={200} /> : data.top.length === 0 ? <Empty icon={Trophy} title={t("Hali coin yo'q")} /> : (
              <div className="timeline">
                {data.top.map((s, i) => (
                  <div key={s.id} className="tl-item">
                    <span className={`rank-num ${i < 3 ? `r${i + 1}` : ''}`}>{i + 1}</span>
                    <div className="person" style={{ flex: 1 }}>
                      <div style={{ minWidth: 0 }}><div className="pname">{s.name}</div><div className="psub">{s.group}</div></div>
                    </div>
                    <Coin value={s.coins} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>{t("So'nggi coinlar")}</h3><p>{t('Oxirgi berilgan va ayirilgan')}</p></div></div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {!data ? <Skeleton h={200} /> : data.recentCoins.length === 0 ? <Empty icon={Coins} title={t("Hali amallar yo'q")} /> : (
              <div className="timeline">
                {data.recentCoins.map((c) => (
                  <div key={c.id} className="tl-item">
                    <Avatar name={c.studentName || '?'} size="sm" />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.studentName}</div>
                      <div className="subtle" style={{ fontSize: 12 }}>{t(c.reason) || t('Izohsiz')} · {fmtTime(c.createdAt)}</div>
                    </div>
                    <span className={`badge ${c.amount > 0 ? 'present' : 'absent'} num`}>{c.amount > 0 ? '+' : ''}{c.amount}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>{user.school ? t('Sinf va guruhlar') : isAdmin ? t('Guruhlar') : t('Mening guruhlarim')}</h3><p>{t("Dars jurnaliga tez o'tish")}</p></div><Link to={user.center ? '/groups' : '/school'} className="link" style={{ fontSize: 13 }}>{t('Barchasi')}</Link></div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {!groups.data ? <Skeleton h={200} /> : groups.data.length === 0 ? <Empty icon={BookOpen} title={t("Guruh yo'q")} /> : (
              <div className="timeline">
                {groups.data.slice(0, 6).map((g) => (
                  <Link key={g.id} to={g.kind === 'class' ? `/school/class/${g.id}` : `/groups/${g.id}`} className="tl-item" style={{ color: 'inherit' }}>
                    <span className="gc-icon" style={{ '--gc': `var(--gc-${g.color})`, width: 34, height: 34, borderRadius: 10 }}><BookOpen size={16} /></span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700 }}>{g.name}</div>
                      <div className="subtle" style={{ fontSize: 12 }}>{t("{0} o'quvchi{1}", g.studentCount, g.schedule ? ` · ${g.schedule}` : '')}</div>
                    </div>
                    <ArrowRight size={16} className="subtle" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
