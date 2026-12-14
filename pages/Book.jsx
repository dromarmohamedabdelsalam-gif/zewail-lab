import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight, ArrowLeft, Search, Check, Upload, X, MapPin, LocateFixed, Clock,
  ShieldCheck, MessageCircle, Home as HomeIcon, Loader2, AlertCircle, Package,
  UserPlus, Trash2, Users, FileText,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { maps } from '../lib/maps'
import MapView from '../components/MapView'
import OrderQr from '../components/OrderQr'
import { Btn, Field, Input, Textarea, Stepper, Sheet, Spinner } from '../components/ui'
import {
  CATEGORIES, PERIODS, CONTACT, categoryLabel, money, priceOf, isPublishedPackage,
  todayISO, arDate, whatsappLink,
} from '../constants'
import { createOrder, newOrderNumber, reserveSlot, releaseSlot, slotAvailability, uploadFile, getSettings } from '../api'
import { notifyNewOrder } from '../notify'

const STEPS = ['بيانات المرضى', 'التحاليل', 'عنوان الزيارة', 'الموعد', 'المراجعة']
const digits = (s) => String(s || '').replace(/\D/g, '')
const newKey = () => `p-${Date.now()}-${Math.floor(Math.random() * 999)}`
const emptyPatient = (gender = 'male') => ({ key: newKey(), name: '', age: '', gender })

const EMPTY = {
  patients: [emptyPatient()],
  phone: '', whatsapp: '',
  selected: [], unknownTest: false, customTests: '', prescriptionUrl: '',
  gov: 'الجيزة', city: '6 أكتوبر', area: '', detail: '', street: '', building: '', floor: '', apartment: '', landmark: '',
  lat: null, lng: null, notes: '',
  date: '', period: '',
  pkg: null,
}

export default function BookPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { data: tests } = useLiveShared('tests')
  const { data: packages } = useLiveShared('packages')

  const [form, setForm] = useState(EMPTY)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('all')
  const [uploading, setUploading] = useState(false)
  const [showMap, setShowMap] = useState(false)
  const [avail, setAvail] = useState({})
  const [checking, setChecking] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [done, setDone] = useState(null)
  const [pkgSheet, setPkgSheet] = useState(false)
  const [settings, setSettings] = useState({ bookOpen: true, capacity: 8, coverageNote: '' })
  const prefilled = useRef(false)

  useEffect(() => {
    let alive = true
    getSettings().then((s) => { if (alive) setSettings(s) }).catch(() => {})
    return () => { alive = false }
  }, [])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const firstPatientKey = form.patients[0]?.key
  const multi = form.patients.length > 1

  const offers = useMemo(
    () => (packages || []).filter(isPublishedPackage),
    [packages],
  )

  // pre-select a package coming from /book?pkg=id
  useEffect(() => {
    if (prefilled.current) return
    const pkgId = new URLSearchParams(location.search).get('pkg')
    if (!pkgId || !packages?.length) return
    const pkg = packages.find((p) => p.id === pkgId && isPublishedPackage(p))
    if (!pkg) return
    prefilled.current = true
    applyPackage(pkg)
  }, [location.search, packages])

  // pre-select a single test coming from /book?test=id
  const testPrefilled = useRef(false)
  useEffect(() => {
    if (testPrefilled.current || !tests?.length) return
    const testId = new URLSearchParams(location.search).get('test')
    if (!testId) return
    const hit = tests.find((t) => t.id === testId)
    if (!hit) return
    testPrefilled.current = true
    setForm((f) => (f.selected.some((s) => s.id === hit.id)
      ? f
      : {
          ...f,
          selected: [...f.selected, {
            id: hit.id, name: hit.name, price: priceOf(hit) || 0, category: hit.category, patientKey: f.patients[0]?.key,
          }],
        }))
  }, [location.search, tests])

  function applyPackage(pkg) {
    const items = (pkg.items || []).map((name) => {
      const hit = (tests || []).find((t) => t.name === name)
      return { id: hit?.id || `pkg-${name}`, name, price: 0, category: hit?.category || 'other', fromPkg: pkg.id, patientKey: firstPatientKey }
    })
    setForm((f) => ({
      ...f,
      pkg: { id: pkg.id, name: pkg.name, price: priceOf(pkg) || 0 },
      selected: [...f.selected.filter((s) => s.fromPkg !== pkg.id), ...items],
    }))
    setPkgSheet(false)
  }

  function clearPackage() {
    setForm((f) => ({ ...f, pkg: null, selected: f.selected.filter((s) => !s.fromPkg) }))
  }

  // ── patients ────────────────────────────────────────────────
  function updatePatient(key, patch) {
    setForm((f) => ({ ...f, patients: f.patients.map((p) => (p.key === key ? { ...p, ...patch } : p)) }))
  }
  function addPatient() {
    setForm((f) => ({ ...f, patients: [...f.patients, emptyPatient()] }))
  }
  function removePatient(key) {
    setForm((f) => {
      if (f.patients.length <= 1) return f
      const patients = f.patients.filter((p) => p.key !== key)
      const fallback = patients[0].key
      return {
        ...f,
        patients,
        selected: f.selected.map((s) => (s.patientKey === key ? { ...s, patientKey: fallback } : s)),
      }
    })
  }
  function setSinglePatient() {
    setForm((f) => {
      const first = f.patients[0]
      return {
        ...f,
        patients: [first],
        selected: f.selected.map((s) => ({ ...s, patientKey: first.key })),
      }
    })
  }

  // ── availability ────────────────────────────────────────────
  useEffect(() => {
    let alive = true
    if (!form.date) { setAvail({}); return undefined }
    setChecking(true)
    Promise.all(
      PERIODS.map((p) => slotAvailability(form.date, p.key).then((r) => [p.key, r.available])),
    )
      .then((entries) => { if (alive) setAvail(Object.fromEntries(entries)) })
      .catch(() => { if (alive) setAvail({}) })
      .finally(() => { if (alive) setChecking(false) })
    return () => { alive = false }
  }, [form.date])

  const total = useMemo(() => {
    const extra = form.selected.filter((s) => !s.fromPkg).reduce((sum, s) => sum + Number(s.price || 0), 0)
    return extra + Number(form.pkg?.price || 0)
  }, [form.selected, form.pkg])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (tests || [])
      .filter((t) => t.active !== false)
      .filter((t) => (cat === 'all' ? true : t.category === cat))
      .filter((t) => (q ? t.name.toLowerCase().includes(q) : true))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
  }, [tests, cat, query])

  const isSelected = (id) => form.selected.some((s) => s.id === id && !s.fromPkg)
  const toggleTest = (t) => {
    setForm((f) => {
      const exists = f.selected.some((s) => s.id === t.id && !s.fromPkg)
      return {
        ...f,
        selected: exists
          ? f.selected.filter((s) => !(s.id === t.id && !s.fromPkg))
          : [...f.selected, {
              id: t.id, name: t.name, price: priceOf(t) || 0, category: t.category,
              patientKey: f.patients[0]?.key,
            }],
      }
    })
  }

  async function pickPrescription(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadFile(file, 'prescriptions')
      set({ prescriptionUrl: url })
      setErrors((x) => ({ ...x, prescription: '' }))
    } catch {
      setErrors((x) => ({ ...x, prescription: 'تعذر رفع الصورة، حاول مرة أخرى.' }))
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  async function useMyLocation() {
    try {
      const pos = await maps.getCurrentLocation()
      set({ lat: pos.lat, lng: pos.lng })
      setShowMap(true)
    } catch {
      setErrors((x) => ({ ...x, location: 'لم نتمكن من قراءة موقعك. يمكنك تحديد الموقع على الخريطة يدويًا.' }))
      setShowMap(true)
    }
  }

  function validate(stepIndex) {
    const e = {}
    if (stepIndex === 0) {
      form.patients.forEach((p, i) => {
        if (p.name.trim().length < 3) e[`name${i}`] = 'اكتب الاسم بالكامل.'
        const age = Number(p.age)
        if (!age || age < 0 || age > 120) e[`age${i}`] = 'أدخل عمرًا صحيحًا.'
      })
      if (!/^01\d{9}$/.test(digits(form.phone))) e.phone = 'رقم هاتف غير صحيح (١١ رقمًا يبدأ بـ 01).'
      if (form.whatsapp && !/^01\d{9}$/.test(digits(form.whatsapp))) e.whatsapp = 'رقم واتساب غير صحيح.'
    }
    if (stepIndex === 1) {
      if (!form.selected.length && !form.unknownTest) e.selected = 'اختر تحليلًا واحدًا على الأقل أو حدّد «لا أعرف اسم التحليل».'
      if (form.unknownTest && !form.customTests.trim() && !form.prescriptionUrl) {
        e.customTests = 'اكتب اسم التحليل أو أرفق صورة طلب الطبيب.'
      }
    }
    if (stepIndex === 2) {
      if (!form.gov.trim()) e.gov = 'أدخل المحافظة.'
      if (!form.city.trim()) e.city = 'أدخل المدينة.'
      if (!form.area.trim()) e.area = 'أدخل المنطقة.'
      if (form.detail.trim().length < 6) e.detail = 'اكتب العنوان بالتفصيل (الشارع وأقرب علامة).'
      if (!form.building.trim()) e.building = 'أدخل رقم العقار.'
    }
    if (stepIndex === 3) {
      if (!form.date) e.date = 'اختر تاريخ الزيارة.'
      else if (form.date < todayISO()) e.date = 'لا يمكن اختيار تاريخ سابق.'
      if (!form.period) e.period = 'اختر الفترة المناسبة.'
      if (form.period && avail[form.period] !== undefined && avail[form.period] <= 0) {
        e.period = 'هذه الفترة مكتملة، اختر فترة أخرى.'
      }
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (!validate(step)) return
    setErrors({})
    setStep((s) => Math.min(4, s + 1))
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function back() {
    if (step === 0) { navigate('/'); return }
    setStep((s) => s - 1)
  }

  async function confirm() {
    if (!validate(3)) { setStep(3); return }
    if (!settings.bookOpen) {
      setStep(3)
      setSubmitError('استقبال الحجوزات متوقف مؤقتًا من إدارة المعمل. للاستفسار تواصل معنا عبر واتساب أو الهاتف.')
      return
    }
    setSubmitting(true)
    setSubmitError('')
    let reservedNow = false
    try {
      const reserved = await reserveSlot(form.date, form.period)
      if (!reserved) {
        setSubmitError('لقد اكتمل عدد الزيارات في هذه الفترة للتو. الرجاء اختيار فترة أخرى.')
        setStep(3)
        return
      }
      reservedNow = true
      const orderNumber = newOrderNumber()
      const addressText = [
        `${form.gov.trim()} - ${form.city.trim()} - ${form.area.trim()}`,
        form.detail.trim(),
        form.street ? `شارع ${form.street.trim()}` : '',
        `عقار ${form.building.trim()}`,
        form.floor ? `الدور ${form.floor.trim()}` : '',
        form.apartment ? `شقة ${form.apartment.trim()}` : '',
        form.landmark ? `علامة مميزة: ${form.landmark.trim()}` : '',
      ].filter(Boolean).join('، ')
      const patients = form.patients.map((p, i) => ({
        key: p.key, order: i + 1, name: p.name.trim(), age: Number(p.age), gender: p.gender,
      }))
      const patientLabel = patients.length > 1
        ? `${patients[0].name} + ${patients.length - 1} ${patients.length === 2 ? 'مريض آخر' : 'مرضى آخرين'}`
        : patients[0].name
      const orderData = {
        orderNumber,
        patients,
        patientName: patientLabel,
        patientsCount: patients.length,
        phone: digits(form.phone),
        whatsapp: digits(form.whatsapp || form.phone),
        age: patients[0].age,
        gender: patients[0].gender,
        tests: form.selected.map((s) => ({
          id: s.id,
          name: s.name,
          price: s.fromPkg ? 0 : Number(s.price || 0),
          fromPkg: s.fromPkg || null,
          patientKey: s.patientKey || firstPatientKey,
          patientName: (patients.find((p) => p.key === s.patientKey) || patients[0]).name,
        })),
        package: form.pkg,
        customTests: form.unknownTest ? form.customTests.trim() : '',
        prescriptionUrl: form.prescriptionUrl || '',
        gov: form.gov.trim(),
        city: form.city.trim(),
        area: form.area.trim(),
        detail: form.detail.trim(),
        street: form.street.trim(),
        building: form.building.trim(),
        floor: form.floor.trim(),
        apartment: form.apartment.trim(),
        landmark: form.landmark.trim(),
        addressText,
        lat: form.lat,
        lng: form.lng,
        date: form.date,
        period: form.period,
        notes: form.notes.trim(),
        total,
      }
      await createOrder(orderData)
      // تنبيه الإدارة يبدأ بعد حفظ الطلب — لا يعطّل واجهة العميل
      notifyNewOrder({ ...orderData, orderNumber })
      setDone({
        orderNumber,
        patientName: patientLabel,
        patients,
        date: form.date,
        period: form.period,
        phone: digits(form.phone),
      })
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      if (reservedNow) releaseSlot(form.date, form.period)
      setSubmitError('تعذر إرسال الطلب. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) return <SuccessView done={done} />

  const testsForPatient = (key) => form.selected.filter((s) => (s.patientKey || firstPatientKey) === key)

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(env(safe-area-inset-bottom,0px)+7.5rem)] pt-4 md:px-8 md:pt-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="page-title font-display text-[20px] font-bold text-primary md:text-[24px]">احجز زيارة منزلية</h1>
          <p className="mt-0.5 text-[13px] text-primary/70">خمس خطوات واضحة ويصلك تأكيد الزيارة.</p>
        </div>
        <button onClick={() => navigate('/')} className="text-[13px] font-semibold text-primary/62 hover:text-primary">إلغاء</button>
      </div>

      {!settings.bookOpen ? (
        <p className="mb-3 flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-amber-800">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          استقبال الحجوزات متوقف مؤقتًا من إدارة المعمل. يمكنك التواصل معنا عبر واتساب أو الهاتف لحجز زيارتك.
        </p>
      ) : null}

      <div className="card mb-4 px-4 py-3">
        <Stepper steps={STEPS} current={step} />
      </div>

      <div className="card p-4 md:p-6">
        {/* ── STEP 1: patients ─────────────────────────────── */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="رقم الهاتف" error={errors.phone}>
                <Input value={form.phone} inputMode="tel" onChange={(e) => set({ phone: e.target.value })} placeholder="01xxxxxxxxx" />
              </Field>
              <Field label="رقم الواتساب" hint="اتركه فارغًا إذا كان نفس رقم الهاتف" error={errors.whatsapp}>
                <Input value={form.whatsapp} inputMode="tel" onChange={(e) => set({ whatsapp: e.target.value })} placeholder="01xxxxxxxxx" />
              </Field>
            </div>

            <div>
              <p className="mb-2 text-[13px] font-semibold text-primary/70">هل الحجز لمريض واحد أم أكثر؟</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={setSinglePatient}
                  className={`rounded-xl border py-2.5 text-[13px] font-semibold transition ${
                    !multi ? 'border-primary bg-primary text-white' : 'border-primary/15 bg-white text-primary/60'
                  }`}
                >
                  مريض واحد
                </button>
                <button
                  type="button"
                  onClick={() => { if (!multi) addPatient() }}
                  className={`rounded-xl border py-2.5 text-[13px] font-semibold transition ${
                    multi ? 'border-primary bg-primary text-white' : 'border-primary/15 bg-white text-primary/60'
                  }`}
                >
                  أكثر من مريض
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {form.patients.map((p, i) => (
                <div key={p.key} className="rounded-2xl border border-primary/12 bg-white p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[13px] font-bold text-primary">
                      <Users size={13} className="text-secondary" /> بيانات المريض {i + 1}
                    </p>
                    {form.patients.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removePatient(p.key)}
                        className="rounded-lg bg-rose-50 p-1.5 text-rose-500"
                        aria-label="حذف المريض"
                      >
                        <Trash2 size={13} />
                      </button>
                    ) : null}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <Field label="الاسم بالكامل" error={errors[`name${i}`]} className="sm:col-span-2">
                      <Input value={p.name} onChange={(e) => updatePatient(p.key, { name: e.target.value })} placeholder="مثال: محمد أحمد علي" />
                    </Field>
                    <Field label="العمر" error={errors[`age${i}`]}>
                      <Input value={p.age} inputMode="numeric" onChange={(e) => updatePatient(p.key, { age: e.target.value })} placeholder="مثال: 35" />
                    </Field>
                    <Field label="النوع">
                      <div className="grid grid-cols-2 gap-2">
                        {[{ k: 'male', l: 'ذكر' }, { k: 'female', l: 'أنثى' }].map((g) => (
                          <button
                            key={g.k}
                            type="button"
                            onClick={() => updatePatient(p.key, { gender: g.k })}
                            className={`rounded-xl border py-2.5 text-[13px] font-semibold transition ${
                              p.gender === g.k ? 'border-primary bg-primary text-white' : 'border-primary/15 bg-white text-primary/60'
                            }`}
                          >
                            {g.l}
                          </button>
                        ))}
                      </div>
                    </Field>
                  </div>
                </div>
              ))}
            </div>

            <Btn variant="soft" size="sm" onClick={addPatient} className="w-full">
              <UserPlus size={15} /> إضافة مريض آخر لهذه الزيارة
            </Btn>
          </div>
        )}

        {/* ── STEP 2: tests ────────────────────────────────── */}
        {step === 1 && (
          <div>
            {form.pkg ? (
              <div className="mb-3 flex items-center gap-3 rounded-2xl border border-secondary/25 bg-secondary/8 px-3.5 py-3">
                <Package size={18} className="shrink-0 text-secondary" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-secondary">باقة مختارة: {form.pkg.name}</p>
                  <p className="num text-[12px] text-secondary/70">
                    {form.pkg.price > 0 ? `${money(form.pkg.price)} شاملة الزيارة المنزلية` : 'السعر يُعتمد بعد مراجعة الطلب'}
                  </p>
                </div>
                <button onClick={clearPackage} className="rounded-lg bg-white/70 p-1.5 text-secondary" aria-label="إزالة الباقة">
                  <X size={15} />
                </button>
              </div>
            ) : offers.length ? (
              <button
                onClick={() => setPkgSheet(true)}
                className="mb-3 flex w-full items-center justify-between rounded-2xl border border-dashed border-primary/25 bg-primary/4 px-3.5 py-3 text-[13px] font-semibold text-primary"
              >
                <span className="flex items-center gap-2"><Package size={17} /> أو اختر باقة جاهزة</span>
                <ArrowLeft size={16} />
              </button>
            ) : null}

            <div className="relative">
              <Search size={17} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث عن اسم التحليل…"
                className="w-full rounded-xl border border-primary/15 bg-white py-3 pr-10 pl-3 text-[14px] outline-none transition placeholder:text-primary/30 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
              />
            </div>

            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => setCat('all')}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                  cat === 'all' ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60'
                }`}
              >
                الكل
              </button>
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCat(c.key)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                    cat === c.key ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {errors.selected ? (
              <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-600">
                <AlertCircle size={14} /> {errors.selected}
              </p>
            ) : null}

            <div className="mt-3 max-h-[42vh] space-y-1.5 overflow-y-auto rounded-2xl border border-primary/10 p-1.5 md:max-h-80">
              {!tests ? <Spinner /> : null}
              {filtered.map((t) => {
                const on = isSelected(t.id)
                const price = priceOf(t)
                return (
                  <button
                    key={t.id}
                    onClick={() => toggleTest(t)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition ${
                      on ? 'border-secondary/40 bg-secondary/8' : 'border-transparent hover:bg-primary/4'
                    }`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-secondary bg-secondary text-white' : 'border-primary/25'}`}>
                      {on ? <Check size={12} /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-primary">{t.name}</span>
                      <span className="block text-[12px] text-primary/62">{categoryLabel(t.category)}{t.days ? ` · النتيجة ${t.days}` : ''}</span>
                    </span>
                    <span className={`shrink-0 text-[12px] font-bold ${price ? 'num text-primary/75' : 'text-primary/35'}`}>
                      {price ? money(price) : 'بعد المراجعة'}
                    </span>
                  </button>
                )
              })}
              {tests && !filtered.length ? (
                <p className="px-3 py-6 text-center text-[13px] text-primary/62">لا يوجد تحليل مطابق — يمكنك كتابة اسم التحليل في الخيار أدناه.</p>
              ) : null}
            </div>

            {/* prescription upload — always available */}
            <div className="mt-3 rounded-2xl border border-primary/12 bg-primary/3 p-3.5">
              <p className="mb-1 flex items-center gap-1.5 text-[13px] font-bold text-primary">
                <FileText size={14} className="text-secondary" /> إرفاق صورة طلب الطبيب
              </p>
              <p className="mb-2 text-[12px] leading-relaxed text-primary/66">
                صوّر طلب التحاليل وأرفقه — يساعدنا في تجهيز الزيارة بدقة حتى لو لم تكن متأكدًا من أسماء التحاليل.
              </p>
              <input id="rx" type="file" accept="image/*" capture="environment" className="hidden" onChange={pickPrescription} />
              <label
                htmlFor="rx"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/30 bg-white px-3 py-3 text-[13px] font-semibold text-primary/70"
              >
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {form.prescriptionUrl ? 'استبدال الصورة المرفقة' : 'إرفاق صورة طلب الطبيب'}
              </label>
              {form.prescriptionUrl ? (
                <div className="mt-2 flex items-center gap-2 rounded-xl bg-white p-2">
                  <img src={form.prescriptionUrl} alt="طلب الطبيب" className="h-14 w-14 rounded-lg object-cover" />
                  <span className="flex-1 text-[12px] font-semibold text-secondary">تم إرفاق صورة الطلب ✓</span>
                  <button onClick={() => set({ prescriptionUrl: '' })} className="rounded-lg bg-rose-50 p-1.5 text-rose-500">
                    <X size={14} />
                  </button>
                </div>
              ) : null}
              {errors.prescription ? <p className="mt-1 text-[12px] text-rose-600">{errors.prescription}</p> : null}
            </div>

            <div className="mt-3 rounded-2xl border border-primary/12 bg-primary/3 p-3.5">
              <button onClick={() => set({ unknownTest: !form.unknownTest })} className="flex w-full items-center gap-2.5 text-right">
                <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${form.unknownTest ? 'border-primary bg-primary text-white' : 'border-primary/25'}`}>
                  {form.unknownTest ? <Check size={12} /> : null}
                </span>
                <span className="text-[14px] font-bold text-primary">لا أعرف اسم التحليل</span>
              </button>
              {form.unknownTest ? (
                <div className="mt-3">
                  <Field label="اكتب اسم التحليل كما هو في طلب الطبيب" error={errors.customTests}>
                    <Textarea
                      value={form.customTests}
                      onChange={(e) => set({ customTests: e.target.value })}
                      placeholder="مثال: تحليل فيتامين د + وظائف كبد"
                    />
                  </Field>
                </div>
              ) : null}
            </div>

            {form.selected.length ? (
              <div className="mt-4">
                <p className="mb-1.5 text-[13px] font-bold text-primary/70">التحاليل المختارة ({form.selected.length})</p>
                <div className="space-y-1.5">
                  {form.selected.map((s) => (
                    <div
                      key={`${s.id}-${s.fromPkg || ''}-${s.patientKey || ''}`}
                      className="flex flex-wrap items-center gap-2 rounded-xl bg-primary/6 px-2.5 py-2"
                    >
                      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-primary">{s.name}</span>
                      {s.fromPkg ? (
                        <span className="rounded-lg bg-secondary/12 px-1.5 py-0.5 text-[12px] font-bold text-secondary">ضمن الباقة</span>
                      ) : null}
                      {multi ? (
                        <select
                          value={s.patientKey || firstPatientKey}
                          onChange={(e) => setForm((f) => ({
                            ...f,
                            selected: f.selected.map((x) => (x === s ? { ...x, patientKey: e.target.value } : x)),
                          }))}
                          className="rounded-lg border border-primary/20 bg-white px-1.5 py-1 text-[12px] font-semibold text-primary/70"
                          aria-label="لأي مريض"
                        >
                          {form.patients.map((p, i) => (
                            <option key={p.key} value={p.key}>{p.name.trim() || `مريض ${i + 1}`}</option>
                          ))}
                        </select>
                      ) : null}
                      {!s.fromPkg ? (
                        <button onClick={() => toggleTest(s)} className="text-primary/56 hover:text-rose-500" aria-label="إزالة">
                          <X size={13} />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ── STEP 3: address ──────────────────────────────── */}
        {step === 2 && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl bg-secondary/8 px-3.5 py-2.5 text-[12px] leading-relaxed text-secondary md:col-span-2">
              <ShieldCheck size={13} className="ml-1 inline" /> {settings.coverageNote || CONTACT.coverage}
            </div>
            <Field label="المحافظة" error={errors.gov}>
              <Input value={form.gov} onChange={(e) => set({ gov: e.target.value })} placeholder="الجيزة" />
            </Field>
            <Field label="المدينة" error={errors.city}>
              <Input value={form.city} onChange={(e) => set({ city: e.target.value })} placeholder="6 أكتوبر" />
            </Field>
            <Field label="المنطقة" error={errors.area} className="md:col-span-2">
              <Input value={form.area} onChange={(e) => set({ area: e.target.value })} placeholder="مثال: ميدان الحصري" />
            </Field>
            <Field label="العنوان بالتفصيل" error={errors.detail} className="md:col-span-2">
              <Textarea value={form.detail} onChange={(e) => set({ detail: e.target.value })} placeholder="اكتب العنوان كما تحب أن يصل إليه المندوب" />
            </Field>
            <Field label="اسم الشارع">
              <Input value={form.street} onChange={(e) => set({ street: e.target.value })} placeholder="شارع…" />
            </Field>
            <Field label="رقم العقار" error={errors.building}>
              <Input value={form.building} onChange={(e) => set({ building: e.target.value })} placeholder="مثال: 12" />
            </Field>
            <Field label="الدور">
              <Input value={form.floor} onChange={(e) => set({ floor: e.target.value })} placeholder="مثال: 4" />
            </Field>
            <Field label="رقم الشقة">
              <Input value={form.apartment} onChange={(e) => set({ apartment: e.target.value })} placeholder="مثال: 42" />
            </Field>
            <Field label="علامة مميزة للمكان" className="md:col-span-2">
              <Input value={form.landmark} onChange={(e) => set({ landmark: e.target.value })} placeholder="مثال: أمام صيدلية…" />
            </Field>
            <Field label="ملاحظات إضافية (اختياري)" className="md:col-span-2">
              <Textarea
                value={form.notes}
                onChange={(e) => set({ notes: e.target.value })}
                placeholder="أي تفاصيل تساعد المندوب — مثل صعوبة الوصول أو وقت مناسب للاتصال."
              />
            </Field>

            <div className="md:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <Btn variant="outline" size="sm" onClick={useMyLocation}><LocateFixed size={15} /> استخدم موقعي الحالي</Btn>
                <Btn variant="ghost" size="sm" onClick={() => setShowMap((s) => !s)}>
                  <MapPin size={15} /> {showMap ? 'إخفاء الخريطة' : 'تحديد الموقع على الخريطة'}
                </Btn>
                {form.lat ? <span className="num text-[12px] font-semibold text-secondary">تم تحديد الموقع ✓</span> : null}
              </div>
              {errors.location ? <p className="mt-1.5 text-[12px] text-rose-600">{errors.location}</p> : null}
              {showMap ? (
                <div className="mt-2 overflow-hidden rounded-2xl border border-primary/12">
                  <MapView
                    center={
                      form.lat
                        ? [form.lat, form.lng]
                        : (settings?.locationLat != null && settings?.locationLng != null
                          && Number.isFinite(Number(settings.locationLat)) && Number.isFinite(Number(settings.locationLng))
                          ? [Number(settings.locationLat), Number(settings.locationLng)]
                          : CONTACT.coords)
                    }
                    zoom={15}
                    markers={form.lat ? [{ lat: form.lat, lng: form.lng, label: 'موقع الزيارة' }] : []}
                    onMapClick={({ lat, lng }) => set({ lat, lng })}
                    showUserLocation
                    className="h-56 w-full"
                  />
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* ── STEP 4: date & period ────────────────────────── */}
        {step === 3 && (
          <div>
            <Field label="تاريخ الزيارة" error={errors.date}>
              <Input
                type="date"
                value={form.date}
                min={todayISO()}
                onChange={(e) => set({ date: e.target.value, period: '' })}
              />
            </Field>
            <p className="mb-3 mt-3 text-[12px] font-bold text-primary/70">الفترة المناسبة للزيارة</p>
            <div className="grid gap-2">
              {PERIODS.map((p) => {
                const left = avail[p.key]
                const full = p.key in avail && left <= 0
                const active = form.period === p.key
                return (
                  <button
                    key={p.key}
                    disabled={full || !form.date}
                    onClick={() => set({ period: p.key })}
                    className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-right transition disabled:opacity-50 ${
                      active ? 'border-primary bg-primary/6' : 'border-primary/15 bg-white hover:border-primary/30'
                    }`}
                  >
                    <span>
                      <span className="block text-[14px] font-bold text-primary">{p.label}</span>
                      <span className="num block text-[12px] text-primary/66">{p.time}</span>
                    </span>
                    <span className={`num rounded-lg px-2 py-1 text-[12px] font-bold ${
                      full ? 'bg-rose-50 text-rose-600' : active ? 'bg-secondary/15 text-secondary' : 'bg-primary/6 text-primary/66'
                    }`}>
                      {!form.date ? 'اختر التاريخ' : checking ? 'جارٍ التحقق…' : full ? 'مكتمل' : left !== undefined ? `${left} أماكن متاحة` : 'متاح'}
                    </span>
                  </button>
                )
              })}
            </div>
            {errors.period ? <p className="mt-2 text-[12px] font-medium text-rose-600">{errors.period}</p> : null}
            {!form.date ? <p className="mt-2 text-[12px] text-primary/62">اختر التاريخ أولًا لعرض الفترات المتاحة.</p> : null}
            <div className="mt-4 rounded-2xl bg-primary/4 p-3.5">
              <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/70">
                <Clock size={13} className="mt-0.5 shrink-0 text-secondary" />
                الموعد يُحجز فقط بعد التأكد من توفر الفترة. سيتم التواصل معك لتأكيد الزيارة.
              </p>
            </div>
          </div>
        )}

        {/* ── STEP 5: review ───────────────────────────────── */}
        {step === 4 && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-primary/4 p-3.5">
              <p className="mb-2 text-[12px] font-bold text-primary/66">بيانات المرضى</p>
              {form.patients.map((p, i) => (
                <div key={p.key} className="border-b border-primary/8 py-1.5 last:border-b-0">
                  <p className="text-[13px] font-bold text-primary">{p.name} <span className="text-[12px] font-normal text-primary/62">— مريض {i + 1}</span></p>
                  <p className="num text-[12px] text-primary/66">{p.age} سنة · {p.gender === 'male' ? 'ذكر' : 'أنثى'}</p>
                </div>
              ))}
              <div className="mt-2 border-t border-primary/8 pt-2">
                <Row k="رقم الهاتف" v={form.phone} num />
                <Row k="رقم الواتساب" v={form.whatsapp || form.phone} num />
              </div>
            </div>

            <div className="rounded-2xl bg-primary/4 p-3.5">
              <p className="mb-2 text-[12px] font-bold text-primary/66">التحاليل المطلوبة</p>
              {form.pkg ? <p className="mb-1 text-[13px] font-bold text-secondary">باقة: {form.pkg.name}</p> : null}
              {multi ? (
                <div className="space-y-2">
                  {form.patients.map((p, i) => {
                    const list = testsForPatient(p.key)
                    return (
                      <div key={p.key}>
                        <p className="text-[12px] font-bold text-primary/70">{p.name || `مريض ${i + 1}`}</p>
                        <ul className="mt-0.5 space-y-0.5">
                          {list.length ? list.map((s) => (
                            <li key={`${s.id}-${s.fromPkg || ''}`} className="flex items-center justify-between text-[13px] text-primary/70">
                              <span>{s.name}</span>
                              <span className={`text-[12px] ${s.fromPkg || !s.price ? 'text-primary/56' : 'num text-primary/66'}`}>
                                {s.fromPkg ? 'ضمن الباقة' : s.price ? money(s.price) : 'بعد المراجعة'}
                              </span>
                            </li>
                          )) : <li className="text-[12px] text-primary/56">لم يتم تحديد تحاليل لهذا المريض</li>}
                        </ul>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <ul className="space-y-1">
                  {form.selected.map((s) => (
                    <li key={`${s.id}-${s.fromPkg || ''}`} className="flex items-center justify-between text-[13px] text-primary/75">
                      <span>{s.name}</span>
                      <span className={`text-[12px] ${s.fromPkg || !s.price ? 'text-primary/56' : 'num text-primary/66'}`}>
                        {s.fromPkg ? 'ضمن الباقة' : s.price ? money(s.price) : 'بعد المراجعة'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {form.customTests ? <p className="mt-2 text-[13px] text-primary/60">تحاليل مكتوبة: {form.customTests}</p> : null}
              {form.prescriptionUrl ? (
                <p className="mt-1.5 text-[12px] font-semibold text-secondary">تم إرفاق صورة طلب الطبيب ✓</p>
              ) : null}
              <div className="mt-2 flex items-center justify-between border-t border-primary/10 pt-2">
                <span className="text-[13px] font-bold text-primary">{total > 0 ? 'الإجمالي المعلن' : 'السعر'}</span>
                <span className={`text-[14px] font-bold text-primary ${total > 0 ? 'num' : ''}`}>
                  {total > 0 ? money(total) : 'يُعتمد بعد مراجعة الطلب'}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-primary/4 p-3.5">
              <p className="mb-2 text-[12px] font-bold text-primary/66">عنوان الزيارة</p>
              <p className="text-[13px] leading-relaxed text-primary/75">
                {[`${form.gov} - ${form.city} - ${form.area}`, form.detail, form.street && `شارع ${form.street}`,
                  `عقار ${form.building}`, form.floor && `الدور ${form.floor}`, form.apartment && `شقة ${form.apartment}`,
                  form.landmark && `علامة مميزة: ${form.landmark}`].filter(Boolean).join('، ')}
              </p>
              {form.lat ? <p className="num mt-1 text-[12px] font-semibold text-secondary">تم تحديد الموقع على الخريطة ✓</p> : null}
            </div>

            <div className="rounded-2xl bg-primary/4 p-3.5">
              <p className="mb-2 text-[12px] font-bold text-primary/66">الموعد</p>
              <Row k="التاريخ" v={arDate(form.date)} />
              <Row k="الفترة" v={PERIODS.find((p) => p.key === form.period)?.label || ''} />
              {form.notes ? <Row k="ملاحظات" v={form.notes} /> : null}
            </div>

            {submitError ? (
              <p className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] font-medium text-rose-600">
                <AlertCircle size={15} /> {submitError}
              </p>
            ) : null}

            <p className="text-center text-[12px] leading-relaxed text-primary/62">
              سيتم التواصل معك لتأكيد تفاصيل الزيارة والموعد. أي سعر يُعتمد نهائيًا بعد مراجعة الطلب من المعمل.
            </p>
          </div>
        )}
      </div>

      {/* sticky action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-primary/10 bg-white/95 pb-[calc(env(safe-area-inset-bottom,0px)+0.7rem)] backdrop-blur-md md:static md:mt-4 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pt-2.5 md:px-0 md:pt-0">
          <Btn variant="outline" size="md" onClick={back} className="shrink-0">
            <ArrowRight size={16} /> {step === 0 ? 'إلغاء' : 'رجوع'}
          </Btn>
          {step === 4 ? (
            <Btn size="md" className="flex-1" onClick={confirm} loading={submitting} disabled={submitting}>
              <Check size={17} /> تأكيد حجز الزيارة المنزلية
            </Btn>
          ) : (
            <Btn size="md" className="flex-1" onClick={next}>
              التالي <ArrowLeft size={17} />
            </Btn>
          )}
        </div>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pt-1.5 text-[12px] md:hidden">
          <span className="font-semibold text-primary/62">الخطوة {step + 1} من 5</span>
          <span className={`font-bold text-primary ${total > 0 ? 'num' : 'text-[12px]'}`}>
            {total > 0 ? money(total) : 'السعر بعد المراجعة'}
          </span>
        </div>
      </div>

      <Sheet open={pkgSheet} onClose={() => setPkgSheet(false)} title="الباقات والعروض">
        <div className="space-y-2.5">
          {offers.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPackage(p)}
              className="w-full rounded-2xl border border-primary/12 p-3.5 text-right transition hover:border-primary/30"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-primary">{p.name}</span>
                <span className="num text-[13px] font-bold text-secondary">{money(priceOf(p))}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-[12px] text-primary/66">{(p.items || []).join(' · ')}</p>
            </button>
          ))}
          {!offers.length ? <p className="py-6 text-center text-[13px] text-primary/62">لا توجد باقات منشورة حاليًا.</p> : null}
        </div>
      </Sheet>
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

function SuccessView({ done }) {
  const period = PERIODS.find((p) => p.key === done.period)
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 md:px-8 md:py-14">
      <div className="card rise overflow-hidden p-0">
        <div className="hero-navy px-6 py-8 text-center text-white">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/15">
            <Check size={32} />
          </div>
          <h1 className="font-display text-[19px] font-bold md:text-[22px]">تم استلام طلب الزيارة المنزلية بنجاح</h1>
          <p className="mt-1.5 text-[13px] text-white/70">
            تم تسجيل طلبك، وستتواصل معك إدارة المعمل على رقم الهاتف/واتساب المسجل لتأكيد تفاصيل الزيارة والموعد.
          </p>
        </div>
        <div className="space-y-2 p-5">
          <div className="rounded-2xl border border-secondary/25 bg-secondary/8 px-4 py-3 text-center">
            <p className="text-[12px] font-semibold text-secondary/70">رقم الطلب</p>
            <p className="num mt-0.5 font-display text-[24px] font-bold tracking-wide text-secondary">{done.orderNumber}</p>
            <p className="mt-1 text-[12px] text-secondary/60">احتفظ بهذا الرقم لمتابعة الطلب وعرض النتائج</p>
          </div>
          <OrderQr number={done.orderNumber} compact />
          <Row k="اسم المريض" v={done.patientName} />
          {done.patients?.length > 1 ? (
            <div className="rounded-xl bg-primary/4 px-3 py-2">
              {done.patients.map((p, i) => (
                <p key={p.key} className="text-[12px] text-primary/65">{i + 1}. {p.name} — {p.age} سنة</p>
              ))}
            </div>
          ) : null}
          <Row k="تاريخ الزيارة" v={arDate(done.date)} />
          <Row k="الفترة" v={period?.label} />
          <Row k="رقم الهاتف" v={done.phone} num />
        </div>
        <div className="space-y-2 border-t border-primary/10 p-4">
          <a href={whatsappLink(`مرحبًا، حجزت زيارة منزلية برقم الطلب ${done.orderNumber}`)} target="_blank" rel="noreferrer">
            <Btn variant="secondary" className="w-full"><MessageCircle size={17} /> تواصل معنا عبر واتساب</Btn>
          </a>
          <Link to="/track">
            <Btn variant="soft" className="w-full"><Search size={16} /> متابعة حالة الطلب</Btn>
          </Link>
          <Link to="/">
            <Btn variant="outline" className="w-full"><HomeIcon size={16} /> العودة للصفحة الرئيسية</Btn>
          </Link>
        </div>
      </div>
      <p className="mt-4 text-center text-[12px] leading-relaxed text-primary/56">
        يمكنك متابعة الطلب على أي جهاز باستخدام رقم الطلب ورقم الهاتف المسجل.
      </p>
    </div>
  )
}
