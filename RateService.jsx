import React, { useEffect, useState } from 'react'
import { Star, Check, Loader2, AlertCircle, MessageSquareQuote } from 'lucide-react'
import { db } from '../lib/db'
import { Btn, Textarea } from './ui'

const FEEDBACK_GROUP = 'key:zw-feedback'

const CRITERIA = [
  { key: 'booking', label: 'سهولة الحجز' },
  { key: 'service', label: 'جودة الخدمة' },
  { key: 'speed', label: 'سرعة الحصول على النتائج' },
]

function Stars({ value, onChange, label }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] font-semibold text-primary/65">{label}</span>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${label} ${n} من 5`}
            className="flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-[#C5A66A]/12"
          >
            <Star
              size={17}
              className={n <= value ? 'fill-[#C5A66A] text-[#C5A66A]' : 'text-primary/25'}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * تقييم الخدمة بعد انتهاء الطلب — يُحفظ في قاعدة البيانات ويظهر في لوحة المؤشرات.
 * تقييم واحد لكل رقم طلب.
 */
export default function RateService({ orderNumber }) {
  const [state, setState] = useState({ loading: true, paid: false, done: false })
  const [form, setForm] = useState({ booking: 0, service: 0, speed: 0, comment: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    let alive = true
    if (!orderNumber) { setState({ loading: false, paid: false, done: false }); return undefined }
    db.getShared('feedback', orderNumber)
      .then((row) => { if (alive) setState({ loading: false, paid: Boolean(row), done: Boolean(row) }) })
      .catch(() => { if (alive) setState({ loading: false, paid: false, done: false }) })
    return () => { alive = false }
  }, [orderNumber])

  async function submit(e) {
    e.preventDefault()
    setErr('')
    if (!form.booking || !form.service || !form.speed) {
      setErr('قيّم المعايير الثلاثة أولًا.')
      return
    }
    setBusy(true)
    try {
      await db.insertShared(
        'feedback',
        {
          orderNumber: String(orderNumber || ''),
          booking: Number(form.booking),
          service: Number(form.service),
          speed: Number(form.speed),
          comment: String(form.comment || '').trim().slice(0, 500),
        },
        String(orderNumber || ''),
        { groupId: FEEDBACK_GROUP, visibleTo: 'creator-and-admin' },
      )
      setState({ loading: false, paid: true, done: true })
    } catch (ex) {
      if (ex?.code === 'CONFLICT' || ex?.status === 409) {
        setState({ loading: false, paid: true, done: true })
      } else {
        setErr('تعذر حفظ التقييم الآن. حاول مرة أخرى.')
      }
    } finally {
      setBusy(false)
    }
  }

  if (!orderNumber || state.loading) return null

  if (state.done) {
    return (
      <div className="card mt-3 flex items-start gap-2 p-3.5">
        <Check size={16} className="mt-0.5 shrink-0 text-secondary" />
        <p className="text-[12px] leading-relaxed text-primary/70">
          شكرًا لتقييمك — وصل إلى إدارة المعمل ويُستخدم في تحسين الخدمة.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="card mt-3 p-4">
      <p className="flex items-center gap-1.5 font-display text-[14px] font-bold text-primary">
        <MessageSquareQuote size={16} className="text-[#C5A66A]" /> قيّم تجربتك مع معامل زويل
      </p>
      <p className="mt-0.5 text-[12px] text-primary/70">تقييمك يظهر لإدارة المعمل فقط.</p>
      <div className="mt-2.5 space-y-1">
        {CRITERIA.map((c) => (
          <Stars
            key={c.key}
            label={c.label}
            value={form[c.key]}
            onChange={(v) => setForm((f) => ({ ...f, [c.key]: v }))}
          />
        ))}
      </div>
      <div className="mt-2">
        <Textarea
          value={form.comment}
          onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
          placeholder="ملاحظة أو اقتراح (اختياري)"
          className="min-h-[70px] !text-[13px]"
        />
      </div>
      {err ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-rose-600">
          <AlertCircle size={13} /> {err}
        </p>
      ) : null}
      <Btn type="submit" size="sm" className="mt-2 w-full" loading={busy} disabled={busy}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Star size={14} />} إرسال التقييم
      </Btn>
    </form>
  )
}
