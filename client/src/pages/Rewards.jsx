import { useEffect, useMemo, useState } from 'react';
import { Gift, Plus, Pencil, Trash2, Check, X, Package, Inbox, History, HandCoins } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context';
import { Avatar, Coin, Confirm, Empty, Field, Modal, Skeleton, fmtTime, useFetch } from '../components/ui';

export const REWARD_TYPES = {
  gift: { label: "Sovg'a", cls: 'gift' },
  discount: { label: 'Chegirma', cls: 'discount' },
  privilege: { label: 'Imtiyoz', cls: 'privilege' },
};
const EMOJIS = ['🎁', '✏️', '📚', '🎧', '🍕', '🍫', '🎮', '⚽', '👕', '🎓', '💸', '🏷️', '⭐', '🏆', '🎟️', '📱'];

function RewardForm({ open, reward, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setF({
      emoji: reward?.emoji || '🎁', title: reward?.title || '', description: reward?.description || '',
      type: reward?.type || 'gift', cost: reward?.cost || '', stock: reward?.stock ?? '',
    });
  }, [open, reward]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      reward ? await api.put(`/rewards/${reward.id}`, f) : await api.post('/rewards', f);
      toast.success(reward ? "Sovg'a yangilandi" : "Sovg'a qo'shildi");
      onSaved(); onClose();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal open={open} onClose={onClose} wide title={reward ? "Sovg'ani tahrirlash" : "Yangi sovg'a"} subtitle="O'quvchilar coin evaziga oladi"
      footer={<><button className="btn btn-secondary" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary" form="reward-form" disabled={saving}>{saving ? <span className="spinner" /> : 'Saqlash'}</button></>}>
      <form id="reward-form" className="form-grid" onSubmit={submit}>
        <Field label="Belgi" className="full">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {EMOJIS.map((em) => (
              <button type="button" key={em} onClick={() => setF((x) => ({ ...x, emoji: em }))} aria-label={em}
                style={{ width: 40, height: 40, borderRadius: 10, fontSize: 20, border: `2px solid ${f.emoji === em ? 'var(--primary)' : 'var(--border)'}`, background: f.emoji === em ? 'var(--primary-soft)' : 'var(--surface)' }}>{em}</button>
            ))}
          </div>
        </Field>
        <Field label="Nomi *" className="full"><input className="input" value={f.title || ''} onChange={set('title')} placeholder="Masalan: Kurs to'loviga 10% chegirma" required autoFocus /></Field>
        <Field label="Turi">
          <select className="select" value={f.type || 'gift'} onChange={set('type')}>
            {Object.entries(REWARD_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </Field>
        <Field label="Narxi (coin) *"><input className="input num" type="number" min={1} value={f.cost} onChange={set('cost')} required /></Field>
        <Field label="Soni (ombor)" hint="Bo'sh qoldirilsa — cheklanmagan"><input className="input num" type="number" min={0} value={f.stock} onChange={set('stock')} placeholder="∞" /></Field>
        <Field label="Tavsif" className="full"><textarea className="textarea" value={f.description || ''} onChange={set('description')} placeholder="Qisqacha ma'lumot..." /></Field>
      </form>
    </Modal>
  );
}

function GiveModal({ open, rewards, onClose, onDone }) {
  const toast = useToast();
  const students = useFetch(() => (open ? api.get('/students') : Promise.resolve(null)), [open]);
  const [f, setF] = useState({ studentId: '', rewardId: '', note: '' });
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setF({ studentId: '', rewardId: '', note: '' }); setQ(''); } }, [open]);
  const st = students.data?.find((s) => s.id === f.studentId);
  const rw = rewards.find((r) => r.id === f.rewardId);
  const filtered = (students.data || []).filter((s) => s.name.toLowerCase().includes(q.toLowerCase())).slice(0, 50);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/redemptions', f);
      toast.success(`${rw.title} — ${st.name}ga berildi`);
      onDone(); onClose();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Sovg'a berish" subtitle="Coin o'quvchi hisobidan yechiladi va ota-onaga xabar boradi"
      footer={<><button className="btn btn-secondary" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary" form="give-form" disabled={saving || !st || !rw || st.availableCoins < rw.cost}>{saving ? <span className="spinner" /> : 'Berish'}</button></>}>
      <form id="give-form" className="stack-v" style={{ gap: 14 }} onSubmit={submit}>
        <Field label="O'quvchi">
          <input className="input" placeholder="Ism bo'yicha qidirish..." value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="select" size={5} style={{ height: 'auto', padding: 6 }} value={f.studentId} onChange={(e) => setF({ ...f, studentId: e.target.value })} required>
            {filtered.map((s) => <option key={s.id} value={s.id} style={{ padding: '6px 8px', borderRadius: 6 }}>{s.name} · {s.groupName} · {s.availableCoins} coin</option>)}
          </select>
        </Field>
        <Field label="Sovg'a">
          <select className="select" value={f.rewardId} onChange={(e) => setF({ ...f, rewardId: e.target.value })} required>
            <option value="" disabled>Tanlang</option>
            {rewards.filter((r) => r.stock !== 0).map((r) => <option key={r.id} value={r.id}>{r.emoji} {r.title} — {r.cost} coin</option>)}
          </select>
        </Field>
        <Field label="Izoh"><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Ixtiyoriy" /></Field>
        {st && rw && (
          <div className={`badge ${st.availableCoins >= rw.cost ? 'present' : 'absent'}`} style={{ height: 'auto', padding: '8px 12px', whiteSpace: 'normal' }}>
            {st.availableCoins >= rw.cost ? `✓ Yetarli: ${st.availableCoins} coin → qoladi ${st.availableCoins - rw.cost}` : `Coin yetarli emas: ${st.availableCoins} / ${rw.cost}`}
          </div>
        )}
      </form>
    </Modal>
  );
}

function RedemptionRow({ x, onDecide }) {
  const [busy, setBusy] = useState('');
  const decide = async (status) => { setBusy(status); await onDecide(x, status); setBusy(''); };
  const ST = { pending: ['excused', 'Kutilmoqda'], approved: ['present', 'Berildi'], rejected: ['absent', 'Rad etildi'] };
  return (
    <div className="row" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', gap: 14, flexWrap: 'wrap' }}>
      <div className="person" style={{ flex: '1 1 220px' }}>
        <Avatar name={x.studentName || '?'} />
        <div style={{ minWidth: 0 }}>
          <div className="pname">{x.studentName}</div>
          <div className="psub">{x.groupName} · balans: {x.studentCoins} coin</div>
        </div>
      </div>
      <div style={{ flex: '1 1 220px', minWidth: 0 }}>
        <div style={{ fontWeight: 700 }}>{x.emoji} {x.title}</div>
        <div className="subtle" style={{ fontSize: 12.5 }}>{x.source === 'admin' ? 'Admin berdi' : "O'quvchi so'radi"} · {fmtTime(x.createdAt)}{x.note ? ` · ${x.note}` : ''}</div>
      </div>
      <Coin value={x.cost} />
      {x.status === 'pending' ? (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-sm btn-secondary" style={{ color: 'var(--absent)' }} onClick={() => decide('rejected')} disabled={!!busy}><X size={15} />Rad etish</button>
          <button className="btn btn-sm btn-primary" onClick={() => decide('approved')} disabled={!!busy || x.studentCoins < x.cost}>{busy === 'approved' ? <span className="spinner" /> : <Check size={15} />}Tasdiqlash</button>
        </div>
      ) : <span className={`badge ${ST[x.status][0]}`}>{ST[x.status][1]}</span>}
    </div>
  );
}

export default function Rewards() {
  const toast = useToast();
  const rewards = useFetch(() => api.get('/rewards'), []);
  const reds = useFetch(() => api.get('/redemptions'), []);
  const [tab, setTab] = useState('catalog');
  const [form, setForm] = useState({ open: false, reward: null });
  const [give, setGive] = useState(false);
  const [del, setDel] = useState(null);

  const pending = useMemo(() => (reds.data || []).filter((x) => x.status === 'pending'), [reds.data]);
  const history = useMemo(() => (reds.data || []).filter((x) => x.status !== 'pending'), [reds.data]);

  const decide = async (x, status) => {
    try {
      await api.put(`/redemptions/${x.id}`, { status });
      toast.success(status === 'approved' ? "Sovg'a tasdiqlandi, ota-onaga xabar ketdi" : "So'rov rad etildi");
      reds.reload(true); rewards.reload(true);
    } catch (e) { toast.error(e.message); }
  };
  const remove = async () => {
    try { await api.del(`/rewards/${del.id}`); toast.success("Sovg'a o'chirildi"); setDel(null); rewards.reload(true); }
    catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Sovg'alar va chegirmalar</h1><p>O'quvchilar to'plagan coinlarini shu yerdagi sovg'alarga almashtiradi</p></div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={() => setGive(true)} disabled={!rewards.data?.length}><HandCoins size={17} />Sovg'a berish</button>
          <button className="btn btn-primary" onClick={() => setForm({ open: true, reward: null })}><Plus size={17} />Yangi sovg'a</button>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 16 }}>
        <button className={`tab ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}><Package size={16} />Katalog</button>
        <button className={`tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}><Inbox size={16} />So'rovlar{pending.length > 0 && <span className="badge excused" style={{ height: 20 }}>{pending.length}</span>}</button>
        <button className={`tab ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}><History size={16} />Tarix</button>
      </div>

      {tab === 'catalog' && (rewards.loading ? <Skeleton h={240} /> : !rewards.data.length ? (
        <div className="card"><Empty icon={Gift} title="Katalog bo'sh" text="Sovg'a, chegirma yoki imtiyoz qo'shing — o'quvchilar coin evaziga oladi."
          action={<button className="btn btn-primary" onClick={() => setForm({ open: true, reward: null })}><Plus size={16} />Sovg'a qo'shish</button>} /></div>
      ) : (
        <div className="grid grid-3">
          {rewards.data.map((r) => (
            <div key={r.id} className="card reward-card">
              <div className="reward-top">
                <div className="reward-emoji">{r.emoji}</div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <span className={`badge reward-type ${REWARD_TYPES[r.type]?.cls}`}>{REWARD_TYPES[r.type]?.label}</span>
                  <h3 style={{ marginTop: 6 }}>{r.title}</h3>
                  {r.description && <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>{r.description}</p>}
                </div>
              </div>
              <div className="reward-foot">
                <div className="row between">
                  <Coin value={r.cost} size={17} />
                  <span className="subtle" style={{ fontSize: 12.5 }}>{r.stock == null ? 'Cheklanmagan' : r.stock === 0 ? 'Tugagan' : `${r.stock} ta qoldi`} · {r.redeemed} marta berilgan</span>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => setForm({ open: true, reward: r })}><Pencil size={14} />Tahrirlash</button>
                  <button className="icon-btn sm" onClick={() => setDel(r)} aria-label="O'chirish"><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}

      {tab !== 'catalog' && (
        <div className="card" style={{ overflow: 'hidden' }}>
          {reds.loading ? <div style={{ padding: 20 }}><Skeleton h={200} /></div>
            : (tab === 'pending' ? pending : history).length === 0
              ? <Empty icon={tab === 'pending' ? Inbox : History} title={tab === 'pending' ? "Yangi so'rovlar yo'q" : "Tarix bo'sh"} text={tab === 'pending' ? "O'quvchi kabinetidan sovg'a so'ralganda shu yerda paydo bo'ladi" : undefined} />
              : (tab === 'pending' ? pending : history).map((x) => <RedemptionRow key={x.id} x={x} onDecide={decide} />)}
        </div>
      )}

      <RewardForm open={form.open} reward={form.reward} onClose={() => setForm({ open: false, reward: null })} onSaved={() => rewards.reload(true)} />
      <GiveModal open={give} rewards={rewards.data || []} onClose={() => setGive(false)} onDone={() => { reds.reload(true); rewards.reload(true); setTab('history'); }} />
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} title="Sovg'ani o'chirish" text={del && `"${del.title}" katalogdan olib tashlanadi. Berilgan sovg'alar tarixi saqlanib qoladi.`} />
    </>
  );
}
