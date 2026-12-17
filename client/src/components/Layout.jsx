import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, GraduationCap, UserSquare2, UsersRound, Send, Sun, Moon, Menu, LogOut, Settings, BookOpen,
  Gift, Trophy, Home, ClipboardCheck, CalendarCheck, KeyRound, ChevronRight, Wallet,
} from 'lucide-react';
import { t } from '../i18n';
import { useAuth, useTheme } from '../context';
import { ROLES } from '../accounts';
import { LangButton } from './LangSwitch';
import Logo, { BRAND } from './Logo';
import Notices from './Notices';
import { Avatar, Sheet, SheetHead } from './ui';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="icon-btn theme-toggle" onClick={toggle} aria-label={t('Rejimni almashtirish')} title={theme === 'dark' ? t("Yorug' rejim") : t("Qorong'i rejim")}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

/** Kim kirgani, sozlamalar va hisobdan chiqish. view: 'menu' (avatar bosilganda) yoki 'leave' (chiqishni tasdiqlash) */
function MyAccount({ view, setView, onLogout }) {
  const { user, isAdmin, isStaff } = useAuth();
  const { theme, toggle } = useTheme();
  const close = () => setView(null);
  return (
    <Sheet open={!!view} onClose={close} label={view === 'leave' ? t('Hisobdan chiqish') : t('Hisobim')}>
      {view === 'leave' ? (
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
};

const CABINET = {
  student: [
    { to: '/', icon: Home, label: t('Bosh sahifa'), short: t('Asosiy'), end: true },
    { to: '/rating', icon: Trophy, label: t('Reyting'), short: t('Reyting') },
    { to: '/rewards', icon: Gift, label: t("Sovg'alar"), short: t("Sovg'alar") },
    { to: '/results', icon: ClipboardCheck, label: t('Imtihon natijalari'), short: t('Natijalar') },
  ],
  parent: [
    { to: '/', icon: Home, label: t('Bosh sahifa'), short: t('Asosiy'), end: true },
    { to: '/attendance', icon: CalendarCheck, label: t('Davomat'), short: t('Davomat') },
    { to: '/results', icon: ClipboardCheck, label: t('Imtihon natijalari'), short: t('Natijalar') },
    { to: '/rating', icon: Trophy, label: t('Reyting'), short: t('Reyting') },
  ],
};

const PANEL = { admin: t('Admin paneli'), teacher: t("O'qituvchi paneli"), parent: t('Ota-ona paneli'), student: t("O'quvchi kabineti") };

function navFor(role) {
  if (CABINET[role]) return { main: CABINET[role], admin: [], account: [] };
  const isAdmin = role === 'admin';
  return {
    main: [
      { to: '/', icon: LayoutDashboard, label: t('Bosh sahifa'), short: t('Asosiy'), end: true },
      { to: '/groups', icon: BookOpen, label: isAdmin ? t('Guruhlar') : t('Mening guruhlarim'), short: t('Guruhlar') },
      { to: '/students', icon: GraduationCap, label: t("O'quvchilar"), short: t("O'quvchilar") },
    ],
    admin: isAdmin ? [
      { to: '/accounts', icon: KeyRound, label: t('Hisoblar'), short: t('Hisoblar') },
      { to: '/payments', icon: Wallet, label: t("To'lovlar"), short: t("To'lovlar") },
      { to: '/parents', icon: UsersRound, label: t('Ota-onalar'), short: t('Ota-onalar') },
      { to: '/rewards', icon: Gift, label: t("Sovg'alar"), short: t("Sovg'alar") },
      { to: '/teachers', icon: UserSquare2, label: t("O'qituvchilar"), short: t('Ustozlar') },
      { to: '/telegram', icon: Send, label: t('Telegram bot'), short: t('Bot') },
    ] : [],
    account: [{ to: '/profile', icon: Settings, label: t('Sozlamalar'), short: t('Sozlama') }],
  };
}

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
  const links = navFor(role);
  const base = '/' + (loc.pathname.split('/')[1] || '');
  const title = TITLES[base] || '';
  const isDetail = loc.pathname.split('/').length > 2;

  // Mobil pastki menyu: eng ko'p ishlatiladigan 4–5 ta bo'lim
  const bottom = CABINET[role] || [...links.main, ...(role === 'admin' ? links.admin.slice(0, 2) : links.account)];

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
          <div className="nav-label">{PANEL[role]}</div>
          {links.main.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="nav-link"><l.icon size={19} />{l.label}</NavLink>
          ))}
          {links.admin.length > 0 && <>
            <div className="nav-label">{t('Boshqaruv')}</div>
            {links.admin.map((l) => (
              <NavLink key={l.to} to={l.to} className="nav-link"><l.icon size={19} />{l.label}</NavLink>
            ))}
          </>}
          {links.account.length > 0 && <>
            <div className="nav-label">{t('Hisob')}</div>
            {links.account.map((l) => (
              <NavLink key={l.to} to={l.to} className="nav-link"><l.icon size={19} />{l.label}</NavLink>
            ))}
          </>}
        </nav>
        <div className="sidebar-foot">
          <div className="user-card">
            <Avatar name={user.name} />
            <div className="info">
              <div className="name">{user.name}</div>
              <div className="role">{user.subject || user.groupName || ROLES[role].label}</div>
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
            {isDetail ? <><span className="crumb hide-sm">{title}</span><span className="crumb hide-sm">/</span><span>{t('Batafsil')}</span></> : title}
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
