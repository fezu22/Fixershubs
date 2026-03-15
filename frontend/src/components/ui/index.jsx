// src/components/ui/index.jsx
import { forwardRef, useState, useEffect, useRef } from 'react';

// ── Button ───────────────────────────────────────────────
export function Btn({ variant='primary', size='md', loading, icon, iconRight, children, className='', ...p }) {
  const v = { primary:'btn-primary', outline:'btn-outline', ghost:'btn-ghost', white:'btn-white', danger:'btn-danger' }[variant] || 'btn-primary';
  const s = { sm:'btn-sm', md:'btn-md', lg:'btn-lg', xl:'btn-xl' }[size] || 'btn-md';
  return (
    <button className={`btn ${v} ${s} ${className}`} disabled={loading || p.disabled} {...p}>
      {loading ? <Spinner size={16}/> : icon && <span className="flex-shrink-0">{icon}</span>}
      {children}
      {iconRight && !loading && <span className="flex-shrink-0">{iconRight}</span>}
    </button>
  );
}

// ── Input ────────────────────────────────────────────────
export const Input = forwardRef(({ label, error, hint, icon, iconRight, className='', ...p }, ref) => (
  <div className={`space-y-1.5 ${className}`}>
    {label && <label className="fh-label">{label}</label>}
    <div className="relative">
      {icon && <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink3)] flex-shrink-0">{icon}</span>}
      <input ref={ref} className={`fh-input ${icon ? 'pl-10' : ''} ${iconRight ? 'pr-10' : ''} ${error ? 'border-[var(--danger)]' : ''}`} {...p}/>
      {iconRight && <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ink3)]">{iconRight}</span>}
    </div>
    {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
    {hint && !error && <p className="text-xs text-[var(--ink3)]">{hint}</p>}
  </div>
));

// ── Textarea ─────────────────────────────────────────────
export const Textarea = forwardRef(({ label, error, rows=4, className='', ...p }, ref) => (
  <div className={`space-y-1.5 ${className}`}>
    {label && <label className="fh-label">{label}</label>}
    <textarea ref={ref} rows={rows} className={`fh-textarea w-full ${error ? 'border-[var(--danger)]' : ''}`} {...p}/>
    {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
  </div>
));

// ── Select ───────────────────────────────────────────────
export const Select = forwardRef(({ label, error, children, className='', ...p }, ref) => (
  <div className={`space-y-1.5 ${className}`}>
    {label && <label className="fh-label">{label}</label>}
    <select ref={ref} className={`fh-select w-full ${error ? 'border-[var(--danger)]' : ''}`} {...p}>{children}</select>
    {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
  </div>
));

// ── Card ─────────────────────────────────────────────────
export function Card({ children, hover, onClick, className='' }) {
  return (
    <div onClick={onClick} className={`${hover ? 'fh-card-hover' : 'fh-card'} ${className}`}>
      {children}
    </div>
  );
}

// ── Modal ────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, size='md' }) {
  useEffect(() => {
    const fn = (e) => { if (e.key === 'Escape') onClose?.(); };
    if (open) { document.addEventListener('keydown', fn); document.body.style.overflow = 'hidden'; }
    return () => { document.removeEventListener('keydown', fn); document.body.style.overflow = ''; };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm:'max-w-sm', md:'max-w-lg', lg:'max-w-2xl', xl:'max-w-4xl', full:'max-w-6xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"/>
      <div onClick={e => e.stopPropagation()}
        className={`relative w-full ${widths[size] || widths.md} fh-card shadow-hero animate-scale-in overflow-hidden`}>
        {(title || onClose) && (
          <div className="flex items-center justify-between px-6 py-4 fh-divider">
            {title && <h2 className="text-base font-semibold text-[var(--ink)]">{title}</h2>}
            {onClose && (
              <button onClick={onClose} className="btn btn-ghost btn-sm p-1.5 rounded-lg ml-auto">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            )}
          </div>
        )}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ── Spinner ──────────────────────────────────────────────
export function Spinner({ size=20, color='currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} className="animate-spin flex-shrink-0">
      <circle cx="12" cy="12" r="10" strokeOpacity=".25"/>
      <path d="M22 12a10 10 0 01-10 10"/>
    </svg>
  );
}

// ── Avatar ───────────────────────────────────────────────
export function Avatar({ name='', size=40, src, className='' }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();
  const s = { width:size, height:size, borderRadius:'50%', fontSize:size*0.36, flexShrink:0 };
  if (src) return <img src={src} alt={name} style={s} className={`object-cover ${className}`}/>;
  return (
    <div style={s} className={`flex items-center justify-center font-bold text-white flex-shrink-0 bg-brand-500 ${className}`}>
      {initials}
    </div>
  );
}

// ── Status Badge ─────────────────────────────────────────
export function StatusBadge({ status }) {
  const map = {
    pending:          'badge s-pending',
    accepted:         'badge s-accepted',
    in_progress:      'badge s-active',
    completed:        'badge s-done',
    confirmed:        'badge s-confirmed',
    cancelled_client: 'badge s-cancelled',
    cancelled_worker: 'badge s-cancelled',
    disputed:         'badge s-disputed',
  };
  const labels = {
    pending:'Pending', accepted:'Accepted', in_progress:'In Progress',
    completed:'Completed', confirmed:'Confirmed',
    cancelled_client:'Cancelled', cancelled_worker:'Cancelled', disputed:'Disputed',
  };
  return <span className={map[status] || 'badge badge-gray'}>{labels[status] || status}</span>;
}

// ── Stars ────────────────────────────────────────────────
export function Stars({ rating=0, size=14, showNum=false }) {
  const full  = Math.floor(Number(rating));
  const empty = 5 - full;
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array(full).fill(0).map((_,i) => <span key={i} style={{fontSize:size,color:'#F59E0B'}}>★</span>)}
      {Array(empty).fill(0).map((_,i) => <span key={i} style={{fontSize:size,color:'var(--bdr)'}}>★</span>)}
      {showNum && <span style={{fontSize:size-2}} className="text-[var(--ink2)] ml-1">{Number(rating).toFixed(1)}</span>}
    </span>
  );
}

// ── Empty State ──────────────────────────────────────────
export function EmptyState({ icon='📭', title, subtitle, action, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-6">
      <div className="text-5xl mb-5">{icon}</div>
      <h3 className="text-lg font-semibold text-[var(--ink)] mb-2">{title}</h3>
      {subtitle && <p className="text-sm text-[var(--ink2)] mb-6 max-w-xs">{subtitle}</p>}
      {action && <Btn onClick={onAction}>{action}</Btn>}
    </div>
  );
}

// ── Skeleton ─────────────────────────────────────────────
export function Skel({ h=16, w, className='' }) {
  return <div className={`skeleton ${className}`} style={{ height:h, width:w||'100%', borderRadius:8 }}/>;
}

// ── Divider ──────────────────────────────────────────────
export function Divider({ label, className='' }) {
  if (!label) return <div className={`fh-divider ${className}`}/>;
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <div className="flex-1 fh-divider"/>
      <span className="text-xs text-[var(--ink3)]">{label}</span>
      <div className="flex-1 fh-divider"/>
    </div>
  );
}

// ── Progress bar ─────────────────────────────────────────
export function Progress({ value=0, max=100, color='var(--primary)', className='' }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className={`w-full h-1.5 rounded-full ${className}`} style={{ background:'var(--bdr)' }}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width:`${pct}%`, background:color }}/>
    </div>
  );
}

// ── Toast (simple) ───────────────────────────────────────
let _setToasts;
export function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  _setToasts = setToasts;
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-xs">
      {toasts.map(t => (
        <div key={t.id} className={`fh-card px-4 py-3 shadow-hover flex items-start gap-3 animate-slide-r`}>
          <span className="text-lg flex-shrink-0">
            {t.type==='success'?'✅':t.type==='error'?'❌':t.type==='warn'?'⚠️':'ℹ️'}
          </span>
          <div className="flex-1 min-w-0">
            {t.title && <p className="text-sm font-semibold text-[var(--ink)]">{t.title}</p>}
            {t.msg && <p className="text-xs text-[var(--ink2)] mt-0.5">{t.msg}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
let _uid = 0;
export function toast(type, title, msg, ms=3500) {
  if (!_setToasts) return;
  const id = ++_uid;
  _setToasts(p => [...p, { id, type, title, msg }]);
  setTimeout(() => _setToasts(p => p.filter(t => t.id !== id)), ms);
}
toast.success = (t,m,ms) => toast('success',t,m,ms);
toast.error   = (t,m,ms) => toast('error',t,m,ms);
toast.warn    = (t,m,ms) => toast('warn',t,m,ms);
toast.info    = (t,m,ms) => toast('info',t,m,ms);
