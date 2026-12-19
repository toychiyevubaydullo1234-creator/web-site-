import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BadgeCheck, Banknote, BellRing, Building2, Check, ChevronLeft, ChevronRight, CreditCard, Download, Ellipsis, GraduationCap, Hourglass, Landmark,
  Megaphone, Package, Phone, Plus, Search, SearchX, Send, Tags, UserRound, WifiOff, X, Zap,
} from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { searchKey } from '../accounts';
import { useToast } from '../context';
import { Avatar, Confirm, Empty, Field, Sheet, SheetHead, Skeleton, Switch, fmtDate, monthLabel, monthName, shiftMonth, useFetch } from '../components/ui';
import { METHODS, MethodPicker, PaySheet, PaymentBadge, ReceiptList, ReceiptSheet, digits, fmtNum, money, receiptTitle, shownDigits } from '../components/Payment';
import { GroupOptions } from '../components/Forms';
import { saveCsv } from '../csv';
import { canSaveFiles } from '../native';

const FILTERS = [['all', t('Hammasi')], ['due', t("To'lanmagan")], ['paid', t("To'langan")]];
const inFilter = (r, f) => f === 'all' || r.paid === (f === 'paid');

const MonthNav = ({ month, current, onChange, note }) => (
  <div className="cal-head">
    <button type="button" className="icon-btn" onClick={() => onChange(shiftMonth(month, -1))} aria-label={t('Oldingi oy')}><ChevronLeft size={20} /></button>
    <div><h2>{monthLabel(month)}</h2><span>{note || (month === current ? t('Shu oy') : month > current ? t("Oldindan to'lov") : t("O'tgan oy"))}</span></div>
    <button type="button" className="icon-btn" onClick={() => onChange(shiftMonth(month, 1))} aria-label={t('Keyingi oy')}><ChevronRight size={20} /></button>
  </div>
);

/* ───────────── Narxlar ───────────── */

function FeesForm({ onClose, onSaved }) {
  const toast = useToast();
  const { data } = useFetch(() => api.get('/payments/settings'), []);
  const [edits, setEdits] = useState({});
  const [next, setNext] = useState(false);
  const [busy, setBusy] = useState(false);
  const feeNow = (g) => (next ? g?.nextFee : g?.fee); // «keyingi oydan» yoqilsa, keyingi oy narxlari ko'rinadi va o'zgaradi
  const changed = Object.entries(edits).filter(([id, v]) => data && String(feeNow(data.groups.find((g) => g.id === id)) ?? '') !== v);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      for (const [groupId, amount] of changed) await api.put('/payments/fee', { groupId, amount: amount || null, next });
      toast.success(t('Narxlar saqlandi'));
      onSaved();
      onClose();
    } catch (err) { toast.error(err.message); setBusy(false); }
  };
  const row = (g) => (
    <label key={g.id} className="fee-row">
      <span><b>{g.name}</b>{!next && g.nextFee !== g.fee && g.nextFee != null && <small>{t('keyingi oydan {0}', money(g.nextFee))}</small>}</span>
      <input className="input num" inputMode="numeric" value={shownDigits(edits[g.id] ?? feeNow(g))} onChange={(e) => setEdits((x) => ({ ...x, [g.id]: digits(e.target.value) }))} placeholder={t('narx yo\'q')} aria-label={t('{0} narxi', g.name)} />
    </label>
  );
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t('Oylik narxlar')} subtitle={t("Bir oyga, so'mda. Ayrim o'quvchiga chegirma uning to'lov kartasida qo'yiladi")} onClose={onClose} />
      <div className="modal-body">
        {!data ? <Skeleton h={220} /> : !data.groups.length ? <Empty icon={Tags} title={t("Hali guruh yo'q")} /> : (
          <>
            {['class', 'group'].map((kind) => {
              const list = data.groups.filter((g) => g.kind === kind);
              return list.length > 0 && <div key={kind} className="fee-list"><h3>{kind === 'class' ? t('Sinflar') : t('Guruhlar')}</h3>{list.map(row)}</div>;
            })}
            <label className="check"><input type="checkbox" checked={next} onChange={(e) => setNext(e.target.checked)} /><span><b>{t('Keyingi oydan boshlab')}</b>{t("Shu oyning hisobi o'zgarmaydi")}</span></label>
          </>
        )}
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !changed.length}>{busy ? <span className="spinner" /> : t('Saqlash')}</button>
      </div>
    </form>
  );
}

/* ───────────── Rekvizitlar ───────────── */

const cardText = (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');

function DetailsForm({ onClose }) {
  const toast = useToast();
  const { data } = useFetch(() => api.get('/payments/settings'), []);
  const [edits, setEdits] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const f = { ...data, ...edits };
  const set = (k, v) => setEdits((x) => ({ ...x, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await api.put('/payments/settings', edits); toast.success(t('Saqlandi')); onClose(); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t("Qanday to'lanadi")} subtitle={t("O'quvchi va ota-ona buni to'lovlar sahifasida ko'radi")} onClose={onClose} />
      <div className="modal-body fields">
        {!data ? <Skeleton h={260} /> : (
          <>
            <Field label={t('Karta raqami (pul tushadigan)')}><input className="input num" inputMode="numeric" value={cardText(f.card)} onChange={(e) => set('card', cardText(e.target.value))} placeholder="8600 0000 0000 0000" autoComplete="off" /></Field>
            <Field label={t('Karta egasi')}><input className="input" value={f.cardOwner} onChange={(e) => set('cardOwner', e.target.value)} maxLength={80} autoComplete="off" /></Field>
            <Field label={t("Onlayn to'lov havolasi")} hint={t('Payme, Click yoki bank bergan havola. Bo\'lmasa, bo\'sh qoldiring.')}><input className="input" type="url" value={f.link} onChange={(e) => set('link', e.target.value)} placeholder="https://" maxLength={300} autoComplete="off" /></Field>
            <Field label={t('Izoh')}><textarea className="textarea" value={f.note} onChange={(e) => set('note', e.target.value)} placeholder={t('Masalan: naqd pul kassada, 9:00–18:00')} maxLength={300} /></Field>
            <div className="row between switch-line"><div><b>{t("Maktab yozda ham pul oladi")}</b><p>{t("O'chiq bo'lsa, iyun–avgustda sinflarga qarz yozilmaydi")}</p></div><Switch checked={f.summer} onChange={(v) => set('summer', v)} label={t("Maktab yozda ham pul oladi")} /></div>
          </>
        )}
      </div>
      <div className="modal-foot">
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !Object.keys(edits).length}>{busy ? <span className="spinner" /> : t('Saqlash')}</button>
      </div>
    </form>
  );
}

/* ───────────── Bitta o'quvchining hisobi ───────────── */

export function StudentAccount({ id, onClose, onPay, onChanged }) {
  const toast = useToast();
  const { data, reload } = useFetch(() => api.get(`/payments/student/${id}`), [id]);
  const [receipt, setReceipt] = useState(null);
  const [undo, setUndo] = useState(null);
  const [own, setOwn] = useState(null); // o'z narxi tahrirlanmoqda
  const [busy, setBusy] = useState(false);
  const run = async (fn, done) => {
    setBusy(true);
    try { await fn(); await reload(true); onChanged(); toast.success(done); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  if (!data) return <><SheetHead title={t("To'lovlar")} onClose={onClose} /><div className="modal-body"><Skeleton h={280} /></div></>;
  const { student: s, months, receipts, ownFee, groupFee } = data;
  const saveOwn = (amount) => run(() => api.put('/payments/fee', { studentId: s.id, amount }), t('Narx saqlandi')).then(() => setOwn(null));
  return (
    <>
      <SheetHead lead={<Avatar name={s.name} size="lg" />} title={s.name} subtitle={[s.groupName || t('Guruhsiz'), data.debt ? t('Qarzi: {0}', money(data.debt)) : data.dueMonths ? '' : t("Qarzi yo'q")].filter(Boolean).join(' · ')} onClose={onClose} />
      <div className="modal-body">
        <div className="pay-months">
          {months.map((m) => (
            <div key={m.month}>
              <div><b>{monthLabel(m.month)}</b><span>{m.fee != null && !m.off && !m.free ? `${fmtNum(m.sum)} / ${money(m.fee)}` : ''}</span></div>
              <PaymentBadge payment={m} />
              {!m.paid && !m.off && <button type="button" className="btn btn-pay btn-sm" onClick={() => onPay({ ...s, ...m })} aria-label={t("{0}: to'lov qabul qilish", monthLabel(m.month))}><Plus size={15} />{t("To'lov")}</button>}
            </div>
          ))}
        </div>
        <div className="own-fee">
          {own == null ? (
            <>
              <div><b>{ownFee == null ? t("Narxi guruhniki bilan bir xil") : ownFee === 0 ? t("Bepul o'qiydi") : t("O'z narxi: {0}", money(ownFee))}</b>{groupFee != null && <span>{t('Guruh narxi {0}', money(groupFee))}</span>}</div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOwn(String(ownFee ?? ''))}>{t('Chegirma')}</button>
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); saveOwn(own === '' ? null : Number(own)); }}>
              <Field label={t("Shu o'quvchining oylik narxi")} hint={t("0 — bepul. Bo'sh — guruh narxi.")}><input className="input num" inputMode="numeric" value={shownDigits(own)} onChange={(e) => setOwn(digits(e.target.value))} autoFocus autoComplete="off" /></Field>
              <div className="row"><button className="btn btn-primary btn-sm" disabled={busy}>{t('Saqlash')}</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOwn(null)}>{t('Bekor qilish')}</button></div>
            </form>
          )}
        </div>
        {receipts.length > 0 && (
          <div className="rc-block">
            <h3>{t('Cheklar')}</h3>
            {receipts.map((x) => (
              <div key={x.id} className="rc-line">
                <ReceiptList list={[x]} onOpen={setReceipt} />
                {x.status === 'done' && <button type="button" className="icon-btn plain" onClick={() => setUndo(x)} aria-label={t("{0}: to'lovni bekor qilish", receiptTitle(x))} title={t("To'lovni bekor qilish")}><X size={18} /></button>}
              </div>
            ))}
          </div>
        )}
      </div>
      <ReceiptSheet receipt={receipt} onClose={() => setReceipt(null)} />
      <Confirm open={!!undo} onClose={() => setUndo(null)} loading={busy} confirmText={t("Ha, bekor qilish")} cancelText={t("Yo'q")} title={t("To'lovni bekor qilasizmi?")}
        onConfirm={() => run(() => api.del(`/payments/${undo.id}`), t("To'lov bekor qilindi")).then(() => setUndo(null))}
        text={undo && t("{0} hisobdan chiqadi: {1}. Kassa tarixida «bekor qilingan» bo'lib qoladi.", receiptTitle(undo), undo.months.map((m) => monthName(m.month)).join(', '))} />
    </>
  );
}

/* ───────────── Kassa: kirim va chiqim ───────────── */

/** Chiqim turlari va usullari: kalitlari server/src/payments.js dagi SPEND_KINDS va SPEND_METHODS bilan bir xil */
const SPEND = {
  salary: { label: t('Maosh'), icon: UserRound },
  rent: { label: t('Ijara'), icon: Building2 },
  utilities: { label: t('Kommunal va internet'), icon: Zap },
  supplies: { label: t('Jihoz va kanselyariya'), icon: Package },
  marketing: { label: t('Reklama'), icon: Megaphone },
  tax: { label: t('Soliq'), icon: Landmark },
  other: { label: t('Boshqa'), icon: Ellipsis },
};
const SPEND_METHODS = {
  cash: { label: t('Naqd pul'), icon: Banknote },
  card: { label: t('Karta'), icon: CreditCard },
  bank: { label: t("Bank o'tkazmasi"), icon: Landmark },
};
const spendTitle = (x) => [SPEND[x.kind]?.label || SPEND.other.label, x.teacherName].filter(Boolean).join(' · ');
const signed = (n) => (n < 0 ? `−${fmtNum(-n)}` : fmtNum(n));

function SpendForm({ today, onClose, onSaved }) {
  const toast = useToast();
  const { data: staff } = useFetch(() => api.get('/teachers'), []);
  const [f, setF] = useState({ amount: '', kind: '', method: 'cash', date: today, note: '', teacherId: '' });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const n = Number(f.amount) || 0;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/payments/expenses', { ...f, teacherId: f.kind === 'salary' ? f.teacherId : '' });
      toast.success(t('Chiqim yozildi: {0}', money(n)));
      onSaved();
    } catch (err) { toast.error(err.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t("Chiqim qo'shish")} subtitle={t('Kassadan ketgan pul: maosh, ijara, kommunal va boshqalar')} onClose={onClose} />
      <div className="modal-body fields">
        <Field label={t('Summa')}>
          <input className="input num" inputMode="numeric" value={shownDigits(f.amount)} onChange={(e) => set('amount', digits(e.target.value))} placeholder="0" autoComplete="off" />
        </Field>
        <MethodPicker name="kind" legend={t('Nima uchun')} options={SPEND} value={f.kind} onChange={(v) => set('kind', v)} />
        {f.kind === 'salary' && staff?.length > 0 && (
          <Field label={t('Kimga')}>
            <select className="select" value={f.teacherId} onChange={(e) => set('teacherId', e.target.value)}>
              <option value="">{t("Ro'yxatda yo'q (izohga yozing)")}</option>
              {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </Field>
        )}
        <MethodPicker options={SPEND_METHODS} value={f.method} onChange={(v) => set('method', v)} />
        <Field label={t('Sana')}><input className="input" type="date" value={f.date} max={today} onChange={(e) => set('date', e.target.value)} /></Field>
        <Field label={t('Izoh (ixtiyoriy)')}>
          <input className="input" value={f.note} onChange={(e) => set('note', e.target.value)} maxLength={200} autoComplete="off" placeholder={t('Masalan: dekabr ijarasi')} />
        </Field>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !n || !f.kind || !f.date}>{busy ? <span className="spinner" /> : <Check size={19} />}{n ? t('{0} yozish', money(n)) : t('Yozish')}</button>
      </div>
    </form>
  );
}

function SpendList({ list, onCancel }) {
  return list.map((x) => {
    const K = SPEND[x.kind] || SPEND.other;
    return (
      <div key={x.id} className={`rc-row spend ${x.canceled ? 'canceled' : ''}`}>
        <span className="stat-icon tone-absent"><K.icon size={18} /></span>
        <span className="rc-who">
          <b>{spendTitle(x)}</b>
          <span>{[x.note, SPEND_METHODS[x.method]?.label, x.by].filter(Boolean).join(' · ')}</span>
          {x.canceled && <em>{t('Bekor qilingan')}</em>}
        </span>
        <b className="num">−{fmtNum(x.amount)}</b>
        {!x.canceled && <button type="button" className="icon-btn plain sm" onClick={() => onCancel(x)} aria-label={t('{0}: bekor qilish', spendTitle(x))}><X size={17} /></button>}
      </div>
    );
  });
}

function Cash() {
  const toast = useToast();
  const [month, setMonth] = useState('');
  const { data, loading, reload } = useFetch(() => api.get(`/payments/cash?month=${month}`), [month]);
  const [view, setView] = useState('in'); // in — kirim, out — chiqim
  const [method, setMethod] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [adding, setAdding] = useState(false);
  const [undo, setUndo] = useState(null);
  const [undoing, setUndoing] = useState(false);
  if (!data) return <Skeleton h={420} style={{ borderRadius: 18 }} />;
  const list = data.list.filter((x) => !method || x.method === method);
  const days = [...new Set(list.map((x) => x.day))];
  const outDays = [...new Set(data.expenses.map((x) => x.date))];
  const paidCount = data.list.filter((x) => x.status === 'done').length;
  const spentCount = data.expenses.filter((x) => !x.canceled).length;
  const csv = () => (view === 'out'
    ? saveCsv(`chiqim-${data.month}`, [
      [t('Sana'), t('Nima uchun'), t('Kimga'), t("To'lov usuli"), t("Summa, so'm"), t('Izoh'), t('Holat'), t('Kiritdi')],
      ...data.expenses.map((x) => [x.date, SPEND[x.kind]?.label || '', x.teacherName, SPEND_METHODS[x.method]?.label || '', x.amount, x.note, x.canceled ? t('Bekor qilingan') : t('Yozilgan'), x.by]),
    ])
    : saveCsv(`kassa-${data.month}`, [
      [t('Sana'), t('Chek'), t("O'quvchi"), t('Guruh'), t('Oy'), t("To'lov usuli"), t("Summa, so'm"), t('Holat'), t('Qabul qildi')],
      ...data.list.map((x) => [x.day, x.no || '', x.studentName, x.groupName, x.months.map((m) => monthLabel(m.month)).join(', '), METHODS[x.method]?.label || '', x.amount ?? '', x.status === 'canceled' ? t('Bekor qilingan') : t('Qabul qilingan'), x.by]),
    ]));
  const cancel = async () => {
    setUndoing(true);
    try {
      await api.del(`/payments/expenses/${undo.id}`);
      toast.success(t('Chiqim bekor qilindi'));
      setUndo(null);
      reload(true);
    } catch (e) { toast.error(e.message); }
    finally { setUndoing(false); }
  };
  const pick = (v) => { setView(v); setMethod(''); };
  return (
    <>
      <section className="card pays-sum">
        <MonthNav month={data.month} current={data.current} onChange={setMonth} note={t('Shu oyda tushgan va ketgan pul')} />
        <div className="pays-nums cash-nums">
          <div className="paid"><span>{t('Kirim')}</span><b>{fmtNum(data.total)}</b><span>{data.month === data.current ? t('Bugun {0}', fmtNum(data.todayTotal)) : t('{0} ta chek', paidCount)}</span></div>
          <div className="due"><span>{t('Chiqim')}</span><b>{fmtNum(data.spent)}</b><span>{t('{0} ta chiqim', spentCount)}</span></div>
          <div className={`net ${data.net < 0 ? 'minus' : ''}`}><span>{t('Qoldiq')}</span><b>{signed(data.net)}</b><span>{t('Naqd pul: {0}', signed(data.cashNet))}</span></div>
        </div>
        {view === 'in' && data.byMethod.length > 0 && (
          <div className="cash-methods">
            {data.byMethod.map((m) => {
              const { label, icon: Icon } = METHODS[m.method];
              const on = method === m.method;
              return (
                <button key={m.method} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => setMethod(on ? '' : m.method)}>
                  <span><Icon size={17} />{label}<em>{t('{0} ta', m.count)}</em></span><b className="num">{fmtNum(m.amount)}</b>
                  <i aria-hidden><i style={{ width: `${data.total ? (m.amount / data.total) * 100 : 0}%` }} /></i>
                </button>
              );
            })}
          </div>
        )}
      </section>
      <div className="cash-bar">
        <div className="chips" role="group" aria-label={t('Kassa')}>
          {/* Son plitkalardagi bilan bir xil: bekor qilinganlar sanalmaydi */}
          <button type="button" className={`chip ${view === 'in' ? 'on' : ''}`} aria-pressed={view === 'in'} onClick={() => pick('in')}>{method ? METHODS[method].label : t('Kirim')}<span>{list.filter((x) => x.status === 'done').length}</span></button>
          <button type="button" className={`chip ${view === 'out' ? 'on' : ''}`} aria-pressed={view === 'out'} onClick={() => pick('out')}>{t('Chiqim')}<span>{spentCount}</span></button>
        </div>
        {canSaveFiles && (view === 'out' ? data.expenses : data.list).length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={csv}><Download size={15} />Excel</button>}
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Plus size={16} />{t('Chiqim yozish')}</button>
      </div>
      <div className={`card acc-list ${loading ? 'busy' : ''}`}>
        {view === 'out'
          ? (!data.expenses.length
            ? <Empty icon={Banknote} title={t('Bu oyda chiqim yozilmagan')} text={t("Maosh, ijara yoki boshqa xarajatni «Chiqim yozish» tugmasi bilan kiriting: qoldiq o'zi hisoblanadi")} />
            : outDays.map((d) => (
              <div key={d} className="rc-day"><h3>{fmtDate(d)}{d === data.today && ` · ${t('Bugun').toLowerCase()}`}</h3><SpendList list={data.expenses.filter((x) => x.date === d)} onCancel={setUndo} /></div>
            )))
          : (!list.length ? <Empty icon={Banknote} title={t("Bu oyda pul tushmagan")} /> : days.map((d) => (
            <div key={d} className="rc-day"><h3>{fmtDate(d)}{d === data.today && ` · ${t('Bugun').toLowerCase()}`}</h3><ReceiptList list={list.filter((x) => x.day === d)} onOpen={setReceipt} who /></div>
          )))}
      </div>
      <ReceiptSheet receipt={receipt} onClose={() => setReceipt(null)} />
      <Sheet open={adding} onClose={() => setAdding(false)} label={t("Chiqim qo'shish")}>
        {adding && <SpendForm today={data.today} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setView('out'); reload(true); }} />}
      </Sheet>
      <Confirm open={!!undo} onClose={() => setUndo(null)} onConfirm={cancel} loading={undoing} confirmText={t("Ha, bekor qilish")} cancelText={t("Yo'q")} title={t('Chiqimni bekor qilasizmi?')}
        text={undo && t("{0}: {1} hisobdan chiqadi. Ro'yxatda «bekor qilingan» bo'lib qoladi.", spendTitle(undo), money(undo.amount))} />
    </>
  );
}

/* ───────────── Qarzdorlarga eslatma ───────────── */

/** Telegram xabari (HTML) oddiy matn bo'lib ko'rinadi */
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\u2063/g, '');

function RemindForm({ month, onClose }) {
  const toast = useToast();
  const { data, error, reload } = useFetch(() => api.get(`/payments/remind?month=${month}`), [month]);
  const [busy, setBusy] = useState(false);
  const head = <SheetHead title={t('Qarzdorlarga eslatma')} subtitle={monthLabel(month)} onClose={onClose} />;
  if (!data) {
    return <>{head}<div className="modal-body">{error ? <Empty icon={WifiOff} title={t("Ma'lumot yuklanmadi")} text={error} /> : <Skeleton h={260} style={{ borderRadius: 14 }} />}</div></>;
  }
  const ready = data.list.filter((x) => x.chats && !x.recent);
  const done = data.list.filter((x) => x.chats && x.recent);
  const call = data.list.filter((x) => !x.chats);
  const send = async () => {
    setBusy(true);
    try {
      const r = await api.post('/payments/remind', { month });
      toast.success(t('Eslatma {0} ta ota-onaga yuborildi', r.chats));
      onClose();
    } catch (e) { toast.error(e.message); setBusy(false); reload(true); }
  };
  return (
    <>
      {head}
      <div className="modal-body remind">
        {!data.bot && (
          <div className="remind-warn">
            <Send size={19} />
            <span><b>{t('Telegram bot ulanmagan')}</b>{t("Eslatma ota-onaga Telegram bot orqali boradi. Uni «Telegram bot» bo'limida ulang.")}</span>
            <Link to="/telegram" className="btn btn-secondary btn-sm" onClick={onClose}>{t('Ulash')}</Link>
          </div>
        )}
        <section className="remind-part">
          <h3><Send size={17} />{t('Telegram orqali boradi')}<span>{ready.length}</span></h3>
          {ready.length > 0 ? (
            <ul>{ready.map((x) => <li key={x.id}><div><b>{x.name}</b><span>{x.groupName}</span></div><em>{money(x.left)}</em></li>)}</ul>
          ) : <p className="muted">{done.length ? t('Hammasiga bugun eslatilgan') : t("Qarzdorlarning ota-onasi hali Telegram botga ulanmagan")}</p>}
          {done.length > 0 && <p className="muted remind-done">{t("{0} ta o'quvchining ota-onasiga bugun eslatilgan, ertaga qayta yuborsa bo'ladi", done.length)}</p>}
        </section>
        {data.preview && (
          <figure className="tg-preview">
            <figcaption>{t("Ota-ona ko'radigan xabar")}</figcaption>
            <p>{plain(data.preview)}</p>
          </figure>
        )}
        {call.length > 0 && (
          <section className="remind-part">
            <h3><Phone size={17} />{t("Telegram'da yo'q: qo'ng'iroq qiling")}<span>{call.length}</span></h3>
            <ul>
              {call.map((x) => (
                <li key={x.id}>
                  <div><b>{x.name}</b><span>{[x.parentName, money(x.left)].filter(Boolean).join(' · ')}</span></div>
                  {x.phones[0] ? <a className="btn btn-secondary btn-sm" href={`tel:${x.phones[0].replace(/[^\d+]/g, '')}`}><Phone size={15} />{x.phones[0]}</a> : <em className="muted">{t("Telefon yozilmagan")}</em>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Yopish')}</button>
        <button type="button" className="btn btn-primary btn-lg" disabled={busy || !data.bot || !ready.length} onClick={send}>{busy ? <span className="spinner" /> : <Send size={18} />}{t('Yuborish')}</button>
      </div>
    </>
  );
}

/* ───────────── Ota-ona yuborgan to'lovlar ───────────── */

function Pending({ list, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [reject, setReject] = useState(null);
  const decide = async (x, status) => {
    setBusy(x.id);
    try {
      await api.put(`/payments/${x.id}`, { status });
      toast.success(status === 'approved' ? t("{0}: to'lov tasdiqlandi", x.studentName) : t("{0}: to'lov rad etildi", x.studentName));
      setReject(null);
      onDone();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(''); }
  };
  if (!list.length) return null;
  return (
    <section className="card pend">
      <h2><Hourglass size={18} />{t("{0} ta to'lov tekshirishni kutyapti", list.length)}</h2>
      {list.map((x) => (
        <div key={x.id}>
          <div><b>{x.studentName}{x.groupName && ` · ${x.groupName}`}</b><span>{money(x.amount)} · {METHODS[x.method]?.label}{x.note && ` · ${x.note}`}</span></div>
          <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => setReject(x)}>{t('Rad etish')}</button>
          <button type="button" className="btn btn-pay" disabled={!!busy} onClick={() => decide(x, 'approved')}>{busy === x.id ? <span className="spinner" /> : <Check size={17} />}{t('Tasdiqlash')}</button>
        </div>
      ))}
      <Confirm open={!!reject} onClose={() => setReject(null)} onConfirm={() => decide(reject, 'rejected')} loading={!!busy} confirmText={t('Rad etish')} title={t("To'lov tushmaganmi?")}
        text={reject && t("{0} yuborgan {1} hisobga qo'shilmaydi. Ota-ona buni o'z panelida ko'radi.", reject.studentName, money(reject.amount))} />
    </section>
  );
}

/* ───────────── Sahifa ───────────── */

/** To'lovlar (admin): kim to'ladi, kim qarzdor, kassa, narxlar. Qabul qilingan to'lovni o'quvchi va ota-ona darrov ko'radi */
export default function Payments() {
  const [tab, setTab] = useState('month');
  const [month, setMonth] = useState(''); // bo'sh: joriy oy
  const { data, setData, error, loading, reload } = useFetch(() => api.get(`/payments?month=${month}`), [month]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [groupId, setGroupId] = useState('');
  const [sheet, setSheet] = useState(null); // 'fees' | 'details' | 'remind'
  const [pay, setPay] = useState(null);
  const [account, setAccount] = useState(useLocation().state?.open || null);

  const rows = data?.rows || [];
  const groups = useMemo(() => [...new Map(rows.filter((r) => r.groupName).map((r) => [r.groupId, { id: r.groupId, name: r.groupName, kind: r.kind }])).values()], [rows]);
  const mine = rows.filter((r) => (!groupId || r.groupId === groupId) && searchKey(r.name).includes(searchKey(q.trim())));
  const list = mine.filter((r) => inFilter(r, filter));

  if (!data) {
    return error ? <div className="card"><Empty icon={WifiOff} title={t("Ma'lumot yuklanmadi")} text={error} action={<button type="button" className="btn btn-primary" onClick={() => reload()}>{t('Qayta urinish')}</button>} /></div>
      : <div className="stack-v" style={{ gap: 16 }}><Skeleton h={130} style={{ borderRadius: 18 }} /><Skeleton h={420} style={{ borderRadius: 18 }} /></div>;
  }

  const paid = rows.filter((r) => r.paid).length;
  const total = data.got + data.left;
  const patch = (row) => setData((d) => (row.month === d.month ? { ...d, rows: d.rows.map((r) => (r.id === row.id ? row : r)) } : d));
  const csv = () => saveCsv(`tolovlar-${data.month}`, [
    [t("O'quvchi"), t('Guruh'), t("Oylik, so'm"), t("To'langan, so'm"), t("Qoldi, so'm"), t('Holat'), t("To'lov usuli")],
    ...list.map((r) => [r.name, r.groupName, r.fee ?? '', r.sum, r.left, r.paid ? t("To'langan") : t("To'lanmagan"), r.methods.map((m) => METHODS[m].label).join(', ')]),
  ]);
  const subline = (r) => [
    r.groupName || t('Guruhsiz'),
    r.paid ? (r.free ? '' : [r.sum ? money(r.sum) : '', r.methods.map((m) => METHODS[m].label).join(', '), r.paidAt && fmtDate(r.paidAt)].filter(Boolean).join(' · '))
      : r.left ? (r.sum ? t('yana {0}', money(r.left)) : money(r.left)) : '',
  ].filter(Boolean).join(' · ');

  return (
    <div className="acc-page pays">
      <div className="page-head"><div><h1>{t("To'lovlar")}</h1><p>{t("Qabul qilgan to'lovingizni o'quvchi va ota-ona o'z panelida darrov ko'radi")}</p></div></div>

      <div className="pays-bar-top">
        <div className="tabs">
          <button type="button" className={`tab ${tab === 'month' ? 'active' : ''}`} onClick={() => setTab('month')}>{t('Oylik')}</button>
          <button type="button" className={`tab ${tab === 'cash' ? 'active' : ''}`} onClick={() => setTab('cash')}>{t('Kassa')}</button>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => setSheet('fees')}><Tags size={16} />{t('Narxlar')}</button>
        <button type="button" className="btn btn-secondary" onClick={() => setSheet('details')}><CreditCard size={16} />{t('Karta')}</button>
      </div>

      <Pending list={data.pending} onDone={() => reload(true)} />

      {tab === 'cash' ? <Cash key={data.got} /> : (
        <>
          {data.noFee > 0 && rows.length > 0 && (
            <button type="button" className="card nofee" onClick={() => setSheet('fees')}>
              <Tags size={20} /><span><b>{t("{0} ta guruhga oylik narx qo'yilmagan", data.noFee)}</b>{t("Narxni kiriting, shunda kim qancha qarzligi o'zi hisoblanadi")}</span><ChevronRight size={18} />
            </button>
          )}
          <section className="card pays-sum">
            <MonthNav month={data.month} current={data.current} onChange={setMonth} />
            <div className="pays-nums">
              <div className="paid"><span>{t("Yig'ildi")}</span><b>{fmtNum(data.got)}</b><span>{t("{0} ta to'lagan", paid)}</span></div>
              <div className="due"><span>{t('Qoldi')}</span><b>{fmtNum(data.left)}</b><span>{t('{0} ta qarzdor', rows.length - paid)}</span></div>
            </div>
            {rows.length > 0 && <div className="pays-bar" aria-hidden><div style={{ width: `${total ? (data.got / total) * 100 : rows.length ? (paid / rows.length) * 100 : 0}%` }} /></div>}
            {data.month <= data.current && rows.some((r) => !r.paid && r.left > 0) && (
              <button type="button" className="btn btn-secondary pays-remind" onClick={() => setSheet('remind')}><BellRing size={17} />{t('Qarzdorlarga eslatma')}</button>
            )}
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
                <GroupOptions groups={groups} />
              </select>
            )}
            {canSaveFiles && rows.length > 0 && <button type="button" className="btn btn-secondary pays-csv" onClick={csv}><Download size={16} />Excel</button>}
          </div>

          <div className={`card acc-list ${loading ? 'busy' : ''}`}>
            {list.map((r) => (
              <div key={r.id} className="pay-row">
                <button type="button" className="pay-open" onClick={() => setAccount(r.id)} aria-label={t("{0}: to'lovlari", r.name)}>
                  <Avatar name={r.name} />
                  <div className="pay-who"><b>{r.name}</b><span>{subline(r)}</span><PaymentBadge payment={r} /></div>
                </button>
                {r.paid
                  ? <button type="button" className="icon-btn plain" onClick={() => setAccount(r.id)} aria-label={t("{0}: to'lovlari", r.name)}><ChevronRight size={18} /></button>
                  : <button type="button" className="btn btn-pay" onClick={() => setPay(r)} aria-label={t("{0}: to'landi deb belgilash", r.name)}><Check size={17} />{t("To'landi")}</button>}
              </div>
            ))}
            {!list.length && (
              !rows.length ? <Empty icon={GraduationCap} title={t("Bu oyda o'quvchi yo'q")} />
                : filter === 'due' && !mine.some((r) => !r.paid) && mine.length ? <Empty icon={BadgeCheck} title={t("Hamma to'lagan")} text={t("Bu oy uchun qarzdor yo'q")} />
                  : <Empty icon={SearchX} title={t('Hech kim topilmadi')} text={t("Qidiruv yoki filtrni o'zgartirib ko'ring")} />
            )}
          </div>
        </>
      )}

      <Sheet open={!!account} onClose={() => setAccount(null)} label={t("To'lovlar")}>
        {account && <StudentAccount key={account} id={account} onClose={() => setAccount(null)} onChanged={() => reload(true)} onPay={(s) => { setAccount(null); setPay(s); }} />}
      </Sheet>
      <PaySheet student={pay} onClose={() => setPay(null)} onSaved={(row) => { patch(row); reload(true); }} />
      <Sheet open={sheet === 'fees'} onClose={() => setSheet(null)} label={t('Oylik narxlar')}>{sheet === 'fees' && <FeesForm onClose={() => setSheet(null)} onSaved={() => reload(true)} />}</Sheet>
      <Sheet open={sheet === 'details'} onClose={() => setSheet(null)} label={t("Qanday to'lanadi")}>{sheet === 'details' && <DetailsForm onClose={() => setSheet(null)} />}</Sheet>
      <Sheet open={sheet === 'remind'} onClose={() => setSheet(null)} label={t('Qarzdorlarga eslatma')}>{sheet === 'remind' && <RemindForm month={data.month} onClose={() => setSheet(null)} />}</Sheet>
    </div>
  );
}
