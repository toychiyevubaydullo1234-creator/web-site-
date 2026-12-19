import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, CalendarCheck, Coins, UsersRound, Smartphone } from 'lucide-react';
import { t } from '../i18n';
import { useAuth } from '../context';
import { ThemeToggle } from '../components/Layout';
import { LangTabs } from '../components/LangSwitch';
import { BRAND } from '../components/Logo';
import { Sheet } from '../components/ui';
import { InstallApp, canInstall } from '../components/InstallApp';

// Internetdagi saytda demo login/parollar ko'rinmaydi (kerak bo'lsa VITE_SHOW_DEMO=true)
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true';
const DEMO = [
  [t('Admin'), 'admin', 'admin123'],
  [t("O'qituvchi"), 'teacher', 'teacher123'],
  [t('Ota-ona'), 'malika.t', '123456'],
  [t("O'quvchi"), 'aziza.t', '123456'],
];

const FEATURES = [
  [CalendarCheck, t('Davomat'), t("Keldi, sababli yoki sababsiz: shu kuniyoq ko'rinadi")],
  [Coins, t('Coin va reyting'), t("Faol o'quvchi coin yig'adi va sovg'aga almashtiradi")],
  [UsersRound, t('Ota-ona paneli'), t('Farzandining darsi va natijalarini telefondan kuzatadi')],
];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [install, setInstall] = useState(false); // telefonga o'rnatish yo'riqnomasi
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
          <h2>{t("O'qish natijalari doim ko'z oldingizda")}</h2>
          <p>{t("Davomat, coinlar, imtihonlar va reyting: o'quvchi, ota-ona va o'qituvchi uchun bitta joyda.")}</p>
          <div className="feature-list">
            {FEATURES.map(([Icon, title, text]) => (
              <div key={title} className="feature"><span className="fi"><Icon size={19} /></span><div><b>{title}</b><span>{text}</span></div></div>
            ))}
          </div>
        </div>
        <span className="login-copy">© {new Date().getFullYear()} {BRAND}</span>
      </section>

      <div className="login-tools"><LangTabs /><ThemeToggle /></div>

      <section className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <div>
            <h1>{t('Xush kelibsiz')}</h1>
            <p className="muted" style={{ marginTop: 6 }}>{t("O'quvchi, ota-ona va xodimlar shu yerdan kiradi")}</p>
          </div>
          <div className="field">
            <label htmlFor="u">{t('Login')}</label>
            <div className="input-icon">
              <User size={18} />
              <input id="u" className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t('Loginingiz')} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="p">{t('Parol')}</label>
            <div className="input-icon">
              <Lock size={18} />
              <input id="p" className="input" style={{ paddingRight: 50 }} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
              <button type="button" className="icon-btn plain" onClick={() => setShow(!show)} aria-label={show ? t('Parolni yashirish') : t("Parolni ko'rsatish")}>
                {show ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          {error && <div className="error-text" role="alert">{error}</div>}
          <button className="btn btn-primary btn-lg" disabled={loading}>
            {loading ? <span className="spinner" /> : t('Kirish')}
          </button>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>{t('Login va parolni administrator beradi')}</p>
          {canInstall() && <button type="button" className="install-link" onClick={() => setInstall(true)}><Smartphone size={17} />{t("Telefonga ilova qilib o'rnatish")}</button>}
          <a className="login-privacy" href="/privacy.html">{t('Maxfiylik siyosati')}</a>
          {SHOW_DEMO && (
            <div className="demo-box">
              <b style={{ color: 'var(--text)' }}>{t('Demo hisoblar')}</b>
              {DEMO.map(([who, u, p]) => <button key={u} type="button" onClick={() => fill(u, p)}>{who} → {u} / {p}</button>)}
            </div>
          )}
        </form>
      </section>
      <Sheet open={install} onClose={() => setInstall(false)} label={t("Telefonga o'rnatish")}>{install && <InstallApp onClose={() => setInstall(false)} />}</Sheet>
    </div>
  );
}
