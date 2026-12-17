import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, GraduationCap, UserSquare2, UsersRound, Send, Sun, Moon, Menu, LogOut, Settings, BookOpen,
  Gift, Trophy, Home, ClipboardCheck, CalendarCheck, KeyRound, ChevronRight,
} from 'lucide-react';
import { useAuth, useTheme } from '../context';
import { ROLES } from '../accounts';
import Logo, { BRAND } from './Logo';
import { Avatar, Sheet, SheetHead } from './ui';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="icon-btn theme-toggle" onClick={toggle} aria-label="Rejimni almashtirish" title={theme === 'dark' ? "Yorug' rejim" : "Qorong'i rejim"}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

/** Kim kirgani, sozlamalar va hisobdan chiqish. view: 'menu' (avatar bosilganda) yoki 'leave' (chiqishni tasdiqlash) */
function MyAccount({ view, setView, onLogout }) {
  const { user, isAdmin, isStaff } = useAuth();
  const close = () => setView(null);
  return (
    <Sheet open={!!view} onClose={close} label={view === 'leave' ? 'Hisobdan chiqish' : 'Hisobim'}>
      {view === 'leave' ? (
        <>
          <SheetHead title="Hisobdan chiqasizmi?" onClose={close} />
          <div className="modal-body">
            <p>
              Qayta kirish uchun <b>{user.username}</b> logini va parolingiz kerak bo'ladi.{' '}
              {isAdmin ? 'Parolni eslay olmasangiz, hozir chiqmang.' : 'Parolni unutsangiz, administrator yangisini beradi.'}
            </p>
          </div>
          <div className="modal-foot">
            {/* Telefonda faqat qizil tugma: u bosilgan joyning ustida chiqadi, yana bossa hisobdan chiqadi */}
            <button type="button" className="btn btn-secondary btn-lg cancel" onClick={close}>Bekor qilish</button>
            <button type="button" className="btn btn-danger btn-lg" onClick={onLogout}><LogOut size={19} />Hisobdan chiqish</button>
          </div>
        </>
      ) : (
        <>
          <SheetHead lead={<Avatar name={user.name} size="lg" />} title={user.name} subtitle={`${ROLES[user.role].label} · ${user.username}`} onClose={close} />
          <div className="modal-body">
            <div className="menu">
              {isStaff && <Link to="/profile" onClick={close}><Settings size={20} /><span>Sozlamalar</span><ChevronRight size={18} /></Link>}
              {isAdmin && <Link to={`/accounts?id=${user.id}`} state={{ sheet: 1 }} onClick={close}><KeyRound size={20} /><span>Login yoki parolni almashtirish</span><ChevronRight size={18} /></Link>}
              <button type="button" className="danger" onClick={() => setView('leave')}><LogOut size={20} /><span>Hisobdan chiqish</span></button>
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}

const TITLES = {
  '/': 'Bosh sahifa',
  '/groups': 'Guruhlar',
  '/students': "O'quvchilar",
  '/teachers': "O'qituvchilar",
  '/parents': 'Ota-onalar',
  '/accounts': 'Hisoblar',
  '/rewards': "Sovg'alar",
  '/telegram': 'Telegram bot',
  '/profile': 'Sozlamalar',
  '/attendance': 'Davomat',
  '/rating': 'Reyting',
  '/results': 'Natijalar',
};

const CABINET = {
  student: [
    { to: '/', icon: Home, label: 'Bosh sahifa', short: 'Asosiy', end: true },
    { to: '/rating', icon: Trophy, label: 'Reyting', short: 'Reyting' },
    { to: '/rewards', icon: Gift, label: "Sovg'alar", short: "Sovg'alar" },
    { to: '/results', icon: ClipboardCheck, label: 'Imtihon natijalari', short: 'Natijalar' },
  ],
  parent: [
    { to: '/', icon: Home, label: 'Bosh sahifa', short: 'Asosiy', end: true },
    { to: '/attendance', icon: CalendarCheck, label: 'Davomat', short: 'Davomat' },
    { to: '/results', icon: ClipboardCheck, label: 'Imtihon natijalari', short: 'Natijalar' },
    { to: '/rating', icon: Trophy, label: 'Reyting', short: 'Reyting' },
  ],
};

const PANEL = { admin: 'Admin paneli', teacher: "O'qituvchi paneli", parent: 'Ota-ona paneli', student: "O'quvchi kabineti" };

function navFor(role) {
  if (CABINET[role]) return { main: CABINET[role], admin: [], account: [] };
  const isAdmin = role === 'admin';
  return {
    main: [
      { to: '/', icon: LayoutDashboard, label: 'Bosh sahifa', short: 'Asosiy', end: true },
      { to: '/groups', icon: BookOpen, label: isAdmin ? 'Guruhlar' : 'Mening guruhlarim', short: 'Guruhlar' },
      { to: '/students', icon: GraduationCap, label: "O'quvchilar", short: "O'quvchilar" },
    ],
    admin: isAdmin ? [
      { to: '/accounts', icon: KeyRound, label: 'Hisoblar', short: 'Hisoblar' },
      { to: '/parents', icon: UsersRound, label: 'Ota-onalar', short: 'Ota-onalar' },
      { to: '/rewards', icon: Gift, label: "Sovg'alar", short: "Sovg'alar" },
      { to: '/teachers', icon: UserSquare2, label: "O'qituvchilar", short: 'Ustozlar' },
      { to: '/telegram', icon: Send, label: 'Telegram bot', short: 'Bot' },
    ] : [],
    account: [{ to: '/profile', icon: Settings, label: 'Sozlamalar', short: 'Sozlama' }],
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
            <div className="nav-label">Boshqaruv</div>
            {links.admin.map((l) => (
              <NavLink key={l.to} to={l.to} className="nav-link"><l.icon size={19} />{l.label}</NavLink>
            ))}
          </>}
          {links.account.length > 0 && <>
            <div className="nav-label">Hisob</div>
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
          <button type="button" className="nav-link logout" onClick={askLogout}><LogOut size={19} />Hisobdan chiqish</button>
        </div>
      </aside>
      <div className={`backdrop ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />

      <div className="main">
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Menyu"><Menu size={19} /></button>
          <div className="topbar-brand"><Logo size={34} /></div>
          <div className="topbar-title">
            {isDetail ? <><span className="crumb hide-sm">{title}</span><span className="crumb hide-sm">/</span><span>Batafsil</span></> : title}
          </div>
          <ThemeToggle />
          <button type="button" className="me-btn" onClick={() => setAccount('menu')} aria-label="Hisobim" aria-haspopup="dialog"><Avatar name={user.name} /></button>
        </header>
        <main className="content">
          <Outlet context={{ askLogout }} />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Asosiy menyu">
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
