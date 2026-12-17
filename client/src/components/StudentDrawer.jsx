import { useEffect, useState } from 'react';
import { Check, X, Send, Pencil, Trash2, Phone, Unlink, Star } from 'lucide-react';
import { t } from '../i18n';
import { api } from '../api';
import { useToast } from '../context';
import { Avatar, Coin, Confirm, Skeleton, StatusBadge, fmtDate, fmtTime, monthName } from './ui';
import { PaymentBadge } from './Payment';
import { StudentForm } from './Forms';
import { CredentialsCard } from './Credentials';

export default function StudentDrawer({ studentId, onClose, onChanged }) {
  const toast = useToast();
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('attendance');
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [unpay, setUnpay] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => api.get(`/students/${studentId}`).then(setS).catch((e) => { toast.error(e.message); onClose(); });

  useEffect(() => {
    if (!studentId) return;
    setS(null);
    setTab('attendance');
    load();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  if (!studentId) return null;

  const unlink = async (chatId) => {
    await api.del(`/students/${s.id}/parents/${chatId}`);
    toast.success(t('Ota-ona uzildi'));
    load(); onChanged?.();
  };
  const report = async () => {
    setBusy(true);
    try { await api.post(`/students/${s.id}/report`); toast.info(t('Hisobot ota-onaga yuborildi')); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  const setPaid = async (paid) => {
    setBusy(true);
    try {
      const payment = await api.put('/payments', { studentId: s.id, month: s.payment.month, paid });
      setS((x) => ({ ...x, payment }));
      setUnpay(false);
      toast.success(paid ? t("To'landi deb belgilandi") : t("To'lov bekor qilindi"));
      onChanged?.();
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/students/${s.id}`); toast.success(t("O'quvchi o'chirildi")); onChanged?.(); onClose(); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={t("O'quvchi ma'lumotlari")}>
        <div className="drawer-head">
          {s ? <Avatar name={s.name} size="lg" /> : <Skeleton h={56} w={56} style={{ borderRadius: '50%' }} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            {s ? <>
              <h2 style={{ fontSize: 19, fontWeight: 800 }}>{s.name}</h2>
              <div className="row" style={{ gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                <span className="badge primary">{s.groupName}</span>
                {s.rank && <span className="badge coin">{t("🏆 {0}-o'rin / {1}", s.rank, s.total)}</span>}
              </div>
            </> : <Skeleton h={40} />}
          </div>
          <button className="icon-btn plain" onClick={onClose} aria-label={t('Yopish')}><X size={19} /></button>
        </div>

        <div className="drawer-body">
          {!s ? <Skeleton h={300} /> : <>
            <div className="mini-stats">
              <div className="mini-stat"><span>{t('Coinlar')}</span><b><Coin value={s.coins} size={20} /></b></div>
              <div className="mini-stat"><span>{t('Davomat (30 kun)')}</span><b>{s.attendance.rate != null ? `${s.attendance.rate}%` : '—'}</b></div>
              <div className="mini-stat"><span>{t("O'rtacha faollik")}</span><b className="row" style={{ gap: 4 }}>{s.activityAvg ?? '—'}{s.activityAvg != null && <Star size={16} fill="#f5a524" color="#f5a524" />}</b></div>
            </div>

            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <span className="badge present"><span className="dot" />{t('Keldi: {0}', s.attendance.present)}</span>
              <span className="badge excused"><span className="dot" />{t('Sababli: {0}', s.attendance.excused)}</span>
              <span className="badge absent"><span className="dot" />{t('Sababsiz: {0}', s.attendance.absent)}</span>
            </div>

            {s.payment && (
              <div className="pay-line">
                <div><span>{t('{0} oyligi', monthName(s.payment.month))}</span><PaymentBadge payment={s.payment} /></div>
                {s.payment.paid
                  ? <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setUnpay(true)}>{t('Bekor qilish')}</button>
                  : <button type="button" className="btn btn-pay btn-sm" disabled={busy} onClick={() => setPaid(true)}><Check size={15} />{t("To'landi")}</button>}
              </div>
            )}

            <CredentialsCard student={s} onUpdated={(a) => { setS((x) => ({ ...x, login: a.login, hasPassword: a.hasPassword })); onChanged?.(); }} />

            {s.parents.length > 0 && (
              <div>
                <div className="row between" style={{ marginBottom: 6 }}>
                  <div className="section-title" style={{ margin: 0 }}>{t('Botdagi ota-onalar')}</div>
                  <button className="btn btn-tg btn-sm" onClick={report} disabled={busy}><Send size={14} />{t('Hisobot yuborish')}</button>
                </div>
                <div className="timeline">
                  {s.parents.map((p) => (
                    <div key={p.chatId} className="tl-item">
                      <Avatar name={p.name || t('Ota-ona')} size="sm" color="#229ed9" />
                      <div style={{ minWidth: 0 }}><b>{p.name || t('Ota-ona')}</b>{p.username && <span className="subtle"> @{p.username}</span>}<div className="subtle" style={{ fontSize: 12 }}>{t('Kirgan: {0}', fmtTime(p.linkedAt))}</div></div>
                      <button className="icon-btn sm plain" style={{ marginLeft: 'auto' }} title={t('Botdan chiqarish')} onClick={() => unlink(p.chatId)}><Unlink size={15} /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="section-title">{t("Ma'lumotlar")}</div>
              <dl className="kv">
                <dt>{t('Telefon')}</dt><dd>{s.phone || '—'}</dd>
                <dt>{t('Ota-ona')}</dt><dd>{s.parentName || '—'}</dd>
                <dt>{t('Ota-ona tel.')}</dt><dd>{s.parentPhone ? <a className="link row" style={{ gap: 6, display: 'inline-flex' }} href={`tel:${s.parentPhone.replace(/\s/g, '')}`}><Phone size={13} />{s.parentPhone}</a> : '—'}</dd>
                {s.birthDate && <><dt>{t("Tug'ilgan sana")}</dt><dd>{fmtDate(s.birthDate)} {s.birthDate.slice(0, 4)}</dd></>}
                {s.note && <><dt>{t('Izoh')}</dt><dd>{s.note}</dd></>}
              </dl>
            </div>

            <div>
              <div className="tabs" style={{ marginBottom: 12 }}>
                {[['attendance', t('Davomat')], ['coins', t('Coinlar')], ['notifications', t('Xabarlar')]].map(([k, l]) => (
                  <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>
                ))}
              </div>
              {tab === 'attendance' && (
                <div className="timeline">
                  {s.history.attendance.length === 0 && <p className="subtle">{t("Davomat yo'q")}</p>}
                  {s.history.attendance.slice(0, 20).map((a) => {
                    const act = s.history.activity.find((x) => x.date === a.date);
                    return (
                      <div key={a.id} className="tl-item">
                        <StatusBadge status={a.status} />
                        {act && <span className="row" style={{ gap: 3, fontSize: 12.5, fontWeight: 700 }}><Star size={13} fill="#f5a524" color="#f5a524" />{act.score}/5</span>}
                        {a.note && <span className="subtle" style={{ fontSize: 12.5 }}>{a.note}</span>}
                        <span className="when">{fmtDate(a.date)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {tab === 'coins' && (
                <div className="timeline">
                  {s.history.coins.length === 0 && <p className="subtle">{t("Coin amallari yo'q")}</p>}
                  {s.history.coins.map((c) => (
                    <div key={c.id} className="tl-item">
                      <span className={`badge ${c.amount > 0 ? 'present' : 'absent'} num`} style={{ minWidth: 44, justifyContent: 'center' }}>{c.amount > 0 ? '+' : ''}{c.amount}</span>
                      <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600 }}>{t(c.reason) || t('Izohsiz')}</div>{c.by && <div className="subtle" style={{ fontSize: 12 }}>{c.by}</div>}</div>
                      <span className="when">{fmtTime(c.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}
              {tab === 'notifications' && (
                <div className="timeline">
                  {s.history.notifications.length === 0 && <p className="subtle">{t('Hali xabar yuborilmagan')}</p>}
                  {s.history.notifications.map((n) => (
                    <div key={n.id} className="tl-item" style={{ alignItems: 'flex-start' }}>
                      <span className={`badge ${n.status === 'sent' ? 'tg' : 'absent'}`}>{n.status === 'sent' ? t('Yuborildi') : t('Xato')}</span>
                      <div style={{ fontSize: 12.5, whiteSpace: 'pre-line', color: 'var(--text-2)' }} dangerouslySetInnerHTML={{ __html: n.text.replace(/<(?!\/?(b|i)>)[^>]*>/g, '') }} />
                      <span className="when">{fmtTime(n.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="row" style={{ gap: 10, marginTop: 'auto' }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEdit(true)}><Pencil size={16} />{t('Tahrirlash')}</button>
              <button className="btn btn-ghost" style={{ color: 'var(--absent)' }} onClick={() => setDel(true)}><Trash2 size={16} />{t("O'chirish")}</button>
            </div>
          </>}
        </div>
      </aside>

      <StudentForm open={edit} student={s} onClose={() => setEdit(false)} onSaved={() => { load(); onChanged?.(); }} />
      <Confirm open={unpay} onClose={() => setUnpay(false)} onConfirm={() => setPaid(false)} loading={busy}
        title={t("To'lovni bekor qilasizmi?")} confirmText={t("Ha, to'lanmagan")} text={s?.payment && t("{0} {1} uchun yana «To'lanmagan» bo'lib qoladi.", s.name, monthName(s.payment.month))} />
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={remove} loading={busy}
        title={t("O'quvchini o'chirish")} text={s && t("{0} ro'yxatdan o'chiriladi va ota-onasiga xabarlar yuborilmaydi. Davom etasizmi?", s.name)} />
    </>
  );
}
