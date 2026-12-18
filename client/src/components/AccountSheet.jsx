import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { AtSign, ChevronRight, GraduationCap, IdCard, KeyRound, LogOut, Pencil, Phone, ShieldAlert, Trash2, UsersRound } from 'lucide-react';
import { t } from '../i18n';
import { api, setToken } from '../api';
import { useAuth, useToast } from '../context';
import { ROLES, contextOf, isTouch, loginProblem, makePassword, passwordProblem, suggestLogin } from '../accounts';
import { Avatar, Field, Sheet, SheetHead, useFetch } from './ui';
import ChildPicker from './ChildPicker';
import { GroupOptions } from './Forms';
import { AccessPanel, ChangeCredentials, Issued, LoginField, PasswordField } from './Credentials';

/* ───────────── Yangi hisob ───────────── */

const SWITCH = ['student', 'parent', 'teacher', 'admin'];

function RoleSwitch({ role, onChange }) {
  return (
    <fieldset className="roles full" style={{ '--i': SWITCH.indexOf(role) }}>
      <legend className="sr-only">{t('Hisob turi')}</legend>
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

function CreateForm({ start, students, taken, onDirty, onClose, onCreated }) {
  const groups = useFetch(() => api.get('/groups'), []);
  const [f, setF] = useState(() => ({
    role: start.role, groupId: start.groupId || '', subject: '',
    childIds: start.child ? [start.child] : [],
    name: null, phone: null, // null: hali yozilmagan, ota-onaniki farzandining kartasidan olinadi
    login: null, // null: ismdan avtomatik yasaladi
    password: makePassword(start.role), ownPassword: false,
  }));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const { role } = f;
  const kids = role === 'parent' ? students.filter((s) => f.childIds.includes(s.id)) : [];
  const card = kids.find((s) => s.id === f.childIds[0]);
  const name = f.name ?? (card?.parentName || '');
  const phone = f.phone ?? (card?.parentPhone || '');
  const login = f.login ?? suggestLogin(name, taken);
  const groupId = f.groupId || (groups.data?.length === 1 ? groups.data[0].id : '');
  const named = !!name.trim();
  const problems = {
    childIds: role === 'parent' && !kids.length && t('Farzandini tanlang'),
    name: !named && t('Ism familiyani yozing'),
    groupId: role === 'student' && !groupId && t('Guruhni tanlang'),
    login: (named || f.login) && loginProblem(login, taken),
    password: passwordProblem(f.password, role),
  };

  const typed = !!f.name?.trim();
  useEffect(() => { onDirty(typed); return () => onDirty(false); }, [typed, onDirty]);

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
        role, name, phone, login, password: f.password,
        ...(role === 'student' && { groupId }),
        ...(role === 'parent' && { childIds: f.childIds }),
        ...(role === 'teacher' && { subject: f.subject }),
      }));
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t('Yangi hisob')} onClose={onClose} />
      <div className="modal-body fields two">
        <RoleSwitch role={role} onChange={(r) => set({ role: r, ...(!f.ownPassword && { password: makePassword(r) }) })} />
        {role === 'parent' && <ChildPicker students={students} value={f.childIds} onChange={(childIds) => set({ childIds })} error={tried && problems.childIds} />}
        <Field label={role === 'parent' ? t('Ota-onaning ism familiyasi') : t('Ism familiya')} className={role === 'parent' ? '' : 'full'} error={tried && problems.name}>
          <input name="name" className="input" value={name} onChange={(e) => set({ name: e.target.value })}
            placeholder={role === 'parent' ? 'Vali Valiyev' : 'Ali Valiyev'} maxLength={120} autoCapitalize="words" autoComplete="off" autoFocus={!isTouch && role !== 'parent'} />
        </Field>
        {role === 'student' && (groups.data?.length === 0 ? (
          <p className="sheet-note warn full"><ShieldAlert size={18} /><span>{t("O'quvchi guruhga qo'shiladi, hali guruh yo'q.")} <Link to="/groups" className="link">{t('Avval guruh oching')}</Link></span></p>
        ) : (
          <Field label={groups.data?.some((g) => g.kind === 'class') ? t('Guruh yoki sinf') : t('Guruh')} error={(tried && problems.groupId) || groups.error}>
            <select name="groupId" className="select" required value={groups.data ? groupId : ''} onChange={(e) => set({ groupId: e.target.value })}>
              <option value="" disabled>{groups.loading ? t('Yuklanmoqda...') : t('Tanlang')}</option>
              <GroupOptions groups={groups.data || []} />
            </select>
          </Field>
        ))}
        {role === 'teacher' && (
          <Field label={t('Fan')}>
            <input name="subject" className="input" value={f.subject} onChange={(e) => set({ subject: e.target.value })} placeholder={t('Ingliz tili')} maxLength={60} autoComplete="off" />
          </Field>
        )}
        <Field label={t('Telefon (ixtiyoriy)')} className={role === 'admin' ? 'full' : ''}>
          <input name="phone" className="input" type="tel" value={phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+998 90 123 45 67" maxLength={30} autoComplete="off" />
        </Field>

        <h3 className="fields-title full">{t("Kirish ma'lumotlari")}</h3>
        <LoginField value={login} onChange={(v) => set({ login: v })} onBlur={() => !login && set({ login: null })} taken={taken} tried={tried && named} />
        <PasswordField value={f.password} onChange={(password, ready) => set({ password, ownPassword: !ready })} role={role} login={login} tried={tried}
          hint={t("O'zingiz ham yozishingiz mumkin")} />
        {role === 'admin' && (
          <p className="sheet-note warn full"><ShieldAlert size={18} /><span>{t("Administrator hamma bo'limni ko'radi va hisoblarni boshqaradi. Faqat ishonchli odamga bering.")}</span></p>
        )}
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <span className="spinner" /> : t('Hisob yaratish')}</button>
      </div>
    </form>
  );
}

/* ───────────── Mavjud hisob ───────────── */

function AccountView({ account: a, parents, open, onClose }) {
  const nav = useNavigate();
  const { askLogout } = useOutletContext();
  const context = ['teacher', 'student'].includes(a.role) && contextOf(a);
  const go = (step) => open({ id: a.id, do: step });
  const items = [
    ...(a.children || []).map((c) => ({ icon: GraduationCap, label: c.name, note: c.groupName, onClick: () => open({ id: c.id }) })),
    ...parents.map((p) => ({ icon: UsersRound, label: p.name, note: t('Ota-onasi'), onClick: () => open({ id: p.id }) })),
    a.role === 'student' && !parents.length && { icon: UsersRound, label: t('Ota-onasiga hisob ochish'), onClick: () => open({ new: 'parent', child: a.id }) },
    { icon: KeyRound, label: a.self ? t('Parolni almashtirish') : a.hasPassword ? t('Yangi parol berish') : t('Parol berish'), onClick: () => go('password') },
    { icon: AtSign, label: t('Loginni almashtirish'), onClick: () => go('login') },
    a.role === 'student'
      ? { icon: IdCard, label: t("O'quvchi kartasini ochish"), onClick: () => nav('/students', { state: { open: a.id } }) }
      : { icon: Pencil, label: t("Ma'lumotlarni tahrirlash"), onClick: () => go('edit') },
    a.phone && { icon: Phone, label: a.phone, href: `tel:${a.phone.replace(/[^\d+]/g, '')}` },
    a.self
      ? { icon: LogOut, label: t('Hisobdan chiqish'), danger: true, onClick: askLogout }
      : { icon: Trash2, label: t("Hisobni o'chirish"), danger: true, onClick: () => go('delete') },
  ].filter(Boolean);
  return (
    <>
      <SheetHead
        lead={<Avatar name={a.name} size="lg" />} title={a.name} onClose={onClose}
        subtitle={<>{ROLES[a.role].label}{context && ` · ${context}`}{a.self && ' · ' + t('Siz')}</>}
      />
      <div className="modal-body">
        <AccessPanel login={a.login} hasPassword={a.hasPassword} />
        {a.children?.length === 0 && <p className="sheet-note warn"><ShieldAlert size={18} /><span>{t("Farzandi biriktirilmagan, paneli bo'sh turibdi. «Ma'lumotlarni tahrirlash» orqali biriktiring.")}</span></p>}
        {a.hasPassword && !a.self && <p className="sheet-note">{t("Parol shifrlangan, uni hech kim ko'ra olmaydi. Unutilsa, yangisini bering.")}</p>}
        <div className="menu">
          {items.map(({ icon: Icon, label, note, danger, ...act }, i) => {
            const Tag = act.href ? 'a' : 'button';
            return (
              <Tag key={i} {...(!act.href && { type: 'button' })} {...act} className={danger ? 'danger' : ''}>
                <Icon size={20} /><span>{label}{note && <small>{note}</small>}</span>{!danger && <ChevronRight size={18} />}
              </Tag>
            );
          })}
        </div>
      </div>
    </>
  );
}

function EditForm({ account, students, onBack, onClose, onSaved }) {
  const isParent = account.role === 'parent';
  const [f, setF] = useState({ name: account.name, subject: account.subject || '', phone: account.phone, ...(isParent && { childIds: account.childIds }) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (isParent && !f.childIds.length) return e.currentTarget.elements.childIds.focus();
    if (!f.name.trim()) return e.currentTarget.elements.name.focus();
    setBusy(true);
    setError('');
    try { onSaved(await api.put(`/accounts/${account.id}`, f)); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t("Ma'lumotlarni tahrirlash")} subtitle={ROLES[account.role].label} onBack={onBack} onClose={onClose} />
      <div className="modal-body fields">
        {isParent && <ChildPicker students={students} value={f.childIds} onChange={(childIds) => setF((x) => ({ ...x, childIds }))} error={!f.childIds.length && t('Farzandini tanlang')} />}
        <Field label={t('Ism familiya')} error={!f.name.trim() && t('Ism familiyani yozing')}>
          <input name="name" className="input" value={f.name} onChange={set('name')} maxLength={120} autoCapitalize="words" autoComplete="off" autoFocus={!isTouch} />
        </Field>
        {account.role === 'teacher' && (
          <Field label={t('Fan')}><input className="input" value={f.subject} onChange={set('subject')} placeholder={t('Ingliz tili')} maxLength={60} autoComplete="off" /></Field>
        )}
        <Field label={t('Telefon')}><input className="input" type="tel" value={f.phone} onChange={set('phone')} placeholder="+998 90 123 45 67" maxLength={30} autoComplete="off" /></Field>
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onBack}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <span className="spinner" /> : t('Saqlash')}</button>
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
      <SheetHead title={t("Hisobni o'chirasizmi?")} onBack={onBack} onClose={onClose} />
      <div className="modal-body">
        <p>
          <b>{a.name}</b>{' '}
          {a.role === 'student'
            ? t("ro'yxatdan o'chadi, kabinetga kira olmaydi va ota-onasiga xabar bormaydi.")
            : a.role === 'parent'
              ? t("panelga kira olmaydi, Telegram botdan ham uziladi. Farzandining ma'lumotlari o'chmaydi.")
              : t('endi tizimga kira olmaydi.')}
          {a.groupCount > 0 && ' ' + t("{0} ta guruhi o'chmaydi, lekin o'qituvchisiz qoladi. Keyin boshqa o'qituvchi biriktirasiz.", a.groupCount)}
        </p>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-secondary btn-lg" onClick={onBack}>{t('Bekor qilish')}</button>
        <button type="button" className="btn btn-danger btn-lg" onClick={remove} disabled={busy}>{busy ? <span className="spinner" /> : t("O'chirish")}</button>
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
  const students = useMemo(() => (accounts || []).filter((a) => a.role === 'student'), [accounts]);
  const parentsOf = (id) => (accounts || []).filter((a) => a.role === 'parent' && a.childIds.includes(id));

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
        onParent={sheet.create === 'student' && done.account.role === 'student' && (() => sheet.open({ new: 'parent', child: done.account.id }))}
        onMore={sheet.create && (() => { setAgain({ key: sheet.key, role: done.account.role, groupId: done.account.groupId }); setIssued(null); })} />
    );
  } else if (sheet.create) {
    content = (
      <CreateForm key={sheet.key} start={again?.key === sheet.key ? again : { role: sheet.create, child: sheet.child }} students={students} taken={taken} onDirty={setDirty} onClose={sheet.close}
        onCreated={(res) => issue({ ...res, title: t('Hisob tayyor') })} />
    );
  } else if (account) {
    if (sheet.step === 'login' || sheet.step === 'password') {
      content = <ChangeCredentials key={sheet.step} what={sheet.step} account={account} taken={taken} onSaved={issue} {...nav} />;
    } else if (sheet.step === 'edit' && account.role !== 'student') {
      content = <EditForm account={account} students={students} onSaved={(res) => { save(res); toast.success(t("Ma'lumotlar saqlandi")); sheet.back(); }} {...nav} />;
    } else if (sheet.step === 'delete' && !account.self) {
      content = <DeleteStep account={account} onDeleted={(a) => { sheet.close(); onDeleted(a.id); toast.success(t("Hisob o'chirildi")); }} {...nav} />;
    } else {
      content = <AccountView account={account} parents={parentsOf(account.id)} open={sheet.open} onClose={sheet.close} />;
    }
  }

  return (
    <Sheet open={open} onClose={sheet.close} label={done?.title || (sheet.create ? t('Yangi hisob') : account?.name)} dismissible={!done && !dirty}>
      {content}
    </Sheet>
  );
}
