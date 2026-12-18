import { cloneElement, useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, ArrowLeft } from 'lucide-react';
import { lang, t } from '../i18n';

/* ───────────── Helpers ───────────── */
// Kalitlar bazada saqlangan, ranglari styles.css dagi --gc-* bilan bir xil
export const GROUP_COLORS = {
  indigo: '#174b9b', violet: '#4a6bd0', pink: '#2e8ee0', rose: '#6685b8',
  amber: '#2f7f9e', emerald: '#12808a', teal: '#0b93b8', sky: '#0ea5e9',
};
const AVATAR_COLORS = ['#0e3777', '#1d5bb5', '#0b6fa8', '#3f5fb8', '#0f7285', '#2f6fd0', '#46638f', '#0a7cc4'];

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');

const hash = (s = '') => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Vaqtdan (ISO yoki Date) shu qurilmadagi kun: 2026-12-17 */
export const isoDay = (at) => {
  const d = new Date(at);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const todayISO = () => isoDay(Date.now());
export const shiftDate = (iso, days) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const WD_SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const noon = (iso) => new Date(iso.slice(0, 10) + 'T12:00:00');
// O'zbekcha nomlar yuqorida: brauzerlarda o'zbekcha sana turlicha chiqadi. Ruscha va inglizchasini brauzer yozadi
const own = lang === 'uz';
const intl = (options) => { const f = own ? null : new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, options); return (d) => f.format(d); };
const dayMonth = intl({ day: 'numeric', month: 'long' });
const dayMonthShort = intl({ day: 'numeric', month: 'short' });
const weekdayLong = intl({ weekday: 'long' });
const weekday3 = intl({ weekday: 'short' });
const monthOnly = intl({ month: 'long' });

export const fmtDate = (iso) => { const d = noon(iso); return own ? `${d.getDate()}-${MONTHS[d.getMonth()]}` : dayMonth(d); };
export const weekdayName = (iso) => { const d = noon(iso); return own ? WEEKDAYS[d.getDay()] : capital(weekdayLong(d)); };
export const fmtDateLong = (iso) => `${weekdayName(iso)}, ${fmtDate(iso)}`;
export const weekdayShort = (iso) => { const d = noon(iso); return own ? WD_SHORT[d.getDay()] : capital(weekday3(d)); };
/** Oy nomi: «Dekabr» (yilsiz) */
export const monthName = (ym) => { const d = noon(`${ym}-01`); return capital(own ? MONTHS[d.getMonth()] : monthOnly(d)); };
export const monthLabel = (ym) => `${monthName(ym)} ${ym.slice(0, 4)}`;
export const shiftMonth = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const k = y * 12 + m - 1 + n;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
};
export const fmtTime = (iso) => {
  const d = new Date(iso);
  const diff = (Date.now() - d) / 1000;
  if (diff < 60) return t('hozirgina');
  if (diff < 3600) return t('{0} daq oldin', Math.floor(diff / 60));
  if (diff < 86400) return t('{0} soat oldin', Math.floor(diff / 3600));
  const day = own ? `${d.getDate()}-${MONTHS[d.getMonth()].slice(0, 3)}` : dayMonthShort(d).replace('.', '');
  return `${day}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const STATUS = {
  present: { label: t('Keldi'), short: t('Keldi') },
  excused: { label: t('Sababli kelmadi'), short: t('Sababli') },
  absent: { label: t('Sababsiz kelmadi'), short: t('Sababsiz') },
};

export const STATUS_ICON = { present: '✓', excused: 'S', absent: '✕' };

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

/*
 * Ikki marta bosish. Birinchi bosish oynani ochadi yoki undagi qadamni almashtiradi, ikkinchisi esa o'sha joyda
 * endi paydo bo'lgan boshqa tugmaga tushadi: «Bekor qilish» oynani darrov yopadi, «O'chirish» tasdiqlab yuboradi.
 * Shuning uchun o'sha nuqtadagi tez keyingi bosish boshqa tugmaga tushsa, hisobga olinmaydi.
 */
let lastClick = null;
const controlOf = (el) => el.closest('label') || el.labels?.[0] || el.closest('button, a') || el;

window.addEventListener('click', (e) => {
  if (!e.detail) return; // klaviatura yoki kod orqali
  const click = { x: e.clientX, y: e.clientY, at: e.timeStamp, control: controlOf(e.target) };
  const again = lastClick && click.at - lastClick.at < 500 && Math.hypot(click.x - lastClick.x, click.y - lastClick.y) < 24;
  if (again && click.control !== lastClick.control && e.target.closest('.overlay, .drawer, .drawer-overlay')) {
    e.stopPropagation();
    e.preventDefault();
    lastClick.at = click.at;
  } else lastClick = click;
}, true);

const sheets = []; // ochiq oynalar: Escape eng ustidagisini yopadi

function lockScroll(on) {
  const root = document.documentElement;
  const bar = window.innerWidth - root.clientWidth; // kompyuterda aylantirgich yo'qolganda sahifa surilmasin
  document.body.style.paddingRight = on && bar > 0 ? `${bar}px` : '';
  root.style.overflow = on ? 'hidden' : '';
}

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

/**
 * Oyna: kompyuterda markazda, telefonda pastdan chiqadi va sarlavhasidan surib yopiladi.
 * dismissible={false} — faqat tugmasi bilan yopiladi, chetini bosib qo'yganda ichidagi narsa yo'qolmaydi.
 */
export function Sheet({ open, onClose, label, wide, dismissible = true, children }) {
  const box = useRef(null);
  const opener = useRef(null);
  const wasOpen = useRef(false);
  const shown = useRef(null);
  const drag = useRef(null);
  const pressed = useRef(false);
  const latest = useRef(null);
  const openedAt = useRef(0);
  const id = useRef({}).current;
  const [mounted, setMounted] = useState(open);

  latest.current = { onClose, dismissible };
  if (open) shown.current = children; // yopilayotganda oxirgi ko'rinish turadi
  if (open && !wasOpen.current) opener.current = document.activeElement;
  wasOpen.current = open;
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open || !mounted) return undefined;
    const timer = setTimeout(() => setMounted(false), 200); // styles.css dagi .closing vaqti
    return () => clearTimeout(timer);
  }, [open, mounted]);

  useEffect(() => {
    if (!open) return undefined;
    if (sheets.push(id) === 1) lockScroll(true);
    openedAt.current = performance.now();
    Object.assign(box.current.style, { transform: '', transition: '' }); // surib yopilgan oyna qayta ochilsa
    if (!box.current.contains(document.activeElement)) box.current.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key !== 'Escape' || sheets[sheets.length - 1] !== id) return;
      e.stopPropagation(); // ostidagi o'quvchi kartasi qo'shilib yopilmasin
      if (latest.current.dismissible) latest.current.onClose?.();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      sheets.splice(sheets.indexOf(id), 1);
      if (!sheets.length) lockScroll(false);
      opener.current?.focus?.({ preventScroll: true });
    };
  }, [open, id]);

  // Oyna ichida qadam almashib, bosilgan tugma yo'qolsa, fokus orqadagi sahifaga tushib ketmasin
  useEffect(() => {
    if (open && sheets[sheets.length - 1] === id && document.activeElement === document.body) box.current.focus({ preventScroll: true });
  });

  if (!mounted) return null;

  const pressOutside = (e) => {
    pressed.current = e.target === e.currentTarget;
    if (pressed.current) e.preventDefault(); // fokus oynada qoladi, ikki marta bosganda matn belgilanmaydi
  };
  const clickOutside = (e) => {
    if (!pressed.current || e.target !== e.currentTarget) return;
    // Endi ochilgan oyna yopilmaydi: odam chetini emas, ochgan tugmasini qayta bosyapti
    if (dismissible && e.timeStamp - openedAt.current > 1000) onClose?.();
    else box.current.animate?.([{ transform: 'scale(1.015)' }, { transform: 'none' }], 180);
  };
  const dragStart = (e) => {
    if (e.pointerType === 'mouse' || !e.target.closest('.modal-head') || e.target.closest('button')) return;
    if (!window.matchMedia('(max-width: 640px)').matches) return;
    drag.current = { y: e.clientY, at: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const dragMove = (e) => {
    if (!drag.current) return;
    const dy = Math.max(0, e.clientY - drag.current.y);
    e.currentTarget.style.transition = 'none';
    e.currentTarget.style.transform = `translateY(${dismissible ? dy : Math.sqrt(dy) * 2}px)`;
  };
  const dragEnd = (e) => {
    if (!drag.current) return;
    const dy = e.clientY - drag.current.y;
    const fast = dy / Math.max(1, e.timeStamp - drag.current.at) > 0.6;
    drag.current = null;
    if (e.type === 'pointerup' && dismissible && (dy > 110 || (dy > 30 && fast))) { onClose?.(); return; }
    e.currentTarget.style.transition = '';
    e.currentTarget.style.transform = '';
  };
  const keepFocus = (e) => {
    if (e.key !== 'Tab') return;
    const items = [...box.current.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent);
    const edge = e.shiftKey ? items[0] : items[items.length - 1];
    if (document.activeElement === edge || document.activeElement === box.current) {
      e.preventDefault();
      (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
    }
  };

  // body ichida chiqadi: oynani ochgan qismning rangi va o'lchami unga ta'sir qilmasin
  return createPortal(
    <div className={`overlay ${open ? '' : 'closing'}`} onMouseDown={pressOutside} onClick={clickOutside}>
      <div
        ref={box} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        onKeyDown={keepFocus} onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}
      >
        {shown.current}
      </div>
    </div>,
    document.body,
  );
}

/** Oyna sarlavhasi. lead — oldidagi avatar, onBack — orqaga tugmasi */
export function SheetHead({ title, subtitle, lead, onBack, onClose }) {
  return (
    <div className="modal-head">
      {onBack && <button type="button" className="icon-btn plain" onClick={onBack} aria-label={t('Orqaga')}><ArrowLeft size={20} /></button>}
      {lead}
      <div className="modal-title">
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <button type="button" className="icon-btn plain" onClick={onClose} aria-label={t('Yopish')}><X size={20} /></button>
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, wide }) {
  return (
    <Sheet open={open} onClose={onClose} label={title} wide={wide}>
      <SheetHead title={title} subtitle={subtitle} onClose={onClose} />
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-foot">{footer}</div>}
    </Sheet>
  );
}

export function Confirm({ open, title, text, confirmText = t("O'chirish"), cancelText = t('Bekor qilish'), onConfirm, onClose, loading }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>{cancelText}</button>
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

const CONTROLS = ['input', 'select', 'textarea'];

/**
 * Forma maydoni. Yorliq quti ichida turadi: bosish joyi katta, yozganda ham ko'rinadi, telefonda joy tejaladi.
 * Ichida bitta input/select/textarea bo'lmasa (rang tanlash kabi), yorliq tepada chiqadi.
 * action — quti o'ng chetidagi tugma yoki belgi.
 */
export function Field({ label, hint, error, action, children, className = '' }) {
  const id = useId();
  const note = error || hint;
  const control = CONTROLS.includes(children?.type);
  return (
    <div className={`field ${error ? 'bad' : ''} ${className}`}>
      {control ? (
        <div className={`field-box for-${children.type}`}>
          <label>
            <span>{label}</span>
            {cloneElement(children, { 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? id : undefined })}
          </label>
          {action}
        </div>
      ) : <><span className="field-label">{label}</span>{children}</>}
      {note && <span id={id} className="hint" role={error ? 'alert' : undefined}>{note}</span>}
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
  if (!status) return <span className="badge">{t('Belgilanmagan')}</span>;
  return <span className={`badge ${status}`}><span className="dot" />{STATUS[status].short}</span>;
}
