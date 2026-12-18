import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Plus, Search, Clock, MapPin, UserSquare2, Pencil, Trash2 } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { Confirm, Empty, Skeleton, useFetch } from '../components/ui';
import { GroupForm } from '../components/Forms';

export default function Groups() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const { data, loading, reload } = useFetch(async () => (await api.get('/groups')).filter((g) => g.kind !== 'class'), []); // sinflar «Maktab» bo'limida
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ open: false, group: null });
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const list = useMemo(() => (data || []).filter((g) =>
    `${g.name} ${g.subject || ''} ${g.teacherName || ''}`.toLowerCase().includes(q.toLowerCase())), [data, q]);

  const remove = async () => {
    setDeleting(true);
    try {
      await api.del(`/groups/${del.id}`);
      toast.success(t("Guruh o'chirildi"));
      setDel(null);
      reload(true);
    } catch (e) { toast.error(e.message); }
    finally { setDeleting(false); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{isAdmin ? t('Guruhlar') : t('Mening guruhlarim')}</h1>
          <p>{data ? t('{0} ta faol guruh', data.length) : t('Yuklanmoqda...')}</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setForm({ open: true, group: null })}><Plus size={17} />{t('Yangi guruh')}</button>
        </div>
      </div>

      <div className="toolbar">
        <div className="input-icon grow" style={{ maxWidth: 380 }}>
          <Search size={17} />
          <input className="input" placeholder={t("Guruh, fan yoki o'qituvchi...")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-3">{[0, 1, 2].map((i) => <div className="card" key={i} style={{ padding: 18 }}><Skeleton h={200} /></div>)}</div>
      ) : list.length === 0 && q ? (
        <div className="card"><Empty icon={Search} title={t('Hech narsa topilmadi')} text={t("Qidiruv so'zini o'zgartirib ko'ring")} /></div>
      ) : (
        <div className="grid grid-3">
          {list.map((g) => (
            <Link to={`/groups/${g.id}`} key={g.id} className="card group-card" style={{ '--gc': `var(--gc-${g.color || 'indigo'})` }}>
              <div className="gc-stripe" />
              <div className="gc-top">
                <div className="gc-icon"><BookOpen size={20} /></div>
                <div className="gc-menu" onClick={(e) => e.preventDefault()}>
                  <button className="icon-btn sm" onClick={() => setForm({ open: true, group: g })} aria-label={t('Tahrirlash')}><Pencil size={14} /></button>
                  <button className="icon-btn sm" onClick={() => setDel(g)} aria-label={t("O'chirish")}><Trash2 size={14} /></button>
                </div>
                <h3>{g.name}</h3>
                <div className="gc-meta">
                  {g.subject && <div><span className="badge" style={{ background: 'color-mix(in srgb, var(--gc) 13%, transparent)', color: 'var(--gc)' }}>{g.subject}</span></div>}
                  {g.schedule && <div><Clock size={15} />{g.schedule}</div>}
                  {g.room && <div><MapPin size={15} />{g.room}</div>}
                  {isAdmin && <div><UserSquare2 size={15} />{g.teacherName || <span className="subtle">{t("O'qituvchi biriktirilmagan")}</span>}</div>}
                </div>
              </div>
              <div className="gc-foot">
                <div><b>{g.studentCount}</b><span>{t("O'quvchi")}</span></div>
                <div><b>{g.linkedCount}</b><span>{t('Telegram')}</span></div>
                <div><b style={{ color: 'var(--coin)' }}>{g.totalCoins}</b><span>{t('Coin')}</span></div>
              </div>
            </Link>
          ))}
          <button className="add-card" onClick={() => setForm({ open: true, group: null })}>
            <span className="gc-icon"><Plus size={22} /></span>
            {t("Yangi guruh qo'shish")}
          </button>
        </div>
      )}

      <GroupForm
        open={form.open} group={form.group}
        onClose={() => setForm({ open: false, group: null })}
        onSaved={(g) => { reload(true); if (!form.group) nav(`/groups/${g.id}`); }}
      />
      <Confirm
        open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={deleting}
        title={t("Guruhni o'chirish")}
        text={del && t("\"{0}\" guruhini o'chirmoqchimisiz? Guruhda o'quvchilar bo'lsa, avval ularni boshqa guruhga o'tkazing.", del.name)}
      />
    </>
  );
}
