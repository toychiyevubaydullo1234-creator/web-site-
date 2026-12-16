import { ChevronRight, Phone, Plus, UserSquare2 } from 'lucide-react';
import { useAccounts, useSheet } from '../accounts';
import { Avatar, Empty, Skeleton, fmtTime } from '../components/ui';
import AccountSheet from '../components/AccountSheet';

export default function Teachers() {
  const { accounts, error, put, drop } = useAccounts();
  const sheet = useSheet();
  const teachers = accounts?.filter((a) => a.role === 'teacher').sort((a, b) => a.name.localeCompare(b.name));
  const add = () => sheet.open({ new: 'teacher' });

  return (
    <>
      <div className="page-head">
        <div><h1>O'qituvchilar</h1><p>{teachers ? `${teachers.length} ta o'qituvchi` : error || 'Yuklanmoqda...'}</p></div>
        <div className="page-actions"><button type="button" className="btn btn-primary" onClick={add}><Plus size={17} />Yangi o'qituvchi</button></div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {!teachers ? <div style={{ padding: 20 }} className="stack-v">{[0, 1, 2].map((i) => <Skeleton key={i} h={48} />)}</div>
          : !teachers.length ? <Empty icon={UserSquare2} title="Hali o'qituvchi yo'q" text="O'qituvchi qo'shing va unga guruh biriktiring"
            action={<button type="button" className="btn btn-primary" onClick={add}><Plus size={16} />Qo'shish</button>} />
          : (
            <div className="table-wrap">
              <table className="table responsive">
                <thead><tr><th>O'qituvchi</th><th>Login</th><th className="hide-sm">Telefon</th><th>Guruhlar</th><th className="hide-sm">O'quvchilar</th><th className="hide-sm">Qo'shilgan</th><th style={{ width: 60 }} /></tr></thead>
                <tbody>
                  {teachers.map((t) => (
                    <tr key={t.id} className="clickable" onClick={() => sheet.open({ id: t.id })}>
                      <td className="cell-main"><div className="person"><Avatar name={t.name} /><div><div className="pname">{t.name}</div><div className="psub">{t.subject || "Fan ko'rsatilmagan"}</div></div></div></td>
                      <td data-label="Login"><code style={{ fontWeight: 700 }}>{t.login}</code></td>
                      <td className="hide-sm" data-label="Telefon">{t.phone ? <a className="row muted" style={{ gap: 6 }} href={`tel:${t.phone.replace(/\s/g, '')}`} onClick={(e) => e.stopPropagation()}><Phone size={14} />{t.phone}</a> : '—'}</td>
                      <td data-label="Guruhlar"><span className="badge primary" style={{ alignSelf: 'flex-start' }}>{t.groupCount} ta</span></td>
                      <td className="hide-sm num" data-label="O'quvchilar"><b>{t.studentCount}</b></td>
                      <td className="hide-sm hide-xs subtle">{fmtTime(t.createdAt)}</td>
                      <td className="hide-xs"><button type="button" className="icon-btn sm plain" aria-label={`${t.name} hisobi`}><ChevronRight size={17} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      <AccountSheet sheet={sheet} accounts={accounts} onSaved={put} onDeleted={drop} />
    </>
  );
}
