import React, { useMemo, useState } from 'react'
import {
  Stethoscope, MessageSquare, Check, FileText, Phone, MessageCircle, Loader2, Search, Inbox,
} from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { setConsultation } from '../../api'
import { CONSULT_STATUSES, consultStatusOf, arDate, timeOf } from '../../constants'
import { Btn, Field, Textarea, Select, Sheet, Spinner, Empty } from '../ui'

function ConsultPill({ status }) {
  const s = consultStatusOf(status)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${s.tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

export default function ConsultationsAdmin() {
  const { data, loading } = useLiveShared('consultations', { order: '-createdAt' })
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [active, setActive] = useState(null)
  const [reply, setReply] = useState('')
  const [status, setStatus] = useState('review')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const list = data || []

  const filtered = useMemo(() => {
    const text = q.trim().toLowerCase()
    return list
      .filter((c) => (filter === 'all' ? true : c.status === filter))
      .filter((c) => (text
        ? `${c.name} ${c.phone} ${c.consultNumber} ${c.question}`.toLowerCase().includes(text)
        : true))
  }, [list, filter, q])

  const counts = useMemo(() => {
    const base = { all: list.length }
    CONSULT_STATUSES.forEach((s) => { base[s.key] = list.filter((c) => c.status === s.key).length })
    return base
  }, [list])

  function open(c) {
    setActive(c)
    setReply(c.reply || '')
    setStatus(c.status || 'new')
    setMsg('')
    setErr('')
  }

  async function save(nextStatus) {
    if (!active) return
    setBusy(true)
    setErr('')
    try {
      await setConsultation(active, nextStatus || status, reply)
      setMsg('تم حفظ الاستشارة وظهر التحديث للعميل.')
      setActive(null)
    } catch {
      setErr('تعذر الحفظ. التعديل متاح لمالك التطبيق ولمدير المعمل.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث بالاسم أو الهاتف أو رقم الاستشارة"
            className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[13px] outline-none focus:border-primary/60"
          />
        </div>
      </div>

      <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
        {[{ key: 'all', label: 'الكل' }, ...CONSULT_STATUSES].map((s) => (
          <button
            key={s.key}
            onClick={() => setFilter(s.key)}
            className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[12px] font-bold transition ${
              filter === s.key ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60 hover:bg-primary/12'
            }`}
          >
            {s.label}{typeof counts[s.key] === 'number' ? ` (${counts[s.key]})` : ''}
          </button>
        ))}
      </div>

      {msg ? <p className="mt-2 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
      {loading ? <Spinner /> : null}

      {!loading && !filtered.length ? (
        <div className="mt-3">
          <Empty icon={<Inbox size={20} />} title="لا توجد استشارات" text="طلبات الاستشارة المجانية المرسلة من العملاء تظهر هنا." />
        </div>
      ) : null}

      <div className="mt-3 space-y-2">
        {filtered.map((c) => (
          <button key={c.id} onClick={() => open(c)} className="card block w-full px-3.5 py-3 text-right transition hover:border-primary/25 hover:shadow-md">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-primary">{c.name}</p>
                <p className="num mt-0.5 text-[12px] text-primary/62">{c.consultNumber} · {c.phone}</p>
              </div>
              <ConsultPill status={c.status} />
            </div>
            <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-primary/60">{c.question}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-primary/35">
              {c.createdAt ? <span>{arDate(c.createdAt)} · {timeOf(c.createdAt)}</span> : null}
              {c.doctorRequestUrl ? <span className="rounded bg-primary/8 px-1.5 py-0.5 font-semibold text-primary/60">صورة طلب</span> : null}
              {c.resultUrl ? <span className="rounded bg-primary/8 px-1.5 py-0.5 font-semibold text-primary/60">صورة تحليل</span> : null}
              {c.reply ? <span className="rounded bg-secondary/12 px-1.5 py-0.5 font-semibold text-secondary">تم الرد</span> : null}
            </div>
          </button>
        ))}
      </div>

      <Sheet open={Boolean(active)} onClose={() => setActive(null)} title="تفاصيل الاستشارة" size="lg">
        {active ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <ConsultPill status={active.status} />
              <span className="num text-[12px] font-bold text-primary/60">{active.consultNumber}</span>
              {active.createdAt ? <span className="text-[12px] text-primary/35">{arDate(active.createdAt)} · {timeOf(active.createdAt)}</span> : null}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-primary/4 px-3 py-2">
                <p className="text-[12px] font-bold text-primary/62">الاسم</p>
                <p className="text-[13px] font-semibold text-primary">{active.name}</p>
              </div>
              <div className="rounded-xl bg-primary/4 px-3 py-2">
                <p className="text-[12px] font-bold text-primary/62">الهاتف / واتساب</p>
                <p className="num text-[13px] font-semibold text-primary">{active.phone}{active.whatsapp && active.whatsapp !== active.phone ? ` · ${active.whatsapp}` : ''}</p>
              </div>
            </div>

            <div className="rounded-xl bg-primary/4 px-3 py-2.5">
              <p className="text-[12px] font-bold text-primary/62">السؤال</p>
              <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-primary/75">{active.question}</p>
            </div>

            {active.notes ? (
              <div className="rounded-xl bg-primary/4 px-3 py-2.5">
                <p className="text-[12px] font-bold text-primary/62">ملاحظات العميل</p>
                <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-primary/70">{active.notes}</p>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              {active.doctorRequestUrl ? (
                <a href={active.doctorRequestUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 px-3 py-2 text-[12px] font-semibold text-primary/70">
                  <FileText size={14} /> صورة طلب الطبيب
                </a>
              ) : null}
              {active.resultUrl ? (
                <a href={active.resultUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 px-3 py-2 text-[12px] font-semibold text-primary/70">
                  <FileText size={14} /> صورة نتيجة التحليل
                </a>
              ) : null}
              <a href={`tel:${active.phone}`} className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 px-3 py-2 text-[12px] font-semibold text-primary/70">
                <Phone size={14} /> اتصال
              </a>
              <a
                href={`https://wa.me/2${String(active.whatsapp || active.phone).replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-secondary/25 px-3 py-2 text-[12px] font-semibold text-secondary"
              >
                <MessageCircle size={14} /> واتساب
              </a>
            </div>

            <div className="h-px bg-primary/10" />

            <Field label="الرد على العميل" hint="يظهر هذا الرد للعميل داخل التطبيق عند متابعة استشارته">
              <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="اكتب رد فريق المعمل…" className="min-h-[110px]" />
            </Field>
            <Field label="حالة الاستشارة">
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                {CONSULT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </Select>
            </Field>

            {err ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">{err}</p> : null}

            <div className="grid gap-2 sm:grid-cols-2">
              <Btn onClick={() => save(reply.trim() ? 'replied' : status)} loading={busy} disabled={busy}>
                <Check size={16} /> إرسال الرد للعميل
              </Btn>
              <Btn variant="outline" onClick={() => save('review')} disabled={busy}>
                <MessageSquare size={15} /> حفظ كـ «جاري المراجعة»
              </Btn>
              <Btn variant="soft" onClick={() => save('awaiting')} disabled={busy}>في انتظار رد العميل</Btn>
              <Btn variant="danger" onClick={() => save('closed')} disabled={busy}>إغلاق الاستشارة</Btn>
            </div>
            <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/56">
              <Stethoscope size={13} className="mt-0.5 shrink-0" /> الرد يُحفظ في الطلب ويظهر لحظيًا للعميل صاحب الاستشارة فقط.
            </p>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
