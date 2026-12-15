import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, ArrowLeft, Check, Search, X, Clock, CalendarDays, AlertCircle,
  MessageCircle, Home as HomeIcon, Building2, FlaskConical, Phone, Loader2, ShieldCheck,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { Btn, Field, Input, Textarea, Stepper, Spinner } from '../components/ui'
import { categoryLabel, arDate, timeLabel, whatsappLink, CONTACT, CATEGORIES } from '../constants'
import {
  clinicWindow, clinicSlotFree, newClinicNumber, reserveClinicSlot, releaseClinicSlot,
  createClinicBooking, clinicSlotsFor,
} from '../api'
import { notifyNewClinicBooking } from '../notify'

const STEPS = ['الموعد', 'بياناتك', 'المراجعة']
const digits = (s) => String(s || '').replace(/\D/g, '')
const isoOf = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const DAYS_AHEAD = 60
const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

export default function ClinicPage() {
  const navigate = useNavigate()
  const { data: tests } = useLiveShared('tests')

  const [step, setStep] = useState(0)
  const [form, setForm] = useState({
    date: '', time: '', patientName: '', phone: '',
    selected: [], customTests: '', notes: '',
  })
  const [win, setWin] = useState(null)
  const [loadingSlots, setLoadingSlots] = useState(true)
  const [query, setQuery] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [done, setDone] = useState(null)

  const days = useMemo(() => {
    const out = []
    const base = new Date()
    base.setHours(0, 0, 0, 0)
    for (let i = 0; i < DAYS_AHEAD; i += 1) {
      const d = new Date(base)
      d.setDate(base.getDate() + i)
      out.push({
        iso: isoOf(d),
        day: d.getDate(),
        month: MONTHS[d.getMonth()],
        weekday: WEEKDAYS[d.getDay()],
      })
    }
    return out
  }, [])

  const from = days[0].iso
  const to = days[days.length - 1].iso

  useEffect(() => {
    let alive = true
    setLoadingSlots(true)
    clinicWindow(from, to)
      .then((w) => { if (alive) setWin(w) })
      .catch(() => { if (alive) setWin({}) })
      .finally(() => { if (alive) setLoadingSlots(false) })
    return () => { alive = false }
  }, [from, to])

  async function refreshSlots() {
    setLoadingSlots(true)
    try { setWin(await clinicWindow(from, to)) } catch { /* تبقى البيانات السابقة */ }
    setLoadingSlots(false)
  }

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const day = form.date ? win?.[form.date] : null
  const daySlots = day?.slots || []
  const chosenSlot = daySlots.find((s) => s.time === form.time) || null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (tests || [])
      .filter((t) => t.active !== false)
      .filter((t) => (q ? String(t.name || '').toLowerCase().includes(q) : true))
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ar'))
  }, [tests, query])

  const isSelected = (id) => form.selected.some((s) => s.id === id)
  const toggleTest = (t) => {
    setForm((f) => ({
      ...f,
      selected: f.selected.some((s) => s.id === t.id)
        ? f.selected.filter((s) => s.id !== t.id)
        : [...f.selected, { id: t.id, name: t.name }],
    }))
  }

  function validate(stepIndex) {
    const e = {}
    if (stepIndex === 0) {
      if (!form.date) e.date = 'اختر يوم الزيارة.'
      else if (day?.closed) e.date = 'المعمل مغلق في هذا اليوم — اختر يومًا آخر.'
      if (!form.time) e.time = 'اختر الساعة المناسبة.'
      else if (!chosenSlot || !clinicSlotFree(chosenSlot)) e.time = 'هذا الموعد لم يعد متاحًا — اختر ساعة أخرى.'
    }
    if (stepIndex === 1) {
      if (form.patientName.trim().length < 3) e.patientName = 'اكتب اسم المريض بالكامل.'
      if (!/^01\d{9}$/.test(digits(form.phone))) e.phone = 'رقم هاتف غير صحيح (١١ رقمًا يبدأ بـ 01).'
      if (!form.selected.length && !form.customTests.trim()) {
        e.tests = 'اختر تحليلًا واحدًا على الأقل أو اكتب التحاليل المطلوبة.'
      }
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (!validate(step)) return
    setErrors({})
    setStep((s) => Math.min(2, s + 1))
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function back() {
    if (step === 0) { navigate('/'); return }
    setStep((s) => s - 1)
  }

  async function confirm() {
    if (!validate(1)) { setStep(1); return }
    const slot = chosenSlot
    if (!slot || !clinicSlotFree(slot)) {
      setSubmitError('هذا الموعد لم يعد متاحًا — اختر ساعة أخرى.')
      setStep(0)
      await refreshSlots()
      return
    }
    setSubmitting(true)
    setSubmitError('')
    let reserved = false
    try {
      reserved = await reserveClinicSlot(slot)
      if (!reserved) {
        setSubmitError('تم حجز هذا الموعد للتو. الرجاء اختيار ساعة أخرى.')
        setStep(0)
        await refreshSlots()
        return
      }
      const bookingNumber = newClinicNumber()
      const testsText = [...form.selected.map((t) => t.name), form.customTests.trim()].filter(Boolean).join(' · ')
      const payload = {
        bookingNumber,
        patientName: form.patientName.trim(),
        phone: digits(form.phone),
        tests: form.selected.map((t) => ({ id: t.id, name: t.name })),
        testsText,
        customTests: form.customTests.trim(),
        notes: form.notes.trim(),
        date: form.date,
        time: form.time,
        dateLabel: arDate(form.date),
        timeLabel: `الساعة ${timeLabel(form.time)}`,
        place: 'داخل مقر المعمل',
        total: 0,
      }
      await createClinicBooking(payload)
      // تنبيه الإدارة يبدأ بعد حفظ الحجز — لا يعطّل شاشة العميل
      notifyNewClinicBooking(payload)
      setDone(payload)
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      if (reserved) releaseClinicSlot(slot)
      setSubmitError('تعذر إرسال الحجز. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) return <SuccessView done={done} onAgain={() => window.location.reload()} />

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(env(safe-area-inset-bottom,0px)+7.5rem)] pt-4 md:px-8 md:pt-8">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title font-display text-[20px] font-bold text-primary md:text-[24px]">احجز موعدك بالمعمل</h1>
          <p className="mt-0.5 text-[13px] leading-relaxed text-primary/70">
            حجز للزيارة داخل مقر المعمل — منفصل عن خدمة الزيارة المنزلية.
          </p>
        </div>
        <button onClick={() => navigate('/')} className="shrink-0 text-[13px] font-semibold text-primary/62 hover:text-primary">
          إلغاء
        </button>
      </div>

      <div className="card mb-4 px-4 py-3">
        <Stepper steps={STEPS} current={step} />
      </div>

      <div className="card p-4 md:p-6">
        {/* ── الخطوة 1: التاريخ والساعة ─────────────────────── */}
        {step === 0 && (
          <div>
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-primary">
              <CalendarDays size={15} className="text-secondary" /> اختر يوم الزيارة
            </p>
            <div className="mt-2 -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {days.map((d) => {
                const ds = win?.[d.iso]
                const freeCount = (ds?.slots || []).filter(clinicSlotFree).length
                const unavailable = !ds || ds.closed || freeCount === 0
                const active = form.date === d.iso
                return (
                  <button
                    key={d.iso}
                    onClick={() => set({ date: d.iso, time: '' })}
                    disabled={unavailable}
                    className={`flex w-[68px] shrink-0 flex-col items-center gap-0.5 rounded-xl border px-1 py-2 transition disabled:opacity-40 ${
                      active
                        ? 'border-primary bg-primary text-white'
                        : 'border-primary/15 bg-white text-primary/70 hover:border-primary/40'
                    }`}
                  >
                    <span className="text-[12px] font-semibold opacity-70">{d.weekday}</span>
                    <span className="num text-[16px] font-bold leading-none">{d.day}</span>
                    <span className="text-[12px] opacity-70">{d.month}</span>
                    {!unavailable ? (
                      <span className={`num mt-0.5 text-[12px] font-bold ${active ? 'text-white/85' : 'text-secondary'}`}>
                        {freeCount} موعد
                      </span>
                    ) : (
                      <span className="mt-0.5 text-[12px] opacity-70">
                        {ds?.closed ? 'مغلق' : (ds?.slots || []).length ? 'مكتمل' : '—'}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {errors.date ? (
              <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-rose-600">
                <AlertCircle size={13} /> {errors.date}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-primary">
                <Clock size={15} className="text-secondary" /> المواعيد المتاحة
              </p>
              <button
                onClick={refreshSlots}
                className="flex items-center gap-1 text-[12px] font-semibold text-primary/62 hover:text-primary"
              >
                {loadingSlots ? <Loader2 size={12} className="animate-spin" /> : null} تحديث
              </button>
            </div>

            {!form.date ? (
              <p className="mt-2 rounded-xl bg-primary/4 px-3 py-2.5 text-[12px] text-primary/66">
                اختر يومًا من الأعلى لعرض الساعات المتاحة.
              </p>
            ) : loadingSlots ? (
              <Spinner label="جارٍ قراءة المواعيد…" />
            ) : day?.closed ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-amber-800">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                المعمل مغلق في هذا اليوم{day?.reason ? ` (${day.reason})` : ''} — اختر يومًا آخر.
              </p>
            ) : daySlots.length ? (
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {daySlots.map((s) => {
                  const free = clinicSlotFree(s)
                  const active = form.time === s.time
                  return (
                    <button
                      key={s.id}
                      disabled={!free}
                      onClick={() => set({ time: s.time })}
                      className={`flex items-center justify-between gap-1 rounded-xl border px-3 py-2.5 transition disabled:opacity-40 ${
                        active ? 'border-primary bg-primary text-white' : 'border-primary/15 bg-white hover:border-primary/40'
                      }`}
                    >
                      <span className={`num text-[13px] font-bold ${active ? 'text-white' : 'text-primary'}`}>
                        {timeLabel(s.time)}
                      </span>
                      <span
                        className={`num rounded-md px-1.5 py-0.5 text-[12px] font-bold ${
                          active ? 'bg-white/20 text-white' : free ? 'bg-secondary/12 text-secondary' : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {free ? `${s.capacity - s.booked} متاح` : 'مكتمل'}
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="mt-2 rounded-xl bg-primary/4 px-3 py-2.5 text-[12px] leading-relaxed text-primary/66">
                لا توجد مواعيد معروضة لهذا اليوم. اختر يومًا آخر أو تواصل مع المعمل هاتفيًا.
              </p>
            )}

            {errors.time ? (
              <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-rose-600">
                <AlertCircle size={13} /> {errors.time}
              </p>
            ) : null}

            <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-secondary/8 px-3 py-2.5 text-[12px] leading-relaxed text-secondary">
              <ShieldCheck size={13} className="mt-0.5 shrink-0" />
              المواعيد مرتبطة بجدول المعمل الفعلي، ويُقفل الموعد تلقائيًا عند اكتمال عدده — ويؤكَّد حجزك بعد مراجعة الإدارة.
            </p>
          </div>
        )}

        {/* ── الخطوة 2: البيانات والتحاليل ──────────────────── */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="اسم المريض بالكامل" error={errors.patientName}>
                <Input
                  value={form.patientName}
                  onChange={(e) => set({ patientName: e.target.value })}
                  placeholder="مثال: محمد أحمد علي"
                />
              </Field>
              <Field label="رقم الهاتف" error={errors.phone}>
                <Input
                  value={form.phone}
                  inputMode="tel"
                  onChange={(e) => set({ phone: e.target.value })}
                  placeholder="01xxxxxxxxx"
                />
              </Field>
            </div>

            <div>
              <p className="mb-1.5 text-[13px] font-bold text-primary">التحاليل المطلوبة</p>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث عن اسم التحليل…"
                  className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[14px] outline-none placeholder:text-primary/30 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
                />
              </div>
              {errors.tests ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-rose-600">
                  <AlertCircle size={13} /> {errors.tests}
                </p>
              ) : null}
              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-primary/10 p-1.5">
                {!tests ? <Spinner label="جارٍ تحميل التحاليل…" /> : null}
                {filtered.map((t) => {
                  const on = isSelected(t.id)
                  return (
                    <button
                      key={t.id}
                      onClick={() => toggleTest(t)}
                      className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-right transition ${
                        on ? 'border-secondary/40 bg-secondary/8' : 'border-transparent hover:bg-primary/4'
                      }`}
                    >
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? 'border-secondary bg-secondary text-white' : 'border-primary/25'}`}>
                        {on ? <Check size={11} /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-primary">{t.name}</span>
                      <span className="shrink-0 text-[12px] text-primary/56">{categoryLabel(t.category)}</span>
                    </button>
                  )
                })}
                {tests && !filtered.length ? (
                  <p className="px-2 py-4 text-center text-[12px] text-primary/62">
                    لا يوجد تحليل مطابق — اكتبه في خانة «تحاليل أخرى» بالأسفل.
                  </p>
                ) : null}
              </div>

              {form.selected.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {form.selected.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-1 text-[12px] font-semibold text-secondary"
                    >
                      {s.name}
                      <button onClick={() => toggleTest(s)} aria-label="إزالة">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <Field label="تحاليل أخرى (اختياري)" hint="اكتب أي تحليل غير موجود في القائمة — يمكن كتابة أكثر من تحليل">
              <Textarea
                value={form.customTests}
                onChange={(e) => set({ customTests: e.target.value })}
                placeholder="مثال: فيتامين د + وظائف كبد"
              />
            </Field>

            <Field label="ملاحظات (اختياري)">
              <Textarea
                value={form.notes}
                onChange={(e) => set({ notes: e.target.value })}
                placeholder="أي تفاصيل تود إبلاغ المعمل بها قبل الزيارة."
              />
            </Field>
          </div>
        )}

        {/* ── الخطوة 3: المراجعة ───────────────────────────── */}
        {step === 2 && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-primary/4 p-3.5">
              <p className="mb-2 text-[12px] font-bold text-primary/66">الموعد</p>
              <Row k="اليوم" v={arDate(form.date)} />
              <Row k="الساعة" v={timeLabel(form.time)} />
              <Row k="المكان" v="داخل مقر المعمل" />
            </div>

            <div className="rounded-2xl bg-primary/4 p-3.5">
              <p className="mb-2 text-[12px] font-bold text-primary/66">بيانات المريض</p>
              <Row k="الاسم" v={form.patientName} />
              <Row k="رقم الهاتف" v={form.phone} num />
            </div>

            <div className="rounded-2xl bg-primary/4 p-3.5">
              <p className="mb-2 text-[12px] font-bold text-primary/66">التحاليل المطلوبة</p>
              {form.selected.length ? (
                <ul className="space-y-1">
                  {form.selected.map((s) => (
                    <li key={s.id} className="flex items-center gap-1.5 text-[13px] text-primary/75">
                      <span className="h-1 w-1 rounded-full bg-secondary" /> {s.name}
                    </li>
                  ))}
                </ul>
              ) : null}
              {form.customTests ? (
                <p className="mt-1.5 text-[13px] text-primary/60">تحاليل مكتوبة: {form.customTests}</p>
              ) : null}
              <p className="mt-2 border-t border-primary/10 pt-2 text-[12px] leading-relaxed text-primary/62">
                الأسعار تُعتمد من المعمل وتُبلغ لك عند الزيارة أو بالتواصل قبلها.
              </p>
            </div>

            {form.notes ? (
              <div className="rounded-2xl bg-primary/4 p-3.5">
                <p className="mb-1 text-[12px] font-bold text-primary/66">ملاحظات</p>
                <p className="text-[13px] leading-relaxed text-primary/70">{form.notes}</p>
              </div>
            ) : null}

            {submitError ? (
              <p className="flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] font-medium text-rose-600">
                <AlertCircle size={15} className="mt-0.5 shrink-0" /> {submitError}
              </p>
            ) : null}

            <p className="text-center text-[12px] leading-relaxed text-primary/62">
              إرسال الطلب لا يعني تأكيد الموعد نهائيًا — ستتواصل معك إدارة المعمل لتأكيد الحجز.
            </p>
          </div>
        )}
      </div>

      {/* شريط الأزرار */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-primary/10 bg-white/95 pb-[calc(env(safe-area-inset-bottom,0px)+0.7rem)] backdrop-blur-md md:static md:mt-4 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pt-2.5 md:px-0 md:pt-0">
          <Btn variant="outline" size="md" onClick={back} className="shrink-0">
            <ArrowRight size={16} /> {step === 0 ? 'إلغاء' : 'رجوع'}
          </Btn>
          {step === 2 ? (
            <Btn size="md" className="flex-1" onClick={confirm} loading={submitting} disabled={submitting}>
              <Check size={17} /> تأكيد طلب الحجز
            </Btn>
          ) : (
            <Btn size="md" className="flex-1" onClick={next}>
              التالي <ArrowLeft size={17} />
            </Btn>
          )}
        </div>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pt-1.5 text-[12px] md:hidden">
          <span className="font-semibold text-primary/62">الخطوة {step + 1} من 3</span>
          <span className="num font-bold text-primary">
            {form.date ? `${arDate(form.date)}${form.time ? ` · ${timeLabel(form.time)}` : ''}` : 'لم يُحدَّد الموعد'}
          </span>
        </div>
      </div>
    </div>
  )
}

function Row({ k, v, num }) {
  return (
    <div className="flex items-start justify-between gap-3 py-0.5">
      <span className="shrink-0 text-[13px] text-primary/62">{k}</span>
      <span className={`text-left text-[13px] font-semibold text-primary/80 ${num ? 'num' : ''}`}>{v || '—'}</span>
    </div>
  )
}

function SuccessView({ done, onAgain }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 md:px-8 md:py-14">
      <div className="card rise overflow-hidden p-0">
        <div className="hero-navy px-6 py-8 text-center text-white">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/15">
            <Check size={32} />
          </div>
          <h1 className="font-display text-[19px] font-bold md:text-[22px]">تم استلام طلب حجز موعدك بالمعمل</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">
            سُجّل طلبك بنجاح. الموعد يحتاج إلى تأكيد الإدارة — ستتواصل معك إدارة المعمل على رقم الهاتف المسجل لتأكيد
            الحجز، ويمكن أن يبقى الموعد غير مؤكد حتى ذلك الوقت.
          </p>
        </div>
        <div className="space-y-2 p-5">
          <div className="rounded-2xl border border-secondary/25 bg-secondary/8 px-4 py-3 text-center">
            <p className="text-[12px] font-semibold text-secondary/70">رقم الحجز</p>
            <p className="num mt-0.5 font-display text-[24px] font-bold tracking-wide text-secondary">{done.bookingNumber}</p>
            <p className="mt-1 text-[12px] text-secondary/60">احتفظ بهذا الرقم للرجوع إليه عند التواصل مع المعمل</p>
          </div>
          <Row k="اسم المريض" v={done.patientName} />
          <Row k="رقم الهاتف" v={done.phone} num />
          <Row k="الموعد المطلوب" v={`${done.dateLabel} — ${done.timeLabel}`} />
          <Row k="المكان" v="داخل مقر المعمل" />
          <Row k="التحاليل" v={done.testsText || '—'} />
          {done.notes ? <Row k="ملاحظات" v={done.notes} /> : null}
        </div>
        <div className="space-y-2 border-t border-primary/10 p-4">
          <a href={whatsappLink(`مرحبًا، حجزت موعدًا بالمعمل برقم الحجز ${done.bookingNumber}`)} target="_blank" rel="noreferrer">
            <Btn variant="secondary" className="w-full"><MessageCircle size={17} /> تواصل معنا عبر واتساب</Btn>
          </a>
          <a href={`tel:${CONTACT.phones[0]}`}>
            <Btn variant="soft" className="w-full"><Phone size={16} /> اتصل بالمعمل</Btn>
          </a>
          <Link to="/">
            <Btn variant="outline" className="w-full"><HomeIcon size={16} /> العودة للصفحة الرئيسية</Btn>
          </Link>
        </div>
      </div>
      <p className="mt-4 text-center text-[12px] leading-relaxed text-primary/56">
        حجز موعد بالمعمل خدمة مستقلة عن الزيارة المنزلية — للزيارة المنزلية استخدم زر «احجز زيارة منزلية».
      </p>
    </div>
  )
}
