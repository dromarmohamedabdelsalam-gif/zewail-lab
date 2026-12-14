import React, { useEffect, useRef, useState } from 'react'
import { Clock, Check, X } from 'lucide-react'
import { Sheet, Btn } from './ui'

/**
 * خانة اختيار وقت مريحة على الموبايل:
 * - الحقل كبير وواضح ويُفتح بمجرد الضغط عليه.
 * - شيت فيه عجلتا ساعة/دقيقة بالضغط المباشر على الأرقام.
 * - إدخال يدوي بلوحة مفاتيح رقمية مع إضافة النقطتين تلقائيًا (0930 ← 09:30).
 * القيمة المخرجة دائمًا بصيغة 24 ساعة "HH:MM".
 */

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))
const QUICK = ['08:00', '09:30', '11:00', '13:00', '16:00', '18:00']

const isValid = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''))

/** تحويل الأرقام المكتوبة إلى صيغة HH:MM مع إضافة النقطتين تلقائيًا */
function formatDigits(raw) {
  const d = String(raw || '').replace(/\D/g, '').slice(0, 4)
  if (!d) return ''
  if (d.length <= 2) return d
  return `${d.slice(0, 2)}:${d.slice(2)}`
}

function partsOf(value) {
  const v = String(value || '')
  if (v.includes(':')) {
    const [h, m] = v.split(':')
    return { hour: (h || '').padStart(2, '0'), minute: (m || '').padStart(2, '0') }
  }
  return { hour: '', minute: '' }
}

export function TimeField({ value, onChange, label, hint, error, className = '', placeholder = 'اضغط لاختيار الوقت' }) {
  const [open, setOpen] = useState(false)
  const shown = isValid(value) ? value : ''
  return (
    <div className={className}>
      {label ? <span className="mb-1.5 block text-[13px] font-semibold text-primary/70">{label}</span> : null}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex w-full min-h-[52px] items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-3.5 text-right transition active:scale-[.995] ${
          error ? 'border-rose-300' : 'border-primary/15 hover:border-primary/35 focus:border-primary/60'
        }`}
      >
        <span className={`num text-[17px] font-bold tracking-wide ${shown ? 'text-primary' : 'text-[14px] font-semibold text-primary/35'}`}>
          {shown || placeholder}
        </span>
        <Clock size={19} className="shrink-0 text-secondary" />
      </button>
      {hint && !error ? <span className="mt-1 block text-[12px] text-primary/62">{hint}</span> : null}
      {error ? <span className="mt-1 block text-[12px] font-medium text-rose-600">{error}</span> : null}

      <TimeSheet
        open={open}
        value={shown}
        onClose={() => setOpen(false)}
        onConfirm={(v) => { onChange(v); setOpen(false) }}
      />
    </div>
  )
}

export function TimeSheet({ open, value, onClose, onConfirm, title = 'اختر الوقت' }) {
  const [draft, setDraft] = useState(isValid(value) ? value : '')
  const hourRef = useRef(null)
  const minRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setDraft(isValid(value) ? value : '')
  }, [open, value])

  useEffect(() => {
    if (!open) return
    const scrollCol = (ref) => {
      const box = ref.current
      if (!box) return
      const sel = box.querySelector('[data-sel="1"]')
      if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'center' })
    }
    const t = setTimeout(() => { scrollCol(hourRef); scrollCol(minRef) }, 60)
    return () => clearTimeout(t)
  }, [open])

  const { hour, minute } = partsOf(draft)
  const valid = isValid(draft)

  const pick = (which, v) => {
    const h = which === 'hour' ? v : hour || '00'
    const m = which === 'minute' ? v : minute || '00'
    setDraft(`${h}:${m}`)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <div className="flex items-center gap-2">
          <Btn variant="outline" size="md" onClick={onClose} className="shrink-0">إلغاء</Btn>
          <Btn
            size="md"
            className="flex-1"
            disabled={!valid}
            onClick={() => { if (valid) onConfirm(draft) }}
          >
            <Check size={17} /> تأكيد الوقت
          </Btn>
        </div>
      }
    >
      <div className="space-y-3">
        {/* العرض الكبير + الإدخال اليدوي */}
        <div className="rounded-2xl border border-primary/12 bg-primary/4 p-3">
          <p className="mb-2 text-center text-[12px] font-bold text-primary/62">الوقت المختار (24 ساعة)</p>
          <p className={`num text-center font-display text-[34px] font-bold leading-none tracking-wider ${valid ? 'text-primary' : 'text-primary/30'}`}>
            {draft || '__:__'}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <input
              ref={inputRef}
              value={draft}
              dir="ltr"
              inputMode="numeric"
              autoComplete="off"
              onChange={(e) => setDraft(formatDigits(e.target.value))}
              onFocus={(e) => e.target.select()}
              placeholder="10:30"
              className="num w-full rounded-xl border border-primary/15 bg-white px-3 py-3 text-center text-[20px] font-bold tracking-widest text-primary outline-none placeholder:font-semibold placeholder:text-primary/25 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
            />
            <button
              type="button"
              onClick={() => { setDraft(''); inputRef.current?.focus() }}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-primary/62 shadow-sm hover:text-primary"
              aria-label="مسح الوقت"
            >
              <X size={18} />
            </button>
          </div>
          <p className="mt-1.5 text-center text-[12px] text-primary/56">
            اكتب الأرقام فقط — تُضاف النقطتان تلقائيًا (مثال: 0930 ← 09:30)
          </p>
        </div>

        {/* أزرار سريعة */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setDraft(q)}
              className={`num rounded-full border px-3 py-1.5 text-[13px] font-bold transition ${
                draft === q ? 'border-primary bg-primary text-white' : 'border-primary/15 bg-white text-primary/65 hover:border-primary/40'
              }`}
            >
              {q}
            </button>
          ))}
        </div>

        {/* عجلتا الساعة والدقيقة */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="mb-1 text-center text-[12px] font-bold text-primary/62">الساعة</p>
            <div ref={hourRef} className="h-56 overflow-y-auto rounded-xl border border-primary/10 bg-white">
              {HOURS.map((h) => {
                const on = hour === h
                return (
                  <button
                    key={h}
                    type="button"
                    data-sel={on ? '1' : '0'}
                    onClick={() => pick('hour', h)}
                    className={`num block w-full py-2.5 text-center text-[15px] font-bold transition ${
                      on ? 'bg-primary text-white' : 'text-primary/60 hover:bg-primary/6'
                    }`}
                  >
                    {h}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <p className="mb-1 text-center text-[12px] font-bold text-primary/62">الدقيقة</p>
            <div ref={minRef} className="h-56 overflow-y-auto rounded-xl border border-primary/10 bg-white">
              {MINUTES.map((m) => {
                const on = minute === m
                return (
                  <button
                    key={m}
                    type="button"
                    data-sel={on ? '1' : '0'}
                    onClick={() => pick('minute', m)}
                    className={`num block w-full py-2.5 text-center text-[15px] font-bold transition ${
                      on ? 'bg-secondary text-white' : 'text-primary/60 hover:bg-primary/6'
                    }`}
                  >
                    {m}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  )
}

export default TimeField
