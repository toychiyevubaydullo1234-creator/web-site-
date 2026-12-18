import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GraduationCap, Plus, Search, Send, Star } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useAuth } from '../context';
import { Avatar, Coin, Empty, Skeleton, useFetch } from '../components/ui';
import { PaymentBadge } from '../components/Payment';
import { GroupOptions, StudentForm } from '../components/Forms';
import StudentDrawer from '../components/StudentDrawer';

export default function Students() {
  const { isAdmin } = useAuth();
  const { data, loading, reload } = useFetch(() => api.get('/students'), []);
  const groups = useFetch(() => api.get('/groups'), []);
  const [q, setQ] = useState('');
  const [groupId, setGroupId] = useState('');
  const [tg, setTg] = useState('');
  const [sort, setSort] = useState('name');
  const [open, setOpen] = useState(useLocation().state?.open || null); // «Hisoblar» bo'limidan kartaga o'tish
  const [add, setAdd] = useState(false);

  const canAdd = isAdmin || !!groups.data?.some((g) => g.canManage); // fan o'qituvchisi sinfga o'quvchi qo'shmaydi

  const list = useMemo(() => {
    let l = (data || []).filter((s) =>
      `${s.name} ${s.parentName || ''} ${s.phone || ''} ${s.parentPhone || ''}`.toLowerCase().includes(q.toLowerCase()));
    if (groupId) l = l.filter((s) => s.groupId === groupId);
    if (tg === 'yes') l = l.filter((s) => s.parents.length);
    if (tg === 'no') l = l.filter((s) => !s.parents.length);
    if (sort === 'coins') l = [...l].sort((a, b) => b.coins - a.coins);
    if (sort === 'attendance') l = [...l].sort((a, b) => (b.attendance.rate ?? -1) - (a.attendance.rate ?? -1));
    return l;
  }, [data, q, groupId, tg, sort]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("O'quvchilar")}</h1>
          <p>{data ? t("Jami {0} ta o'quvchi · {1} tasining ota-onasi botga ulangan", data.length, data.filter((s) => s.parents.length).length) : t('Yuklanmoqda...')}</p>
        </div>
        <div className="page-actions">
          {canAdd && <button className="btn btn-primary" onClick={() => setAdd(true)}><Plus size={17} />{t("Yangi o'quvchi")}</button>}
        </div>
      </div>

      <div className="toolbar">
        <div className="input-icon grow" style={{ maxWidth: 360 }}>
          <Search size={17} />
          <input className="input" placeholder={t('Ism, telefon yoki ota-ona...')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="select" style={{ width: 'auto', minWidth: 180 }} value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label={t('Guruh')}>
          <option value="">{t('Barcha guruhlar')}</option>
          <GroupOptions groups={groups.data || []} />
        </select>
        <select className="select" style={{ width: 'auto', minWidth: 170 }} value={tg} onChange={(e) => setTg(e.target.value)} aria-label={t('Telegram')}>
          <option value="">{t('Telegram: barchasi')}</option>
          <option value="yes">{t('Ulangan')}</option>
          <option value="no">{t('Ulanmagan')}</option>
        </select>
        <select className="select" style={{ width: 'auto', minWidth: 170 }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('Saralash')}>
          <option value="name">{t("Ism bo'yicha")}</option>
          <option value="coins">{t("Coin bo'yicha")}</option>
          <option value="attendance">{t("Davomat bo'yicha")}</option>
        </select>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? <div style={{ padding: 20 }} className="stack-v">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={44} />)}</div>
          : list.length === 0 ? (
            <Empty icon={GraduationCap} title={data?.length ? t('Hech narsa topilmadi') : t("Hali o'quvchi yo'q")}
              text={data?.length ? t("Filtrlarni o'zgartirib ko'ring") : t("Birinchi o'quvchini qo'shing")}
              action={!data?.length && canAdd && <button className="btn btn-primary" onClick={() => setAdd(true)}><Plus size={16} />{t("O'quvchi qo'shish")}</button>} />
          ) : (
            <div className="table-wrap">
              <table className="table responsive">
                <thead>
                  <tr><th>{t("O'quvchi")}</th><th>{t('Guruh')}</th>{isAdmin && <th>{t('Oylik')}</th>}<th>{t('Coin')}</th><th className="hide-sm">{t('Reyting')}</th><th className="hide-sm">{t('Davomat')}</th><th className="hide-sm">{t('Faollik')}</th><th>{t('Login / Bot')}</th></tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id} className="clickable" onClick={() => setOpen(s.id)}>
                      <td className="cell-main">
                        <div className="person">
                          <Avatar name={s.name} />
                          <div style={{ minWidth: 0 }}><div className="pname">{s.name}</div><div className="psub">{s.parentName ? t('Ota-ona: {0}', s.parentName) : s.phone || '—'}</div></div>
                        </div>
                      </td>
                      <td data-label={t('Guruh')}><span className="badge primary" style={{ alignSelf: 'flex-start' }}>{s.groupName}</span></td>
                      {isAdmin && <td data-label={t('Oylik')}><PaymentBadge payment={s.payment} /></td>}
                      <td data-label={t('Coin')}><Coin value={s.coins} /></td>
                      <td className="hide-sm num" data-label={t('Reyting')}><span><b>{s.rank}</b><span className="subtle"> / {s.total}</span></span></td>
                      <td className="hide-sm" data-label={t('Davomat')}>{s.attendance.rate != null
                        ? <span style={{ alignSelf: 'flex-start' }} className={`badge ${s.attendance.rate >= 85 ? 'present' : s.attendance.rate >= 65 ? 'excused' : 'absent'}`}>{s.attendance.rate}%</span>
                        : <span className="subtle">—</span>}</td>
                      <td className="hide-sm" data-label={t('Faollik')}>{s.activityAvg != null ? <span className="row" style={{ gap: 4, fontWeight: 700 }}><Star size={14} fill="#f5a524" color="#f5a524" />{s.activityAvg}</span> : <span className="subtle">—</span>}</td>
                      <td data-label={t('Login / Bot')}>
                        <span className="row" style={{ gap: 6 }}>
                          <code style={{ fontWeight: 700, fontSize: 12.5 }}>{s.login}</code>
                          {s.parents.length > 0 && <span className="badge tg" title={t('Ota-ona botda')}><Send size={12} />{s.parents.length}</span>}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      <StudentDrawer studentId={open} onClose={() => setOpen(null)} onChanged={() => reload(true)} />
      <StudentForm open={add} defaultGroupId={groupId} onClose={() => setAdd(false)} onSaved={() => reload(true)} />
    </>
  );
}
