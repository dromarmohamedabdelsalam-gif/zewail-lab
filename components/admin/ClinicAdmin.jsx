import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Search, Phone, MessageCircle, CalendarDays, Clock, Plus, Trash2, Lock, Unlock,
  Check, AlertCircle, Send, Loader2, RefreshCw, Building2, FlaskConical, ChevronDown, X,
} from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { BOOKING_QUICK, STATUSES, statusOf, arDate, timeLabel, waLink, todayISO, alertErrorLabel } from '../../constants'
import {
  clinicSlotsFor, saveClinicSlot, setClinicSlotClosed, deleteClinicSlot, setClinicDayClosed,
  setClinicBookingStatus, clinicSlotFree, rescheduleClinicBooking,
} from '../../api'
import { sendClinicAlerts, notifyClinicStatus } from '../../notify'
import { Btn, Field, Input, Select, Sheet, Spinner, StatusPill, Empty } from '../ui'
import { TimeField } from '../TimePicker'

/**
 * إدارة حجز مواعيد المعمل: جدول المواعيد (إضافة / إغلاق ساعة / إغلاق يوم / حذف)
 * + كل الحجوزات مع تغيير الحالة وتنبيه الإدارة. نظام مستقل عن الزيارات المنزلية.
 */
export default function ClinicAdmin() {
  const [date, setDate] = useState(todayISO())
  const [day, setDay] = useState(null)
  const [loadingDay, setLoadingDay] = useState(true)
  const [time, setTime] = useState('')
  const [capacity, setCapacity] = useState('1')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [confirmDup, setConfirmDup] = useState(null)

  const { data: bookings, loading } = useLiveShared('clinicBookings', { order: '-createdAt' })
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('active')
  const [openBooking, setOpenBooking] = useState(null)
  const [editDate, setEditDate] = useState(todayISO())
  const [editTime, setEditTime] = useState('')
  const [editSlots, setEditSlots] = useState(null)
  const [loadingEdit, setLoadingEdit] = useState(false)

  const loadDay = useCallback(async (d) => {
    setLoadingDay(true)
    let next = { date: d, closed: false, slots: [] }
    try { next = await clinicSlotsFor(d) } catch { /* تبقى القائمة كما هي */ }
    setDay(next)
    setLoadingDay(false)
    return next
  }, [])

  useEffect(() => { loadDay(date) }, [date, loadDay])

  const slots = day?.slots || []

  async function addSlot() {
    setMsg('')
    setErr('')
    setConfirmDup(null)
    if (!/^\d{1,2}:\d{2}$/.test(time)) { setErr('اختر الساعة من خانة الوقت أولًا.'); return }
    const [h, m] = time.split(':')
    const normalized = `${String(Number(h)).padStart(2, '0')}:${m}`
    const cap = Math.max(1, Number(capacity) || 1)
    // منع تكرار نفس الموعد في نفس اليوم: تنبيه بدل إضافة صامتة أو خطأ
    if (slots.some((s) => s.time === normalized)) {
      setConfirmDup({ date, time: normalized, capacity: cap })
      return
    }
    setBusy('add')
    try {
      await saveClinicSlot({ date, time: normalized, capacity: cap })
      setTime('')
      const next = await loadDay(date)
      setMsg(
        `تمت إضافة موعد ${timeLabel(normalized)} وأصبح ظاهرًا للعملاء — أصبح في هذا اليوم ${next.slots.length} موعدًا.`,
      )
    } catch (e) {
      setErr(e?.say || 'تعذر إضافة الموعد — تحقق من الاتصال بالإنترنت وحاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function confirmDupAdd() {
    if (!confirmDup) return
    setBusy('add')
    setErr('')
    try {
      await saveClinicSlot({ date: confirmDup.date, time: confirmDup.time, capacity: confirmDup.capacity })
      const next = await loadDay(confirmDup.date)
      setMsg(`الموعد ${timeLabel(confirmDup.time)} كان موجودًا — تم تحديث عدد المرضى فيه. عدد مواعيد اليوم ${next.slots.length}.`)
      setConfirmDup(null)
      setTime('')
    } catch (e) {
      setErr(e?.say || 'تعذر تحديث الموعد — تحقق من الاتصال وحاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function toggleSlot(slot) {
    setBusy(slot.id)
    setMsg('')
    setErr('')
    try {
      await setClinicSlotClosed(slot.id, !slot.closed)
      await loadDay(date)
      setMsg(slot.closed ? 'تم فتح الموعد للحجز.' : 'تم إغلاق الموعد — لن يظهر للعملاء كموعد متاح.')
    } catch {
      setErr('تعذر تعديل الموعد، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function removeSlot(slot) {
    const warn = slot.booked > 0
      ? `هذا الموعد عليه ${slot.booked} حجز. حذفه يُزيله من جدول العملاء. هل تريد المتابعة؟`
      : 'حذف هذا الموعد من جدول المعمل؟'
    if (!window.confirm(warn)) return
    setBusy(slot.id)
    setMsg('')
    setErr('')
    try {
      await deleteClinicSlot(slot.id)
      await loadDay(date)
      setMsg('تم حذف الموعد.')
    } catch {
      setErr('تعذر حذف الموعد، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function toggleDayClosed() {
    setBusy('day')
    setMsg('')
    setErr('')
    try {
      await setClinicDayClosed(date, !day?.closed)
      await loadDay(date)
      setMsg(day?.closed ? 'تم فتح اليوم للحجز.' : 'تم إغلاق اليوم بالكامل — لن يستطيع أحد الحجز فيه.')
    } catch {
      setErr('تعذر تعديل حالة اليوم، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  const list = useMemo(() => {
    const text = q.trim().toLowerCase()
    return (bookings || [])
      .filter((b) => {
        if (filter === 'active') return b.status !== 'closed' && b.status !== 'cancelled'
        if (filter === 'all') return true
        return b.status === filter
      })
      .filter((b) => {
        if (!text) return true
        return [b.bookingNumber, b.patientName, b.phone, b.date, b.testsText]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(text))
      })
  }, [bookings, q, filter])

  const counts = useMemo(() => {
    const base = bookings || []
    return {
      today: base.filter((b) => b.date === todayISO()).length,
      fresh: base.filter((b) => b.status === 'received').length,
      open: base.filter((b) => b.status !== 'closed' && b.status !== 'cancelled').length,
    }
  }, [bookings])

  const current = openBooking ? (bookings || []).find((b) => b.id === openBooking.id) || openBooking : null

  async function changeStatus(booking, key) {
    setBusy('status')
    try {
      await setClinicBookingStatus(booking, key, { by: 'المعمل' })
      setMsg('تم تحديث حالة الحجز.')
      if (key === 'cancelled' && booking.status !== 'cancelled') {
        notifyClinicStatus(booking, 'cancelled', { by: 'المعمل' })
      }
    } catch {
      setMsg('تعذر تحديث الحالة، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function loadEditSlots(d) {
    setLoadingEdit(true)
    try {
      const day = await clinicSlotsFor(d)
      setEditSlots(day?.closed ? [] : (day?.slots || []).filter((s) => clinicSlotFree(s)))
    } catch {
      setEditSlots([])
    } finally {
      setLoadingEdit(false)
    }
  }

  function openBookingSheet(b) {
    setOpenBooking(b)
    setMsg('')
    setEditDate(b.date || todayISO())
    setEditTime(b.time || '')
    loadEditSlots(b.date || todayISO())
  }

  async function changeSchedule(booking) {
    if (!editDate || !editTime) { setMsg('اختر التاريخ والساعة الجديدة أولًا.'); return }
    setBusy('reschedule')
    setMsg('')
    try {
      const before = `${arDate(booking.date)} — ${timeLabel(booking.time)}`
      const updated = await rescheduleClinicBooking(booking, { date: editDate, time: editTime, by: 'المعمل' })
      setMsg('تم تعديل الموعد وإرسال تنبيه للإدارة.')
      notifyClinicStatus(updated, 'rescheduled', {
        by: 'المعمل',
        from: before,
        to: `${arDate(updated.date)} — ${timeLabel(updated.time)}`,
      })
      loadEditSlots(editDate)
      loadDay(date)
    } catch (ex) {
      setMsg(
        ex?.message === 'SLOT_FULL'
          ? 'هذا الموعد اكتملت سعته — اختر ساعة أخرى.'
          : ex?.message === 'SLOT_MISSING'
            ? 'لا يوجد موعد بهذه الساعة — أضفه أولًا من جدول المواعيد.'
            : 'تعذر تعديل الموعد، حاول مرة أخرى.',
      )
    } finally {
      setBusy('')
    }
  }

  async function resend(booking) {
    setBusy('alert')
    try {
      const res = await sendClinicAlerts(booking)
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
      {/* ── جدول مواعيد المعمل ── */}
      <div className="card p-4">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <CalendarDays size={16} className="text-secondary" /> جدول مواعيد المعمل
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
          المواعيد التي تضيفها هنا هي ما يراه العميل في صفحة «احجز موعدك بالمعمل». يُقفل الموعد تلقائيًا عند اكتمال
          سعته، ويمكنك إغلاق ساعة أو يوم كامل مؤقتًا.
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Field label="اليوم" className="w-40">
            <Input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-[12px] font-bold ${
                day?.closed
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {day?.closed ? 'اليوم مغلق' : 'اليوم مفتوح'}
            </span>
            <Btn
              size="sm"
              variant="outline"
              onClick={toggleDayClosed}
              loading={busy === 'day'}
              disabled={loadingDay}
            >
              {day?.closed ? <Unlock size={14} /> : <Lock size={14} />}
              {day?.closed ? 'فتح اليوم' : 'إغلاق اليوم'}
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => loadDay(date)}>
              <RefreshCw size={14} /> تحديث
            </Btn>
          </div>
        </div>

        <div className="mt-3 rounded-2xl border border-primary/10 p-3">
          <p className="mb-2 text-[12px] font-bold text-primary/62">إضافة موعد</p>
          <div className="flex flex-wrap items-end gap-2">
            <TimeField
              value={time}
              onChange={setTime}
              label="الساعة"
              hint="اضغط الخانة لاختيار الساعة والدقيقة"
              className="w-52"
            />
            <Field label="عدد المرضى في الموعد" className="w-32">
              <Input value={capacity} onChange={(e) => setCapacity(e.target.value)} inputMode="numeric" placeholder="1" />
            </Field>
            <Btn size="sm" onClick={addSlot} loading={busy === 'add'}>
              <Plus size={14} /> إضافة الموعد
            </Btn>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-primary/62">
            بلا حد أقصى لعدد المواعيد — أضف ما تحتاجه في نفس اليوم واحدًا بعد الآخر. تكرار نفس الساعة يُحدّث عدد
            المرضى فيها بدل إنشاء موعد مكرر. عدد مواعيد اليوم الحالي: {slots.length}.
          </p>
        </div>

        {confirmDup ? (
          <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3">
            <p className="text-[12px] font-bold text-amber-800">
              الموعد {timeLabel(confirmDup.time)} موجود بالفعل في هذا اليوم.
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-amber-700">
              يمكنك تحديث عدد المرضى المسموح بهم في هذا الموعد، أو اختيار ساعة أخرى.
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Btn size="sm" onClick={confirmDupAdd} loading={busy === 'add'}>
                <Check size={14} /> تحديث السعة
              </Btn>
              <Btn size="sm" variant="ghost" onClick={() => setConfirmDup(null)}>
                اختيار ساعة أخرى
              </Btn>
            </div>
          </div>
        ) : null}

        <div className="mt-3">
          {loadingDay ? <Spinner label="جارٍ قراءة مواعيد اليوم…" /> : null}
          {!loadingDay && !slots.length ? (
            <p className="rounded-xl bg-primary/4 px-3 py-2.5 text-[12px] leading-relaxed text-primary/66">
              لا مواعيد في هذا اليوم بعد — أضف موعدًا أو أكثر ليظهر للعملاء.
            </p>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-2">
            {slots.map((s) => (
              <div
                key={s.id}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                  s.closed || !clinicSlotFree(s) ? 'border-primary/10 bg-primary/3' : 'border-secondary/30 bg-secondary/6'
                }`}
              >
                <Clock size={14} className={s.closed ? 'text-primary/30' : 'text-secondary'} />
                <span className="num flex-1 text-[13px] font-bold text-primary">{timeLabel(s.time)}</span>
                <span className="num text-[12px] font-semibold text-primary/66">
                  {s.booked}/{s.capacity} محجوز
                </span>
                <button
                  onClick={() => toggleSlot(s)}
                  disabled={busy === s.id}
                  className="rounded-lg bg-white p-1.5 text-primary/66 hover:text-primary"
                  aria-label={s.closed ? 'فتح الموعد' : 'إغلاق الموعد'}
                >
                  {s.closed ? <Unlock size={13} /> : <Lock size={13} />}
                </button>
                <button
                  onClick={() => removeSlot(s)}
                  disabled={busy === s.id}
                  className="rounded-lg bg-rose-50 p-1.5 text-rose-500"
                  aria-label="حذف الموعد"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {msg ? (
          <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">
            <Check size={14} /> {msg}
          </p>
        ) : null}
        {err ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}
      </div>

      {/* ── حجوزات المعمل ── */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="حجوزات اليوم" value={counts.today} />
        <Stat label="جديدة" value={counts.fresh} tone="text-amber-600" />
        <Stat label="مفتوحة" value={counts.open} />
      </div>

      {counts.fresh > 0 ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3">
          <p className="flex items-center gap-2.5 text-[13px] font-bold text-amber-800">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-70" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
            </span>
            وصل {counts.fresh} حجز معمل جديد بانتظار المراجعة
          </p>
          <button onClick={() => setFilter('received')} className="rounded-xl bg-amber-600 px-3 py-1.5 text-[12px] font-bold text-white">
            عرض الجديدة
          </button>
        </div>
      ) : null}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث برقم الحجز أو اسم المريض أو الهاتف"
            className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[13px] outline-none focus:border-primary/60"
          />
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-52">
          <option value="active">الحجوزات المفتوحة</option>
          <option value="all">كل الحجوزات</option>
          {BOOKING_QUICK.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </Select>
      </div>

      {loading ? <Spinner /> : null}
      {!loading && !list.length ? (
        <div className="mt-3">
          <Empty
            icon={<Building2 size={20} />}
            title="لا توجد حجوزات معمل"
            text="ستظهر هنا حجوزات المواعيد داخل المعمل لحظة وصولها."
          />
        </div>
      ) : null}

      <div className="mt-3 space-y-2">
        {list.map((b) => (
          <button
            key={b.id}
            onClick={() => openBookingSheet(b)}
            className={`card flex w-full items-center gap-3 p-3.5 text-right transition hover:border-primary/25 ${
              b.status === 'received' ? 'border-amber-300 ring-1 ring-amber-200' : ''
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="num text-[13px] font-bold text-primary">{b.bookingNumber}</span>
                <StatusPill status={b.status} />
              </div>
              <p className="mt-1 truncate text-[13px] font-semibold text-primary/80">{b.patientName}</p>
              <p className="num truncate text-[12px] text-primary/62">
                {b.phone} · {arDate(b.date)} · {timeLabel(b.time)}
              </p>
            </div>
            <ChevronDown size={16} className="shrink-0 rotate-90 text-primary/30" />
          </button>
        ))}
      </div>

      <Sheet
        open={Boolean(current)}
        onClose={() => setOpenBooking(null)}
        title={current ? `حجز معمل ${current.bookingNumber}` : ''}
        size="lg"
        footer={
          current ? (
            <div className="flex flex-wrap items-center gap-2">
              <a href={`tel:${current.phone}`} className="flex-1 min-w-[110px]">
                <Btn size="sm" variant="outline" className="w-full"><Phone size={14} /> اتصال</Btn>
              </a>
              <a
                href={waLink(current.whatsapp || current.phone, `مرحبًا ${current.patientName}، بخصوص حجز موعدك بالمعمل رقم ${current.bookingNumber}`)}
                target="_blank"
                rel="noreferrer"
                className="flex-1 min-w-[110px]"
              >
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
                <p className="num text-[12px] text-primary/66">{current.phone}</p>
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

            <Block title="الموعد داخل المعمل">
              <p className="text-[13px] font-semibold text-primary/80">
                {arDate(current.date)} · <span className="num">{timeLabel(current.time)}</span>
              </p>
              <p className="mt-0.5 text-[12px] text-primary/62">حجز داخل مقر المعمل — ليس زيارة منزلية</p>

              <div className="mt-2 border-t border-primary/8 pt-2">
                <p className="mb-1.5 text-[12px] font-bold text-primary/62">تعديل الموعد</p>
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="التاريخ" className="w-40">
                    <Input
                      type="date"
                      value={editDate}
                      min={todayISO()}
                      onChange={(e) => { setEditDate(e.target.value); setEditTime(''); loadEditSlots(e.target.value) }}
                    />
                  </Field>
                  <Field label="الساعة" className="w-44">
                    {loadingEdit ? (
                      <p className="py-2 text-[12px] text-primary/62"><Loader2 size={12} className="inline animate-spin" /> جارٍ قراءة المواعيد…</p>
                    ) : (editSlots || []).length ? (
                      <Select value={editTime} onChange={(e) => setEditTime(e.target.value)}>
                        <option value="">اختر الساعة…</option>
                        {editSlots.map((s) => (
                          <option key={s.id} value={s.time}>{timeLabel(s.time)}</option>
                        ))}
                      </Select>
                    ) : (
                      <p className="py-2 text-[12px] leading-relaxed text-amber-700">
                        لا مواعيد متاحة في هذا اليوم — أضف موعدًا من جدول المواعيد أعلاه.
                      </p>
                    )}
                  </Field>
                  <Btn size="sm" variant="outline" onClick={() => changeSchedule(current)} loading={busy === 'reschedule'}>
                    <CalendarDays size={13} /> حفظ الموعد وإرسال تنبيه
                  </Btn>
                </div>
              </div>
            </Block>

            <Block title="التحاليل المطلوبة">
              <ul className="space-y-1">
                {(current.tests || []).map((t, i) => (
                  <li key={`${t.id || t.name}-${i}`} className="flex items-center gap-1.5 text-[13px] text-primary/70">
                    <FlaskConical size={12} className="shrink-0 text-secondary" /> {t.name}
                  </li>
                ))}
              </ul>
              {current.customTests ? (
                <p className="mt-1 text-[12px] text-primary/60">تحاليل مكتوبة: {current.customTests}</p>
              ) : null}
              {!(current.tests || []).length && !current.customTests ? (
                <p className="text-[12px] text-primary/62">لم يحدد العميل تحاليل.</p>
              ) : null}
            </Block>

            {current.notes ? (
              <Block title="ملاحظات العميل">
                <p className="text-[13px] leading-relaxed text-primary/70">{current.notes}</p>
              </Block>
            ) : null}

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
                <Btn size="sm" variant="outline" onClick={() => resend(current)} loading={busy === 'alert'}>
                  <Send size={13} /> إعادة إرسال التنبيه
                </Btn>
              </div>
            </Block>

            <Block title="سجل الحالة">
              <ul className="space-y-1">
                {(current.updates || []).slice(-6).reverse().map((u, i) => (
                  <li key={`${u.at}-${i}`} className="flex items-center justify-between gap-2 text-[12px] text-primary/70">
                    <span>{u.label || statusOf(u.status).label}</span>
                    <span className="num text-primary/35">
                      {new Date(u.at).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </li>
                ))}
                {!(current.updates || []).length ? <li className="text-[12px] text-primary/56">لا سجل بعد.</li> : null}
              </ul>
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
