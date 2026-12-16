import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GraduationCap, Plus, Search, Send, Star } from 'lucide-react';
import { api } from '../api';
import { Avatar, Coin, Empty, Skeleton, useFetch } from '../components/ui';
import { StudentForm } from '../components/Forms';
import StudentDrawer from '../components/StudentDrawer';

export default function Students() {
  const { data, loading, reload } = useFetch(() => api.get('/students'), []);
  const groups = useFetch(() => api.get('/groups'), []);
  const [q, setQ] = useState('');
  const [groupId, setGroupId] = useState('');
  const [tg, setTg] = useState('');
  const [sort, setSort] = useState('name');
  const [open, setOpen] = useState(useLocation().state?.open || null); // «Hisoblar» bo'limidan kartaga o'tish
  const [add, setAdd] = useState(false);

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
          <h1>O'quvchilar</h1>
          <p>{data ? `Jami ${data.length} ta o'quvchi · ${data.filter((s) => s.parents.length).length} tasining ota-onasi botga ulangan` : 'Yuklanmoqda...'}</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setAdd(true)}><Plus size={17} />Yangi o'quvchi</button>
        </div>
      </div>

      <div className="toolbar">
        <div className="input-icon grow" style={{ maxWidth: 360 }}>
          <Search size={17} />
          <input className="input" placeholder="Ism, telefon yoki ota-ona..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="select" style={{ width: 'auto', minWidth: 180 }} value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Guruh">
          <option value="">Barcha guruhlar</option>
          {(groups.data || []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <select className="select" style={{ width: 'auto', minWidth: 170 }} value={tg} onChange={(e) => setTg(e.target.value)} aria-label="Telegram">
          <option value="">Telegram: barchasi</option>
          <option value="yes">Ulangan</option>
          <option value="no">Ulanmagan</option>
        </select>
        <select className="select" style={{ width: 'auto', minWidth: 170 }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Saralash">
          <option value="name">Ism bo'yicha</option>
          <option value="coins">Coin bo'yicha</option>
          <option value="attendance">Davomat bo'yicha</option>
        </select>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? <div style={{ padding: 20 }} className="stack-v">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={44} />)}</div>
          : list.length === 0 ? (
            <Empty icon={GraduationCap} title={data?.length ? 'Hech narsa topilmadi' : "Hali o'quvchi yo'q"}
              text={data?.length ? "Filtrlarni o'zgartirib ko'ring" : "Birinchi o'quvchini qo'shing"}
              action={!data?.length && <button className="btn btn-primary" onClick={() => setAdd(true)}><Plus size={16} />O'quvchi qo'shish</button>} />
          ) : (
            <div className="table-wrap">
              <table className="table responsive">
                <thead>
                  <tr><th>O'quvchi</th><th>Guruh</th><th>Coin</th><th className="hide-sm">Reyting</th><th className="hide-sm">Davomat</th><th className="hide-sm">Faollik</th><th>Login / Bot</th></tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id} className="clickable" onClick={() => setOpen(s.id)}>
                      <td className="cell-main">
                        <div className="person">
                          <Avatar name={s.name} />
                          <div style={{ minWidth: 0 }}><div className="pname">{s.name}</div><div className="psub">{s.parentName ? `Ota-ona: ${s.parentName}` : s.phone || '—'}</div></div>
                        </div>
                      </td>
                      <td data-label="Guruh"><span className="badge primary" style={{ alignSelf: 'flex-start' }}>{s.groupName}</span></td>
                      <td data-label="Coin"><Coin value={s.coins} /></td>
                      <td className="hide-sm num" data-label="Reyting"><span><b>{s.rank}</b><span className="subtle"> / {s.total}</span></span></td>
                      <td className="hide-sm" data-label="Davomat">{s.attendance.rate != null
                        ? <span style={{ alignSelf: 'flex-start' }} className={`badge ${s.attendance.rate >= 85 ? 'present' : s.attendance.rate >= 65 ? 'excused' : 'absent'}`}>{s.attendance.rate}%</span>
                        : <span className="subtle">—</span>}</td>
                      <td className="hide-sm" data-label="Faollik">{s.activityAvg != null ? <span className="row" style={{ gap: 4, fontWeight: 700 }}><Star size={14} fill="#f5a524" color="#f5a524" />{s.activityAvg}</span> : <span className="subtle">—</span>}</td>
                      <td data-label="Login / Bot">
                        <span className="row" style={{ gap: 6 }}>
                          <code style={{ fontWeight: 700, fontSize: 12.5 }}>{s.login}</code>
                          {s.parents.length > 0 && <span className="badge tg" title="Ota-ona botda"><Send size={12} />{s.parents.length}</span>}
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
