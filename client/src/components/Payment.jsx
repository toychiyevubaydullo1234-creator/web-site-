import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Banknote, Check, ChevronRight, CircleAlert, CreditCard, Landmark, Printer, Share2, Smartphone } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { copyText } from '../accounts';
import { useToast } from '../context';
import Logo, { BRAND } from './Logo';
import { Field, Sheet, SheetHead, fmtDate, monthLabel, monthName, shiftMonth } from './ui';
import { canSaveFiles } from '../native';

/* ───────────── Summa va usul ───────────── */

export const fmtNum = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** «so'm» ham raqamdan ajralib keyingi qatorga tushmasin */
export const money = (n) => t("{0} so'm", fmtNum(n)).replace(/ /g, '\u00a0');
/** Summa maydoni: faqat raqam, ekranda 1 500 000 ko'rinishida */
export const digits = (v) => v.replace(/\D/g, '').slice(0, 10);
export const shownDigits = (v) => (v === '' || v == null ? '' : fmtNum(v));

/** Kalitlari server/src/billing.js bilan bir xil */
export const METHODS = {
  cash: { label: t('Naqd pul'), icon: Banknote },
  uzcard: { label: 'Uzcard / Humo', icon: CreditCard },
  visa: { label: 'Visa / Mastercard', icon: CreditCard },
  app: { label: 'Payme / Click', icon: Smartphone },
  bank: { label: t("Bank o'tkazmasi"), icon: Landmark },
};

/** Bittasini tanlash: to'lov usuli yoki boshqa ro'yxat (options: { kalit: { label, icon } }) */
export function MethodPicker({ value, onChange, options = METHODS, only = Object.keys(options), name = 'method', legend = t("To'lov usuli") }) {
  return (
    <fieldset className="methods">
      <legend>{legend}</legend>
      {only.map((k) => {
        const { label, icon: Icon } = options[k];
        return (
          <label key={k} className={value === k ? 'on' : ''}>
            <input type="radio" name={name} className="sr-only" checked={value === k} onChange={() => onChange(k)} />
            <Icon size={19} /><span>{label}</span>{value === k && <Check size={17} />}
          </label>
        );
      })}
    </fieldset>
  );
}

/* ───────────── Holat ───────────── */

/** Joriy oy to'lovi: o'quvchi va ota-ona panelining eng tepasida, bosilsa to'lovlar sahifasi ochiladi. name: qaysi farzandi */
export function PaymentBanner({ payment: p, name, child }) {
  if (p.off) return null; // yozgi ta'tilda to'lov yo'q
  const Icon = p.paid ? BadgeCheck : CircleAlert;
  const month = monthName(p.month);
  const sub = p.paid ? (p.free ? t("Bepul o'qiydi") : name ? t('{0} · {1} oyi', name, month) : t("{0} oyi uchun to'lov", month))
    : [name || t("{0} oyi uchun to'lov", month), p.pending ? t('tekshirilmoqda: {0}', money(p.pending)) : p.left > 0 && (p.sum ? t('yana {0} qoldi', money(p.left)) : money(p.left))].filter(Boolean).join(' · ');
  return (
    <Link to="/payments" state={child ? { child } : undefined} className={`pay-banner ${p.paid ? 'paid' : 'due'}`}>
      <Icon size={26} />
      <div><b>{p.paid ? t("Oylik to'langan") : p.sum ? t("Oylik to'liq to'lanmagan") : t("Oylik to'lanmagan")}</b><span>{sub}</span></div>
      {p.paidAt && <time dateTime={p.paidAt}>{fmtDate(p.paidAt)}</time>}
      <ChevronRight size={20} />
    </Link>
  );
}

export function PaymentBadge({ payment: p }) {
  if (p.off) return <span className="badge">{t("Ta'til")}</span>;
  return <span className={`badge pay ${p.paid ? 'paid' : 'due'}`}>{p.free ? t('Bepul') : p.paid ? t("To'langan") : p.sum ? t("Chala to'langan") : t("To'lanmagan")}</span>;
}

/* ───────────── Chek ───────────── */

const STATUS_NOTE = { pending: t('Tekshirilmoqda'), rejected: t('Tasdiqlanmadi'), canceled: t('Bekor qilingan') };
export const receiptTitle = (x) => (x.amount == null ? t("To'landi deb belgilangan") : money(x.amount));
const monthsText = (x) => x.months.map((m) => (x.months.length > 1 && m.amount != null ? `${monthLabel(m.month)}: ${money(m.amount)}` : monthLabel(m.month)));
const fullDate = (iso) => { const d = new Date(iso); const two = (n) => String(n).padStart(2, '0'); return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`; };

function Receipt({ receipt: x }) {
  const toast = useToast();
  const rows = [
    [t("O'quvchi"), x.groupName ? `${x.studentName} · ${x.groupName}` : x.studentName],
    [t('Qaysi oy uchun'), monthsText(x)],
    x.method && x.amount != null && [t("To'lov usuli"), METHODS[x.method]?.label],
    [t('Sana'), fullDate(x.paidAt)],
    x.by && x.status === 'done' && [t('Qabul qildi'), x.by],
    x.note && [t('Izoh'), x.note],
  ].filter(Boolean);
  const share = async () => {
    const text = [`${BRAND}. ${x.no ? t("To'lov cheki № {0}", x.no) : t("To'lov cheki")}`, receiptTitle(x), ...rows.map(([k, v]) => `${k}: ${[v].flat().join(', ')}`)].join('\n');
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* yopib qo'ydi */ } return; }
    await copyText(text);
    toast.success(t('Chek matni nusxalandi'));
  };
  return (
    <>
      <div className="modal-body">
        <div className="ticket receipt">
          <div className="ticket-top">
            <div className="ticket-brand"><Logo size={26} />{BRAND}{x.no && <span>№ {x.no}</span>}</div>
            <b>{receiptTitle(x)}</b>
            <span>{STATUS_NOTE[x.status] || t("To'lov qabul qilindi")}</span>
          </div>
          <div className="ticket-body">
            <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{[v].flat().map((line) => <span key={line}>{line}</span>)}</dd></div>)}</dl>
          </div>
        </div>
      </div>
      {x.status === 'done' && (
        <div className="modal-foot">
          {canSaveFiles && <button type="button" className="btn btn-secondary btn-lg" onClick={() => window.print()}><Printer size={18} />{t('Chop etish')}</button>}
          <button type="button" className="btn btn-primary btn-lg" onClick={share}><Share2 size={18} />{t('Ulashish')}</button>
        </div>
      )}
    </>
  );
}

export function ReceiptSheet({ receipt, onClose }) {
  return (
    <Sheet open={!!receipt} onClose={onClose} label={t("To'lov cheki")}>
      {receipt && <><SheetHead title={t("To'lov cheki")} onClose={onClose} /><Receipt receipt={receipt} /></>}
    </Sheet>
  );
}

/** Cheklar ro'yxati. who: kassada kim to'lagani ham ko'rinadi */
export function ReceiptList({ list, onOpen, who }) {
  return list.map((x) => {
    const M = METHODS[x.method] || METHODS.cash;
    return (
      <button type="button" key={x.id} className={`rc-row ${x.status}`} onClick={() => onOpen(x)}>
        <span className="stat-icon tone-primary"><M.icon size={18} /></span>
        <span className="rc-who">
          <b>{who ? x.studentName : x.months.map((m) => monthName(m.month)).join(', ')}</b>
          <span>{[who && x.groupName, x.amount != null && M.label, fullDate(x.paidAt)].filter(Boolean).join(' · ')}</span>
          {x.status !== 'done' && <em>{STATUS_NOTE[x.status]}{x.status === 'rejected' && x.note && `: ${x.note}`}</em>}
        </span>
        <b className="num">{x.amount == null ? <Check size={18} /> : fmtNum(x.amount)}</b>
      </button>
    );
  });
}

/* ───────────── Pul qabul qilish (admin) ───────────── */

function PayForm({ student: s, start, onDone, onClose }) {
  const toast = useToast();
  const [month, setMonth] = useState(start.month);
  const [info, setInfo] = useState(start); // tanlangan oy holati
  const [amount, setAmount] = useState(start.left ? String(start.left) : '');
  const [method, setMethod] = useState('cash');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const pickMonth = async (m) => {
    setMonth(m);
    if (m === start.month) { setInfo(start); setAmount(start.left ? String(start.left) : ''); return; }
    try {
      const row = (await api.get(`/payments?month=${m}`)).rows.find((r) => r.id === s.id);
      setInfo(row || { left: 0, fee: null, sum: 0 });
      setAmount(row?.left ? String(row.left) : '');
    } catch (e) { toast.error(e.message); }
  };
  const n = Number(amount) || 0;
  const over = info.fee != null && n > info.left;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { onDone(await api.post('/payments', { studentId: s.id, month, amount: amount || null, method, note })); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t("To'lovni qabul qilish")} subtitle={[s.name, s.groupName].filter(Boolean).join(' · ')} onClose={onClose} />
      <div className="modal-body fields">
        <Field label={t('Qaysi oy uchun')}>
          <select className="select" value={month} onChange={(e) => pickMonth(e.target.value)}>
            {[-3, -2, -1, 0, 1, 2, 3].map((k) => shiftMonth(start.month, k)).map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
        </Field>
        <Field label={t('Summa')} hint={
          info.fee == null ? t("Narx belgilanmagan. Bo'sh qoldirsangiz, oy «to'langan» bo'ladi.")
            : over ? t("{0} ortadi va keyingi oylarga o'tadi", money(n - info.left))
              : n && n < info.left ? t('Yana {0} qoladi', money(info.left - n))
                : info.sum ? t('{0} oldin tushgan, oylik {1}', money(info.sum), money(info.fee)) : t('Oylik narxi {0}', money(info.fee))}>
          <input className="input num" inputMode="numeric" value={shownDigits(amount)} onChange={(e) => setAmount(digits(e.target.value))} placeholder="0" autoComplete="off" />
        </Field>
        {info.left > 0 && (
          <div className="chips wrap">
            {[[info.left, info.sum ? t('Qolgani') : t("To'liq")], [Math.round(info.left / 2), t('Yarmi')], info.fee > 0 && [info.left + info.fee * 2, t('3 oyga')]].filter(Boolean)
              .map(([v, label]) => <button key={label} type="button" className={`chip ${n === v ? 'on' : ''}`} aria-pressed={n === v} onClick={() => setAmount(String(v))}>{label}</button>)}
          </div>
        )}
        <MethodPicker value={method} onChange={setMethod} />
        <Field label={t('Izoh (ixtiyoriy)')}><input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} autoComplete="off" /></Field>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-pay btn-lg" disabled={busy || (info.fee != null && !n)}>{busy ? <span className="spinner" /> : <Check size={19} />}{n ? t('{0} qabul qilish', money(n)) : t("To'landi")}</button>
      </div>
    </form>
  );
}

/** student: { id, name, groupName, va joriy oy holati (paymentOf) }. Saqlangach chek chiqadi */
export function PaySheet({ student, onClose, onSaved }) {
  const [receipt, setReceipt] = useState(null);
  useEffect(() => { if (student) setReceipt(null); }, [student]);
  const done = ({ row, receipt: x }) => { setReceipt(x); onSaved(row, x); };
  return (
    <Sheet open={!!student} onClose={onClose} label={t("To'lovni qabul qilish")}>
      {receipt ? <><SheetHead title={t("To'lov qabul qilindi")} onClose={onClose} /><Receipt receipt={receipt} /></>
        : student && <PayForm key={student.id + student.month} student={student} start={student} onDone={done} onClose={onClose} />}
    </Sheet>
  );
}
