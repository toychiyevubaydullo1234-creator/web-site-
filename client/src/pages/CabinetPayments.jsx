import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { BadgeCheck, Check, CircleAlert, Copy, ExternalLink, Hourglass, ReceiptText, Wallet } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { copyText } from '../accounts';
import { useToast } from '../context';
import { Empty, Field, Sheet, SheetHead, Skeleton, monthLabel, monthName, useFetch } from '../components/ui';
import { MethodPicker, PaymentBadge, ReceiptList, ReceiptSheet, digits, fmtNum, money, shownDigits } from '../components/Payment';
import { useReturn } from './StudentPages';

/** «To'lov qildim»: admin tekshirib tasdiqlaydi, shundan keyin yashil bo'ladi */
function ClaimForm({ base, start, onSaved, onClose }) {
  const toast = useToast();
  const [amount, setAmount] = useState(start ? String(start) : '');
  const [method, setMethod] = useState('uzcard');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { onSaved(await api.post(`${base}/payments`, { amount, method, note })); toast.success(t("Yuborildi. Administrator tekshirib tasdiqlaydi")); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <SheetHead title={t("To'lov qildim")} subtitle={t("Administrator pul tushganini tekshiradi va tasdiqlaydi")} onClose={onClose} />
      <div className="modal-body fields">
        <Field label={t("Qancha to'ladingiz")}><input className="input num" inputMode="numeric" value={shownDigits(amount)} onChange={(e) => setAmount(digits(e.target.value))} placeholder="0" autoComplete="off" /></Field>
        <MethodPicker value={method} onChange={setMethod} />
        <Field label={t('Izoh (ixtiyoriy)')} hint={t("Masalan: soat 15:00 da, kartaning oxirgi 4 raqami. To'liq karta raqamini yozmang.")}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} autoComplete="off" />
        </Field>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn btn-secondary btn-lg cancel" onClick={onClose}>{t('Bekor qilish')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !Number(amount)}>{busy ? <span className="spinner" /> : t('Yuborish')}</button>
      </div>
    </form>
  );
}

function HowToPay({ info }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  if (!info.card && !info.link && !info.note) return null;
  const copy = async () => { await copyText(info.card.replace(/\D/g, '')); setCopied(true); toast.success(t('Karta raqami nusxalandi')); setTimeout(() => setCopied(false), 1800); };
  return (
    <div className="card">
      <div className="card-head"><div><h2>{t("Qanday to'lanadi")}</h2></div></div>
      <div className="card-body howto">
        {info.card && (
          <div className="bank-card">
            <span>{t("To'lov kartasi")}</span>
            <code>{info.card}</code>
            <b>{info.cardOwner}</b>
            <button type="button" className="icon-btn" onClick={copy} aria-label={t('Karta raqamini nusxalash')}>{copied ? <Check size={19} /> : <Copy size={19} />}</button>
          </div>
        )}
        {info.link && <a className="btn btn-primary btn-lg" href={info.link} target="_blank" rel="noreferrer"><ExternalLink size={18} />{t("Onlayn to'lash")}</a>}
        {info.note && <p>{info.note}</p>}
      </div>
    </div>
  );
}

/** O'quvchi va ota-ona: qancha to'lash kerak, qanday to'lanadi, oylar va cheklar */
export default function CabinetPayments() {
  const { base, child } = { base: '/student', ...useOutletContext() };
  const { data, setData, error, reload } = useFetch(() => api.get(`${base}/payments`), [base]);
  useReturn(reload);
  const [claim, setClaim] = useState(false);
  const [receipt, setReceipt] = useState(null);
  if (!data) return error ? <div className="card"><Empty icon={Wallet} title={t("Ma'lumot yuklanmadi")} text={error} /></div> : <Skeleton h={420} style={{ borderRadius: 18 }} />;

  const { current: p, months, receipts, info } = data;
  const Icon = p.paid || p.off ? BadgeCheck : CircleAlert;
  const older = data.debt - p.left; // oldingi oylardan qolgan qarz
  return (
    <>
      <div className="page-head"><div><h1>{t("To'lovlar")}</h1><p>{child ? child.name : t("Oylik to'lov va cheklar")}</p></div></div>

      <section className={`pay-hero ${p.paid || p.off ? 'paid' : 'due'}`}>
        <div className="pay-hero-top"><Icon size={22} /><b>{monthLabel(p.month)}</b></div>
        <strong>{p.off ? t("Ta'til, to'lov yo'q") : p.free ? t("Bepul o'qiydi") : p.paid ? t("To'langan") : p.fee == null ? t("To'lanmagan") : money(p.left)}</strong>
        <p>
          {p.paid && !p.free && p.sum > 0 ? t('{0} qabul qilindi', money(p.sum))
            : !p.paid && !p.off && p.fee != null ? (p.sum ? t("Oylik {0}, {1} to'langan", money(p.fee), money(p.sum)) : t("Shu oy uchun to'lash kerak")) : ''}
          {older > 0 && ` ${t('Oldingi oylardan qarz: {0}', money(older))}`}
        </p>
        {p.pending ? <span className="pay-hero-wait"><Hourglass size={17} />{t('{0} tekshirilmoqda', money(p.pending))}</span>
          : (!p.paid && !p.off) || data.debt > 0 ? <button type="button" className="btn btn-lg" onClick={() => setClaim(true)}>{t("To'lov qildim")}</button> : null}
      </section>

      <div className="grid grid-2 pay-cols">
        <div className="stack-v" style={{ gap: 18 }}>
          <HowToPay info={info} />
          <div className="card">
            <div className="card-head"><div><h2>{t("Oylar bo'yicha")}</h2></div></div>
            <div className="card-body pay-months">
              {months.map((m) => (
                <div key={m.month}>
                  <div><b>{monthName(m.month)}</b><span>{m.fee != null && !m.off && !m.free ? `${fmtNum(m.sum)} / ${money(m.fee)}` : m.month.slice(0, 4)}</span></div>
                  <PaymentBadge payment={m} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head" style={{ paddingBottom: 10 }}><div><h2>{t('Cheklar')}</h2></div></div>
          {receipts.length ? <ReceiptList list={receipts} onOpen={setReceipt} /> : <Empty icon={ReceiptText} title={t("Hali chek yo'q")} text={t("To'lov qabul qilinganda cheki shu yerda chiqadi")} />}
        </div>
      </div>

      <Sheet open={claim} onClose={() => setClaim(false)} label={t("To'lov qildim")}>
        {claim && <ClaimForm base={base} start={data.debt || p.left} onClose={() => setClaim(false)} onSaved={(d) => { setData(d); setClaim(false); }} />}
      </Sheet>
      <ReceiptSheet receipt={receipt} onClose={() => setReceipt(null)} />
    </>
  );
}
