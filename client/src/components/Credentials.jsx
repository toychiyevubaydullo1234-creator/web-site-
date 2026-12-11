import { useState } from 'react';
import { Copy, KeyRound, Send, ShieldCheck, RefreshCw, Pencil } from 'lucide-react';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { Field, Modal } from './ui';

export function credentialsText(name, creds, botUsername) {
  return [
    `🎓 ${name}`,
    `Login: ${creds.login}`,
    creds.password ? `Parol: ${creds.password}` : '',
    '',
    botUsername ? `📱 Ota-onalar uchun Telegram bot: https://t.me/${botUsername}` : '',
    `🌐 O'quvchi kabineti: ${window.location.origin}`,
  ].filter((l) => l !== null && l !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Yangi yaratilgan login/parolni bir marta ko'rsatadi */
export function CredentialsModal({ data, onClose }) {
  const { botUsername } = useAuth();
  const toast = useToast();
  if (!data) return null;
  const { name, credentials: c } = data;
  const copy = (t, m) => navigator.clipboard.writeText(t).then(() => toast.success(m));
  return (
    <Modal
      open onClose={onClose} title="Kirish ma'lumotlari tayyor"
      subtitle={`${name} va uning ota-onasi shu login va parol bilan kiradi`}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Yopish</button>
        <button className="btn btn-primary" onClick={() => copy(credentialsText(name, c, botUsername), "Ma'lumotlar nusxalandi")}><Copy size={16} />Hammasini nusxalash</button>
      </>}
    >
      <div className="stack-v" style={{ gap: 14 }}>
        <div className="cred-box">
          <div className="cred-line"><div><span>Login</span><br /><code>{c.login}</code></div>
            <button className="icon-btn sm" onClick={() => copy(c.login, 'Login nusxalandi')} aria-label="Loginni nusxalash"><Copy size={15} /></button></div>
          {c.password && <div className="cred-line"><div><span>Parol</span><br /><code>{c.password}</code></div>
            <button className="icon-btn sm" onClick={() => copy(c.password, 'Parol nusxalandi')} aria-label="Parolni nusxalash"><Copy size={15} /></button></div>}
        </div>
        <div className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
          <ShieldCheck size={18} style={{ color: 'var(--excused)', flexShrink: 0, marginTop: 2 }} />
          <p className="muted" style={{ fontSize: 13 }}>Parol xavfsizlik uchun faqat hozir ko'rsatiladi. Uni ota-onaga yuboring. Unutilsa, o'quvchi kartasidan yangi parol yaratish mumkin.</p>
        </div>
        {botUsername && (
          <a className="tg-card row" href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer" style={{ gap: 12 }}>
            <span className="stat-icon tone-tg" style={{ width: 38, height: 38 }}><Send size={17} /></span>
            <div><b>@{botUsername}</b><div className="muted" style={{ fontSize: 12.5 }}>Ota-ona botga kirib login va parolni yozadi</div></div>
          </a>
        )}
      </div>
    </Modal>
  );
}

/** O'quvchi kartasidagi kirish bo'limi */
export function CredentialsCard({ student, onUpdated }) {
  const { botUsername } = useAuth();
  const toast = useToast();
  const [shown, setShown] = useState(null);
  const [editLogin, setEditLogin] = useState(false);
  const [login, setLogin] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/students/${student.id}/credentials`, {});
      setShown({ name: student.name, credentials: res.credentials });
      onUpdated?.(res);
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  const saveLogin = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post(`/students/${student.id}/credentials`, { login, resetPassword: false });
      toast.success('Login yangilandi');
      setEditLogin(false);
      onUpdated?.(res);
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="tg-card">
      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="row">
          <span className="stat-icon tone-primary" style={{ width: 36, height: 36 }}><KeyRound size={17} /></span>
          <div>
            <b>Kirish ma'lumotlari</b>
            <div className="subtle" style={{ fontSize: 12.5 }}>O'quvchi kabineti va Telegram bot uchun</div>
          </div>
        </div>
        <span className={`badge ${student.parents.length ? 'tg' : ''}`}><Send size={12} />{student.parents.length ? `${student.parents.length} ota-ona botda` : 'Botga kirilmagan'}</span>
      </div>
      <div className="cred-box" style={{ marginTop: 12 }}>
        <div className="cred-line">
          <div><span>Login</span><br /><code>{student.login}</code></div>
          <div className="row" style={{ gap: 4 }}>
            <button className="icon-btn sm" onClick={() => navigator.clipboard.writeText(student.login).then(() => toast.success('Login nusxalandi'))} aria-label="Nusxalash"><Copy size={15} /></button>
            <button className="icon-btn sm" onClick={() => { setLogin(student.login); setEditLogin(true); }} aria-label="Loginni o'zgartirish"><Pencil size={15} /></button>
          </div>
        </div>
        <div className="cred-line">
          <div><span>Parol</span><br /><code style={{ letterSpacing: '.2em' }}>{student.hasPassword ? '••••••' : '—'}</code></div>
          <button className="btn btn-secondary btn-sm" onClick={reset} disabled={busy}><RefreshCw size={14} />{student.hasPassword ? 'Yangi parol' : 'Parol yaratish'}</button>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>
        {botUsername
          ? <>Ota-ona <a className="link" href={`https://t.me/${botUsername}`} target="_blank" rel="noreferrer">@{botUsername}</a> botiga kirib shu login va parolni yozadi — keyin barcha xabarlar real vaqtda keladi.</>
          : "Telegram bot ulangach, ota-ona shu login va parol bilan botga kiradi."}
      </p>

      <Modal open={editLogin} onClose={() => setEditLogin(false)} title="Loginni o'zgartirish" subtitle={student.name}
        footer={<><button className="btn btn-secondary" onClick={() => setEditLogin(false)}>Bekor qilish</button>
          <button className="btn btn-primary" form="login-form" disabled={busy}>Saqlash</button></>}>
        <form id="login-form" onSubmit={saveLogin}>
          <Field label="Yangi login" hint="Lotin harflari, raqam, _ va . (kamida 3 ta)">
            <input className="input" value={login} onChange={(e) => setLogin(e.target.value)} autoFocus required />
          </Field>
        </form>
      </Modal>
      <CredentialsModal data={shown} onClose={() => setShown(null)} />
    </div>
  );
}
