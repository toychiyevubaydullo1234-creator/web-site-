import { Fragment, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, GraduationCap, UserSquare2, UsersRound, Send, Sun, Moon, Menu, LogOut, Settings, BookOpen,
  Gift, Trophy, Home, ClipboardCheck, CalendarCheck, KeyRound, ChevronRight, Wallet, School, NotebookPen, Megaphone, Users, Smartphone, ShieldCheck,
} from 'lucide-react';
import { lang, t } from '../i18n';
import { useAuth, useTheme } from '../context';
import { ROLES } from '../accounts';
import { LangButton } from './LangSwitch';
import Logo, { BRAND } from './Logo';
import Notices from './Notices';
import { Avatar, Sheet, SheetHead } from './ui';
import { InstallApp, canInstall } from './InstallApp';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="icon-btn theme-toggle" onClick={toggle} aria-label={t('Rejimni almashtirish')} title={theme === 'dark' ? t("Yorug' rejim") : t("Qorong'i rejim")}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

/** Kim kirgani, sozlamalar va hisobdan chiqish. view: 'menu' (avatar bosilganda), 'install' (telefonga o'rnatish) yoki 'leave' (chiqishni tasdiqlash) */
function MyAccount({ view, setView, onLogout }) {
  const { user, isAdmin, isStaff } = useAuth();
  const { theme, toggle } = useTheme();
  const close = () => setView(null);
  return (
    <Sheet open={!!view} onClose={close} label={view === 'leave' ? t('Hisobdan chiqish') : view === 'install' ? t("Telefonga o'rnatish") : t('Hisobim')}>
      {view === 'install' ? <InstallApp onClose={close} onBack={() => setView('menu')} /> : view === 'leave' ? (
        <>
          <SheetHead title={t('Hisobdan chiqasizmi?')} onClose={close} />
          <div className="modal-body">
            <p>
              {t("Qayta kirish uchun {0} logini va parolingiz kerak bo'ladi. {1}", user.username, isAdmin ? t('Parolni eslay olmasangiz, hozir chiqmang.') : t('Parolni unutsangiz, administrator yangisini beradi.'))}
            </p>
          </div>
          <div className="modal-foot">
            {/* Telefonda faqat qizil tugma: u bosilgan joyning ustida chiqadi, yana bossa hisobdan chiqadi */}
            <button type="button" className="btn btn-secondary btn-lg cancel" onClick={close}>{t('Bekor qilish')}</button>
            <button type="button" className="btn btn-danger btn-lg" onClick={onLogout}><LogOut size={19} />{t('Hisobdan chiqish')}</button>
          </div>
        </>
      ) : (
        <>
          <SheetHead lead={<Avatar name={user.name} size="lg" />} title={user.name} subtitle={`${ROLES[user.role].label} · ${user.username}`} onClose={close} />
          <div className="modal-body">
            <div className="menu">
              {isStaff && <Link to="/profile" onClick={close}><Settings size={20} /><span>{t('Sozlamalar')}</span><ChevronRight size={18} /></Link>}
              {isAdmin && <Link to={`/accounts?id=${user.id}`} state={{ sheet: 1 }} onClick={close}><KeyRound size={20} /><span>{t('Login yoki parolni almashtirish')}</span><ChevronRight size={18} /></Link>}
              <button type="button" onClick={toggle}>{theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}<span>{theme === 'dark' ? t("Yorug' rejim") : t("Qorong'i rejim")}</span></button>
              {canInstall() && <button type="button" onClick={() => setView('install')}><Smartphone size={20} /><span>{t("Telefonga o'rnatish")}</span><ChevronRight size={18} /></button>}
              {/* App Store va Google Play talabi: siyosat ilova ichidan ham ochilsin. Bu alohida sahifa, shuning uchun oddiy havola */}
              <a href="/privacy.html"><ShieldCheck size={20} /><span>{t('Maxfiylik siyosati')}</span><ChevronRight size={18} /></a>
              <button type="button" className="danger" onClick={() => setView('leave')}><LogOut size={20} /><span>{t('Hisobdan chiqish')}</span></button>
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}

const TITLES = {
  '/': t('Bosh sahifa'),
  '/groups': t('Guruhlar'),
  '/students': t("O'quvchilar"),
  '/teachers': t("O'qituvchilar"),
  '/parents': t('Ota-onalar'),
  '/accounts': t('Hisoblar'),
  '/payments': t("To'lovlar"),
  '/rewards': t("Sovg'alar"),
  '/telegram': t('Telegram bot'),
  '/profile': t('Sozlamalar'),
  '/attendance': t('Davomat'),
  '/rating': t('Reyting'),
  '/results': t('Natijalar'),
  '/school': t('Maktab'),
  '/news': t("E'lonlar"),
  '/diary': t('Kundalik'),
  '/marks': t('Baholar'),
};

const ITEM = {
  home: { to: '/', icon: Home, label: t('Bosh sahifa'), short: t('Asosiy'), end: true },
  diary: { to: '/diary', icon: NotebookPen, label: t('Kundalik'), short: t('Kundalik') },
  marks: { to: '/marks', icon: GraduationCap, label: t('Baholar'), short: t('Baholar') },
  attendance: { to: '/attendance', icon: CalendarCheck, label: t('Davomat'), short: lang === 'ru' ? 'Явка' : t('Davomat') }, // «Посещаемость» pastki menyuga sig'maydi
  payments: { to: '/payments', icon: Wallet, label: t("To'lovlar"), short: t("To'lovlar") },
  results: { to: '/results', icon: ClipboardCheck, label: t('Imtihon natijalari'), short: t('Natijalar') },
  rating: { to: '/rating', icon: Trophy, label: t('Reyting'), short: t('Reyting') },
  rewards: { to: '/rewards', icon: Gift, label: t("Sovg'alar"), short: t("Sovg'alar") },
  // Xodimlar
  dashboard: { to: '/', icon: LayoutDashboard, label: t('Bosh sahifa'), short: t('Asosiy'), end: true },
  school: { to: '/school', icon: School, label: t('Maktab'), short: t('Maktab') },
  groups: { to: '/groups', icon: BookOpen, label: t('Guruhlar'), short: t('Guruhlar') },
  students: { to: '/students', icon: Users, label: t("O'quvchilar"), short: t("O'quvchilar") },
  accounts: { to: '/accounts', icon: KeyRound, label: t('Hisoblar'), short: t('Hisoblar') },
  news: { to: '/news', icon: Megaphone, label: t("E'lonlar"), short: t("E'lonlar") },
  parents: { to: '/parents', icon: UsersRound, label: t('Ota-onalar'), short: t('Ota-onalar') },
  teachers: { to: '/teachers', icon: UserSquare2, label: t("O'qituvchilar"), short: t('Ustozlar') },
  telegram: { to: '/telegram', icon: Send, label: t('Telegram bot'), short: t('Bot') },
  profile: { to: '/profile', icon: Settings, label: t('Sozlamalar'), short: t('Sozlama') },
};

/**
 * Menyu. sections: yon menyu (birinchi qismning sarlavhasi — panel nomi), bottom: telefonda pastdagi 5 ta tugma.
 * Maktab va markaz bo'limlari faqat kerak odamga chiqadi: user.school, user.center (server: areasOf).
 */
function navFor({ role, school, center }) {
  const pick = (keys) => keys.filter(Boolean).map((k) => ITEM[k]);
  if (role === 'student') {
    return school
      ? { sections: [pick(['home', 'diary', 'marks', 'rating', 'rewards', 'results', 'payments'])], bottom: pick(['home', 'diary', 'marks', 'rating', 'rewards']) }
      : { sections: [pick(['home', 'rating', 'rewards', 'results', 'payments'])], bottom: pick(['home', 'rating', 'rewards', 'results', 'payments']) };
  }
  if (role === 'parent') {
    return school
      ? { sections: [pick(['home', 'diary', 'marks', 'attendance', 'payments', 'results', 'rating'])], bottom: pick(['home', 'diary', 'marks', 'attendance', 'payments']) }
      : { sections: [pick(['home', 'attendance', 'results', 'rating', 'payments'])], bottom: pick(['home', 'attendance', 'results', 'rating', 'payments']) };
  }
  if (role === 'teacher') {
    return {
      sections: [pick(['dashboard', school && 'school', center && 'groups', 'students', 'news']), { title: t('Hisob'), items: pick(['profile']) }],
      bottom: pick(['dashboard', school && 'school', center && 'groups', 'students', school && center ? null : 'news', 'profile']),
    };
  }
  return {
    sections: [
      pick(['dashboard', 'school', 'groups', 'students']),
      { title: t('Boshqaruv'), items: pick(['payments', 'accounts', 'news', 'parents', 'teachers', 'rewards', 'telegram']) },
      { title: t('Hisob'), items: pick(['profile']) },
    ],
    bottom: pick(['dashboard', 'school', 'groups', 'accounts', 'payments']),
  };
}

const PANEL = { admin: t('Admin paneli'), teacher: t("O'qituvchi paneli"), parent: t('Ota-ona paneli'), student: t("O'quvchi kabineti") };

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [account, setAccount] = useState(null); // MyAccount ko'rinishi
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => { setOpen(false); setAccount(null); }, [loc.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const role = user.role;
  const { sections, bottom } = navFor(user);
  const base = '/' + (loc.pathname.split('/')[1] || '');
  const title = TITLES[base] || '';
  const isDetail = loc.pathname.split('/').length > 2;

  const askLogout = () => { setOpen(false); setAccount('leave'); };
  const doLogout = () => { logout(); nav('/login'); };

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <Logo size={46} />
          <div className="brand-name">{BRAND}</div>
        </div>
        <nav className="nav">
          {sections.map((x, i) => (
            <Fragment key={i}>
              <div className="nav-label">{x.title || PANEL[role]}</div>
              {(x.items || x).map((l) => <NavLink key={l.to} to={l.to} end={l.end} className="nav-link"><l.icon size={19} />{l.label}</NavLink>)}
            </Fragment>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-card">
            <Avatar name={user.name} />
            <div className="info">
              <div className="name">{user.name}</div>
              <div className="role">{t(user.subject) || user.groupName || ROLES[role].label}</div>
            </div>
          </div>
          <button type="button" className="nav-link logout" onClick={askLogout}><LogOut size={19} />{t('Hisobdan chiqish')}</button>
        </div>
      </aside>
      <div className={`backdrop ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />

      <div className="main">
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label={t('Menyu')}><Menu size={19} /></button>
          <div className="topbar-brand"><Logo size={34} /></div>
          <div className="topbar-title">
            {isDetail ? <><span className="crumb">{title}</span><span className="crumb hide-sm">/</span><span className="hide-sm">{t('Batafsil')}</span></> : title}
          </div>
          <LangButton />
          <Notices />
          <ThemeToggle />
          <button type="button" className="me-btn" onClick={() => setAccount('menu')} aria-label={t('Hisobim')} aria-haspopup="dialog"><Avatar name={user.name} /></button>
        </header>
        <main className="content">
          <Outlet context={{ askLogout }} />
        </main>
      </div>

      <nav className="bottom-nav" aria-label={t('Asosiy menyu')}>
        {bottom.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className="bn-link">
            <l.icon size={21} /><span>{l.short}</span>
          </NavLink>
        ))}
      </nav>

      <MyAccount view={account} setView={setAccount} onLogout={doLogout} />
    </div>
  );
}
