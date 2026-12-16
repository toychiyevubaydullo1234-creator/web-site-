import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, GraduationCap, UserSquare2, Send, Sun, Moon, Menu, LogOut, Settings, BookOpen,
  Gift, Trophy, Home, ClipboardCheck, KeyRound,
} from 'lucide-react';
import { useAuth, useTheme } from '../context';
import { Avatar } from './ui';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="icon-btn theme-toggle" onClick={toggle} aria-label="Rejimni almashtirish" title={theme === 'dark' ? "Yorug' rejim" : "Qorong'i rejim"}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

const TITLES = {
  '/': 'Bosh sahifa',
  '/groups': 'Guruhlar',
  '/students': "O'quvchilar",
  '/teachers': "O'qituvchilar",
  '/accounts': 'Hisoblar',
  '/rewards': "Sovg'alar",
  '/telegram': 'Telegram bot',
  '/profile': 'Sozlamalar',
  '/rating': 'Reyting',
  '/results': 'Natijalar',
};

function navFor(role) {
  if (role === 'student') {
    return {
      main: [
        { to: '/', icon: Home, label: 'Bosh sahifa', short: 'Asosiy', end: true },
        { to: '/rating', icon: Trophy, label: 'Reyting', short: 'Reyting' },
        { to: '/rewards', icon: Gift, label: "Sovg'alar", short: "Sovg'alar" },
        { to: '/results', icon: ClipboardCheck, label: 'Imtihon natijalari', short: 'Natijalar' },
      ],
      admin: [],
      account: [],
    };
  }
  const isAdmin = role === 'admin';
  return {
    main: [
      { to: '/', icon: LayoutDashboard, label: 'Bosh sahifa', short: 'Asosiy', end: true },
      { to: '/groups', icon: BookOpen, label: isAdmin ? 'Guruhlar' : 'Mening guruhlarim', short: 'Guruhlar' },
      { to: '/students', icon: GraduationCap, label: "O'quvchilar", short: "O'quvchilar" },
    ],
    admin: isAdmin ? [
      { to: '/accounts', icon: KeyRound, label: 'Hisoblar', short: 'Hisoblar' },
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
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => setOpen(false), [loc.pathname]);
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
  const roleLabel = role === 'admin' ? 'Admin panel' : role === 'teacher' ? "O'qituvchi paneli" : "O'quvchi kabineti";

  // Mobil pastki menyu: eng ko'p ishlatiladigan 4–5 ta bo'lim
  const bottom = role === 'student'
    ? links.main
    : [...links.main, ...(role === 'admin' ? links.admin.slice(0, 2) : links.account)];

  const doLogout = () => { logout(); nav('/login'); };

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-logo"><GraduationCap size={21} /></div>
          <div>
            <div className="brand-name">EduPanel</div>
            <div className="brand-sub">{roleLabel}</div>
          </div>
        </div>
        <nav className="nav">
          <div className="nav-label">Asosiy</div>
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
              <div className="role">{role === 'admin' ? 'Administrator' : role === 'teacher' ? user.subject || "O'qituvchi" : user.groupName || "O'quvchi"}</div>
            </div>
            <button className="icon-btn plain sm" onClick={doLogout} aria-label="Chiqish" title="Chiqish"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
      <div className={`backdrop ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />

      <div className="main">
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Menyu"><Menu size={19} /></button>
          <div className="topbar-brand">
            <div className="brand-logo sm"><GraduationCap size={16} /></div>
          </div>
          <div className="topbar-title">
            {isDetail ? <><span className="crumb hide-sm">{title}</span><span className="crumb hide-sm">/</span><span>Batafsil</span></> : title}
          </div>
          <ThemeToggle />
          {role === 'student' && <button className="icon-btn" onClick={doLogout} aria-label="Chiqish" title="Chiqish"><LogOut size={18} /></button>}
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Asosiy menyu">
        {bottom.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className="bn-link">
            <l.icon size={21} /><span>{l.short}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
