import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, User, Lock, Eye, EyeOff, CalendarCheck, Coins, Send } from 'lucide-react';
import { useAuth } from '../context';
import { ThemeToggle } from '../components/Layout';

// Internetdagi saytda demo login/parollar ko'rinmaydi (kerak bo'lsa VITE_SHOW_DEMO=true)
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true';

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
        <div className="row" style={{ gap: 12 }}>
          <div className="brand-logo" style={{ background: 'rgba(255,255,255,.18)', boxShadow: 'none' }}><GraduationCap size={21} /></div>
          <b style={{ fontSize: 18 }}>EduPanel</b>
        </div>
        <div>
          <h2>O'quv markazingizni bitta joydan boshqaring</h2>
          <p>Davomat, coinlar, reyting va ota-onalar bilan real vaqtdagi aloqa — barchasi bir platformada.</p>
          <div className="feature-list">
            <div className="feature"><span className="fi"><CalendarCheck size={19} /></span><div><b>Rangli davomat</b><span>Keldi · Sababli · Sababsiz — bir bosishda</span></div></div>
            <div className="feature"><span className="fi"><Coins size={19} /></span><div><b>Coin va reyting tizimi</b><span>O'quvchilarni rag'batlantiring</span></div></div>
            <div className="feature"><span className="fi"><Send size={19} /></span><div><b>Telegram bot</b><span>Ota-onalarga darhol xabar boradi</span></div></div>
          </div>
        </div>
        <span style={{ opacity: .6, fontSize: 13 }}>© {new Date().getFullYear()} EduPanel</span>
      </section>

      <section className="login-form-wrap">
        <div style={{ position: 'absolute', top: 20, right: 20 }}><ThemeToggle /></div>
        <form className="login-form" onSubmit={submit}>
          <div>
            <h1>Xush kelibsiz 👋</h1>
            <p className="muted" style={{ marginTop: 6 }}>Admin, o'qituvchi va o'quvchilar shu yerdan kiradi</p>
          </div>
          <div className="field">
            <label htmlFor="u">Login</label>
            <div className="input-icon">
              <User size={17} />
              <input id="u" className="input" style={{ height: 48 }} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Loginingiz" autoComplete="username" autoFocus required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="p">Parol</label>
            <div className="input-icon">
              <Lock size={17} />
              <input id="p" className="input" style={{ height: 48, paddingRight: 44 }} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
              <button type="button" className="icon-btn plain sm" style={{ position: 'absolute', right: 8, top: 9 }} onClick={() => setShow(!show)} aria-label="Parolni ko'rsatish">
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          {error && <div className="error-text">{error}</div>}
          <button className="btn btn-primary btn-lg" disabled={loading}>
            {loading ? <span className="spinner" /> : 'Kirish'}
          </button>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>Login va parolni o'quv markaz administratori beradi</p>
          {SHOW_DEMO && (
            <div className="demo-box">
              <b style={{ color: 'var(--text)' }}>Demo hisoblar</b>
              <button type="button" onClick={() => fill('admin', 'admin123')}>Admin → admin / admin123</button>
              <button type="button" onClick={() => fill('teacher', 'teacher123')}>O'qituvchi → teacher / teacher123</button>
              <button type="button" onClick={() => fill('aziza.t', '123456')}>O'quvchi → aziza.t / 123456</button>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
