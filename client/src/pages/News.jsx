import { useState } from 'react';
import { Megaphone, Plus, Send, Trash2, WifiOff } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { Confirm, Empty, Field, Sheet, SheetHead, Skeleton, fmtTime, useFetch } from '../components/ui';
import { GroupOptions } from '../components/Forms';

const SCOPES = { all: t('Hammaga'), school: t('Faqat maktabga'), center: t("Faqat o'quv markazga") };

function NewsForm({ groups, onClose, onSaved }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const own = groups.filter((g) => g.canManage);
  const [f, setF] = useState({ to: isAdmin ? 'all' : own[0]?.id || '', title: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const both = groups.some((g) => g.kind === 'class') && groups.some((g) => g.kind === 'group');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/news', { title: f.title, text: f.text, ...(SCOPES[f.to] ? { scope: f.to } : { groupId: f.to }) });
      toast.success(t("E'lon {0} ta o'quvchiga chiqdi", res.students));
      onSaved();
      onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  };
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t("Yangi e'lon")} subtitle={t("O'quvchi va ota-ona ilovada, botga ulanganlar Telegramda ham oladi")} onClose={onClose} />
      <div className="modal-body fields">
        <Field label={t('Kimga')}>
          <select className="select" value={f.to} onChange={set('to')}>
            {isAdmin && Object.entries(SCOPES).filter(([k]) => k === 'all' || both).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            <GroupOptions groups={own} />
          </select>
        </Field>
        <Field label={t('Sarlavha')}><input className="input" value={f.title} onChange={set('title')} maxLength={100} placeholder={t("Masalan: Ertaga ota-onalar majlisi")} autoComplete="off" autoFocus /></Field>
        <Field label={t('Matn (ixtiyoriy)')}><textarea className="textarea" style={{ minHeight: 120 }} value={f.text} onChange={set('text')} maxLength={1000} placeholder={t("Vaqti, joyi va boshqa tafsilotlar")} /></Field>
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !f.title.trim() || !f.to}>{busy ? <span className="spinner" /> : <Send size={18} />}{t('Yuborish')}</button>
      </div>
    </form>
  );
}

/** E'lonlar (admin va o'qituvchi) */
export default function News() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const { data, error, reload } = useFetch(() => api.get('/news'), []);
  const groups = useFetch(() => api.get('/groups'), []);
  const [form, setForm] = useState(false);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const canAdd = isAdmin || !!groups.data?.some((g) => g.canManage); // o'z guruhi yoki sinfi yo'q fan o'qituvchisi faqat o'qiydi
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/news/${del.id}`); toast.success(t("E'lon o'chirildi")); setDel(null); reload(true); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  const add = canAdd && <button type="button" className="btn btn-primary" onClick={() => setForm(true)} disabled={!groups.data}><Plus size={17} />{t("Yangi e'lon")}</button>;
  return (
    <>
      <div className="page-head"><div><h1>{t("E'lonlar")}</h1>{canAdd && <p>{t("O'quvchi va ota-onalarga xabar yozish")}</p>}</div>{data?.length > 0 && canAdd && <div className="page-actions">{add}</div>}</div>
      {!data ? (error ? <div className="card"><Empty icon={WifiOff} title={t("Ma'lumot yuklanmadi")} text={error} /></div> : <Skeleton h={300} style={{ borderRadius: 18 }} />)
        : !data.length ? <div className="card"><Empty icon={Megaphone} title={t("Hali e'lon yo'q")} text={canAdd ? t("Majlis, bayram yoki dars o'zgarishi haqida bir yo'la hammaga yozing") : t("Administrator va sinf rahbari yozgan e'lonlar shu yerda chiqadi")} action={add} /></div>
          : (
            <div className="card news-card list">
              {data.map((n) => (
                <article key={n.id}>
                  <span className="stat-icon tone-primary"><Megaphone size={18} /></span>
                  <div><b>{n.title}</b>{n.text && <p>{n.text}</p>}<small>{[n.groupName || SCOPES[n.scope], n.by, fmtTime(n.createdAt)].filter(Boolean).join(' · ')}</small></div>
                  {n.canDelete && <button type="button" className="icon-btn plain" onClick={() => setDel(n)} aria-label={t("{0}: o'chirish", n.title)}><Trash2 size={17} /></button>}
                </article>
              ))}
            </div>
          )}
      <Sheet open={form} onClose={() => setForm(false)} label={t("Yangi e'lon")}>{form && <NewsForm groups={groups.data || []} onClose={() => setForm(false)} onSaved={() => reload(true)} />}</Sheet>
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy} title={t("E'lonni o'chirasizmi?")} text={del && t("«{0}» o'quvchi va ota-ona panelidan ham o'chadi. Telegramga ketgan xabar qoladi.", del.title)} />
    </>
  );
}
