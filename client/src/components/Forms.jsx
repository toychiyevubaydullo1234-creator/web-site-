import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { Field, GROUP_COLORS, Modal } from './ui';
import { CredentialsModal } from './Credentials';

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
      room: group?.room || '', color: group?.color || 'indigo', teacherId: group?.teacherId || '',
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
      if (!isAdmin) delete payload.teacherId;
      const saved = group ? await api.put(`/groups/${group.id}`, payload) : await api.post('/groups', payload);
      toast.success(group ? 'Guruh yangilandi' : "Yangi guruh qo'shildi");
      onSaved?.(saved);
      onClose();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose}
      title={group ? 'Guruhni tahrirlash' : 'Yangi guruh'}
      subtitle={group ? group.name : "Guruh ma'lumotlarini kiriting"}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary" form="group-form" disabled={saving}>{saving ? <span className="spinner" /> : 'Saqlash'}</button>
      </>}
    >
      <form id="group-form" className="form-grid" onSubmit={submit}>
        <Field label="Guruh nomi *" className="full">
          <input className="input" value={f.name || ''} onChange={set('name')} placeholder="Masalan: IELTS Intensive" required autoFocus />
        </Field>
        <Field label="Fan / yo'nalish">
          <input className="input" value={f.subject || ''} onChange={set('subject')} placeholder="Ingliz tili" />
        </Field>
        <Field label="Xona">
          <input className="input" value={f.room || ''} onChange={set('room')} placeholder="201-xona" />
        </Field>
        <Field label="Dars jadvali" className="full">
          <input className="input" value={f.schedule || ''} onChange={set('schedule')} placeholder="Du / Cho / Ju · 14:00" />
        </Field>
        {isAdmin && (
          <Field label="O'qituvchi" className="full">
            <select className="select" value={f.teacherId || ''} onChange={set('teacherId')}>
              <option value="">— Biriktirilmagan —</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}{t.subject ? ` · ${t.subject}` : ''}</option>)}
            </select>
          </Field>
        )}
        <Field label="Rang" className="full">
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
    api.get('/groups').then((g) => {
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
      toast.success(student ? "Ma'lumotlar yangilandi" : isAdmin ? "Yangi o'quvchi qo'shildi" : "O'quvchi qo'shildi. Login va parolni administrator beradi");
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
      title={student ? "O'quvchini tahrirlash" : "Yangi o'quvchi"}
      subtitle={student ? student.name : isAdmin ? "Saqlangach login va parol tayyor chiqadi" : "Login va parolni keyin administrator beradi"}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary" form="student-form" disabled={saving}>{saving ? <span className="spinner" /> : 'Saqlash'}</button>
      </>}
    >
      <form id="student-form" className="form-grid" onSubmit={submit}>
        <Field label="Ism familiya *">
          <input className="input" value={f.name || ''} onChange={set('name')} placeholder="Ali Valiyev" required autoFocus />
        </Field>
        <Field label="Guruh *">
          <select className="select" value={f.groupId || ''} onChange={set('groupId')} required>
            <option value="" disabled>Guruhni tanlang</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Telefon raqami">
          <input className="input" value={f.phone || ''} onChange={set('phone')} placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Tug'ilgan sana">
          <input className="input" type="date" value={f.birthDate || ''} onChange={set('birthDate')} />
        </Field>
        <div className="full divider" />
        <Field label="Ota-ona ismi">
          <input className="input" value={f.parentName || ''} onChange={set('parentName')} placeholder="Vali Valiyev" />
        </Field>
        <Field label="Ota-ona telefoni">
          <input className="input" value={f.parentPhone || ''} onChange={set('parentPhone')} placeholder="+998 90 765 43 21" />
        </Field>
        <Field label="Izoh" className="full">
          <textarea className="textarea" value={f.note || ''} onChange={set('note')} placeholder="Qo'shimcha ma'lumot..." />
        </Field>
        {error && <div className="error-text full">{error}</div>}
      </form>
    </Modal>
    </>
  );
}
