import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Stethoscope, Building2, LogIn, LogOut, ShieldCheck, Plus, Search, FlaskConical,
  Printer, ChevronDown, Check, X, Percent, Phone, MapPin, CalendarDays, FileText,
  TrendingUp, Users, Wallet, BadgeCheck, Clock3, Copy, AlertCircle, Loader2, Sparkles,
} from 'lucide-react'
import { auth } from '../lib/auth'
import { useLiveShared } from '../lib/useLive'
import { print } from '../lib/print'
import { Btn, Field, Input, Select, Textarea, Spinner, Logo, Empty, Sheet } from '../components/ui'
import { CATEGORIES, categoryLabel, money, arDate } from '../constants'
import { useContact } from '../hooks/useContact'
import { notifyNewReferral, notifyNewProvider } from '../notify'
import {
  CASES, KIND_LABELS, CASE_STATUSES, PROVIDER_STATUS,
  caseStatusOf, computeTotals, createCase, getRate, myProvider, newCaseNumber,
  periodBounds, providerStatusOf, registerProvider,
} from '../referrals'

const STATUS_TONES = Object.fromEntries(CASE_STATUSES.map((s) => [s.key, s]))

export function CaseStatusPill({ status }) {
  const s = caseStatusOf(status)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${s.tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

function Stat({ icon: Icon, label, value, hint, tone = 'navy' }) {
  const teal = tone === 'teal'
  const gold = tone === 'gold'
  return (
    <div className="card flex items-center gap-3 p-3.5">
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          gold ? 'bg-[#C5A66A]/14 text-[#8f7433]' : teal ? 'bg-secondary/10 text-secondary' : 'bg-primary/7 text-primary'
        }`}
      >
        <Icon size={17} strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="num font-display text-[17px] font-bold leading-tight text-primary">{value}</p>
        <p className="truncate text-[12px] font-semibold text-primary/60">{label}</p>
        {hint ? <p className="truncate text-[12px] text-primary/62">{hint}</p> : null}
      </div>
    </div>
  )
}

function SignInGate() {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function go() {
    setBusy(true)
    setErr('')
    try {
      await auth.signIn()
    } catch {
      setErr('تعذر فتح نافذة الدخول الآن. حاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 md:px-8">
      <div className="rise card overflow-hidden p-0">
        <div className="hero-navy gold-edge relative overflow-hidden px-5 py-7 text-white md:px-8 md:py-9">
          <div className="molecule-field absolute inset-0 opacity-50" />
          <div className="relative">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold tracking-[.22em] text-[#B8DCD2]/80">
              <span className="h-[3px] w-[3px] rounded-full bg-[#C5A66A]" /> ZEWAIL LAB · MEDICAL PORTAL
            </p>
            <h1 className="mt-2 font-display text-[21px] font-bold leading-snug md:text-[27px]">
              بوابة الأطباء والعيادات
            </h1>
            <p className="mt-1.5 max-w-lg text-[13px] leading-relaxed text-white/70">
              سجّل حالاتك مباشرة من حسابك، وتابع التحاليل والخصومات والمبالغ المستحقة، بأسعار موحدة معتمدة من إدارة المعمل.
            </p>
          </div>
        </div>

        <div className="grid gap-3 p-5 md:grid-cols-2 md:p-7">
          {[
            { icon: Stethoscope, t: 'حساب طبيب', d: 'تسجيل حالات مرضاك ومتابعتها بنسبة خصمك المعتمدة.' },
            { icon: Building2, t: 'حساب عيادة / مركز', d: 'حالات العيادة كلها في مكان واحد مع الإحصائيات والمبالغ.' },
            { icon: BadgeCheck, t: 'اعتماد من الإدارة', d: 'يعتمد المعمل الحساب ويحدد نسبة الخصم قبل تفعيل التسجيل.' },
            { icon: ShieldCheck, t: 'خصوصية كاملة', d: 'كل حساب يرى حالاته فقط — لا يطّلع أي طبيب على حالات غيره.' },
          ].map((f) => (
            <div key={f.t} className="flex items-start gap-2.5 rounded-2xl border border-primary/8 bg-[#F5F8F7]/70 px-3 py-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-secondary shadow-[0_8px_18px_-14px_rgba(7,63,89,.8)]">
                <f.icon size={15} strokeWidth={1.8} />
              </span>
              <div>
                <p className="text-[13px] font-bold text-primary">{f.t}</p>
                <p className="text-[12px] leading-relaxed text-primary/60">{f.d}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-primary/8 px-5 py-4 md:px-7">
          {err ? (
            <p className="mb-2 flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-600">
              <AlertCircle size={14} /> {err}
            </p>
          ) : null}
          <Btn className="w-full" size="lg" onClick={go} loading={busy}>
            <LogIn size={17} /> تسجيل الدخول أو إنشاء حساب
          </Btn>
          <p className="mt-2 text-center text-[12px] leading-relaxed text-primary/66">
            الدخول بحساب واحد لكل التطبيقات (بريد إلكتروني أو Google). بعد أول دخول تُكمل بيانات حسابك الطبي.
          </p>
        </div>
      </div>
    </div>
  )
}

function RegistrationForm({ onSaved }) {
  const contact = useContact()
  const [form, setForm] = useState({ kind: 'doctor', name: '', doctorName: '', phone: '', whatsapp: '', city: '6 أكتوبر', address: '', notes: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  async function submit(e) {
    e.preventDefault()
    setErr('')
    const digits = String(form.phone).replace(/\D/g, '')
    if (form.name.trim().length < 3) return setErr('اكتب اسم الطبيب أو العيادة كاملًا.')
    if (!/^01\d{9}$/.test(digits)) return setErr('رقم الهاتف يجب أن يكون ١١ رقمًا يبدأ بـ 01.')
    setBusy(true)
    try {
      const providerId = await registerProvider(form)
      notifyNewProvider({ ...form, userId: providerId })
      onSaved?.()
    } catch (ex) {
      setErr(
        ex?.code === 'RULE_DENIED'
          ? 'تعذر حفظ البيانات وفق قواعد المعمل — راجع الحقول وحاول مرة أخرى.'
          : 'تعذر حفظ البيانات الآن. تأكد من الاتصال وحاول مرة أخرى.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8">
      <div className="card p-5">
        <h2 className="page-title font-display text-[17px] font-bold text-primary">إكمال بيانات الحساب الطبي</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/60">
          تُراجع الإدارة البيانات وتحدد نسبة الخصم، وبعد الاعتماد يبدأ تسجيل الحالات.
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="نوع الحساب">
            <Select value={form.kind} onChange={(e) => set({ kind: e.target.value })}>
              <option value="doctor">طبيب</option>
              <option value="clinic">عيادة / مركز طبي</option>
            </Select>
          </Field>
          <Field label={form.kind === 'clinic' ? 'اسم العيادة / المركز' : 'الاسم على الحساب'}>
            <Input value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="مثال: عيادة د. أحمد سمير" />
          </Field>
          <Field label={form.kind === 'clinic' ? 'اسم الطبيب المسؤول' : 'الاسم بالكامل'}>
            <Input value={form.doctorName} onChange={(e) => set({ doctorName: e.target.value })} placeholder="د. ..." />
          </Field>
          <Field label="رقم الهاتف">
            <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" placeholder="01xxxxxxxxx" />
          </Field>
          <Field label="رقم واتساب" hint="اتركه فارغًا لاستخدام نفس رقم الهاتف">
            <Input value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} inputMode="tel" placeholder="01xxxxxxxxx" />
          </Field>
          <Field label="المدينة / المنطقة">
            <Input value={form.city} onChange={(e) => set({ city: e.target.value })} placeholder="6 أكتوبر" />
          </Field>
          <Field label="العنوان" className="md:col-span-2">
            <Input value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="اسم الشارع وأقرب علامة" />
          </Field>
          <Field label="ملاحظات للإدارة" className="md:col-span-2">
            <Textarea value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="رقم ترخيص، تخصص، أو أي تفاصيل تود إضافتها" />
          </Field>
        </div>

        {err ? (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Btn type="submit" loading={busy} disabled={busy} className="flex-1">
            <BadgeCheck size={16} /> إرسال البيانات للاعتماد
          </Btn>
          <a href={contact.wa('مرحبًا، أرغب في فتح حساب طبيب / عيادة في معامل زويل.')} target="_blank" rel="noreferrer" className="sm:w-auto">
            <Btn type="button" variant="outline" className="w-full">
              <Phone size={15} /> تواصل مع الإدارة
            </Btn>
          </a>
        </div>
      </div>
    </form>
  )
}

function PendingNotice({ provider, onRefresh }) {
  const contact = useContact()
  const st = providerStatusOf(provider.status)
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8">
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="page-title font-display text-[17px] font-bold text-primary">حسابك {st.label}</h2>
            <p className="mt-1 text-[12px] text-primary/60">{provider.name} · {KIND_LABELS[provider.kind] || 'طبيب'}</p>
          </div>
          <span className={`rounded-full border px-2.5 py-1 text-[12px] font-bold ${st.tone}`}>{st.label}</span>
        </div>
        <p className="mt-3 rounded-2xl bg-[#F5F8F7] px-3.5 py-3 text-[12px] leading-relaxed text-primary/65">
          {provider.status === 'suspended'
            ? 'تم إيقاف الحساب مؤقتًا من إدارة المعمل. تواصل معنا لإعادة التفعيل.'
            : 'تم استلام بياناتك. تعتمد الإدارة الحساب وتحدد نسبة الخصم، ثم يظهر لك نموذج تسجيل الحالات تلقائيًا. لا تحتاج لإعادة التسجيل.'}
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Btn variant="soft" onClick={onRefresh}><Clock3 size={15} /> تحديث حالة الحساب</Btn>
          <a href={contact.wa('مرحبًا، أرغب في متابعة اعتماد حساب طبيب / عيادة في معامل زويل.')} target="_blank" rel="noreferrer">
            <Btn variant="outline" className="w-full"><Phone size={15} /> تواصل مع الإدارة</Btn>
          </a>
        </div>
      </div>
    </div>
  )
}

function TestsPicker({ tests, selected, onToggle }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const list = useMemo(() => {
    const query = q.trim().toLowerCase()
    return (tests || [])
      .filter((t) => t.active !== false)
      .filter((t) => (cat === 'all' ? true : t.category === cat))
      .filter((t) => (query ? String(t.name || '').toLowerCase().includes(query) : true))
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ar'))
      .slice(0, 200)
  }, [tests, q, cat])

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم التحليل…" className="pr-9" />
        </div>
        <Select value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="all">كل الأقسام</option>
          {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </Select>
      </div>

      <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto rounded-2xl border border-primary/10 bg-white p-1.5">
        {!list.length ? (
          <p className="px-2 py-6 text-center text-[12px] text-primary/66">لا يوجد تحليل مطابق — جرّب كلمة أخرى.</p>
        ) : null}
        {list.map((t) => {
          const isSel = selected.some((s) => s.id === t.id)
          return (
            <button
              key={t.id || t.name}
              type="button"
              onClick={() => onToggle(t)}
              className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-right transition ${
                isSel ? 'bg-secondary/12 ring-1 ring-secondary/30' : 'hover:bg-primary/4'
              }`}
            >
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${isSel ? 'border-secondary bg-secondary text-white' : 'border-primary/25 text-transparent'}`}>
                <Check size={12} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-primary">{t.name}</span>
                <span className="block text-[12px] text-primary/66">{categoryLabel(t.category)}</span>
              </span>
              <span className="num shrink-0 text-[12px] font-bold text-primary/70">{Number(t.price) > 0 ? money(t.price) : '—'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function NewCaseForm({ provider, rate, tests, onCreated }) {
  const [form, setForm] = useState({
    patientName: '', age: '', phone: '', whatsapp: '', address: '', notes: '',
  })
  const [selected, setSelected] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  const totals = computeTotals(selected, rate.discountPercent)
  const hasRate = rate.unset === false && rate.discountPercent >= 0

  const toggle = (t) => {
    setSelected((list) => list.some((s) => s.id === t.id)
      ? list.filter((s) => s.id !== t.id)
      : [...list, { id: t.id || t.name, name: t.name, price: Number(t.price) || 0, category: t.category || '' }])
  }

  async function submit(e) {
    e.preventDefault()
    setErr('')
    const words = form.patientName.trim().split(/\s+/).filter(Boolean)
    if (words.length < 3) return setErr('اكتب اسم المريض كاملًا (يفضل رباعيًا: الاسم واسم الأب والجد والعائلة).')
    if (!/^01\d{9}$/.test(String(form.phone).replace(/\D/g, ''))) return setErr('رقم هاتف المريض يجب أن يكون ١١ رقمًا يبدأ بـ 01.')
    const age = Number(form.age)
    if (!Number.isFinite(age) || age < 0 || age > 120) return setErr('اكتب عمرًا صحيحًا بين 0 و 120.')
    if (!selected.length) return setErr('اختر تحليلًا واحدًا على الأقل من قائمة الأسعار.')

    setBusy(true)
    try {
      const caseNumber = newCaseNumber()
      const row = await createCase({
        caseNumber,
        providerId: provider.id,
        providerKind: provider.kind,
        providerName: provider.name,
        doctorName: provider.doctorName,
        patientName: form.patientName,
        age,
        phone: form.phone,
        whatsapp: form.whatsapp || form.phone,
        address: form.address,
        tests: selected,
        discountPercent: rate.discountPercent,
        notes: form.notes,
      })
      notifyNewReferral(row)
      setForm({ patientName: '', age: '', phone: '', whatsapp: '', address: '', notes: '' })
      setSelected([])
      onCreated?.(row)
    } catch {
      setErr('تعذر حفظ الحالة الآن. تأكد من الاتصال وحاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="page-title font-display text-[16px] font-semibold text-primary">تسجيل حالة جديدة</h2>
        <span className="flex items-center gap-1.5 rounded-full border border-[#C5A66A]/40 bg-[#C5A66A]/10 px-2.5 py-1 text-[12px] font-bold text-[#8f7433]">
          <Percent size={12} /> خصمك {rate.discountPercent}%
        </span>
      </div>

      {!hasRate ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-amber-800">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          لم تُحدّد الإدارة نسبة الخصم لحسابك بعد — يمكنك تسجيل الحالة بالسعر الأصلي، وستُحدّث النسب على الحالات الجديدة بعد الاعتماد.
        </p>
      ) : null}

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Field label="اسم المريض رباعيًا" className="md:col-span-2">
          <Input value={form.patientName} onChange={(e) => set({ patientName: e.target.value })} placeholder="مثال: محمد أحمد محمود عبد الله" />
        </Field>
        <Field label="العمر">
          <Input value={form.age} onChange={(e) => set({ age: e.target.value })} inputMode="numeric" placeholder="35" />
        </Field>
        <Field label="رقم الهاتف">
          <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" placeholder="01xxxxxxxxx" />
        </Field>
        <Field label="رقم واتساب" hint="اتركه فارغًا لاستخدام رقم الهاتف">
          <Input value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} inputMode="tel" placeholder="01xxxxxxxxx" />
        </Field>
        <Field label="العنوان">
          <Input value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="المنطقة، الشارع، رقم العقار" />
        </Field>
        <div className="md:col-span-2">
          <p className="mb-1.5 text-[13px] font-semibold text-primary/70">التحاليل المطلوبة (أسعار موحدة)</p>
          <TestsPicker tests={tests} selected={selected} onToggle={toggle} />
        </div>
        <Field label="ملاحظات" className="md:col-span-2">
          <Textarea value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="تعليمات سحب، صيام، أو أي ملاحظة للمعمل" />
        </Field>
      </div>

      <div className="mt-3 rounded-2xl border border-primary/10 bg-[#F5F8F7] p-3">
        <div className="flex items-center justify-between text-[13px] text-primary/70">
          <span>قيمة التحاليل</span>
          <span className="num font-bold text-primary">{money(totals.originalTotal)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[13px] text-primary/70">
          <span>الخصم ({totals.discountPercent}%)</span>
          <span className="num font-bold text-[#8f7433]">- {money(totals.discountValue)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-primary/10 pt-2">
          <span className="text-[13px] font-bold text-primary">المطلوب تحصيله</span>
          <span className="num font-display text-[18px] font-bold text-secondary">{money(totals.netTotal)}</span>
        </div>
      </div>

      {err ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-rose-600">
          <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
        </p>
      ) : null}

      <Btn type="submit" className="mt-3 w-full" size="lg" loading={busy} disabled={busy}>
        <Plus size={17} /> حفظ الحالة وإرسالها للمعمل
      </Btn>
    </form>
  )
}

function PrintSheet({ caseRow, provider, sheetRef }) {
  if (!caseRow) return null
  const s = caseStatusOf(caseRow.status)
  return (
    <div className="w-full bg-white p-3" ref={sheetRef} dir="rtl">
      <div className="flex items-start justify-between border-b-2 border-[#073F59] pb-3">
        <div>
          <p className="text-[20px] font-bold text-[#073F59]">معامل زويل للتحاليل الطبية</p>
          <p className="text-[12px] text-[#087F73]">ZEWAIL LAB · بيانات حالة مسجلة من طبيب / عيادة</p>
        </div>
        <div className="text-left">
          <p className="text-[12px] font-bold text-[#073F59]">رقم الحالة</p>
          <p className="text-[16px] font-bold">{caseRow.caseNumber}</p>
          <p className="text-[12px] text-gray-500">{caseRow.createdAt ? arDate(caseRow.createdAt.slice(0, 10)) : ''}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
        <p><span className="font-bold text-gray-500">الطبيب / العيادة: </span>{provider?.name || caseRow.providerName}</p>
        <p><span className="font-bold text-gray-500">النوع: </span>{KIND_LABELS[caseRow.providerKind] || 'طبيب'}</p>
        <p><span className="font-bold text-gray-500">المريض: </span>{caseRow.patientName}</p>
        <p><span className="font-bold text-gray-500">العمر: </span>{caseRow.age ?? '—'}</p>
        <p><span className="font-bold text-gray-500">الهاتف: </span>{caseRow.phone}</p>
        <p><span className="font-bold text-gray-500">واتساب: </span>{caseRow.whatsapp}</p>
        <p className="col-span-2"><span className="font-bold text-gray-500">العنوان: </span>{caseRow.address || '—'}</p>
        <p className="col-span-2"><span className="font-bold text-gray-500">الحالة: </span>{s.label}</p>
      </div>

      <table className="mt-4 w-full border-collapse text-[12px]">
        <thead>
          <tr className="bg-[#F5F8F7]">
            <th className="border border-gray-200 p-2 text-right">التحليل</th>
            <th className="border border-gray-200 p-2 text-right">القسم</th>
            <th className="border border-gray-200 p-2 text-right">السعر</th>
          </tr>
        </thead>
        <tbody>
          {(caseRow.tests || []).map((t, i) => (
            <tr key={`${t.id}-${i}`}>
              <td className="border border-gray-200 p-2">{t.name}</td>
              <td className="border border-gray-200 p-2">{categoryLabel(t.category)}</td>
              <td className="border border-gray-200 p-2">{money(t.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 ml-auto w-64 space-y-1 text-[12px]">
        <p className="flex justify-between"><span>قيمة التحاليل</span><span className="font-bold">{money(caseRow.originalTotal)}</span></p>
        <p className="flex justify-between"><span>الخصم ({caseRow.discountPercent}%)</span><span className="font-bold">{money(caseRow.discountValue)}</span></p>
        <p className="flex justify-between border-t border-gray-300 pt-1 text-[14px]"><span className="font-bold">المطلوب</span><span className="font-bold">{money(caseRow.netTotal)}</span></p>
      </div>

      {caseRow.notes ? <p className="mt-3 text-[12px] text-gray-600">ملاحظات: {caseRow.notes}</p> : null}
      <p className="mt-6 text-[12px] text-gray-400">هذه الورقة صادرة من تطبيق معامل زويل — الأسعار معتمدة من إدارة المعمل.</p>
    </div>
  )
}

function CaseCard({ row, provider, onPrint, canManage, onStatus }) {
  const [open, setOpen] = useState(false)
  const s = caseStatusOf(row.status)
  return (
    <div className="card overflow-hidden p-0">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-3.5 py-3 text-right">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="num text-[13px] font-bold text-primary">{row.caseNumber}</span>
            <CaseStatusPill status={row.status} />
          </span>
          <span className="mt-0.5 block truncate text-[12px] text-primary/60">{row.patientName}</span>
          <span className="block truncate text-[12px] text-primary/62">
            {row.providerName} · {row.createdAt ? arDate(String(row.createdAt).slice(0, 10)) : ''} · {(row.tests || []).length} تحليل
          </span>
        </span>
        <span className="shrink-0 text-left">
          <span className="num block text-[13px] font-bold text-secondary">{money(row.netTotal)}</span>
          <span className="num block text-[12px] text-primary/62">من {money(row.originalTotal)}</span>
        </span>
        <ChevronDown size={16} className={`shrink-0 text-primary/30 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open ? (
        <div className="border-t border-primary/8 bg-[#F5F8F7]/60 px-3.5 py-3">
          <div className="grid gap-1.5 text-[12px] text-primary/70 sm:grid-cols-2">
            <p><span className="font-semibold text-primary/66">المريض: </span>{row.patientName}</p>
            <p><span className="font-semibold text-primary/66">العمر: </span>{row.age ?? '—'}</p>
            <p><span className="font-semibold text-primary/66">الهاتف: </span><span className="num">{row.phone}</span></p>
            <p><span className="font-semibold text-primary/66">واتساب: </span><span className="num">{row.whatsapp}</span></p>
            <p className="sm:col-span-2"><span className="font-semibold text-primary/66">العنوان: </span>{row.address || '—'}</p>
            {row.reportNumber ? <p className="sm:col-span-2"><span className="font-semibold text-primary/66">رقم النتيجة: </span><span className="num">{row.reportNumber}</span></p> : null}
            {row.notes ? <p className="sm:col-span-2"><span className="font-semibold text-primary/66">ملاحظات: </span>{row.notes}</p> : null}
          </div>

          <div className="mt-2.5 rounded-xl border border-primary/10 bg-white p-2.5">
            <p className="mb-1 text-[12px] font-bold text-primary/60">التحاليل</p>
            <ul className="space-y-0.5">
              {(row.tests || []).map((t, i) => (
                <li key={`${t.id}-${i}`} className="flex items-center justify-between text-[12px] text-primary/70">
                  <span className="flex items-center gap-1.5"><FlaskConical size={11} className="text-secondary" /> {t.name}</span>
                  <span className="num">{money(t.price)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-1.5 flex items-center justify-between border-t border-primary/8 pt-1.5 text-[12px]">
              <span className="text-primary/60">خصم {row.discountPercent}% · المطلوب</span>
              <span className="num font-bold text-secondary">{money(row.netTotal)}</span>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {CASE_STATUSES.map((st) => (
              <span
                key={st.key}
                className={`rounded-full border px-2 py-0.5 text-[12px] font-semibold ${
                  st.key === row.status ? st.tone : 'border-primary/10 bg-white text-primary/35'
                }`}
              >
                {st.label}
              </span>
            ))}
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2">
            <Btn size="sm" variant="outline" onClick={() => onPrint(row)}><Printer size={14} /> طباعة بيانات الحالة</Btn>
            {canManage ? (
              <Select
                className="max-w-[190px] !py-2 !text-[12px]"
                value={row.status}
                onChange={(e) => onStatus(row, e.target.value)}
              >
                {CASE_STATUSES.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
              </Select>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default function PortalPage() {
  const contact = useContact()
  const [user, setUser] = useState(auth.getCurrentUser())
  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const [rate, setRate] = useState({ discountPercent: 0, unset: true })
  const [tab, setTab] = useState('new')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [flash, setFlash] = useState(null)
  const [printRow, setPrintRow] = useState(null)
  const [printing, setPrinting] = useState(false)
  const sheetRef = useRef(null)

  const { data: tests } = useLiveShared('tests')
  const { data: cases, loading: casesLoading } = useLiveShared(CASES, { order: '-createdAt' })

  const refreshProvider = async (u) => {
    const me = u?.id
    if (!me) { setProvider(null); setLoading(false); return }
    setLoading(true)
    try {
      const row = await myProvider()
      setProvider(row)
      if (row?.id) {
        const r = await getRate(me)
        setRate(r)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const unsub = auth.onAuthChange((u) => {
      setUser(u)
      refreshProvider(u)
    })
    refreshProvider(auth.getCurrentUser())
    return () => { try { unsub?.() } catch { /* ignore */ } }
  }, [])

  const myCases = useMemo(() => {
    const list = cases || []
    const q = query.trim().toLowerCase()
    return list
      .filter((c) => (filter === 'all' ? true : c.status === filter))
      .filter((c) => {
        if (!q) return true
        return [c.caseNumber, c.patientName, c.phone, c.providerName, c.doctorName]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      })
  }, [cases, filter, query])

  const stats = useMemo(() => {
    const list = cases || []
    const today = periodBounds('today')
    const month = periodBounds('month')
    const inP = (row, b) => String(row.createdAt || '') >= b.from && String(row.createdAt || '') < b.to
    const todayRows = list.filter((r) => inP(r, today))
    const monthRows = list.filter((r) => inP(r, month))
    const sum = (rows, f) => rows.reduce((s, r) => s + (Number(r[f]) || 0), 0)
    return {
      todayCount: todayRows.length,
      monthCount: monthRows.length,
      monthNet: sum(monthRows, 'netTotal'),
      monthDiscount: sum(monthRows, 'discountValue'),
      pending: list.filter((r) => r.status !== 'delivered' && r.status !== 'cancelled').length,
    }
  }, [cases])

  async function doPrint(row) {
    setPrintRow(row)
  }

  function runPrint() {
    if (!printRow) return
    try {
      print.printElement(sheetRef.current, { title: `حالة ${printRow.caseNumber}` })
    } catch { /* المتصفح قد يمنع الطباعة داخل نافذة معاينة */ }
  }

  const isApproved = provider && provider.status === 'approved'

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-3 md:px-8 md:pt-6">
      <div className="rise flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-2xl border border-primary/10 bg-white p-1.5 shadow-[0_10px_24px_-20px_rgba(7,63,89,.85)]">
            <Logo size={34} rounded={false} />
          </div>
          <div>
            <h1 className="page-title font-display text-[17px] font-bold text-primary md:text-[21px]">بوابة الأطباء والعيادات</h1>
            <p className="mt-0.5 text-[12px] text-primary/70">DOCTOR &amp; CLINIC PORTAL · معامل زويل</p>
          </div>
        </div>
        {user ? (
          <Btn size="sm" variant="outline" onClick={() => { auth.signOut(); setUser(null); setProvider(null) }}>
            <LogOut size={14} /> خروج
          </Btn>
        ) : null}
      </div>

      {!user ? <div className="mt-2"><SignInGate /></div> : null}

      {user && loading ? <Spinner label="جارٍ تحميل حسابك…" /> : null}

      {user && !loading && !provider ? (
        <div className="mt-2"><RegistrationForm onSaved={() => refreshProvider(user)} /></div>
      ) : null}

      {user && !loading && provider && !isApproved ? (
        <div className="mt-2"><PendingNotice provider={provider} onRefresh={() => refreshProvider(user)} /></div>
      ) : null}

      {user && !loading && isApproved ? (
        <div className="mt-3">
          <div className="card flex flex-wrap items-center justify-between gap-2 p-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-display text-[15px] font-bold text-primary">
                {provider.kind === 'clinic' ? <Building2 size={16} className="text-secondary" /> : <Stethoscope size={16} className="text-secondary" />}
                {provider.name}
              </p>
              <p className="mt-0.5 text-[12px] text-primary/70">
                {KIND_LABELS[provider.kind]}{provider.doctorName ? ` · ${provider.doctorName}` : ''} · حساب معتمد
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full border border-[#C5A66A]/40 bg-[#C5A66A]/10 px-3 py-1.5 text-[12px] font-bold text-[#8f7433]">
                <Percent size={12} /> خصم {rate.discountPercent}%
              </span>
              <a href={contact.wa(`مرحبًا، أنا ${provider.name} — أستفسر عن حساب الطبيب/العيادة.`)} target="_blank" rel="noreferrer">
                <Btn size="sm" variant="outline"><Phone size={14} /> الإدارة</Btn>
              </a>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 md:grid-cols-4">
            <Stat icon={CalendarDays} label="حالات اليوم" value={stats.todayCount} tone="teal" />
            <Stat icon={TrendingUp} label="حالات هذا الشهر" value={stats.monthCount} />
            <Stat icon={Wallet} label="مبالغ الشهر" value={money(stats.monthNet)} hint={`خصومات ${money(stats.monthDiscount)}`} tone="gold" />
            <Stat icon={Clock3} label="حالات قيد المتابعة" value={stats.pending} />
          </div>

          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {[
              { key: 'new', label: 'تسجيل حالة', icon: Plus },
              { key: 'list', label: 'حالاتي', icon: FileText },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold transition ${
                  tab === t.key ? 'bg-primary text-white shadow-sm' : 'bg-primary/8 text-primary/60 hover:bg-primary/12'
                }`}
              >
                <t.icon size={14} /> {t.label}
              </button>
            ))}
          </div>

          <div className="mt-2">
            {tab === 'new' ? (
              <NewCaseForm
                provider={provider}
                rate={rate}
                tests={tests}
                onCreated={(row) => {
                  setFlash(`تم حفظ الحالة ${row.caseNumber} — المطلوب تحصيله ${money(row.netTotal)}`)
                  setTab('list')
                }}
              />
            ) : null}

            {tab === 'list' ? (
              <div className="space-y-2.5">
                <div className="card p-3">
                  <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]">
                    <div className="relative">
                      <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
                      <Input className="pr-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث برقم الحالة أو اسم المريض أو الهاتف" />
                    </div>
                    <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
                      <option value="all">كل الحالات</option>
                      {CASE_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </Select>
                  </div>
                </div>

                {casesLoading ? <Spinner label="جارٍ تحميل الحالات…" /> : null}
                {!casesLoading && !myCases.length ? (
                  <Empty icon={<FileText size={22} />} title="لا توجد حالات بعد" text="سجّل أول حالة من تبويب «تسجيل حالة» لتظهر هنا مع حالتها والمبلغ المطلوب." />
                ) : null}
                {myCases.map((row) => (
                  <CaseCard
                    key={row.id}
                    row={row}
                    provider={provider}
                    onPrint={doPrint}
                    canManage={false}
                    onStatus={() => {}}
                  />
                ))}
              </div>
            ) : null}
          </div>

          <Sheet
            open={Boolean(printRow)}
            onClose={() => setPrintRow(null)}
            title={printRow ? `بيانات الحالة ${printRow.caseNumber}` : 'بيانات الحالة'}
            footer={
              <div className="flex gap-2">
                <Btn size="sm" className="flex-1" onClick={runPrint}>
                  <Printer size={14} /> طباعة / حفظ PDF
                </Btn>
                <Btn size="sm" variant="outline" onClick={() => setPrintRow(null)}>إغلاق</Btn>
              </div>
            }
          >
            <PrintSheet caseRow={printRow} provider={provider} sheetRef={sheetRef} />
          </Sheet>
        </div>
      ) : null}

      {flash ? (
        <Sheet open onClose={() => setFlash(null)} title="تم حفظ الحالة">
          <p className="flex items-start gap-2 rounded-2xl bg-secondary/8 px-3.5 py-3 text-[13px] leading-relaxed text-primary/75">
            <Check size={16} className="mt-0.5 shrink-0 text-secondary" /> {flash}
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-primary/70">
            وصل تنبيه للحالات الجديدة إلى إدارة المعمل. تابع الحالة من تبويب «حالاتي» — كل تغيير في الحالة يظهر فورًا.
          </p>
          <Btn className="mt-3 w-full" onClick={() => setFlash(null)}>تم</Btn>
        </Sheet>
      ) : null}

      <div className="mt-4 pb-6">
        <div className="card flex flex-wrap items-center justify-between gap-2 p-3.5">
          <p className="text-[12px] leading-relaxed text-primary/60">
            حسابك يرى حالاته فقط. الأسعار موحدة ومعتمدة من إدارة المعمل، وأي تعديل في سعر تحليل يظهر تلقائيًا للحالات الجديدة.
          </p>
          <Link to="/"><Btn size="sm" variant="ghost">العودة للرئيسية</Btn></Link>
        </div>
      </div>
    </div>
  )
}
