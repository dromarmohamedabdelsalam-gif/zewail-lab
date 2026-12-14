import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Loader2, ChevronLeft, Check } from 'lucide-react'
import { BRAND, statusOf } from '../constants'

export function Shell({ children }) {
  const el = (typeof document !== 'undefined' && (document.getElementById('app-shell') || document.body)) || null
  return el ? createPortal(children, el) : children
}

export function Logo({ size = 52, rounded = true }) {
  return (
    <img
      src={BRAND.logo}
      alt={BRAND.nameAr}
      width={size}
      height={size}
      className={`object-contain ${rounded ? 'rounded-2xl bg-white' : ''}`}
      style={{ width: size, height: size }}
    />
  )
}

export function BrandLock({ compact = false }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {/* الشعار الأصلي — بدون أي تغيير، بإطار فاخر رقيق */}
      <div className="shrink-0 rounded-2xl border border-primary/10 bg-white p-1 shadow-[0_10px_24px_-20px_rgba(7,63,89,.85)]">
        <Logo size={compact ? 34 : 42} rounded={false} />
      </div>
      <div className="min-w-0">
        <div className="truncate text-[20px] font-bold leading-[1.25] tracking-[-0.01em] text-primary">
          معامل زويل
        </div>
        <div className="flex items-center gap-1.5 leading-[1.4]">
          <span className="text-[12px] font-bold uppercase tracking-[.12em] text-secondary" dir="ltr">ZEWAIL LAB</span>
          <span className="h-[3px] w-[3px] rounded-full bg-gold" />
          <span className="truncate text-[12px] font-medium text-primary/60">تحاليل طبية</span>
        </div>
      </div>
    </div>
  )
}

const VARIANTS = {
  primary: 'premium-navy gold-edge text-white shadow-[0_14px_30px_-18px_rgba(7,63,89,.95)] hover:brightness-110 active:scale-[.985]',
  secondary: 'premium-teal text-white shadow-[0_14px_30px_-18px_rgba(8,127,115,.95)] hover:brightness-110 active:scale-[.985]',
  soft: 'bg-primary/7 text-primary hover:bg-primary/12 active:scale-[.985]',
  outline: 'bg-white text-primary border border-primary/15 hover:border-primary/35 hover:bg-primary/4 active:scale-[.985]',
  ghost: 'text-primary/70 hover:bg-primary/7 active:scale-[.985]',
  danger: 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100',
}

export function Btn({ as = 'button', variant = 'primary', size = 'md', className = '', loading, children, ...rest }) {
  const Tag = as
  const sizes = {
    sm: 'text-[13px] px-3 py-2 rounded-xl gap-1.5',
    md: 'text-[15px] px-4 py-3 rounded-2xl gap-2',
    lg: 'text-[16px] px-5 py-4 rounded-2xl gap-2.5',
  }
  return (
    <Tag
      className={`inline-flex items-center justify-center font-semibold transition disabled:opacity-50 disabled:pointer-events-none ${sizes[size]} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : null}
      {children}
    </Tag>
  )
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label ? <span className="mb-1.5 block text-[14px] font-semibold text-primary/70">{label}</span> : null}
      {children}
      {hint && !error ? <span className="mt-1 block text-[12px] leading-relaxed text-primary/62">{hint}</span> : null}
      {error ? <span className="mt-1 block text-[12px] font-medium text-rose-600">{error}</span> : null}
    </label>
  )
}

export const inputCls =
  'w-full rounded-xl border border-primary/12 bg-white px-3.5 py-3 text-[15px] text-[#0b3346] outline-none transition placeholder:text-primary/28 hover:border-primary/20 focus:border-secondary/60 focus:ring-4 focus:ring-secondary/10'

export function Input(props) {
  return <input {...props} className={`${inputCls} ${props.className || ''}`} />
}

export function Textarea(props) {
  return <textarea {...props} className={`${inputCls} min-h-[92px] resize-y ${props.className || ''}`} />
}

export function Select({ children, ...props }) {
  return (
    <select {...props} className={`${inputCls} appearance-none bg-white ${props.className || ''}`}>
      {children}
    </select>
  )
}

export function StatusPill({ status, size = 'sm' }) {
  const s = statusOf(status)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${s.tone} ${
        size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3 py-1.5 text-[13px]'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

export function Spinner({ label = 'جارٍ التحميل…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-14 text-[13px] text-primary/66">
      <Loader2 size={18} className="animate-spin" />
      {label}
    </div>
  )
}

export function Empty({ title, text, icon = null, action = null }) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/8 text-primary/60">
        {icon}
      </div>
      <p className="font-display text-[16px] font-semibold text-primary">{title}</p>
      {text ? <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-primary/70">{text}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function Sheet({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const widths = { sm: 'md:max-w-md', md: 'md:max-w-xl', lg: 'md:max-w-3xl' }
  return (
    <Shell>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-[#04222e]/55 backdrop-blur-sm md:items-center"
        style={{ height: 'var(--visual-height, 100dvh)' }}
        onClick={onClose}
      >
        <div
          className={`sheet-in flex w-full ${widths[size]} flex-col overflow-hidden rounded-t-[1.75rem] border-t-2 border-[#C5A66A]/45 bg-white shadow-[0_40px_80px_-40px_rgba(4,34,46,.7)] md:rounded-[1.75rem] md:border md:border-primary/10`}
          style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 border-b border-primary/10 px-5 py-4">
            <h3 className="font-display text-[16px] font-semibold text-primary">{title}</h3>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/8 text-primary/70"
              aria-label="إغلاق"
            >
              <X size={18} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer ? (
            <div className="border-t border-primary/10 bg-white px-5 py-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)]">
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </Shell>
  )
}

export function BackBtn({ onClick, label = 'رجوع' }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary/60 hover:text-primary">
      <ChevronLeft size={16} className="rotate-180" />
      {label}
    </button>
  )
}

export function Stepper({ steps, current }) {
  return (
    <div className="flex items-center gap-1.5">
      {steps.map((s, i) => {
        const done = i < current
        const active = i === current
        return (
          <React.Fragment key={s}>
            <div className="flex items-center gap-1.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition ${
                  done ? 'bg-secondary text-white' : active ? 'bg-primary text-white' : 'bg-primary/10 text-primary/56'
                }`}
              >
                {done ? <Check size={12} /> : i + 1}
              </span>
              <span className={`hidden text-[12px] font-semibold sm:block ${active ? 'text-primary' : 'text-primary/56'}`}>
                {s}
              </span>
            </div>
            {i < steps.length - 1 ? (
              <span className={`h-px flex-1 min-w-3 ${done ? 'bg-secondary/50' : 'bg-primary/12'}`} />
            ) : null}
          </React.Fragment>
        )
      })}
    </div>
  )
}
