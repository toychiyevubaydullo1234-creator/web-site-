import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Sun, Moon, KeyRound, LogOut, User } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth, useTheme, useToast } from '../context';
import { LangTabs } from '../components/LangSwitch';
import { Avatar, Field } from '../components/ui';

export default function Profile() {
  const { user, setUser, isAdmin } = useAuth();
  const { theme, toggle } = useTheme();
  const { askLogout } = useOutletContext();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);

  const saveName = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { const r = await api.put('/auth/me', { name }); setUser(r.user); toast.success(t('Profil yangilandi')); }
    catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><div><h1>{t('Sozlamalar')}</h1><p>{t("Profil, kirish ma'lumotlari va ko'rinish")}</p></div></div>
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="stack-v" style={{ gap: 18 }}>
          <div className="card">
            <div className="card-body row" style={{ gap: 16 }}>
              <Avatar name={user.name} size="xl" />
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>{user.name}</h2>
                <p className="muted">@{user.username} · {isAdmin ? t('Administrator') : t("O'qituvchi")}</p>
              </div>
            </div>
          </div>
          <form className="card" onSubmit={saveName}>
            <div className="card-head"><div><h3>{t("Shaxsiy ma'lumotlar")}</h3></div><User size={18} className="subtle" /></div>
            <div className="card-body stack-v">
              <Field label={t('Ism familiya')}><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
              <div><button className="btn btn-primary" disabled={busy || name === user.name}>{busy ? <span className="spinner" /> : t('Saqlash')}</button></div>
            </div>
          </form>
        </div>
        <div className="stack-v" style={{ gap: 18 }}>
          <div className="card">
            <div className="card-head"><div><h3>{t('Login va parol')}</h3></div><KeyRound size={18} className="subtle" /></div>
            <div className="card-body stack-v">
              <p className="muted">
                {isAdmin
                  ? t("O'zingizning va boshqalarning login va parolini «Hisoblar» bo'limida almashtirasiz.")
                  : t("Loginingiz va parolingizni administrator beradi va almashtiradi. Parolni unutsangiz yoki almashtirmoqchi bo'lsangiz, unga ayting.")}
              </p>
              {isAdmin && <div><Link to={`/accounts?id=${user.id}`} state={{ sheet: 1 }} className="btn btn-secondary">{t('Login yoki parolni almashtirish')}</Link></div>}
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div><h3>{t("Ko'rinish")}</h3><p>{t('Interfeys mavzusi')}</p></div></div>
            <div className="card-body">
              <div className="tabs">
                <button type="button" className={`tab ${theme === 'light' ? 'active' : ''}`} onClick={() => theme !== 'light' && toggle()}><Sun size={16} />{t("Yorug'")}</button>
                <button type="button" className={`tab ${theme === 'dark' ? 'active' : ''}`} onClick={() => theme !== 'dark' && toggle()}><Moon size={16} />{t("Qorong'i")}</button>
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div><h3>{t('Til')}</h3><p>{t('Interfeys tili')}</p></div></div>
            <div className="card-body"><LangTabs /></div>
          </div>
          <button type="button" className="btn btn-secondary btn-lg logout" onClick={askLogout}><LogOut size={18} />{t('Hisobdan chiqish')}</button>
        </div>
      </div>
    </>
  );
}
