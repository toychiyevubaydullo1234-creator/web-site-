import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { AtSign, ChevronRight, IdCard, KeyRound, LogOut, Pencil, Phone, ShieldAlert, Trash2 } from 'lucide-react';
import { api, setToken } from '../api';
import { useAuth, useToast } from '../context';
import { ROLES, contextOf, isTouch, loginProblem, makePassword, passwordProblem, suggestLogin } from '../accounts';
import { Avatar, Field, Sheet, SheetHead, useFetch } from './ui';
import { AccessPanel, ChangeCredentials, Issued, LoginField, PasswordField } from './Credentials';

/* ───────────── Yangi hisob ───────────── */

const SWITCH = ['student', 'teacher', 'admin'];

function RoleSwitch({ role, onChange }) {
  return (
    <fieldset className="roles full" style={{ '--i': SWITCH.indexOf(role) }}>
      <legend className="sr-only">Hisob turi</legend>
      {SWITCH.map((r) => {
        const { icon: Icon, short } = ROLES[r];
        return (
          <label key={r} className={r === role ? 'on' : ''}>
            <input type="radio" name="role" className="sr-only" checked={r === role} onChange={() => onChange(r)} />
            <Icon size={21} />{short}
          </label>
        );
      })}
    </fieldset>
  );
}

function CreateForm({ start, taken, onDirty, onClose, onCreated }) {
  const groups = useFetch(() => api.get('/groups'), []);
  const [f, setF] = useState(() => ({
    role: start.role, name: '', groupId: start.groupId || '', subject: '', phone: '',
    login: null, // null: ismdan avtomatik yasaladi
    password: makePassword(start.role), ownPassword: false,
  }));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const { role } = f;
  const login = f.login ?? suggestLogin(f.name, taken);
  const groupId = f.groupId || (groups.data?.length === 1 ? groups.data[0].id : '');
  const named = !!f.name.trim();
  const problems = {
    name: !named && 'Ism familiyani yozing',
    groupId: role === 'student' && !groupId && 'Guruhni tanlang',
    login: (named || f.login) && loginProblem(login, taken),
    password: passwordProblem(f.password, role),
  };

  useEffect(() => { onDirty(named); return () => onDirty(false); }, [named, onDirty]);

  const submit = async (e) => {
    e.preventDefault();
    const { elements } = e.currentTarget;
    setTried(true);
    setError('');
    const first = Object.keys(problems).find((k) => problems[k]);
    if (first) return elements[first]?.focus();
    setBusy(true);
    try {
      onCreated(await api.post('/accounts', {
        role, name: f.name, phone: f.phone, login, password: f.password,
        ...(role === 'student' && { groupId }),
        ...(role === 'teacher' && { subject: f.subject }),
      }));
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title="Yangi hisob" onClose={onClose} />
      <div className="modal-body fields two">
        <RoleSwitch role={role} onChange={(r) => set({ role: r, ...(!f.ownPassword && { password: makePassword(r) }) })} />
        <Field label="Ism familiya" className="full" error={tried && problems.name}>
          <input name="name" className="input" value={f.name} onChange={(e) => set({ name: e.target.value })}
            placeholder="Ali Valiyev" maxLength={120} autoCapitalize="words" autoComplete="off" autoFocus={!isTouch} />
        </Field>
        {role === 'student' && (groups.data?.length === 0 ? (
          <p className="sheet-note warn full"><ShieldAlert size={18} /><span>O'quvchi guruhga qo'shiladi, hali guruh yo'q. <Link to="/groups" className="link">Avval guruh oching</Link></span></p>
        ) : (
          <Field label="Guruh" error={(tried && problems.groupId) || groups.error}>
            <select name="groupId" className="select" required value={groups.data ? groupId : ''} onChange={(e) => set({ groupId: e.target.value })}>
              <option value="" disabled>{groups.loading ? 'Yuklanmoqda...' : 'Tanlang'}</option>
              {(groups.data || []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
        ))}
        {role === 'teacher' && (
          <Field label="Fan">
            <input name="subject" className="input" value={f.subject} onChange={(e) => set({ subject: e.target.value })} placeholder="Ingliz tili" maxLength={60} autoComplete="off" />
          </Field>
        )}
        <Field label="Telefon (ixtiyoriy)" className={role === 'admin' ? 'full' : ''}>
          <input name="phone" className="input" type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+998 90 123 45 67" maxLength={30} autoComplete="off" />
        </Field>

        <h3 className="fields-title full">Kirish ma'lumotlari</h3>
        <LoginField value={login} onChange={(v) => set({ login: v })} onBlur={() => !login && set({ login: null })} taken={taken} tried={tried && named} />
        <PasswordField value={f.password} onChange={(password, ready) => set({ password, ownPassword: !ready })} role={role} login={login} tried={tried}
          hint="O'zingiz ham yozishingiz mumkin" />
        {role === 'admin' && (
          <p className="sheet-note warn full"><ShieldAlert size={18} /><span>Administrator hamma bo'limni ko'radi va hisoblarni boshqaradi. Faqat ishonchli odamga bering.</span></p>
        )}
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <span className="spinner" /> : 'Hisob yaratish'}</button>
      </div>
    </form>
  );
}

/* ───────────── Mavjud hisob ───────────── */

function AccountView({ account: a, go, onClose }) {
  const nav = useNavigate();
  const { askLogout } = useOutletContext();
  const context = a.role !== 'admin' && contextOf(a);
  const items = [
    { icon: KeyRound, label: a.self ? 'Parolni almashtirish' : a.hasPassword ? 'Yangi parol berish' : 'Parol berish', onClick: () => go('password') },
    { icon: AtSign, label: 'Loginni almashtirish', onClick: () => go('login') },
    a.role === 'student'
      ? { icon: IdCard, label: "O'quvchi kartasini ochish", onClick: () => nav('/students', { state: { open: a.id } }) }
      : { icon: Pencil, label: "Ma'lumotlarni tahrirlash", onClick: () => go('edit') },
    a.phone && { icon: Phone, label: a.phone, href: `tel:${a.phone.replace(/[^\d+]/g, '')}` },
    a.self
      ? { icon: LogOut, label: 'Hisobdan chiqish', danger: true, onClick: askLogout }
      : { icon: Trash2, label: "Hisobni o'chirish", danger: true, onClick: () => go('delete') },
  ].filter(Boolean);
  return (
    <>
      <SheetHead
        lead={<Avatar name={a.name} size="lg" />} title={a.name} onClose={onClose}
        subtitle={<>{ROLES[a.role].label}{context && ` · ${context}`}{a.self && ' · Siz'}</>}
      />
      <div className="modal-body">
        <AccessPanel login={a.login} hasPassword={a.hasPassword} />
        {a.hasPassword && !a.self && <p className="sheet-note">Parol shifrlangan, uni hech kim ko'ra olmaydi. Unutilsa, yangisini bering.</p>}
        <div className="menu">
          {items.map(({ icon: Icon, label, danger, ...act }) => {
            const Tag = act.href ? 'a' : 'button';
            return (
              <Tag key={label} {...(!act.href && { type: 'button' })} {...act} className={danger ? 'danger' : ''}>
                <Icon size={20} /><span>{label}</span>{!danger && <ChevronRight size={18} />}
              </Tag>
            );
          })}
        </div>
      </div>
    </>
  );
}

function EditForm({ account, onBack, onClose, onSaved }) {
  const [f, setF] = useState({ name: account.name, subject: account.subject || '', phone: account.phone });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return e.currentTarget.elements.name.focus();
    setBusy(true);
    setError('');
    try { onSaved(await api.put(`/accounts/${account.id}`, f)); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title="Ma'lumotlarni tahrirlash" subtitle={ROLES[account.role].label} onBack={onBack} onClose={onClose} />
      <div className="modal-body fields">
        <Field label="Ism familiya" error={!f.name.trim() && 'Ism familiyani yozing'}>
          <input name="name" className="input" value={f.name} onChange={set('name')} maxLength={120} autoCapitalize="words" autoComplete="off" autoFocus={!isTouch} />
        </Field>
        {account.role === 'teacher' && (
          <Field label="Fan"><input className="input" value={f.subject} onChange={set('subject')} placeholder="Ingliz tili" maxLength={60} autoComplete="off" /></Field>
        )}
        <Field label="Telefon"><input className="input" type="tel" value={f.phone} onChange={set('phone')} placeholder="+998 90 123 45 67" maxLength={30} autoComplete="off" /></Field>
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onBack}>Bekor qilish</button>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <span className="spinner" /> : 'Saqlash'}</button>
      </div>
    </form>
  );
}

function DeleteStep({ account: a, onBack, onClose, onDeleted }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/accounts/${a.id}`); onDeleted(a); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  return (
    <>
      <SheetHead title="Hisobni o'chirasizmi?" onBack={onBack} onClose={onClose} />
      <div className="modal-body">
        <p>
          <b>{a.name}</b>{' '}
          {a.role === 'student'
            ? "ro'yxatdan o'chadi, kabinetga kira olmaydi va ota-onasiga xabar bormaydi."
            : "endi tizimga kira olmaydi."}
          {a.groupCount > 0 && ` ${a.groupCount} ta guruhi o'chmaydi, lekin o'qituvchisiz qoladi. Keyin boshqa o'qituvchi biriktirasiz.`}
        </p>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-secondary btn-lg" onClick={onBack}>Bekor qilish</button>
        <button type="button" className="btn btn-danger btn-lg" onClick={remove} disabled={busy}>{busy ? <span className="spinner" /> : "O'chirish"}</button>
      </div>
    </>
  );
}

/* ───────────── Oyna ───────────── */

/** Hisob qo'shish va boshqarish oynasi. Holati manzilda (useSheet), ro'yxatni sahifa beradi (useAccounts) */
export default function AccountSheet({ sheet, accounts, onSaved, onDeleted }) {
  const { refresh } = useAuth();
  const toast = useToast();
  const [issued, setIssued] = useState(null); // hozirgina berilgan login va parol, shu qadamdan chiqilsa yo'qoladi
  const [again, setAgain] = useState(null); // ketma-ket qo'shishda hisob turi va guruh saqlanadi
  const [dirty, setDirty] = useState(false);
  const taken = useMemo(() => accounts && new Set(accounts.map((a) => a.login)), [accounts]);

  const account = sheet.id && accounts?.find((a) => a.id === sheet.id);
  const open = !!sheet.create || !!account;
  const done = issued?.key === sheet.key ? issued : null;

  const save = (res) => {
    if (res.token) setToken(res.token);
    if (res.account.self) refresh();
    onSaved(res.account);
  };
  const issue = (res) => { save(res); setIssued({ ...res, key: sheet.key }); };
  const nav = { onBack: sheet.back, onClose: sheet.close };

  let content = null;
  if (done) {
    content = (
      <Issued title={done.title} account={done.account} credentials={done.credentials} onClose={sheet.close}
        onMore={sheet.create && (() => { setAgain({ key: sheet.key, role: done.account.role, groupId: done.account.groupId }); setIssued(null); })} />
    );
  } else if (sheet.create) {
    content = (
      <CreateForm start={again?.key === sheet.key ? again : { role: sheet.create }} taken={taken} onDirty={setDirty} onClose={sheet.close}
        onCreated={(res) => issue({ ...res, title: 'Hisob tayyor' })} />
    );
  } else if (account) {
    if (sheet.step === 'login' || sheet.step === 'password') {
      content = <ChangeCredentials key={sheet.step} what={sheet.step} account={account} taken={taken} onSaved={issue} {...nav} />;
    } else if (sheet.step === 'edit' && account.role !== 'student') {
      content = <EditForm account={account} onSaved={(res) => { save(res); toast.success("Ma'lumotlar saqlandi"); sheet.back(); }} {...nav} />;
    } else if (sheet.step === 'delete' && !account.self) {
      content = <DeleteStep account={account} onDeleted={(a) => { sheet.close(); onDeleted(a.id); toast.success("Hisob o'chirildi"); }} {...nav} />;
    } else {
      content = <AccountView account={account} go={(step) => sheet.open({ id: account.id, do: step })} onClose={sheet.close} />;
    }
  }

  return (
    <Sheet open={open} onClose={sheet.close} label={done?.title || (sheet.create ? 'Yangi hisob' : account?.name)} dismissible={!done && !dirty}>
      {content}
    </Sheet>
  );
}
