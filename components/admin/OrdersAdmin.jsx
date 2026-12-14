import React, { useMemo, useState } from 'react'
import {
  Search, Phone, MessageCircle, MapPin, FlaskConical, Upload, Loader2, Check,
  UserCheck, FileText, ChevronDown, AlertCircle, Send, CalendarDays,
} from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { db } from '../../lib/db'
import {
  STATUSES, BOOKING_QUICK, PERIODS, statusOf, periodOf, arDate, money, waLink, alertErrorLabel, todayISO,
} from '../../constants'
import { setOrderStatus, assignVisit, uploadReportFile, saveReport, newReportNumber, rescheduleOrder } from '../../api'
import { sendBookingAlerts, notifyOrderStatus } from '../../notify'
import { Btn, Input, Select, Sheet, Spinner, StatusPill, Empty, Field, Textarea } from '../ui'

const FLOW = ['received', 'review', 'contacting', 'confirmed', 'onway', 'arrived', 'collected', 'lab', 'ready', 'closed']

export default function OrdersAdmin({ collectors = [] }) {
  const { data: orders, loading } = useLiveShared('orders', { order: '-createdAt' })
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('active')
  const [openOrder, setOpenOrder] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [resultsNote, setResultsNote] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editPeriod, setEditPeriod] = useState('morning')

  const list = useMemo(() => {
    const text = q.trim().toLowerCase()
    return (orders || [])
      .filter((o) => {
        if (filter === 'active') return !['closed'].includes(o.status)
        if (filter === 'all') return true
        return o.status === filter
      })
      .filter((o) => {
        if (!text) return true
        return [o.orderNumber, o.patientName, o.phone, o.area, o.city]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(text))
      })
  }, [orders, q, filter])

  const counts = useMemo(() => {
    const base = orders || []
    return {
      today: base.filter((o) => o.date === new Date().toISOString().slice(0, 10)).length,
      new: base.filter((o) => o.status === 'received').length,
      active: base.filter((o) => !['closed'].includes(o.status)).length,
      ready: base.filter((o) => o.status === 'ready').length,
    }
  }, [orders])

  /** Live order object (so a sheet reflects realtime changes) */
  const current = openOrder ? (orders || []).find((o) => o.id === openOrder.id) || openOrder : null

  async function changeStatus(order, key) {
    setBusy('status')
    setMsg('')
    try {
      await setOrderStatus(order, key, { by: 'المعمل' })
      setMsg('تم تحديث حالة الطلب.')
      // تنبيه الإدارة عند إلغاء حجز (لا يتكرر إن كان ملغيًا بالفعل)
      if (key === 'cancelled' && order.status !== 'cancelled') {
        notifyOrderStatus(order, 'cancelled', { by: 'المعمل' })
      }
    } catch {
      setMsg('تعذر تحديث الحالة، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function changeSchedule(order) {
    if (!editDate) { setMsg('اختر التاريخ الجديد أولًا.'); return }
    setBusy('reschedule')
    setMsg('')
    try {
      const before = `${arDate(order.date)} — ${periodOf(order.period).label}`
      const updated = await rescheduleOrder(order, { date: editDate, period: editPeriod, by: 'المعمل' })
      setMsg('تم تعديل الموعد وإرسال تنبيه للإدارة.')
      notifyOrderStatus(updated, 'rescheduled', {
        by: 'المعمل',
        from: before,
        to: `${arDate(updated.date)} — ${periodOf(updated.period).label}`,
      })
    } catch (ex) {
      setMsg(
        ex?.message === 'SLOT_FULL'
          ? 'هذه الفترة اكتملت — اختر فترة أخرى.'
          : 'تعذر تعديل الموعد، حاول مرة أخرى.',
      )
    } finally {
      setBusy('')
      setEditDate('')
    }
  }

  async function assign(order, userId) {
    const collector = collectors.find((c) => c.userId === userId)
    if (!collector) return
    setBusy('assign')
    setMsg('')
    try {
      await assignVisit(order, collector)
      setMsg(`تم إسناد الزيارة إلى ${collector.displayName || collector.handle}.`)
    } catch {
      setMsg('تعذر إسناد الزيارة، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function publishResults(order, file) {
    setBusy('results')
    setMsg('')
    try {
      let url = order.resultsUrl || ''
      if (file) url = await uploadReportFile(file)
      const note = resultsNote || order.resultsNote || ''
      const at = new Date().toISOString()
      const patch = { resultsNote: note, resultsUrl: url, resultsAt: at }
      await db.updateShared('orders', order.id, patch)
      await setOrderStatus({ ...order, ...patch }, 'ready', { by: 'المعمل' })
      // النتيجة تُسجّل أيضًا في بوابة نتائج المرضى حتى يجدها العميل برقم الطلب وهاتفه
      try {
        const existing = await db.selectShared('reports', { orderId: order.id })
        const prev = existing && existing[0]
        await saveReport(
          {
            reportNumber: prev?.reportNumber || newReportNumber(),
            orderId: order.id,
            orderNumber: order.orderNumber,
            patientName: order.patientName,
            phone: order.phone,
            tests: (order.tests || []).map((t) => t.name).join(' · ') || order.customTests || '',
            testDate: order.date,
            note,
            pdfUrl: url,
            accessPin: prev?.accessPin || '',
            status: 'ready',
          },
          prev?.id,
          order.phone,
        )
      } catch { /* بوابة النتائج تحسين إضافي — الطلب نفسه محفوظ */ }
      setResultsNote('')
      setMsg('تم اعتماد النتائج وإتاحتها في بوابة نتائج المريض.')
    } catch {
      setMsg('تعذر حفظ النتائج، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function resendAlert(order) {
    setBusy('alert')
    setMsg('')
    try {
      const res = await sendBookingAlerts(order)
      setMsg(
        res.waStatus === 'sent'
          ? 'تم إرسال تنبيه واتساب إلى إدارة المعمل.'
          : res.waStatus === 'unset'
            ? 'لم يُضبط رقم استقبال التنبيهات بعد — اضبطه من تبويب «الإشعارات».'
            : 'لم يصل تنبيه واتساب — راجع سبب الخطأ بالأسفل.',
      )
    } catch {
      setMsg('تعذر إرسال التنبيه الآن، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="طلبات اليوم" value={counts.today} />
        <Stat label="طلبات جديدة" value={counts.new} tone="text-amber-600" />
        <Stat label="طلبات مفتوحة" value={counts.active} />
        <Stat label="نتائج جاهزة" value={counts.ready} tone="text-secondary" />
      </div>

      {counts.new > 0 ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3">
          <p className="flex items-center gap-2.5 text-[13px] font-bold text-amber-800">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-70" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
            </span>
            وصل {counts.new} حجز جديد بانتظار المراجعة
          </p>
          <button
            onClick={() => setFilter('received')}
            className="rounded-xl bg-amber-600 px-3 py-1.5 text-[12px] font-bold text-white"
          >
            عرض الحجوزات الجديدة
          </button>
        </div>
      ) : null}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث برقم الطلب أو اسم المريض أو الهاتف"
            className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[13px] outline-none focus:border-primary/60"
          />
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-52">
          <option value="active">كل الطلبات المفتوحة</option>
          <option value="all">كل الطلبات</option>
          {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </Select>
      </div>

      {loading ? <Spinner /> : null}
      {!loading && !list.length ? (
        <div className="mt-3"><Empty icon={<FlaskConical size={20} />} title="لا توجد طلبات" text="ستظهر هنا طلبات الزيارات المنزلية لحظة وصولها." /></div>
      ) : null}

      <div className="mt-3 space-y-2">
        {list.map((o) => (
          <button
            key={o.id}
            onClick={() => {
              setOpenOrder(o)
              setMsg('')
              setResultsNote('')
              setEditDate(o.date || todayISO())
              setEditPeriod(o.period || 'morning')
            }}
            className={`card flex w-full items-center gap-3 p-3.5 text-right transition hover:border-primary/25 ${
              o.status === 'received' ? 'border-amber-300 ring-1 ring-amber-200' : ''
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="num text-[13px] font-bold text-primary">{o.orderNumber}</span>
                <StatusPill status={o.status} />
                {o.collectorName ? (
                  <span className="rounded-full bg-primary/8 px-2 py-0.5 text-[12px] font-bold text-primary/70">
                    {o.collectorName}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 truncate text-[13px] font-semibold text-primary/80">{o.patientName}</p>
              <p className="num truncate text-[12px] text-primary/62">
                {o.phone} · {arDate(o.date)} · {periodOf(o.period).label}
              </p>
            </div>
            <ChevronDown size={16} className="shrink-0 rotate-90 text-primary/30" />
          </button>
        ))}
      </div>

      <Sheet
        open={Boolean(current)}
        onClose={() => setOpenOrder(null)}
        title={current ? `طلب ${current.orderNumber}` : ''}
        size="lg"
        footer={
          current ? (
            <div className="flex flex-wrap items-center gap-2">
              <a href={`tel:${current.phone}`} className="flex-1 min-w-[110px]">
                <Btn size="sm" variant="outline" className="w-full"><Phone size={14} /> اتصال</Btn>
              </a>
              <a href={waLink(current.whatsapp || current.phone, `مرحبًا ${current.patientName}، بخصوص طلب الزيارة المنزلية ${current.orderNumber}`)} target="_blank" rel="noreferrer" className="flex-1 min-w-[110px]">
                <Btn size="sm" variant="secondary" className="w-full"><MessageCircle size={14} /> واتساب</Btn>
              </a>
            </div>
          ) : null
        }
      >
        {current ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[14px] font-bold text-primary">{current.patientName}</p>
                <p className="num text-[12px] text-primary/66">
                  {current.phone} · {current.patientsCount || (current.patients || []).length || 1} مريض
                </p>
              </div>
              <StatusPill status={current.status} size="md" />
            </div>

            {msg ? (
              <p className="flex items-center gap-1.5 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">
                <Check size={14} /> {msg}
              </p>
            ) : null}

            <Block title="حالة الحجز">
              <div className="flex flex-wrap gap-1.5">
                {BOOKING_QUICK.map((s) => (
                  <button
                    key={s.key}
                    disabled={busy === 'status'}
                    onClick={() => changeStatus(current, s.key)}
                    className={`rounded-xl border px-3 py-1.5 text-[12px] font-bold transition ${
                      current.status === s.key
                        ? 'border-primary bg-primary text-white'
                        : 'border-primary/15 bg-white text-primary/65 hover:border-primary/40'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </Block>

            <Block title="مراحل الزيارة الكاملة">
              <div className="flex flex-wrap gap-1.5">
                {FLOW.map((k) => (
                  <button
                    key={k}
                    disabled={busy === 'status'}
                    onClick={() => changeStatus(current, k)}
                    className={`rounded-xl border px-2.5 py-1.5 text-[12px] font-semibold transition ${
                      current.status === k
                        ? 'border-primary bg-primary text-white'
                        : 'border-primary/15 bg-white text-primary/65 hover:border-primary/40'
                    }`}
                  >
                    {statusOf(k).label}
                  </button>
                ))}
              </div>
            </Block>

            <Block title="إسناد الزيارة لمندوب سحب العينات">
              {collectors.length ? (
                <div className="flex items-center gap-2">
                  <Select
                    value={current.collectorId || ''}
                    onChange={(e) => assign(current, e.target.value)}
                    disabled={busy === 'assign'}
                  >
                    <option value="">اختر موظف سحب العينات…</option>
                    {collectors.map((c) => (
                      <option key={c.userId} value={c.userId}>{c.displayName || c.handle}</option>
                    ))}
                  </Select>
                  {busy === 'assign' ? <Loader2 size={16} className="animate-spin text-primary/56" /> : <UserCheck size={16} className="text-secondary" />}
                </div>
              ) : (
                <p className="text-[12px] leading-relaxed text-primary/66">
                  أضف موظفي سحب العينات من «إدارة الفريق» بدور «موظف سحب العينات» ليظهروا هنا.
                </p>
              )}
              {current.collectorName ? <p className="mt-1.5 text-[12px] font-semibold text-secondary">المسند إليه: {current.collectorName}</p> : null}
            </Block>

            <Block title="الموعد والعنوان">
              <p className="text-[13px] font-semibold text-primary/80">{arDate(current.date)} · {periodOf(current.period).label}</p>
              <p className="mt-1 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/60">
                <MapPin size={13} className="mt-0.5 shrink-0 text-secondary" />
                {current.addressText || `${current.city} - ${current.area}`}
              </p>
              {current.lat ? (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${current.lat},${current.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-[12px] font-bold text-secondary"
                >
                  فتح الموقع على الخريطة
                </a>
              ) : null}
              {current.notes ? <p className="mt-1.5 rounded-lg bg-primary/4 px-2.5 py-1.5 text-[12px] text-primary/60">ملاحظات العميل: {current.notes}</p> : null}

              <div className="mt-2 border-t border-primary/8 pt-2">
                <p className="mb-1.5 text-[12px] font-bold text-primary/62">تعديل الموعد</p>
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="التاريخ" className="w-40">
                    <Input type="date" value={editDate} min={todayISO()} onChange={(e) => setEditDate(e.target.value)} />
                  </Field>
                  <Field label="الفترة" className="w-40">
                    <Select value={editPeriod} onChange={(e) => setEditPeriod(e.target.value)}>
                      {PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label} ({p.time})</option>)}
                    </Select>
                  </Field>
                  <Btn size="sm" variant="outline" onClick={() => changeSchedule(current)} loading={busy === 'reschedule'}>
                    <CalendarDays size={13} /> حفظ الموعد وإرسال تنبيه
                  </Btn>
                </div>
              </div>
            </Block>

            <Block title="بيانات المرضى">
              <ul className="space-y-1.5">
                {(current.patients || []).length ? current.patients.map((p, i) => (
                  <li key={`${p.key || p.name}-${i}`} className="flex items-center justify-between gap-2 rounded-xl bg-primary/4 px-2.5 py-1.5">
                    <span className="text-[13px] font-semibold text-primary/80">{p.name}</span>
                    <span className="text-[12px] text-primary/62">
                      {p.age ? <span className="num">{p.age} سنة</span> : null}
                      {p.gender ? ` · ${p.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}
                    </span>
                  </li>
                )) : (
                  <li className="text-[12px] text-primary/66">
                    {current.patientName}{current.age ? <span className="num"> · {current.age} سنة</span> : null}
                    {current.gender ? ` · ${current.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}
                  </li>
                )}
              </ul>
            </Block>

            <Block title="التحاليل المطلوبة">
              {current.package?.name ? <p className="mb-1 text-[13px] font-bold text-secondary">باقة: {current.package.name}</p> : null}
              <ul className="space-y-1">
                {(current.tests || []).map((t, i) => (
                  <li key={`${t.id}-${i}`} className="flex items-center justify-between text-[13px] text-primary/70">
                    <span>
                      {t.name}
                      {t.patientName && (current.patients || []).length > 1 ? (
                        <span className="mr-1 text-[12px] text-primary/56">— {t.patientName}</span>
                      ) : null}
                    </span>
                    {t.price ? <span className="num text-[12px] text-primary/62">{money(t.price)}</span> : null}
                  </li>
                ))}
              </ul>
              {current.customTests ? <p className="mt-1 text-[12px] text-primary/60">تحاليل مكتوبة: {current.customTests}</p> : null}
              {current.prescriptionUrl ? (
                <a href={current.prescriptionUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-bold text-secondary">
                  <FileText size={13} /> فتح صورة طلب الطبيب
                </a>
              ) : null}
              <div className="mt-2 flex items-center justify-between border-t border-primary/8 pt-1.5">
                <span className="text-[12px] font-bold text-primary/70">{Number(current.total) > 0 ? 'الإجمالي المعلن' : 'السعر'}</span>
                <span className={`text-[13px] font-bold text-primary ${Number(current.total) > 0 ? 'num' : 'text-[12px] font-semibold'}`}>
                  {Number(current.total) > 0 ? money(current.total) : 'يُعتمد بعد المراجعة'}
                </span>
              </div>
            </Block>

            <Block title="وصول تنبيه الحجز للإدارة">
              <div className="space-y-2">
                <AlertRow
                  label="واتساب"
                  status={current.waStatus}
                  error={current.waError}
                  unsetText="لم يُضبط رقم واتساب لاستقبال التنبيهات بعد."
                />
                <AlertRow
                  label="البريد الإلكتروني"
                  status={current.emailStatus}
                  error={current.emailError}
                  unsetText="لم يُضبط بريد لاستقبال التنبيهات بعد."
                />
                <Btn size="sm" variant="outline" onClick={() => resendAlert(current)} loading={busy === 'alert'}>
                  <Send size={13} /> إعادة إرسال التنبيه
                </Btn>
              </div>
            </Block>

            <Block title="إضافة نتائج التحاليل">
              <Textarea
                value={resultsNote}
                onChange={(e) => setResultsNote(e.target.value)}
                placeholder={current.resultsNote || 'ملاحظات النتائج (اختياري) — مثال: جميع القيم داخل المعدل الطبيعي ما عدا…'}
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="results-file"
                  type="file"
                  accept="application/pdf,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) publishResults(current, f)
                    e.target.value = ''
                  }}
                />
                <label htmlFor="results-file" className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary/20 px-3 py-2 text-[12px] font-semibold text-primary">
                  {busy === 'results' ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} رفع تقرير PDF / صورة
                </label>
                <Btn size="sm" variant="secondary" onClick={() => publishResults(current, null)} loading={busy === 'results'}>
                  <Check size={14} /> اعتماد النتائج وإتاحتها للعميل
                </Btn>
              </div>
              {current.resultsUrl ? (
                <a href={current.resultsUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[12px] font-bold text-secondary">
                  التقرير الحالي المرفوع
                </a>
              ) : null}
              <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/56">
                <AlertCircle size={12} className="mt-0.5 shrink-0" />
                النتائج تُعرض للعميل فقط بعد التحقق من رقم الطلب ورقم الهاتف.
              </p>
            </Block>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}

const ALERT_TONE = {
  sent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  failed: 'bg-rose-50 text-rose-600 border-rose-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  server: 'bg-teal-50 text-teal-700 border-teal-200',
  unset: 'bg-slate-100 text-slate-600 border-slate-200',
}

const ALERT_LABEL = {
  sent: 'تم الإرسال',
  failed: 'لم يُرسل',
  pending: 'جارٍ الإرسال',
  server: 'يُرسل من السيرفر',
  unset: 'غير مضبوط',
}

function AlertRow({ label, status, error, unsetText }) {
  const key = status || 'unset'
  return (
    <div className="rounded-xl border border-primary/10 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-primary/70">{label}</span>
        <span className={`rounded-full border px-2 py-0.5 text-[12px] font-bold ${ALERT_TONE[key] || ALERT_TONE.unset}`}>
          {ALERT_LABEL[key] || key}
        </span>
      </div>
      {key === 'failed' && error ? (
        <p className="mt-1 text-[12px] leading-relaxed text-rose-600">{alertErrorLabel(error)}</p>
      ) : null}
      {key === 'unset' ? <p className="mt-1 text-[12px] leading-relaxed text-primary/62">{unsetText}</p> : null}
    </div>
  )
}

function Stat({ label, value, tone = 'text-primary' }) {
  return (
    <div className="card px-3 py-2.5">
      <p className="text-[12px] font-semibold text-primary/62">{label}</p>
      <p className={`num mt-0.5 font-display text-[18px] font-bold ${tone}`}>{value}</p>
    </div>
  )
}

function Block({ title, children }) {
  return (
    <div className="rounded-2xl border border-primary/10 p-3">
      <p className="mb-2 text-[12px] font-bold text-primary/62">{title}</p>
      {children}
    </div>
  )
}
