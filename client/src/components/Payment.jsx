import { BadgeCheck, CircleAlert } from 'lucide-react';
import { t } from '../i18n';
import { fmtDate, monthName } from './ui';

/** Joriy oy to'lovi: o'quvchi va ota-ona panelining eng tepasida. name: ota-onada qaysi farzandi */
export function PaymentBanner({ payment: p, name }) {
  const Icon = p.paid ? BadgeCheck : CircleAlert;
  return (
    <section className={`pay-banner ${p.paid ? 'paid' : 'due'}`}>
      <Icon size={26} />
      <div>
        <b>{p.paid ? t("Oylik to'langan") : t("Oylik to'lanmagan")}</b>
        <span>{name ? t('{0} · {1} oyi', name, monthName(p.month)) : t("{0} oyi uchun to'lov", monthName(p.month))}</span>
      </div>
      {p.paid && <time dateTime={p.paidAt}>{fmtDate(p.paidAt)}</time>}
    </section>
  );
}

export function PaymentBadge({ payment: p }) {
  return <span className={`badge pay ${p.paid ? 'paid' : 'due'}`}>{p.paid ? t("To'langan") : t("To'lanmagan")}</span>;
}
