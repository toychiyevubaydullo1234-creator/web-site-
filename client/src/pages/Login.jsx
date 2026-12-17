import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, CalendarCheck, Coins, UsersRound } from 'lucide-react';
import { useAuth } from '../context';
import { ThemeToggle } from '../components/Layout';
import { BRAND } from '../components/Logo';

// Internetdagi saytda demo login/parollar ko'rinmaydi (kerak bo'lsa VITE_SHOW_DEMO=true)
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true';
const DEMO = [
  ['Admin', 'admin', 'admin123'],
  ["O'qituvchi", 'teacher', 'teacher123'],
  ['Ota-ona', 'malika.t', '123456'],
  ["O'quvchi", 'aziza.t', '123456'],
];

const FEATURES = [
  [CalendarCheck, 'Davomat', "Keldi, sababli yoki sababsiz: shu kuniyoq ko'rinadi"],
  [Coins, 'Coin va reyting', "Faol o'quvchi coin yig'adi va sovg'aga almashtiradi"],
  [UsersRound, 'Ota-ona paneli', 'Farzandining darsi va natijalarini telefondan kuzatadi'],
];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      nav('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fill = (u, p) => { setUsername(u); setPassword(p); setError(''); };

  return (
    <div className="login">
      <section className="login-art">
        <img className="login-logo" src="/logo.svg" width="152" height="152" alt={BRAND} />
        <div className="login-pitch">
          <h2>O'qish natijalari doim ko'z oldingizda</h2>
          <p>Davomat, coinlar, imtihonlar va reyting: o'quvchi, ota-ona va o'qituvchi uchun bitta joyda.</p>
          <div className="feature-list">
            {FEATURES.map(([Icon, title, text]) => (
              <div key={title} className="feature"><span className="fi"><Icon size={19} /></span><div><b>{title}</b><span>{text}</span></div></div>
            ))}
          </div>
        </div>
        <span className="login-copy">© {new Date().getFullYear()} {BRAND}</span>
      </section>

      <ThemeToggle />

      <section className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <div>
            <h1>Xush kelibsiz</h1>
            <p className="muted" style={{ marginTop: 6 }}>O'quvchi, ota-ona va xodimlar shu yerdan kiradi</p>
          </div>
          <div className="field">
            <label htmlFor="u">Login</label>
            <div className="input-icon">
              <User size={18} />
              <input id="u" className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Loginingiz" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="p">Parol</label>
            <div className="input-icon">
              <Lock size={18} />
              <input id="p" className="input" style={{ paddingRight: 50 }} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
              <button type="button" className="icon-btn plain" onClick={() => setShow(!show)} aria-label={show ? 'Parolni yashirish' : "Parolni ko'rsatish"}>
                {show ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          {error && <div className="error-text" role="alert">{error}</div>}
          <button className="btn btn-primary btn-lg" disabled={loading}>
            {loading ? <span className="spinner" /> : 'Kirish'}
          </button>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>Login va parolni o'quv markaz administratori beradi</p>
          {SHOW_DEMO && (
            <div className="demo-box">
              <b style={{ color: 'var(--text)' }}>Demo hisoblar</b>
              {DEMO.map(([who, u, p]) => <button key={u} type="button" onClick={() => fill(u, p)}>{who} → {u} / {p}</button>)}
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
