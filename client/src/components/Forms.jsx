import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { Field, GROUP_COLORS, Modal } from './ui';
import { CredentialsModal } from './Credentials';
import { digits, shownDigits } from './Payment';

/** Guruh tanlash ro'yxati: maktab sinflari va markaz guruhlari alohida */
export function GroupOptions({ groups }) {
  const option = (g) => <option key={g.id} value={g.id}>{g.name}</option>;
  const order = (a, b) => a.name.localeCompare(b.name, 'uz', { numeric: true });
  const classes = groups.filter((g) => g.kind === 'class').sort(order);
  const rest = groups.filter((g) => g.kind !== 'class').sort(order);
  if (!classes.length || !rest.length) return [...classes, ...rest].map(option);
  return <><optgroup label={t('Sinflar')}>{classes.map(option)}</optgroup><optgroup label={t('Guruhlar')}>{rest.map(option)}</optgroup></>;
}

export function GroupForm({ open, onClose, group, onSaved }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({});
  const [teachers, setTeachers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setF({
      name: group?.name || '', subject: group?.subject || '', schedule: group?.schedule || '',
      room: group?.room || '', color: group?.color || 'indigo', teacherId: group?.teacherId || '', fee: group?.fee ?? '',
    });
    if (isAdmin) api.get('/teachers').then(setTeachers).catch(() => {});
  }, [open, group, isAdmin]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...f };
      if (!isAdmin) { delete payload.teacherId; delete payload.fee; }
      if (payload.fee === '') payload.fee = null;
      const saved = group ? await api.put(`/groups/${group.id}`, payload) : await api.post('/groups', payload);
      toast.success(group ? t('Guruh yangilandi') : t("Yangi guruh qo'shildi"));
      onSaved?.(saved);
      onClose();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose}
      title={group ? t('Guruhni tahrirlash') : t('Yangi guruh')}
      subtitle={group ? group.name : t("Guruh ma'lumotlarini kiriting")}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary" form="group-form" disabled={saving}>{saving ? <span className="spinner" /> : t('Saqlash')}</button>
      </>}
    >
      <form id="group-form" className="form-grid" onSubmit={submit}>
        <Field label={t('Guruh nomi *')} className="full">
          <input className="input" value={f.name || ''} onChange={set('name')} placeholder={t('Masalan: IELTS Intensive')} required autoFocus />
        </Field>
        <Field label={t("Fan / yo'nalish")}>
          <input className="input" value={f.subject || ''} onChange={set('subject')} placeholder={t('Ingliz tili')} />
        </Field>
        <Field label={t('Xona')}>
          <input className="input" value={f.room || ''} onChange={set('room')} placeholder={t('201-xona')} />
        </Field>
        <Field label={t('Dars jadvali')} className="full">
          <input className="input" value={f.schedule || ''} onChange={set('schedule')} placeholder={t('Du / Cho / Ju · 14:00')} />
        </Field>
        {isAdmin && (
          <Field label={t("Oylik to'lov, so'm")}>
            <input className="input num" inputMode="numeric" value={shownDigits(f.fee)} onChange={(e) => setF((x) => ({ ...x, fee: digits(e.target.value) }))} placeholder="0" autoComplete="off" />
          </Field>
        )}
        {isAdmin && (
          <Field label={t("O'qituvchi")}>
            <select className="select" value={f.teacherId || ''} onChange={set('teacherId')}>
              <option value="">{t('— Biriktirilmagan —')}</option>
              {teachers.map((x) => <option key={x.id} value={x.id}>{x.name}{x.subject ? ` · ${x.subject}` : ''}</option>)}
            </select>
          </Field>
        )}
        <Field label={t('Rang')} className="full">
          <div className="color-pick">
            {Object.entries(GROUP_COLORS).map(([k, c]) => (
              <button type="button" key={k} className={f.color === k ? 'on' : ''} style={{ background: c }} onClick={() => setF((x) => ({ ...x, color: k }))} aria-label={k} />
            ))}
          </div>
        </Field>
        {error && <div className="error-text full">{error}</div>}
      </form>
    </Modal>
  );
}

export function StudentForm({ open, onClose, student, defaultGroupId, onSaved }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({});
  const [groups, setGroups] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [creds, setCreds] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setF({
      name: student?.name || '', groupId: student?.groupId || defaultGroupId || '',
      phone: student?.phone || '', parentName: student?.parentName || '', parentPhone: student?.parentPhone || '',
      birthDate: student?.birthDate || '', note: student?.note || '',
    });
    api.get('/groups').then((all) => {
      const g = all.filter((x) => x.canManage);
      setGroups(g);
      setF((x) => (x.groupId || !g.length ? x : { ...x, groupId: g[0].id }));
    }).catch(() => {});
  }, [open, student, defaultGroupId]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const saved = student ? await api.put(`/students/${student.id}`, f) : await api.post('/students', f);
      toast.success(student ? t("Ma'lumotlar yangilandi") : isAdmin ? t("Yangi o'quvchi qo'shildi") : t("O'quvchi qo'shildi. Login va parolni administrator beradi"));
      if (saved.credentials) setCreds({ account: { ...saved, role: 'student' }, credentials: saved.credentials });
      onSaved?.(saved);
      onClose();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  return (
    <>
    <CredentialsModal data={creds} onClose={() => setCreds(null)} />
    <Modal
      open={open} onClose={onClose} wide
      title={student ? t("O'quvchini tahrirlash") : t("Yangi o'quvchi")}
      subtitle={student ? student.name : isAdmin ? t('Saqlangach login va parol tayyor chiqadi') : t('Login va parolni keyin administrator beradi')}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary" form="student-form" disabled={saving}>{saving ? <span className="spinner" /> : t('Saqlash')}</button>
      </>}
    >
      <form id="student-form" className="form-grid" onSubmit={submit}>
        <Field label={t('Ism familiya *')}>
          <input className="input" value={f.name || ''} onChange={set('name')} placeholder="Ali Valiyev" required autoFocus />
        </Field>
        <Field label={groups.some((g) => g.kind === 'class') ? t('Guruh yoki sinf *') : t('Guruh *')}>
          <select className="select" value={f.groupId || ''} onChange={set('groupId')} required>
            <option value="" disabled>{t('Guruhni tanlang')}</option>
            <GroupOptions groups={groups} />
          </select>
        </Field>
        <Field label={t('Telefon raqami')}>
          <input className="input" value={f.phone || ''} onChange={set('phone')} placeholder="+998 90 123 45 67" />
        </Field>
        <Field label={t("Tug'ilgan sana")}>
          <input className="input" type="date" value={f.birthDate || ''} onChange={set('birthDate')} />
        </Field>
        <div className="full divider" />
        <Field label={t('Ota-ona ismi')}>
          <input className="input" value={f.parentName || ''} onChange={set('parentName')} placeholder="Vali Valiyev" />
        </Field>
        <Field label={t('Ota-ona telefoni')}>
          <input className="input" value={f.parentPhone || ''} onChange={set('parentPhone')} placeholder="+998 90 765 43 21" />
        </Field>
        <Field label={t('Izoh')} className="full">
          <textarea className="textarea" value={f.note || ''} onChange={set('note')} placeholder={t("Qo'shimcha ma'lumot...")} />
        </Field>
        {error && <div className="error-text full">{error}</div>}
      </form>
    </Modal>
    </>
  );
}
