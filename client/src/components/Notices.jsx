import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BadgeCheck, Bell, BellOff, CircleAlert, ClipboardCheck, Coins, Gift, GraduationCap, Star, WifiOff } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { firstName } from '../accounts';
import { useAuth } from '../context';
import { Empty, STATUS, STATUS_ICON, Sheet, SheetHead, Skeleton, fmtDate, fmtTime, monthName } from './ui';

const EVERY = 5 * 60e3; // ilova ochiq turganda
const PAUSE = 30e3; // sahifalar orasida yurganda bundan tez-tez so'ralmaydi

/** Har bir turning belgisi, matni, izohi va bosilganda ochiladigan sahifa */
const VIEW = {
  attendance: (n) => ({ tone: n.status, icon: STATUS_ICON[n.status], title: n.status === 'present' ? t('Darsga keldi') : STATUS[n.status].label, note: n.note || fmtDate(n.date), to: { parent: '/attendance' } }),
  activity: (n) => ({ tone: 'blue', icon: Star, title: t('Darsdagi faollik: {0}/5', n.score), note: fmtDate(n.date), to: { parent: '/attendance' } }),
  coins: (n) => ({ tone: 'coin', icon: Coins, title: t('{0}{1} coin', n.amount > 0 ? '+' : '−', Math.abs(n.amount)), note: t(n.reason) }),
  exam: (n) => ({ tone: 'blue', icon: ClipboardCheck, title: `${n.title}: ${n.score}/${n.max}`, note: n.rank ? t("Imtihon natijasi · {0}-o'rin", n.rank) : t('Imtihon natijasi'), to: { parent: '/results', student: '/results' } }),
  paid: (n) => ({ tone: 'present', icon: BadgeCheck, title: t("{0} oyligi to'landi", monthName(n.month)) }),
  unpaid: (n) => ({ tone: 'absent', icon: CircleAlert, title: t("{0} oyligi hali to'lanmagan", monthName(n.month)) }),
  approved: (n) => ({ tone: 'coin', icon: Gift, title: t("Sovg'a berildi: {0}", n.title), to: { student: '/rewards' } }),
  rejected: (n) => ({ tone: '', icon: Gift, title: t("Sovg'a so'rovi rad etildi: {0}", n.title), to: { student: '/rewards' } }),
  giftAsked: (n) => ({ tone: 'coin', icon: Gift, title: t("Sovg'a so'radi: {0}", n.title), to: { admin: '/rewards' } }),
  giftGiven: (n) => ({ tone: 'coin', icon: Gift, title: t("Sovg'a oldi: {0}", n.title), to: { teacher: '/students' } }),
  absent: (n) => ({ tone: 'absent', icon: STATUS_ICON.absent, title: t('Darsga sababsiz kelmadi'), note: fmtDate(n.date), to: { admin: '/students' } }),
  newStudent: (n) => ({ tone: 'blue', icon: GraduationCap, title: t("Yangi o'quvchi qo'shildi"), note: n.group, to: { admin: '/students', teacher: '/students' } }),
};

function Notice({ notice: n, role, onClose }) {
  const { tone, icon: Icon, title, note, to } = VIEW[n.type](n);
  const state = role === 'parent' ? { child: n.student.id } : { open: n.student?.id };
  return (
    <Link to={to?.[role] || '/'} state={state} className={`notice ${n.unread ? 'new' : ''}`} onClick={onClose}>
      <i className={`mark ${tone}`}>{typeof Icon === 'string' ? Icon : <Icon size={18} />}</i>
      <div>
        {n.student && <small>{role === 'parent' ? firstName(n.student.name) : n.student.name}</small>}
        <b>{title}</b>
        <span>{[note, fmtTime(n.at)].filter(Boolean).join(' · ')}</span>
      </div>
      {n.unread && <em><span className="sr-only">{t('Yangi')}</span></em>}
    </Link>
  );
}

/** Qo'ng'iroqcha va ro'yxat. Ro'yxat ochilganda hammasi ko'rilgan bo'ladi */
export default function Notices() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const asked = useRef(0);

  const load = useCallback(async () => {
    asked.current = Date.now();
    try {
      const res = await api.get('/notices');
      setData(res);
      setCount(res.unread);
      setError('');
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => {
    const soon = () => { if (document.visibilityState === 'visible' && Date.now() - asked.current > PAUSE) load(); };
    soon();
    const timer = setInterval(soon, EVERY);
    document.addEventListener('visibilitychange', soon);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', soon); };
  }, [load, pathname]);

  const show = async () => {
    setOpen(true);
    await load();
    setCount(0);
    api.post('/notices/seen').catch(() => {});
  };
  const close = () => setOpen(false);

  return (
    <>
      <button type="button" className="icon-btn bell" onClick={show} aria-haspopup="dialog" title={t('Bildirishnomalar')}
        aria-label={count ? t('Bildirishnomalar: {0} ta yangi', count) : t('Bildirishnomalar')}>
        <Bell size={19} />{count > 0 && <span>{count > 9 ? '9+' : count}</span>}
      </button>
      <Sheet open={open} onClose={close} label={t('Bildirishnomalar')}>
        <SheetHead title={t('Bildirishnomalar')} onClose={close} />
        <div className="modal-body notices">
          {!data ? (error ? <Empty icon={WifiOff} title={t("Ma'lumot yuklanmadi")} text={error} /> : <Skeleton h={220} />)
            : !data.items.length ? <Empty icon={BellOff} title={t("Hozircha yangilik yo'q")} text={t("Oxirgi 30 kunda xabar bo'lmagan")} />
              : data.items.map((n) => <Notice key={n.id} notice={n} role={user.role} onClose={close} />)}
        </div>
      </Sheet>
    </>
  );
}
