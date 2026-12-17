import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Bot, CheckCircle2, XCircle, RefreshCw, KeyRound, Bell, Users, MessageSquare, ExternalLink } from 'lucide-react';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { Empty, Field, Skeleton, Stat, Switch, fmtTime, useFetch } from '../components/ui';

const TYPE_LABEL = { attendance: 'Davomat', activity: 'Faollik', coins: 'Coin', report: 'Hisobot', exam: 'Imtihon', reward: "Sovg'a", info: 'Xabar' };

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
      toast.success(res.status.connected ? `Bot ulandi: @${res.status.botUsername}` : 'Bot tokeni olib tashlandi');
      setToken('');
      reload(true);
      refresh();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const toggleInstant = async (v) => {
    try { await api.put('/telegram', { instantNotify: v }); reload(true); toast.success(v ? 'Real vaqt xabarlari yoqildi' : "Real vaqt xabarlari o'chirildi"); }
    catch (e) { toast.error(e.message); }
  };

  const restart = async () => {
    const res = await api.post('/telegram/restart');
    toast[res.status.connected ? 'success' : 'error'](res.status.connected ? 'Bot qayta ishga tushdi' : res.status.lastError || 'Ulanib bo\'lmadi');
    reload(true);
  };

  if (!data) return <Skeleton h={400} />;
  const { status, settings, logs, stats } = data;

  return (
    <>
      <div className="page-head">
        <div><h1>Telegram bot</h1><p>Ota-onalarga davomat, faollik, coin va reyting haqida real vaqtda xabar yuborish</p></div>
        <div className="page-actions">
          {status.botUsername && <a className="btn btn-secondary" href={`https://t.me/${status.botUsername}`} target="_blank" rel="noreferrer"><ExternalLink size={16} />Botni ochish</a>}
          {status.hasToken && <button className="btn btn-secondary" onClick={restart}><RefreshCw size={16} />Qayta ulash</button>}
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <Stat icon={Bot} tone={status.connected ? 'present' : 'absent'} label="Holat" value={status.connected ? 'Ishlayapti' : status.hasToken ? 'Xato' : 'Ulanmagan'} hint={status.botUsername ? `@${status.botUsername}` : 'Token kiritilmagan'} />
        <Stat icon={Users} tone="tg" label="Ulangan ota-onalar" value={stats.linkedParents} hint="Jami obunachilar" />
        <Stat icon={CheckCircle2} tone="present" label="Yuborilgan" value={stats.sent} hint="Muvaffaqiyatli xabarlar" />
        <Stat icon={XCircle} tone="absent" label="Xatolar" value={stats.failed} hint="Yetkazilmagan xabarlar" />
      </div>

      <div className="grid grid-2" style={{ marginBottom: 18, alignItems: 'start' }}>
        <div className="card">
          <div className="card-head"><div><h3>Bot sozlamalari</h3><p>@BotFather dan olingan token</p></div><KeyRound size={18} className="subtle" /></div>
          <div className="card-body stack-v" style={{ gap: 16 }}>
            {status.lastError && <div className="badge absent" style={{ height: 'auto', padding: '8px 12px', whiteSpace: 'normal' }}>{status.lastError}</div>}
            {settings.tokenMasked && (
              <div className="row between" style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div><div className="subtle" style={{ fontSize: 12 }}>Joriy token {settings.fromEnv && '(.env fayldan)'}</div><code style={{ fontWeight: 700 }}>{settings.tokenMasked}</code></div>
                <span className={`badge ${status.connected ? 'present' : 'absent'}`}><span className="dot" />{status.connected ? 'Faol' : 'Nofaol'}</span>
              </div>
            )}
            <form className="stack-v" onSubmit={saveToken}>
              <Field label={settings.tokenMasked ? 'Yangi token' : 'Bot tokeni'}>
                <input className="input" value={token} onChange={(e) => setToken(e.target.value)} placeholder="123456789:AAH..." autoComplete="off" />
              </Field>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-tg" disabled={saving || !token.trim()}>{saving ? <span className="spinner" /> : <Send size={16} />}Saqlash va ulash</button>
                {settings.tokenMasked && !settings.fromEnv && (
                  <button type="button" className="btn btn-ghost" onClick={async () => { await api.put('/telegram', { botToken: '' }); reload(true); toast.success("Token o'chirildi"); }}>Tokenni o'chirish</button>
                )}
              </div>
            </form>
            <div className="divider" />
            <div className="row between" style={{ gap: 16 }}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <span className="stat-icon tone-primary" style={{ width: 36, height: 36 }}><Bell size={17} /></span>
                <div>
                  <b>Real vaqt xabarlari</b>
                  <p className="muted" style={{ fontSize: 12.5 }}>O'qituvchi davomat, faollik yoki coin belgilaganda ota-onaga darhol xabar boradi. O'chirilsa, faqat "Hisobot yuborish" tugmasi orqali yuboriladi.</p>
                </div>
              </div>
              <Switch checked={settings.instantNotify} onChange={toggleInstant} label="Real vaqt xabarlari" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>Qanday ulash kerak?</h3><p>3 daqiqalik sozlash</p></div></div>
          <div className="card-body">
            <ol className="stack-v" style={{ paddingLeft: 0, margin: 0, listStyle: 'none', gap: 14 }}>
              {[
                ['Bot yarating', <>Telegramda <a className="link" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a> ga <code>/newbot</code> yuboring va bot nomini kiriting.</>],
                ['Tokenni kiriting', "BotFather bergan tokenni chap tomondagi maydonga qo'yib, \"Saqlash va ulash\" ni bosing."],
                ['Login va parolni bering', <><Link className="link" to="/parents">Ota-onalar</Link> bo'limida hisob oching va login-parolini ota-onaga yuboring.</>],
                ['Ota-ona botga kiradi', "Botda /start bosib, shu login va parolni yozadi. Shundan keyin hamma xabar darhol boradi. Farzandining logini bilan kirsa ham bo'ladi."],
              ].map(([t, d], i) => (
                <li key={i} className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
                  <span className="rank-num" style={{ background: 'var(--tg-bg)', color: 'var(--tg)', flexShrink: 0 }}>{i + 1}</span>
                  <div><b>{t}</b><p className="muted" style={{ fontSize: 13 }}>{d}</p></div>
                </li>
              ))}
            </ol>
            <div className="divider" style={{ margin: '18px 0 14px' }} />
            <div className="section-title">Ota-onalar uchun bot buyruqlari</div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {['📅 Bugun', '🗓 Hafta', '📆 Oy', '🥇 Imtihonlar', '📊 Natijalar', '📈 Reyting', "📋 Ma'lumot", '🏆 Leaderboard', "🎁 Sovg'alar", '🚪 Chiqish'].map((c) => <span key={c} className="badge">{c}</span>)}
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head" style={{ paddingBottom: 14 }}><div><h3>Xabarlar jurnali</h3><p>Oxirgi 100 ta yuborilgan xabar</p></div><button className="icon-btn sm" onClick={() => reload(true)} aria-label="Yangilash"><RefreshCw size={15} /></button></div>
        {logs.length === 0 ? <Empty icon={MessageSquare} title="Hali xabar yuborilmagan" text="Ota-onalar ulangandan so'ng bu yerda yuborilgan xabarlar ko'rinadi" /> : (
          <div className="table-wrap" style={{ borderTop: '1px solid var(--border)' }}>
            <table className="table responsive">
              <thead><tr><th>Vaqt</th><th>O'quvchi</th><th>Turi</th><th>Holat</th><th className="hide-sm">Xabar</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="subtle" data-label="Vaqt" style={{ whiteSpace: 'nowrap' }}>{fmtTime(l.createdAt)}</td>
                    <td data-label="O'quvchi" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{l.studentName || '—'}</td>
                    <td data-label="Turi"><span className="badge primary" style={{ alignSelf: 'flex-start' }}>{TYPE_LABEL[l.type] || l.type}</span></td>
                    <td data-label="Holat" style={{ alignItems: 'flex-start' }}>{l.status === 'sent' ? <span className="badge present">Yuborildi</span> : <span className="badge absent" title={l.error}>Xato</span>}</td>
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
