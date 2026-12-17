import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronRight, KeyRound, Plus, Search, SearchX, WifiOff, X } from 'lucide-react';
import { t } from '../i18n';
import { ROLES, contextOf, searchKey, useAccounts, useSheet } from '../accounts';
import { Avatar, Empty, Skeleton } from '../components/ui';
import AccountSheet from '../components/AccountSheet';

const FILTERS = [
  ['all', t('Hammasi')],
  ['nopass', t('Parolsiz')],
  ['student', t("O'quvchilar")],
  ['parent', t('Ota-onalar')],
  ['teacher', t("O'qituvchilar")],
  ['admin', t('Adminlar')],
];
const inFilter = (a, f) => f === 'all' || (f === 'nopass' ? !a.hasPassword : a.role === f);

function Row({ account: a, onClick, badge }) {
  const context = contextOf(a);
  return (
    <button type="button" className="acc-row" onClick={onClick}>
      <Avatar name={a.name} />
      <span className="acc-name"><b>{a.name}</b>{a.self && <span className="badge primary">{t('Siz')}</span>}</span>
      <span className="acc-sub"><code>{a.login}</code><span>{context}</span></span>
      <span className="acc-end">{badge && !a.hasPassword && <span className="badge excused">{t("Parol yo'q")}</span>}<ChevronRight size={18} /></span>
    </button>
  );
}

/** Ota-onasiga hali hisob ochilmagan o'quvchi: bosilsa, ismi va telefoni tayyor turgan forma ochiladi */
function WaitingRow({ student: s, onClick }) {
  return (
    <button type="button" className="acc-row" onClick={onClick}>
      <Avatar name={s.name} />
      <span className="acc-name"><b>{s.name}</b></span>
      <span className="acc-sub"><span>{s.groupName || t('Guruhsiz')}</span><span className="hide-sm">{s.parentName}</span></span>
      <span className="acc-end"><span className="badge primary"><Plus size={14} />{t('Ochish')}</span></span>
    </button>
  );
}

/** Hisoblar. only: faqat bitta tur, masalan «Ota-onalar» sahifasi */
export default function Accounts({ only }) {
  const { accounts, error, reload, put, drop } = useAccounts();
  const sheet = useSheet();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');

  const filter = only || (FILTERS.some(([k]) => k === params.get('f')) ? params.get('f') : 'all');
  const setFilter = (f) => setParams(f === 'all' ? {} : { f }, { replace: true });
  const add = () => sheet.open({ new: ROLES[filter] ? filter : 'student' });

  const sections = useMemo(() => {
    const key = searchKey(q.trim());
    const found = (accounts || []).filter((a) => inFilter(a, filter) && searchKey(`${a.name} ${a.login}`).includes(key));
    return Object.keys(ROLES)
      .map((role) => [role, found.filter((a) => a.role === role).sort((a, b) => a.name.localeCompare(b.name))])
      .filter(([, list]) => list.length);
  }, [accounts, filter, q]);

  const waiting = useMemo(() => {
    if (filter !== 'parent' || !accounts) return [];
    const served = new Set(accounts.flatMap((a) => a.childIds || []));
    const key = searchKey(q.trim());
    return accounts
      .filter((a) => a.role === 'student' && !served.has(a.id) && searchKey(`${a.name} ${a.parentName}`).includes(key))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [accounts, filter, q]);

  let body;
  if (!accounts && error) {
    body = <div className="card"><Empty icon={WifiOff} title={t('Hisoblar yuklanmadi')} text={error} action={<button type="button" className="btn btn-primary" onClick={() => reload()}>{t('Qayta urinish')}</button>} /></div>;
  } else if (!accounts) {
    body = (
      <div className="card acc-list" aria-busy="true" aria-label={t('Yuklanmoqda')}>
        {[62, 48, 70, 55, 66, 50].map((w, i) => (
          <div key={i} className="acc-row">
            <Skeleton h={40} w={40} style={{ borderRadius: '50%' }} />
            <div className="stack-v" style={{ gap: 8, gridColumn: '2 / -1', gridRow: '1 / -1' }}><Skeleton h={13} w={`${w}%`} /><Skeleton h={11} w={`${w - 18}%`} /></div>
          </div>
        ))}
      </div>
    );
  } else if (!sections.length && !waiting.length) {
    const add1 = <button type="button" className="btn btn-primary" onClick={add}><Plus size={17} />{t("Hisob qo'shish")}</button>;
    body = (
      <div className="card">
        {q ? <Empty icon={SearchX} title={t('Hech kim topilmadi')} text={t("«{0}» degan ism yoki login yo'q", q.trim())} action={<button type="button" className="btn btn-secondary" onClick={() => setQ('')}>{t('Qidiruvni tozalash')}</button>} />
          : filter === 'nopass' ? <Empty icon={KeyRound} title={t('Hammaga parol berilgan')} text={t("Parolsiz qolgan o'quvchi yo'q")} action={<button type="button" className="btn btn-secondary" onClick={() => setFilter('all')}>{t('Hamma hisoblar')}</button>} />
            : <Empty icon={ROLES[filter]?.icon || KeyRound} title={t("Hali {0} hisobi yo'q", (ROLES[filter]?.label || '').toLowerCase())} text={t("Qo'shsangiz, login va parol tayyor chiqadi")} action={add1} />}
      </div>
    );
  } else {
    body = sections.map(([role, list]) => (
      <section key={role}>
        <h2 className="acc-group">{ROLES[role].plural}<span>{list.length}</span></h2>
        <div className="card acc-list">
          {list.map((a) => <Row key={a.id} account={a} badge={filter !== 'nopass'} onClick={() => sheet.open({ id: a.id })} />)}
        </div>
      </section>
    ));
    if (waiting.length) {
      body.push(
        <section key="waiting">
          <h2 className="acc-group">{t('Ota-onasiga hisob ochilmagan')}<span>{waiting.length}</span></h2>
          <div className="card acc-list">
            {waiting.map((s) => <WaitingRow key={s.id} student={s} onClick={() => sheet.open({ new: 'parent', child: s.id })} />)}
          </div>
        </section>,
      );
    }
  }

  return (
    <div className="acc-page">
      <div className="page-head">
        <div>
          <h1>{only ? ROLES[only].plural : t('Hisoblar')}</h1>
          <p>{only === 'parent' ? t("Farzandining davomati va natijalarini o'z login va paroli bilan ko'radi") : t('Login va parolni faqat administrator beradi va almashtiradi')}</p>
        </div>
        <button type="button" className="btn btn-primary btn-lg acc-add" onClick={add}><Plus size={18} />{t("Hisob qo'shish")}</button>
      </div>

      <div className="acc-tools">
        <div className="input-icon">
          <Search size={18} />
          <input className="input" type="search" placeholder={t('Ism yoki login')} aria-label={t('Hisob qidirish')} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button type="button" className="icon-btn plain sm" onClick={() => setQ('')} aria-label={t('Qidiruvni tozalash')}><X size={17} /></button>}
        </div>
        {!only && <div className="chips">
          {FILTERS.map(([k, label]) => {
            const n = (accounts || []).filter((a) => inFilter(a, k)).length;
            if (k === 'nopass' && !n && filter !== k) return null;
            return (
              <button key={k} type="button" className={`chip ${k === 'nopass' ? 'warn' : ''} ${filter === k ? 'on' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                {label}{accounts && <span>{n}</span>}
              </button>
            );
          })}
        </div>}
      </div>

      {body}

      <button type="button" className="fab" onClick={add}><Plus size={22} />{t("Hisob qo'shish")}</button>
      <AccountSheet sheet={sheet} accounts={accounts} onSaved={put} onDeleted={drop} />
    </div>
  );
}
