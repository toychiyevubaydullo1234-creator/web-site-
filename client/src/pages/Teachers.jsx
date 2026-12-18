import { ChevronRight, Phone, Plus, UserSquare2 } from 'lucide-react';
import { t } from '../i18n';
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
        <div><h1>{t("O'qituvchilar")}</h1><p>{teachers ? t("{0} ta o'qituvchi", teachers.length) : error || t('Yuklanmoqda...')}</p></div>
        <div className="page-actions"><button type="button" className="btn btn-primary" onClick={add}><Plus size={17} />{t("Yangi o'qituvchi")}</button></div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {!teachers ? <div style={{ padding: 20 }} className="stack-v">{[0, 1, 2].map((i) => <Skeleton key={i} h={48} />)}</div>
          : !teachers.length ? <Empty icon={UserSquare2} title={t("Hali o'qituvchi yo'q")} text={t("O'qituvchi qo'shing va unga guruh biriktiring")}
            action={<button type="button" className="btn btn-primary" onClick={add}><Plus size={16} />{t("Qo'shish")}</button>} />
          : (
            <div className="table-wrap">
              <table className="table responsive">
                <thead><tr><th>{t("O'qituvchi")}</th><th>{t('Login')}</th><th className="hide-sm">{t('Telefon')}</th><th>{t('Guruhlar')}</th><th className="hide-sm">{t("O'quvchilar")}</th><th className="hide-sm">{t("Qo'shilgan")}</th><th style={{ width: 60 }} /></tr></thead>
                <tbody>
                  {teachers.map((x) => (
                    <tr key={x.id} className="clickable" onClick={() => sheet.open({ id: x.id })}>
                      <td className="cell-main"><div className="person"><Avatar name={x.name} /><div><div className="pname">{x.name}</div><div className="psub">{t(x.subject) || t("Fan ko'rsatilmagan")}</div></div></div></td>
                      <td data-label={t('Login')}><code style={{ fontWeight: 700 }}>{x.login}</code></td>
                      <td className="hide-sm" data-label={t('Telefon')}>{x.phone ? <a className="row muted" style={{ gap: 6 }} href={`tel:${x.phone.replace(/\s/g, '')}`} onClick={(e) => e.stopPropagation()}><Phone size={14} />{x.phone}</a> : '—'}</td>
                      <td data-label={t('Guruhlar')}><span className="badge primary" style={{ alignSelf: 'flex-start' }}>{t('{0} ta', x.groupCount)}</span></td>
                      <td className="hide-sm num" data-label={t("O'quvchilar")}><b>{x.studentCount}</b></td>
                      <td className="hide-sm hide-xs subtle">{fmtTime(x.createdAt)}</td>
                      <td className="hide-xs"><button type="button" className="icon-btn sm plain" aria-label={t('{0} hisobi', x.name)}><ChevronRight size={17} /></button></td>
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
