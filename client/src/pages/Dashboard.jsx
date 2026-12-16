import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, UserSquare2, Send, Coins, Trophy, ArrowRight, CalendarCheck, AlertCircle, Gift, KeyRound, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context';
import { Avatar, Coin, Empty, Skeleton, Stat, fmtDateLong, fmtTime, useFetch, weekdayShort } from '../components/ui';

function WeekChart({ week }) {
  return (
    <div className="bars" role="img" aria-label="Oxirgi 7 kunlik davomat foizi">
      <div className="bars-grid">
        <div><span>100%</span></div><div><span>50%</span></div><div><span>0%</span></div>
      </div>
      {week.map((d, i) => (
        <div className="bar-col" key={d.date}>
          <div className="bar-hit">
            <div className={`bar ${d.rate == null ? 'bar-none' : ''}`} style={{ height: d.rate == null ? 3 : `${Math.max(d.rate, 2)}%` }} />
            <div className={`tip ${i === 0 ? 'start' : i > 3 ? 'end' : ''}`}>
              {d.rate == null ? `${fmtDateLong(d.date)} · dars yo'q` : `${fmtDateLong(d.date)} · ${d.rate}% (${d.present}/${d.total})`}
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
    { key: 'present', label: 'Keldi', value: today.present, color: 'var(--present-solid)' },
    { key: 'excused', label: 'Sababli', value: today.excused, color: 'var(--excused-solid)' },
    { key: 'absent', label: 'Sababsiz', value: today.absent, color: 'var(--absent-solid)' },
  ];
  return (
    <div className="stack-v" style={{ gap: 16 }}>
      <div className="stack" aria-hidden>
        {total ? items.filter((i) => i.value).map((i) => <div key={i.key} style={{ width: `${(i.value / total) * 100}%`, background: i.color }} />) : null}
      </div>
      <div className="grid grid-3" style={{ gap: 10 }}>
        {items.map((i) => (
          <div key={i.key} className="mini-stat">
            <span className="row" style={{ gap: 6 }}><i style={{ width: 9, height: 9, borderRadius: 3, background: i.color, display: 'inline-block' }} />{i.label}</span>
            <b>{i.value}</b>
          </div>
        ))}
      </div>
      {!total && <p className="subtle" style={{ fontSize: 13 }}>Bugun hali davomat belgilanmagan.</p>}
    </div>
  );
}

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { data, loading } = useFetch(() => api.get('/dashboard'), []);
  const groups = useFetch(() => api.get('/groups'), []);

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greet}, {user.name.split(' ')[0]}!</h1>
          <p>{fmtDateLong(new Date().toISOString().slice(0, 10))} · Bugungi umumiy holat</p>
        </div>
        <div className="page-actions">
          {isAdmin && <Link to="/accounts?new=student" state={{ sheet: 1 }} className="btn btn-secondary"><UserPlus size={17} />Hisob qo'shish</Link>}
          <Link to="/groups" className="btn btn-primary"><CalendarCheck size={17} />Davomat qilish</Link>
        </div>
      </div>

      {isAdmin && data && !data.bot.hasToken && (
        <div className="card tg-card row" style={{ marginBottom: 18, flexWrap: 'wrap' }}>
          <span className="stat-icon tone-tg"><AlertCircle size={20} /></span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <b>Telegram bot hali ulanmagan</b>
            <p className="muted" style={{ fontSize: 13 }}>Ota-onalarga real vaqtda xabar yuborish uchun bot tokenini kiriting.</p>
          </div>
          <Link to="/telegram" className="btn btn-tg btn-sm"><Send size={15} />Botni ulash</Link>
        </div>
      )}

      {isAdmin && data?.pendingRedemptions > 0 && (
        <Link to="/rewards" className="card row" style={{ marginBottom: 18, padding: 16, gap: 12, borderColor: 'color-mix(in srgb, var(--excused) 40%, transparent)', background: 'var(--excused-bg)' }}>
          <span className="stat-icon tone-excused"><Gift size={20} /></span>
          <div style={{ flex: 1 }}><b>{data.pendingRedemptions} ta sovg'a so'rovi kutmoqda</b><p className="muted" style={{ fontSize: 13 }}>O'quvchilar coin evaziga sovg'a so'radi — ko'rib chiqing</p></div>
          <ArrowRight size={18} />
        </Link>
      )}

      {data?.noPassword > 0 && (
        <Link to="/accounts?f=nopass" className="card row" style={{ marginBottom: 18, padding: 16, gap: 12 }}>
          <span className="stat-icon tone-primary"><KeyRound size={20} /></span>
          <div style={{ flex: 1 }}><b>{data.noPassword} ta o'quvchiga parol berilmagan</b><p className="muted" style={{ fontSize: 13 }}>Ular kabinetga, ota-onasi esa botga kira olmaydi</p></div>
          <ArrowRight size={18} />
        </Link>
      )}

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        {loading || !data ? [0, 1, 2, 3].map((i) => <div key={i} className="card stat"><Skeleton h={58} /></div>) : <>
          <Stat icon={BookOpen} tone="primary" label="Guruhlar" value={data.counts.groups} hint="Faol guruhlar" />
          <Stat icon={GraduationCap} tone="present" label="O'quvchilar" value={data.counts.students} hint={`${data.counts.linkedParents} tasi Telegramga ulangan`} />
          {isAdmin
            ? <Stat icon={UserSquare2} tone="excused" label="O'qituvchilar" value={data.counts.teachers} hint="Faol o'qituvchilar" />
            : <Stat icon={Send} tone="tg" label="Ota-onalar" value={data.counts.linkedParents} hint="Botga ulangan" />}
          <Stat icon={Coins} tone="coin" label="Jami coinlar" value={data.counts.totalCoins.toLocaleString('uz')} hint="Barcha o'quvchilarda" />
        </>}
      </div>

      <div className="grid grid-dash" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-head">
            <div><h3>Haftalik davomat</h3><p>Har kuni darsga kelganlar ulushi</p></div>
          </div>
          <div className="card-body">{data ? <WeekChart week={data.week} /> : <Skeleton h={190} />}</div>
        </div>
        <div className="card">
          <div className="card-head"><div><h3>Bugungi davomat</h3><p>Belgilangan o'quvchilar soni</p></div></div>
          <div className="card-body">{data ? <TodayAttendance today={data.today} /> : <Skeleton h={120} />}</div>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card">
          <div className="card-head"><div><h3>Top o'quvchilar</h3><p>Eng ko'p coin to'plaganlar</p></div><Trophy size={18} color="var(--coin)" /></div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {!data ? <Skeleton h={200} /> : data.top.length === 0 ? <Empty icon={Trophy} title="Hali coin yo'q" /> : (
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
          <div className="card-head"><div><h3>So'nggi coinlar</h3><p>Oxirgi berilgan va ayirilgan</p></div></div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {!data ? <Skeleton h={200} /> : data.recentCoins.length === 0 ? <Empty icon={Coins} title="Hali amallar yo'q" /> : (
              <div className="timeline">
                {data.recentCoins.map((t) => (
                  <div key={t.id} className="tl-item">
                    <Avatar name={t.studentName || '?'} size="sm" />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.studentName}</div>
                      <div className="subtle" style={{ fontSize: 12 }}>{t.reason || 'Izohsiz'} · {fmtTime(t.createdAt)}</div>
                    </div>
                    <span className={`badge ${t.amount > 0 ? 'present' : 'absent'} num`}>{t.amount > 0 ? '+' : ''}{t.amount}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>{isAdmin ? 'Guruhlar' : 'Mening guruhlarim'}</h3><p>Dars jurnaliga tez o'tish</p></div><Link to="/groups" className="link" style={{ fontSize: 13 }}>Barchasi</Link></div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {!groups.data ? <Skeleton h={200} /> : groups.data.length === 0 ? <Empty icon={BookOpen} title="Guruh yo'q" /> : (
              <div className="timeline">
                {groups.data.slice(0, 6).map((g) => (
                  <Link key={g.id} to={`/groups/${g.id}`} className="tl-item" style={{ color: 'inherit' }}>
                    <span className="gc-icon" style={{ '--gc': `var(--gc-${g.color})`, width: 34, height: 34, borderRadius: 10 }}><BookOpen size={16} /></span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700 }}>{g.name}</div>
                      <div className="subtle" style={{ fontSize: 12 }}>{g.studentCount} o'quvchi{g.schedule ? ` · ${g.schedule}` : ''}</div>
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
