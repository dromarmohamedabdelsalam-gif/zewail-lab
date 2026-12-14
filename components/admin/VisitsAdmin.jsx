import React, { useMemo, useState } from 'react'
import { Phone, MessageCircle, MapPin, CalendarDays, FlaskConical, Check, Loader2, Navigation, CheckCircle2 } from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { db } from '../../lib/db'
import { STATUSES, statusOf, periodOf, arDate, todayISO, waLink, money } from '../../constants'
import { Btn, Spinner, StatusPill, Empty } from '../ui'

const COLLECTOR_FLOW = [
  { key: 'onway', label: 'في الطريق' },
  { key: 'arrived', label: 'تم الوصول' },
  { key: 'collected', label: 'تم سحب العينة' },
  { key: 'lab', label: 'تم تسليم العينات للمعمل' },
]

export function CollectorVisits() {
  const { data: visits, loading } = useLiveShared('visits', { order: '-createdAt' })
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  const list = (visits || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)))

  async function advance(visit, key) {
    setBusy(visit.id)
    setMsg('')
    try {
      await db.updateShared('visits', visit.id, { status: key, updatedBy: 'collector' })
      try {
        await db.updateShared('orders', visit.orderId, { status: key })
      } catch { /* the lab's manager still sees the visit status */ }
      setMsg('تم تحديث حالة الزيارة.')
    } catch {
      setMsg('تعذر تحديث الحالة، تأكد من الاتصال وحاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  if (loading) return <Spinner />
  if (!list.length) {
    return (
      <Empty
        icon={<CalendarDays size={20} />}
        title="لا توجد زيارات مسندة إليك"
        text="عندما يسند لك مدير المعمل زيارة منزلية ستظهر هنا مع بيانات المريض والعنوان والتحاليل."
      />
    )
  }

  return (
    <div className="space-y-2.5">
      {msg ? <p className="rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
      {list.map((v) => (
        <div key={v.id} className="card p-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="num text-[12px] font-bold text-primary">{v.orderNumber}</p>
              <p className="mt-0.5 text-[14px] font-bold text-primary/85">{v.patientName}</p>
              <p className="num text-[12px] text-primary/62">{v.phone}</p>
            </div>
            <StatusPill status={v.status} />
          </div>

          <p className="mt-2 rounded-xl bg-primary/4 px-2.5 py-2 text-[12px] leading-relaxed text-primary/70">
            {arDate(v.date)} · {periodOf(v.period).label}
          </p>
          <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/60">
            <MapPin size={13} className="mt-0.5 shrink-0 text-secondary" /> {v.address}
          </p>
          {Array.isArray(v.patients) && v.patients.length > 1 ? (
            <p className="mt-1 text-[12px] text-primary/70">
              المرضى: <span className="font-semibold">{v.patients.join(' · ')}</span>
            </p>
          ) : null}
          {v.notes ? <p className="mt-1 text-[12px] text-primary/66">ملاحظات العميل: {v.notes}</p> : null}
          {(v.tests || []).length ? (
            <p className="mt-1 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/70">
              <FlaskConical size={12} className="mt-0.5 shrink-0 text-secondary" /> {(v.tests || []).join(' · ')}
            </p>
          ) : null}

          <div className="mt-2 flex flex-wrap gap-1.5">
            <a href={`tel:${v.phone}`}><Btn size="sm" variant="outline"><Phone size={13} /> اتصال</Btn></a>
            <a href={waLink(v.phone, `مرحبًا ${v.patientName}، أنا مندوب معامل زويل للزيارة المنزلية ${v.orderNumber}`)} target="_blank" rel="noreferrer">
              <Btn size="sm" variant="soft"><MessageCircle size={13} /> واتساب</Btn>
            </a>
            {v.lat ? (
              <a href={`https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}`} target="_blank" rel="noreferrer">
                <Btn size="sm" variant="soft"><Navigation size={13} /> الموقع</Btn>
              </a>
            ) : null}
          </div>

          <div className="mt-2.5 border-t border-primary/8 pt-2.5">
            <p className="mb-1.5 text-[12px] font-bold text-primary/56">تحديث حالة الزيارة</p>
            <div className="flex flex-wrap gap-1.5">
              {COLLECTOR_FLOW.map((f) => (
                <button
                  key={f.key}
                  disabled={busy === v.id}
                  onClick={() => advance(v, f.key)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[12px] font-semibold transition ${
                    v.status === f.key ? 'border-secondary bg-secondary text-white' : 'border-primary/15 bg-white text-primary/65'
                  }`}
                >
                  {busy === v.id ? <Loader2 size={11} className="animate-spin" /> : v.status === f.key ? <Check size={11} /> : null}
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function VisitsSchedule() {
  const { data: orders, loading } = useLiveShared('orders', { order: 'date' })
  const [range, setRange] = useState('day')
  const today = todayISO()

  const weekEnd = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return d.toISOString().slice(0, 10)
  }, [])

  const list = useMemo(() => {
    const rows = (orders || []).filter((o) => o.date)
    if (range === 'day') return rows.filter((o) => o.date === today)
    if (range === 'week') return rows.filter((o) => o.date >= today && o.date <= weekEnd)
    return rows
  }, [orders, range, today, weekEnd])

  const stats = useMemo(() => {
    const c = { new: 0, confirmed: 0, done: 0, cancelled: 0 }
    ;(orders || []).forEach((o) => {
      if (o.status === 'received' || o.status === 'review') c.new += 1
      else if (['confirmed', 'onway', 'arrived'].includes(o.status)) c.confirmed += 1
      else if (['collected', 'lab', 'ready', 'closed'].includes(o.status)) c.done += 1
    })
    return c
  }, [orders])

  if (loading) return <Spinner />

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { l: 'زيارات جديدة', v: stats.new, t: 'text-amber-600' },
          { l: 'مؤكدة', v: stats.confirmed, t: 'text-indigo-600' },
          { l: 'مكتملة', v: stats.done, t: 'text-secondary' },
          { l: 'ملغاة', v: stats.cancelled, t: 'text-rose-500' },
        ].map((s) => (
          <div key={s.l} className="card px-3 py-2.5">
            <p className="text-[12px] font-semibold text-primary/62">{s.l}</p>
            <p className={`num mt-0.5 font-display text-[18px] font-bold ${s.t}`}>{s.v}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-1.5">
        {[
          { k: 'day', l: 'اليوم' },
          { k: 'week', l: 'الأسبوع القادم' },
          { k: 'all', l: 'كل المواعيد' },
        ].map((r) => (
          <button
            key={r.k}
            onClick={() => setRange(r.k)}
            className={`rounded-xl px-3 py-1.5 text-[12px] font-bold transition ${
              range === r.k ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60'
            }`}
          >
            {r.l}
          </button>
        ))}
      </div>

      {!list.length ? (
        <div className="mt-3">
          <Empty icon={<CalendarDays size={20} />} title="لا توجد زيارات في هذه الفترة" text="ستظهر هنا المواعيد المنزلية المؤكدة والجديدة." />
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {list.map((o) => (
            <div key={o.id} className="card flex items-start gap-3 p-3.5">
              <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/8 text-primary">
                <CalendarDays size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="num text-[12px] font-bold text-primary">{o.orderNumber}</span>
                  <StatusPill status={o.status} />
                </div>
                <p className="mt-0.5 truncate text-[13px] font-semibold text-primary/80">{o.patientName}</p>
                <p className="num text-[12px] text-primary/62">
                  {arDate(o.date)} · {periodOf(o.period).label} · {o.collectorName || 'غير مسند'}
                </p>
                <p className="mt-0.5 truncate text-[12px] text-primary/56">{o.addressText}</p>
              </div>
              <div className="shrink-0 text-left">
                <p className="num text-[12px] font-bold text-primary/70">
                  {Number(o.total) > 0 ? money(o.total) : '—'}
                </p>
                {['ready', 'closed'].includes(o.status) ? <CheckCircle2 size={14} className="mt-1 mr-auto text-secondary" /> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
