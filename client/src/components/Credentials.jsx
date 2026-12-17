import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ChevronRight, CircleAlert, Copy, Eye, EyeOff, KeyRound, Pencil, Plus, RefreshCw, Send, Share2, UsersRound } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context';
import {
  ROLES, cleanLogin, contextOf, copyText, credentialsText, isEasyPassword, isTouch, loginProblem, makePassword, passwordProblem,
} from '../accounts';
import Logo, { BRAND } from './Logo';
import { Field, Sheet, SheetHead } from './ui';

/* ───────────── Nusxalash ───────────── */

function useCopy(text) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    await copyText(text);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  };
  return [copied, copy];
}

function CopyButton({ text, label }) {
  const [copied, copy] = useCopy(text);
  return (
    <button type="button" className={`icon-btn plain copy-btn ${copied ? 'done' : ''}`} onClick={copy} aria-label={copied ? 'Nusxalandi' : label} title={label}>
      {copied ? <Check size={19} /> : <Copy size={19} />}
    </button>
  );
}

/* ───────────── Kirish kartasi ───────────── */

/** Egasiga beriladigan karta: kim, login va parol */
function Ticket({ account, credentials: { login, password } }) {
  const role = ROLES[account.role];
  const context = contextOf(account);
  return (
    <div className="ticket">
      <div className="ticket-top">
        <div className="ticket-brand"><Logo size={26} />{BRAND}<role.icon size={22} /></div>
        <b>{account.name}</b>
        <span>{role.label}{context && ` · ${context}`}</span>
      </div>
      <div className="ticket-body">
        <div className="ticket-line">
          <div><span>Login</span><code>{login}</code></div>
          <CopyButton text={login} label="Loginni nusxalash" />
        </div>
        {password && (
          <div className="ticket-line">
            <div><span>Parol</span><code>{password}</code></div>
            <CopyButton text={password} label="Parolni nusxalash" />
          </div>
        )}
      </div>
    </div>
  );
}

/** Login yoki parol berilgandan keyingi ko'rinish: nusxalash va ulashish. onParent: o'quvchining ota-onasiga ham hisob ochish */
export function Issued({ title, account, credentials, onClose, onMore, onParent }) {
  const { botUsername } = useAuth();
  const text = credentialsText({ ...account, ...credentials }, botUsername);
  const [copied, copy] = useCopy(text);
  const canShare = isTouch && !!navigator.share;
  const share = () => navigator.share({ text }).catch(() => {}); // ulashish oynasi yopilsa ham xato qaytadi
  return (
    <>
      <SheetHead title={title} subtitle={account.self ? "Esda saqlang yoki nusxalab qo'ying" : credentials.password ? 'Login va parolni egasiga yuboring' : 'Yangi loginni egasiga yuboring'} onClose={onClose} />
      <div className="modal-body">
        <Ticket account={account} credentials={credentials} />
        <p className="sheet-note">
          {credentials.password
            ? "Parol faqat hozir ko'rinadi. Keyin uni ko'rib bo'lmaydi, faqat yangisini berish mumkin."
            : "Parol o'zgarmadi. Endi shu yangi login bilan kiriladi."}
          {account.role === 'parent' && botUsername && ` Telegramdagi @${botUsername} botiga ham shu login va parol bilan kiradi.`}
        </p>
        {onParent && (
          <div className="menu">
            <button type="button" onClick={onParent}><UsersRound size={20} /><span>Ota-onasiga ham hisob ochish</span><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
      <div className="modal-foot">
        {onMore && <button type="button" className="btn btn-ghost btn-lg more" onClick={onMore}><Plus size={18} />Yana hisob qo'shish</button>}
        <button type="button" className={`btn btn-lg ${canShare ? 'btn-secondary' : 'btn-primary'}`} onClick={copy}>
          {copied ? <Check size={18} /> : <Copy size={18} />}{copied ? 'Nusxalandi' : 'Nusxalash'}
        </button>
        {canShare && <button type="button" className="btn btn-primary btn-lg" onClick={share}><Share2 size={18} />Ulashish</button>}
      </div>
    </>
  );
}

/** O'quvchi qo'shilgandan keyin kirish ma'lumotlarini ko'rsatadi */
export function CredentialsModal({ data, onClose }) {
  const nav = useNavigate();
  return (
    <Sheet open={!!data} onClose={onClose} label="Hisob tayyor" dismissible={false}>
      {data && (
        <Issued title="Hisob tayyor" account={data.account} credentials={data.credentials} onClose={onClose}
          onParent={() => nav(`/parents?new=parent&child=${data.account.id}`, { state: { sheet: 1 } })} />
      )}
    </Sheet>
  );
}

/* ───────────── Maydonlar ───────────── */

/** Login maydoni: yozayotganda band yoki band emasligi ko'rinadi (taken — band loginlar) */
export function LoginField({ label = 'Login', value, onChange, onBlur, taken, tried }) {
  const problem = loginProblem(value, taken);
  const ready = taken && !problem;
  return (
    <Field
      label={label}
      error={(tried || value.length >= 3) && problem}
      hint={ready ? 'Login band emas' : 'Lotin harflari, raqam va nuqta'}
      action={ready ? <Check size={19} className="field-mark ok" /> : problem && value.length >= 3 && <CircleAlert size={19} className="field-mark no" />}
    >
      <input name="login" className="input mono" value={value} onChange={(e) => onChange(cleanLogin(e.target.value))} onBlur={onBlur}
        inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="ali.v" />
    </Field>
  );
}

export function PasswordField({ label = 'Parol', value, onChange, role, login, tried, hint }) {
  const [turns, setTurns] = useState(0);
  const problem = passwordProblem(value, role);
  const easy = !problem && isEasyPassword(value, login);
  const renew = () => { setTurns(turns + 1); onChange(makePassword(role), true); };
  return (
    <Field
      label={label}
      error={tried && problem}
      hint={problem || (easy ? <span className="warn">Bu parolni topish oson</span> : hint)}
      action={(
        <button type="button" className="icon-btn plain" onClick={renew} aria-label="Boshqa parol yaratish" title="Boshqa parol yaratish">
          <RefreshCw size={19} style={{ transform: `rotate(${turns * 180}deg)` }} className="turn" />
        </button>
      )}
    >
      <input name="password" className="input mono" value={value} onChange={(e) => onChange(e.target.value)}
        maxLength={60} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} />
    </Field>
  );
}

/* ───────────── Login yoki parolni almashtirish ───────────── */

export function ChangeCredentials({ what, account, taken, onBack, onClose, onSaved }) {
  const isLogin = what === 'login';
  const [login, setLogin] = useState(account.login);
  const [password, setPassword] = useState(() => (account.self ? '' : makePassword(account.role)));
  const [current, setCurrent] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const others = taken && new Set([...taken].filter((l) => l !== account.login));
  const problem = isLogin ? loginProblem(login, others) : passwordProblem(password, account.role);

  const submit = async (e) => {
    e.preventDefault();
    const { elements } = e.currentTarget;
    setTried(true);
    setError('');
    if (problem) return elements[what].focus();
    if (account.self && !current) return elements.current.focus();
    setBusy(true);
    try {
      const res = await api.put(`/accounts/${account.id}/credentials`, {
        ...(isLogin ? { login } : { password }),
        ...(account.self && { currentPassword: current }),
      });
      onSaved({ ...res, title: isLogin ? 'Login almashtirildi' : 'Yangi parol tayyor' });
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate>
      <SheetHead
        title={isLogin ? 'Loginni almashtirish' : account.self ? 'Parolni almashtirish' : account.hasPassword ? 'Yangi parol berish' : 'Parol berish'}
        subtitle={account.name} onBack={onBack} onClose={onClose}
      />
      <div className="modal-body fields">
        {account.self && (
          <Field
            label="Hozirgi parolingiz" error={tried && !current && 'Hozirgi parolni yozing'}
            hint="Bu o'z hisobingiz, shuning uchun so'raladi"
            action={(
              <button type="button" className="icon-btn plain" onClick={() => setShowCurrent(!showCurrent)} aria-label={showCurrent ? 'Parolni yashirish' : "Parolni ko'rsatish"}>
                {showCurrent ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            )}
          >
            <input name="current" className="input" type={showCurrent ? 'text' : 'password'} value={current} onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password" autoFocus={!isTouch} />
          </Field>
        )}
        {isLogin
          ? <LoginField label="Yangi login" value={login} onChange={setLogin} taken={login === account.login ? undefined : others} tried={tried} />
          : <PasswordField label="Yangi parol" value={password} onChange={setPassword} role={account.role} login={account.login} tried={tried}
              hint="Tayyor parol. O'zingiz ham yozishingiz mumkin" />}
        <p className="sheet-note">
          {isLogin
            ? "Eski login bilan endi kirib bo'lmaydi. Parol o'zgarmaydi."
            : account.self
              ? "Boshqa qurilmalarda ochiq turgan bo'lsa, u yerdan chiqib ketadi."
              : "Eski parol ishlamay qoladi. Hisob ochiq turgan qurilmalardan chiqib ketadi."}
        </p>
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onBack || onClose}>Bekor qilish</button>
        <button className="btn btn-primary btn-lg" disabled={busy || (isLogin && login === account.login)}>
          {busy ? <span className="spinner" /> : isLogin ? 'Almashtirish' : 'Parolni saqlash'}
        </button>
      </div>
    </form>
  );
}

/* ───────────── Ko'rinish ───────────── */

/** Hisobning login va parol holati (parol shifrlangan, uni hech kim ko'ra olmaydi) */
export function AccessPanel({ login, hasPassword }) {
  return (
    <div className="access">
      <div className="ticket-line">
        <div><span>Login</span><code>{login}</code></div>
        <CopyButton text={login} label="Loginni nusxalash" />
      </div>
      <div className="ticket-line">
        <div><span>Parol</span>{hasPassword ? <code className="dots" aria-label="Yashirin">••••••</code> : <em>Hali berilmagan</em>}</div>
      </div>
    </div>
  );
}

/** O'quvchi kartasidagi kirish bo'limi: admin o'zgartiradi, o'qituvchi faqat loginni ko'radi */
export function CredentialsCard({ student, onUpdated }) {
  const { isAdmin } = useAuth();
  const [what, setWhat] = useState(null);
  const [issued, setIssued] = useState(null);
  const account = { ...student, role: 'student' };
  const open = (w) => { setIssued(null); setWhat(w); };
  const saved = (res) => { setIssued(res); onUpdated?.(res.account); };

  return (
    <section>
      <div className="row between" style={{ marginBottom: 10 }}>
        <div className="section-title" style={{ margin: 0 }}>Kirish ma'lumotlari</div>
        <span className={`badge ${student.parents.length ? 'tg' : ''}`}><Send size={12} />{student.parents.length ? `${student.parents.length} ota-ona botda` : 'Botga kirilmagan'}</span>
      </div>
      <AccessPanel login={student.login} hasPassword={student.hasPassword} />
      {isAdmin && (
        <div className="row" style={{ marginTop: 10 }}>
          <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => open('password')}><KeyRound size={16} />{student.hasPassword ? 'Yangi parol' : 'Parol berish'}</button>
          <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => open('login')}><Pencil size={16} />Yangi login</button>
        </div>
      )}
      {!isAdmin && <p className="sheet-note" style={{ marginTop: 10 }}>Login va parolni administrator beradi va almashtiradi.</p>}

      {isAdmin && (
        <div className="menu boxed">
          {student.parentAccounts.map((p) => (
            <Link key={p.id} to={`/parents?id=${p.id}`} state={{ sheet: 1 }}><UsersRound size={20} /><span>{p.name}<small>Ota-ona · {p.login}</small></span><ChevronRight size={18} /></Link>
          ))}
          {!student.parentAccounts.length && (
            <Link to={`/parents?new=parent&child=${student.id}`} state={{ sheet: 1 }}><UsersRound size={20} /><span>Ota-onasiga hisob ochish<small>Farzandini o'z logini bilan ko'radi</small></span><ChevronRight size={18} /></Link>
          )}
        </div>
      )}

      <Sheet open={!!what} onClose={() => setWhat(null)} label="Kirish ma'lumotlari" dismissible={!issued}>
        {issued
          ? <Issued {...issued} onClose={() => setWhat(null)} />
          : what && <ChangeCredentials key={what} what={what} account={account} onClose={() => setWhat(null)} onSaved={saved} />}
      </Sheet>
    </section>
  );
}
