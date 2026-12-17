import { useMemo, useState } from 'react';
import { BadgeCheck, Check, ChevronLeft, ChevronRight, GraduationCap, Search, SearchX, Undo2, WifiOff, X } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { searchKey } from '../accounts';
import { useToast } from '../context';
import { Avatar, Confirm, Empty, Skeleton, fmtDate, monthLabel, shiftMonth, useFetch } from '../components/ui';
import { PaymentBadge } from '../components/Payment';

const FILTERS = [['all', t('Hammasi')], ['due', t("To'lanmagan")], ['paid', t("To'langan")]];
const inFilter = (r, f) => f === 'all' || r.paid === (f === 'paid');

/** Oylik to'lovlar: admin bir bosishda «to'landi» deb belgilaydi, o'quvchi va ota-ona buni o'z panelida ko'radi */
export default function Payments() {
  const toast = useToast();
  const [month, setMonth] = useState(''); // bo'sh: joriy oy
  const { data, setData, error, loading, reload } = useFetch(() => api.get(`/payments?month=${month}`), [month]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [groupId, setGroupId] = useState('');
  const [busy, setBusy] = useState(null);
  const [undo, setUndo] = useState(null); // to'lovi bekor qilinayotgan o'quvchi

  const rows = data?.rows || [];
  const groups = useMemo(() => [...new Map(rows.filter((r) => r.groupName).map((r) => [r.groupId, r.groupName]))].sort((a, b) => a[1].localeCompare(b[1])), [rows]);
  const mine = rows.filter((r) => (!groupId || r.groupId === groupId) && searchKey(r.name).includes(searchKey(q.trim())));
  const list = mine.filter((r) => inFilter(r, filter));
  const paid = rows.filter((r) => r.paid).length;

  const mark = async (row, value) => {
    setBusy(row.id);
    try {
      const pay = await api.put('/payments', { studentId: row.id, month: data.month, paid: value });
      setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id === row.id ? { ...r, ...pay } : r)) }));
      setUndo(null);
      if (value) toast.success(t("{0}: to'landi", row.name));
      else toast.info(t("{0}: to'lov bekor qilindi", row.name));
    } catch (e) { toast.error(e.message); }
    finally { setBusy(null); }
  };

  if (!data) {
    return error ? <div className="card"><Empty icon={WifiOff} title={t("Ma'lumot yuklanmadi")} text={error} action={<button type="button" className="btn btn-primary" onClick={() => reload()}>{t('Qayta urinish')}</button>} /></div>
      : <div className="stack-v" style={{ gap: 16 }}><Skeleton h={130} style={{ borderRadius: 18 }} /><Skeleton h={420} style={{ borderRadius: 18 }} /></div>;
  }

  return (
    <div className="acc-page pays">
      <div className="page-head"><div><h1>{t("To'lovlar")}</h1><p>{t("Belgilaganingizni o'quvchi va ota-ona o'z panelida darrov ko'radi")}</p></div></div>

      <section className="card pays-sum">
        <div className="cal-head">
          <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(data.month, -1))} aria-label={t('Oldingi oy')}><ChevronLeft size={20} /></button>
          <div><h2>{monthLabel(data.month)}</h2><span>{data.month === data.current ? t('Shu oy') : data.month > data.current ? t("Oldindan to'lov") : t("O'tgan oy")}</span></div>
          <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(data.month, 1))} aria-label={t('Keyingi oy')}><ChevronRight size={20} /></button>
        </div>
        <div className="pays-nums">
          <div className="paid"><b>{paid}</b><span>{t("To'langan")}</span></div>
          <div className="due"><b>{rows.length - paid}</b><span>{t("To'lanmagan")}</span></div>
        </div>
        <div className="pays-bar" aria-hidden><div style={{ width: `${rows.length ? (paid / rows.length) * 100 : 0}%` }} /></div>
      </section>

      <div className="acc-tools">
        <div className="input-icon">
          <Search size={18} />
          <input className="input" type="search" placeholder={t("O'quvchining ismi")} aria-label={t("O'quvchi qidirish")} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button type="button" className="icon-btn plain sm" onClick={() => setQ('')} aria-label={t('Qidiruvni tozalash')}><X size={17} /></button>}
        </div>
        <div className="chips">
          {FILTERS.map(([k, label]) => (
            <button key={k} type="button" className={`chip ${filter === k ? 'on' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {label}<span>{mine.filter((r) => inFilter(r, k)).length}</span>
            </button>
          ))}
        </div>
        {groups.length > 1 && (
          <select className="select pays-group" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label={t('Guruh')}>
            <option value="">{t('Barcha guruhlar')}</option>
            {groups.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        )}
      </div>

      <div className={`card acc-list ${loading ? 'busy' : ''}`}>
        {list.map((r) => (
          <div key={r.id} className="pay-row">
            <Avatar name={r.name} />
            <div className="pay-who"><b>{r.name}</b><span>{r.groupName || t('Guruhsiz')}{r.paid && ` · ${fmtDate(r.paidAt)}`}</span><PaymentBadge payment={r} /></div>
            {r.paid
              ? <button type="button" className="icon-btn plain" onClick={() => setUndo(r)} aria-label={t("{0}: to'lovni bekor qilish", r.name)} title={t("To'lovni bekor qilish")}><Undo2 size={18} /></button>
              : <button type="button" className="btn btn-pay" disabled={busy === r.id} onClick={() => mark(r, true)} aria-label={t("{0}: to'landi deb belgilash", r.name)}>{busy === r.id ? <span className="spinner" /> : <Check size={17} />}{t("To'landi")}</button>}
          </div>
        ))}
        {!list.length && (
          !rows.length ? <Empty icon={GraduationCap} title={t("Bu oyda o'quvchi yo'q")} />
            : filter === 'due' && !mine.some((r) => !r.paid) && mine.length ? <Empty icon={BadgeCheck} title={t("Hamma to'lagan")} text={t("Bu oy uchun qarzdor yo'q")} />
              : <Empty icon={SearchX} title={t('Hech kim topilmadi')} text={t("Qidiruv yoki filtrni o'zgartirib ko'ring")} />
        )}
      </div>

      <Confirm open={!!undo} onClose={() => setUndo(null)} onConfirm={() => mark(undo, false)} loading={!!busy}
        title={t("To'lovni bekor qilasizmi?")} confirmText={t("Ha, to'lanmagan")}
        text={undo && t("{0} {1} uchun yana «To'lanmagan» bo'lib qoladi.", undo.name, monthLabel(data.month))} />
    </div>
  );
}
