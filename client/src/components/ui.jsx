import { useCallback, useEffect, useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';

/* ───────────── Helpers ───────────── */
export const GROUP_COLORS = {
  indigo: '#6366f1', violet: '#8b5cf6', pink: '#ec4899', rose: '#f43f5e',
  amber: '#f59e0b', emerald: '#10b981', teal: '#14b8a6', sky: '#0ea5e9',
};
const AVATAR_COLORS = ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#0ea5e9', '#10b981', '#f43f5e'];

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');

const hash = (s = '') => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export const todayISO = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const shiftDate = (iso, days) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const WD_SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
export const fmtDate = (iso) => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); return `${d.getDate()}-${MONTHS[d.getMonth()]}`; };
export const fmtDateLong = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${WEEKDAYS[d.getDay()]}, ${d.getDate()}-${MONTHS[d.getMonth()]}`; };
export const weekdayShort = (iso) => WD_SHORT[new Date(iso + 'T12:00:00').getDay()];
export const monthLabel = (ym) => { const [y, m] = ym.split('-'); return `${MONTHS[+m - 1][0].toUpperCase()}${MONTHS[+m - 1].slice(1)} ${y}`; };
export const fmtTime = (iso) => {
  const d = new Date(iso);
  const diff = (Date.now() - d) / 1000;
  if (diff < 60) return 'hozirgina';
  if (diff < 3600) return `${Math.floor(diff / 60)} daq oldin`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} soat oldin`;
  return `${d.getDate()}-${MONTHS[d.getMonth()].slice(0, 3)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const STATUS = {
  present: { label: 'Keldi', short: 'Keldi' },
  excused: { label: 'Sababli kelmadi', short: 'Sababli' },
  absent: { label: 'Sababsiz kelmadi', short: 'Sababsiz' },
};

/* ───────────── Data hook ───────────── */
export function useFetch(fn, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async (silent) => {
    if (!silent) setLoading(true);
    try { setData(await fn()); setError(null); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { data, setData, error, loading, reload: load };
}

/* ───────────── Components ───────────── */
export function Avatar({ name, size = '', color }) {
  const c = color || AVATAR_COLORS[hash(name) % AVATAR_COLORS.length];
  return <span className={`avatar ${size}`} style={{ '--c': c }} aria-hidden>{initials(name)}</span>;
}

export function Coin({ value, size }) {
  return (
    <span className="coin-chip" style={size ? { fontSize: size } : undefined}>
      <span className="coin-ico">C</span>
      <span>{value}</span>
    </span>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn plain sm" onClick={onClose} aria-label="Yopish"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ open, title, text, confirmText = "O'chirish", onConfirm, onClose, loading }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-danger" onClick={onConfirm} disabled={loading}>
          {loading ? <span className="spinner" /> : confirmText}
        </button>
      </>}
    >
      <div className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
        <span className="stat-icon tone-absent"><AlertTriangle size={20} /></span>
        <p className="muted" style={{ paddingTop: 2 }}>{text}</p>
      </div>
    </Modal>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}</label>}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      {Icon && <div className="empty-ico"><Icon size={26} /></div>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}

export function Stat({ icon: Icon, tone, label, value, hint }) {
  return (
    <div className="card stat">
      <div className={`stat-icon tone-${tone}`}><Icon size={21} /></div>
      <div style={{ minWidth: 0 }}>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </div>
  );
}

export function Loader() {
  return <div className="page-loader"><span className="spinner" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>;
}

export function Skeleton({ h = 16, w = '100%', style }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}

export function Switch({ checked, onChange, label }) {
  return (
    <label className="switch" aria-label={label}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}

export function StatusBadge({ status }) {
  if (!status) return <span className="badge">Belgilanmagan</span>;
  return <span className={`badge ${status}`}><span className="dot" />{STATUS[status].short}</span>;
}
