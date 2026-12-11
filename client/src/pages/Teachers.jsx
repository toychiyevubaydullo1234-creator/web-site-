import { useEffect, useState } from 'react';
import { Plus, UserSquare2, Pencil, Trash2, Phone, Eye, EyeOff } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context';
import { Avatar, Confirm, Empty, Field, Modal, Skeleton, fmtTime, useFetch } from '../components/ui';

function TeacherForm({ open, teacher, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({});
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setF({ name: teacher?.name || '', username: teacher?.username || '', phone: teacher?.phone || '', subject: teacher?.subject || '', password: '' });
  }, [open, teacher]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      const payload = { ...f };
      if (teacher && !payload.password) delete payload.password;
      teacher ? await api.put(`/teachers/${teacher.id}`, payload) : await api.post('/teachers', payload);
      toast.success(teacher ? "O'qituvchi yangilandi" : "Yangi o'qituvchi qo'shildi");
      onSaved(); onClose();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose}
      title={teacher ? "O'qituvchini tahrirlash" : "Yangi o'qituvchi"}
      subtitle="O'qituvchi shu login va parol bilan o'z paneliga kiradi"
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary" form="teacher-form" disabled={saving}>{saving ? <span className="spinner" /> : 'Saqlash'}</button>
      </>}>
      <form id="teacher-form" className="form-grid" onSubmit={submit}>
        <Field label="Ism familiya *" className="full"><input className="input" value={f.name || ''} onChange={set('name')} required autoFocus placeholder="Dilnoza Karimova" /></Field>
        <Field label="Fan"><input className="input" value={f.subject || ''} onChange={set('subject')} placeholder="Ingliz tili" /></Field>
        <Field label="Telefon"><input className="input" value={f.phone || ''} onChange={set('phone')} placeholder="+998 90 123 45 67" /></Field>
        <Field label="Login *" hint="Lotin harflari, raqam, _ va ."><input className="input" value={f.username || ''} onChange={set('username')} required placeholder="dilnoza" autoComplete="off" /></Field>
        <Field label={teacher ? 'Yangi parol' : 'Parol *'} hint={teacher ? "O'zgartirmaslik uchun bo'sh qoldiring" : 'Kamida 6 belgi'}>
          <div style={{ position: 'relative' }}>
            <input className="input" style={{ paddingRight: 42 }} type={show ? 'text' : 'password'} value={f.password || ''} onChange={set('password')} required={!teacher} minLength={teacher && !f.password ? undefined : 6} autoComplete="new-password" />
            <button type="button" className="icon-btn plain sm" style={{ position: 'absolute', right: 6, top: 6 }} onClick={() => setShow(!show)} aria-label="Ko'rsatish">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </div>
        </Field>
        {error && <div className="error-text full">{error}</div>}
      </form>
    </Modal>
  );
}

export default function Teachers() {
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => api.get('/teachers'), []);
  const [form, setForm] = useState({ open: false, teacher: null });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try { await api.del(`/teachers/${del.id}`); toast.success("O'qituvchi o'chirildi"); setDel(null); reload(true); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>O'qituvchilar</h1><p>{data ? `${data.length} ta o'qituvchi` : 'Yuklanmoqda...'}</p></div>
        <div className="page-actions"><button className="btn btn-primary" onClick={() => setForm({ open: true, teacher: null })}><Plus size={17} />Yangi o'qituvchi</button></div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? <div style={{ padding: 20 }} className="stack-v">{[0, 1, 2].map((i) => <Skeleton key={i} h={48} />)}</div>
          : !data.length ? <Empty icon={UserSquare2} title="Hali o'qituvchi yo'q" text="O'qituvchi qo'shing va unga guruh biriktiring"
            action={<button className="btn btn-primary" onClick={() => setForm({ open: true, teacher: null })}><Plus size={16} />Qo'shish</button>} />
          : (
            <div className="table-wrap">
              <table className="table responsive">
                <thead><tr><th>O'qituvchi</th><th>Login</th><th className="hide-sm">Telefon</th><th>Guruhlar</th><th className="hide-sm">O'quvchilar</th><th className="hide-sm">Qo'shilgan</th><th style={{ width: 90 }} /></tr></thead>
                <tbody>
                  {data.map((t) => (
                    <tr key={t.id}>
                      <td className="cell-main"><div className="person"><Avatar name={t.name} /><div><div className="pname">{t.name}</div><div className="psub">{t.subject || "Fan ko'rsatilmagan"}</div></div></div></td>
                      <td data-label="Login"><code style={{ fontWeight: 700 }}>{t.username}</code></td>
                      <td className="hide-sm" data-label="Telefon">{t.phone ? <a className="row muted" style={{ gap: 6 }} href={`tel:${t.phone.replace(/\s/g, '')}`}><Phone size={14} />{t.phone}</a> : '—'}</td>
                      <td data-label="Guruhlar"><span className="badge primary" style={{ alignSelf: 'flex-start' }}>{t.groupCount} ta</span></td>
                      <td className="hide-sm num" data-label="O'quvchilar"><b>{t.studentCount}</b></td>
                      <td className="hide-sm hide-xs subtle">{fmtTime(t.createdAt)}</td>
                      <td className="cell-actions">
                        <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                          <button className="icon-btn sm plain" onClick={() => setForm({ open: true, teacher: t })} aria-label="Tahrirlash"><Pencil size={15} /></button>
                          <button className="icon-btn sm plain" onClick={() => setDel(t)} aria-label="O'chirish"><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      <TeacherForm open={form.open} teacher={form.teacher} onClose={() => setForm({ open: false, teacher: null })} onSaved={() => reload(true)} />
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy} title="O'qituvchini o'chirish"
        text={del && `${del.name} tizimdan o'chiriladi. Uning guruhlari o'qituvchisiz qoladi — keyin boshqa o'qituvchiga biriktirishingiz mumkin.`} />
    </>
  );
}
