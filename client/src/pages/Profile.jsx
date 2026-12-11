import { useState } from 'react';
import { Sun, Moon, Lock, User } from 'lucide-react';
import { api } from '../api';
import { useAuth, useTheme, useToast } from '../context';
import { Avatar, Field } from '../components/ui';

export default function Profile() {
  const { user, setUser, isAdmin } = useAuth();
  const { theme, toggle } = useTheme();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState('');

  const saveName = async (e) => {
    e.preventDefault();
    setBusy('name');
    try { const r = await api.put('/auth/me', { name }); setUser(r.user); toast.success('Profil yangilandi'); }
    catch (err) { toast.error(err.message); }
    finally { setBusy(''); }
  };
  const savePw = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast.error('Yangi parollar mos kelmadi');
    setBusy('pw');
    try {
      await api.put('/auth/me', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success("Parol o'zgartirildi");
    } catch (err) { toast.error(err.message); }
    finally { setBusy(''); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Sozlamalar</h1><p>Profil, xavfsizlik va ko'rinish</p></div></div>
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="stack-v" style={{ gap: 18 }}>
          <div className="card">
            <div className="card-body row" style={{ gap: 16 }}>
              <Avatar name={user.name} size="xl" />
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>{user.name}</h2>
                <p className="muted">@{user.username} · {isAdmin ? 'Administrator' : "O'qituvchi"}</p>
              </div>
            </div>
          </div>
          <form className="card" onSubmit={saveName}>
            <div className="card-head"><div><h3>Shaxsiy ma'lumotlar</h3></div><User size={18} className="subtle" /></div>
            <div className="card-body stack-v">
              <Field label="Ism familiya"><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
              <div><button className="btn btn-primary" disabled={busy === 'name' || name === user.name}>{busy === 'name' ? <span className="spinner" /> : 'Saqlash'}</button></div>
            </div>
          </form>
          <div className="card">
            <div className="card-head"><div><h3>Ko'rinish</h3><p>Interfeys mavzusi</p></div></div>
            <div className="card-body">
              <div className="tabs">
                <button className={`tab ${theme === 'light' ? 'active' : ''}`} onClick={() => theme !== 'light' && toggle()}><Sun size={16} />Yorug'</button>
                <button className={`tab ${theme === 'dark' ? 'active' : ''}`} onClick={() => theme !== 'dark' && toggle()}><Moon size={16} />Qorong'i</button>
              </div>
            </div>
          </div>
        </div>
        <form className="card" onSubmit={savePw}>
          <div className="card-head"><div><h3>Parolni o'zgartirish</h3><p>Kamida 6 belgi</p></div><Lock size={18} className="subtle" /></div>
          <div className="card-body stack-v">
            <Field label="Joriy parol"><input className="input" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required autoComplete="current-password" /></Field>
            <Field label="Yangi parol"><input className="input" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={6} autoComplete="new-password" /></Field>
            <Field label="Yangi parolni tasdiqlang"><input className="input" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required minLength={6} autoComplete="new-password" /></Field>
            <div><button className="btn btn-primary" disabled={busy === 'pw'}>{busy === 'pw' ? <span className="spinner" /> : "Parolni yangilash"}</button></div>
          </div>
        </form>
      </div>
    </>
  );
}
