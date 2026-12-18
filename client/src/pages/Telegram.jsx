import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Bot, CheckCircle2, XCircle, RefreshCw, KeyRound, Bell, Users, MessageSquare, ExternalLink } from 'lucide-react';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { rich, t, tServer } from '../i18n';
import { Empty, Field, Skeleton, Stat, Switch, fmtTime, useFetch } from '../components/ui';

const TYPE_LABEL = { attendance: t('Davomat'), activity: t('Faollik'), coins: t('Coin'), report: t('Hisobot'), exam: t('Imtihon'), reward: t("Sovg'a"), payment: t("To'lov"), mark: t('Baho'), news: t("E'lon"), info: t('Xabar') };

export default function Telegram() {
  const toast = useToast();
  const { refresh } = useAuth();
  const { data, reload } = useFetch(() => api.get('/telegram'), []);
  const [token, setToken] = useState('');
  const [saving, setSaving] = useState(false);

  const saveToken = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/telegram', { botToken: token });
      toast.success(res.status.connected ? t('Bot ulandi: @{0}', res.status.botUsername) : t('Bot tokeni olib tashlandi'));
      setToken('');
      reload(true);
      refresh();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const toggleInstant = async (v) => {
    try { await api.put('/telegram', { instantNotify: v }); reload(true); toast.success(v ? t('Real vaqt xabarlari yoqildi') : t("Real vaqt xabarlari o'chirildi")); }
    catch (e) { toast.error(e.message); }
  };

  const restart = async () => {
    const res = await api.post('/telegram/restart');
    toast[res.status.connected ? 'success' : 'error'](res.status.connected ? t('Bot qayta ishga tushdi') : res.status.lastError || t("Ulanib bo'lmadi"));
    reload(true);
  };

  if (!data) return <Skeleton h={400} />;
  const { status, settings, logs, stats } = data;

  return (
    <>
      <div className="page-head">
        <div><h1>{t('Telegram bot')}</h1><p>{t('Ota-onalarga davomat, faollik, coin va reyting haqida real vaqtda xabar yuborish')}</p></div>
        <div className="page-actions">
          {status.botUsername && <a className="btn btn-secondary" href={`https://t.me/${status.botUsername}`} target="_blank" rel="noreferrer"><ExternalLink size={16} />{t('Botni ochish')}</a>}
          {status.hasToken && <button className="btn btn-secondary" onClick={restart}><RefreshCw size={16} />{t('Qayta ulash')}</button>}
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <Stat icon={Bot} tone={status.connected ? 'present' : 'absent'} label={t('Holat')} value={status.connected ? t('Ishlayapti') : status.hasToken ? t('Xato') : t('Ulanmagan')} hint={status.botUsername ? `@${status.botUsername}` : t('Token kiritilmagan')} />
        <Stat icon={Users} tone="tg" label={t('Ulangan ota-onalar')} value={stats.linkedParents} hint={t('Jami obunachilar')} />
        <Stat icon={CheckCircle2} tone="present" label={t('Yuborilgan')} value={stats.sent} hint={t('Muvaffaqiyatli xabarlar')} />
        <Stat icon={XCircle} tone="absent" label={t('Xatolar')} value={stats.failed} hint={t('Yetkazilmagan xabarlar')} />
      </div>

      <div className="grid grid-2" style={{ marginBottom: 18, alignItems: 'start' }}>
        <div className="card">
          <div className="card-head"><div><h3>{t('Bot sozlamalari')}</h3><p>{t('@BotFather dan olingan token')}</p></div><KeyRound size={18} className="subtle" /></div>
          <div className="card-body stack-v" style={{ gap: 16 }}>
            {status.lastError && <div className="badge absent" style={{ height: 'auto', padding: '8px 12px', whiteSpace: 'normal' }}>{tServer(status.lastError)}</div>}
            {settings.tokenMasked && (
              <div className="row between" style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div><div className="subtle" style={{ fontSize: 12 }}>{t('Joriy token')} {settings.fromEnv && t('(.env fayldan)')}</div><code style={{ fontWeight: 700 }}>{settings.tokenMasked}</code></div>
                <span className={`badge ${status.connected ? 'present' : 'absent'}`}><span className="dot" />{status.connected ? t('Faol') : t('Nofaol')}</span>
              </div>
            )}
            <form className="stack-v" onSubmit={saveToken}>
              <Field label={settings.tokenMasked ? t('Yangi token') : t('Bot tokeni')}>
                <input className="input" value={token} onChange={(e) => setToken(e.target.value)} placeholder="123456789:AAH..." autoComplete="off" />
              </Field>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-tg" disabled={saving || !token.trim()}>{saving ? <span className="spinner" /> : <Send size={16} />}{t('Saqlash va ulash')}</button>
                {settings.tokenMasked && !settings.fromEnv && (
                  <button type="button" className="btn btn-ghost" onClick={async () => { await api.put('/telegram', { botToken: '' }); reload(true); toast.success(t("Token o'chirildi")); }}>{t("Tokenni o'chirish")}</button>
                )}
              </div>
            </form>
            <div className="divider" />
            <div className="row between" style={{ gap: 16 }}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <span className="stat-icon tone-primary" style={{ width: 36, height: 36 }}><Bell size={17} /></span>
                <div>
                  <b>{t('Real vaqt xabarlari')}</b>
                  <p className="muted" style={{ fontSize: 12.5 }}>{t("O'qituvchi davomat, faollik yoki coin belgilaganda ota-onaga darhol xabar boradi. O'chirilsa, faqat \"Hisobot yuborish\" tugmasi orqali yuboriladi.")}</p>
                </div>
              </div>
              <Switch checked={settings.instantNotify} onChange={toggleInstant} label={t('Real vaqt xabarlari')} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>{t('Qanday ulash kerak?')}</h3><p>{t('3 daqiqalik sozlash')}</p></div></div>
          <div className="card-body">
            <ol className="stack-v" style={{ paddingLeft: 0, margin: 0, listStyle: 'none', gap: 14 }}>
              {[
                [t('Bot yarating'), rich(t(t('Telegramda {0} ga {1} yuboring va bot nomini kiriting.')), <a className="link" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>, <code>/newbot</code>)],
                [t('Tokenni kiriting'), t("BotFather bergan tokenni chap tomondagi maydonga qo'yib, \"Saqlash va ulash\" ni bosing.")],
                [t('Login va parolni bering'), rich(t(t("{0} bo'limida hisob oching va login-parolini ota-onaga yuboring.")), <Link className="link" to="/parents">{t('Ota-onalar')}</Link>)],
                [t('Ota-ona botga kiradi'), t("Botda /start bosib, shu login va parolni yozadi. Shundan keyin hamma xabar darhol boradi. Farzandining logini bilan kirsa ham bo'ladi.")],
              ].map(([title, text], i) => (
                <li key={i} className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
                  <span className="rank-num" style={{ background: 'var(--tg-bg)', color: 'var(--tg)', flexShrink: 0 }}>{i + 1}</span>
                  <div><b>{title}</b><p className="muted" style={{ fontSize: 13 }}>{text}</p></div>
                </li>
              ))}
            </ol>
            <div className="divider" style={{ margin: '18px 0 14px' }} />
            <div className="section-title">{t('Ota-onalar uchun bot buyruqlari')}</div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {['📒 Kundalik', '🏫 Baholar', '📅 Bugun', '🗓 Hafta', '📆 Oy', '🥇 Imtihonlar', '📊 Natijalar', '📈 Reyting', "📋 Ma'lumot", '🏆 Leaderboard', "🎁 Sovg'alar", '🚪 Chiqish'].map((c) => <span key={c} className="badge">{c}</span>)}
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head" style={{ paddingBottom: 14 }}><div><h3>{t('Xabarlar jurnali')}</h3><p>{t('Oxirgi 100 ta yuborilgan xabar')}</p></div><button className="icon-btn sm" onClick={() => reload(true)} aria-label={t('Yangilash')}><RefreshCw size={15} /></button></div>
        {logs.length === 0 ? <Empty icon={MessageSquare} title={t('Hali xabar yuborilmagan')} text={t("Ota-onalar ulangandan so'ng bu yerda yuborilgan xabarlar ko'rinadi")} /> : (
          <div className="table-wrap" style={{ borderTop: '1px solid var(--border)' }}>
            <table className="table responsive">
              <thead><tr><th>{t('Vaqt')}</th><th>{t("O'quvchi")}</th><th>{t('Turi')}</th><th>{t('Holat')}</th><th className="hide-sm">{t('Xabar')}</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="subtle" data-label={t('Vaqt')} style={{ whiteSpace: 'nowrap' }}>{fmtTime(l.createdAt)}</td>
                    <td data-label={t("O'quvchi")} style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{l.studentName || '—'}</td>
                    <td data-label={t('Turi')}><span className="badge primary" style={{ alignSelf: 'flex-start' }}>{TYPE_LABEL[l.type] || l.type}</span></td>
                    <td data-label={t('Holat')} style={{ alignItems: 'flex-start' }}>{l.status === 'sent' ? <span className="badge present">{t('Yuborildi')}</span> : <span className="badge absent" title={l.error}>{t('Xato')}</span>}</td>
                    <td className="hide-sm hide-xs subtle" style={{ maxWidth: 420, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 12.5 }}>
                      {l.text.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\n+/g, ' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
