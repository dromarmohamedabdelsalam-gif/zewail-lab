import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Stethoscope, Gift, Upload, X, Loader2, Check, AlertCircle, Search, MessageCircle,
  ShieldCheck, FileText, ChevronDown, Brain,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { Btn, Field, Input, Textarea, Spinner, Empty } from '../components/ui'
import { CONSULT_STATUSES, consultStatusOf, whatsappLink, arDate, timeOf } from '../constants'
import { createConsultation, lookupConsultation, newConsultNumber, uploadFile } from '../api'
import { notifyConsultation } from '../notify'

const digits = (s) => String(s || '').replace(/\D/g, '')

function StatusPill({ status }) {
  const s = consultStatusOf(status)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${s.tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

function FileField({ label, hint, url, onPick, onClear, busy }) {
  return (
    <Field label={label} hint={hint}>
      {url ? (
        <div className="flex items-center gap-2 rounded-xl border border-secondary/30 bg-secondary/6 px-3 py-2.5">
          <a href={url} target="_blank" rel="noreferrer" className="flex min-w-0 flex-1 items-center gap-2 text-[13px] font-semibold text-secondary">
            <FileText size={15} className="shrink-0" /> <span className="truncate">تم إرفاق الصورة — اضغط للعرض</span>
          </a>
          <button type="button" onClick={onClear} className="rounded-lg p-1 text-primary/56 hover:bg-white" aria-label="إزالة">
            <X size={15} />
          </button>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 bg-primary/4 px-3 py-3 text-[13px] font-semibold text-primary/60 transition hover:border-primary/45 hover:bg-primary/8">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
          {busy ? 'جارٍ الرفع…' : 'إرفاق صورة'}
          <input type="file" accept="image/*" className="hidden" onChange={onPick} disabled={busy} />
        </label>
      )}
    </Field>
  )
}

function ConsultDetails({ c }) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={c.status} />
        <span className="num text-[12px] font-semibold text-primary/62">{c.consultNumber}</span>
        {c.createdAt ? <span className="text-[12px] text-primary/35">{arDate(c.createdAt)}</span> : null}
      </div>
      <div className="rounded-xl bg-primary/4 px-3 py-2.5">
        <p className="text-[12px] font-bold text-primary/62">السؤال</p>
        <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-primary/75">{c.question}</p>
      </div>
      {c.doctorRequestUrl || c.resultUrl ? (
        <div className="flex flex-wrap gap-2">
          {c.doctorRequestUrl ? (
            <a href={c.doctorRequestUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-primary/15 px-2.5 py-1.5 text-[12px] font-semibold text-primary/70">
              صورة طلب الطبيب
            </a>
          ) : null}
          {c.resultUrl ? (
            <a href={c.resultUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-primary/15 px-2.5 py-1.5 text-[12px] font-semibold text-primary/70">
              صورة نتيجة التحليل
            </a>
          ) : null}
        </div>
      ) : null}
      {c.reply ? (
        <div className="rounded-xl border border-secondary/25 bg-secondary/6 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-secondary">
            <Stethoscope size={13} /> رد فريق معامل زويل
          </p>
          <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-primary/75">{c.reply}</p>
          {c.repliedAt ? <p className="mt-1 text-[12px] text-primary/35">{arDate(c.repliedAt)} · {timeOf(c.repliedAt)}</p> : null}
        </div>
      ) : (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-medium leading-relaxed text-amber-800">
          استشارتك قيد المتابعة من فريق المعمل، وسيتم الرد عليك في أقرب وقت.
        </p>
      )}
    </div>
  )
}

export default function ConsultPage() {
  const { data: mine, loading } = useLiveShared('consultations', { order: '-createdAt' })

  const [form, setForm] = useState({
    name: '', phone: '', whatsapp: '', question: '', notes: '',
    doctorRequestUrl: '', resultUrl: '',
  })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState('')
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)

  const [lookup, setLookup] = useState({ number: '', phone: '' })
  const [lookBusy, setLookBusy] = useState(false)
  const [lookError, setLookError] = useState('')
  const [found, setFound] = useState(null)
  const [openId, setOpenId] = useState(null)

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  async function pick(kind, e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(kind)
    setErrors((x) => ({ ...x, [kind]: '' }))
    try {
      const url = await uploadFile(file, 'consultations')
      set(kind === 'doctor' ? { doctorRequestUrl: url } : { resultUrl: url })
    } catch {
      setErrors((x) => ({ ...x, [kind]: 'تعذر رفع الصورة، حاول مرة أخرى.' }))
    } finally {
      setUploading('')
      e.target.value = ''
    }
  }

  async function submit(e) {
    e.preventDefault()
    const err = {}
    if (form.name.trim().length < 3) err.name = 'اكتب الاسم بالكامل.'
    if (!/^01\d{9}$/.test(digits(form.phone))) err.phone = 'رقم هاتف غير صحيح (١١ رقمًا يبدأ بـ 01).'
    if (form.whatsapp && !/^01\d{9}$/.test(digits(form.whatsapp))) err.whatsapp = 'رقم واتساب غير صحيح.'
    if (form.question.trim().length < 5) err.question = 'اكتب سؤالك أو استفسارك.'
    setErrors(err)
    if (Object.keys(err).length) return

    setBusy(true)
    try {
      const consultNumber = newConsultNumber()
      const payload = {
        consultNumber,
        name: form.name.trim(),
        phone: digits(form.phone),
        whatsapp: digits(form.whatsapp || form.phone),
        question: form.question.trim(),
        notes: form.notes.trim(),
        doctorRequestUrl: form.doctorRequestUrl,
        resultUrl: form.resultUrl,
      }
      await createConsultation(payload)
      setDone({ consultNumber, name: payload.name })
      setForm({ name: '', phone: '', whatsapp: '', question: '', notes: '', doctorRequestUrl: '', resultUrl: '' })
      setErrors({})
      // تنبيه الإدارة فورًا (واتساب + بريد) دون تعطيل العميل إن تعذّر الإرسال
      notifyConsultation(payload)
    } catch {
      setErrors({ submit: 'تعذر إرسال الطلب الآن. تحقق من الاتصال وحاول مرة أخرى.' })
    } finally {
      setBusy(false)
    }
  }

  async function search(e) {
    e.preventDefault()
    setLookError('')
    setFound(null)
    if (!lookup.number.trim() || !lookup.phone.trim()) {
      setLookError('أدخل رقم الاستشارة ورقم الهاتف.')
      return
    }
    setLookBusy(true)
    try {
      const row = await lookupConsultation(lookup.number, lookup.phone)
      if (!row) setLookError('لم نجد استشارة مطابقة. تأكد من رقم الاستشارة ورقم الهاتف.')
      else setFound(row)
    } catch (err) {
      setLookError(err?.code === 'SECRET_ATTEMPTS' ? 'محاولات كثيرة، حاول بعد دقيقة.' : 'تعذر التحقق الآن، حاول مرة أخرى.')
    } finally {
      setLookBusy(false)
    }
  }

  const myList = mine || []

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/12 px-3 py-1 text-[12px] font-bold text-secondary">
          <Gift size={13} /> استشارة مجانية 100%
        </span>
        <h1 className="mt-2 page-title font-display text-[22px] font-bold text-primary md:text-[28px]">الاستشارات الطبية الخاصة بالتحاليل</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-primary/70">
          اسأل فريق معامل زويل عن أي تحليل طبي: ما تحتاجه، معنى نتيجة، تعليمات التحضير، أو اختيار التحاليل المناسبة —
          الخدمة مجانية بالكامل ولا يتم تحصيل أي رسوم مقابل الاستشارة.
        </p>
      </div>

      {done ? (
        <div className="card mt-4 border-secondary/30 bg-secondary/6 p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-white">
              <Check size={22} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-[16px] font-semibold text-primary">تم إرسال طلب الاستشارة بنجاح، وسيتم التواصل معك.</p>
              <div className="mt-2 grid gap-1.5 text-[13px] text-primary/70 sm:grid-cols-2">
                <p>رقم الاستشارة: <span className="num font-bold text-primary">{done.consultNumber}</span></p>
                <p>الاسم: <span className="font-semibold text-primary">{done.name}</span></p>
              </div>
              <p className="mt-2 text-[12px] leading-relaxed text-primary/66">
                احتفظ برقم الاستشارة لمتابعة الرد داخل التطبيق من قسم «متابعة استشارتي».
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={whatsappLink(`مرحبًا، أرسلت طلب استشارة برقم ${done.consultNumber}.`)} target="_blank" rel="noreferrer">
                  <Btn size="sm" variant="secondary"><MessageCircle size={15} /> تواصل عبر واتساب</Btn>
                </a>
                <Btn size="sm" variant="outline" onClick={() => setDone(null)}>طلب استشارة أخرى</Btn>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        {/* form */}
        <form onSubmit={submit} className="card p-4 md:p-5">
          <p className="mb-1 flex items-center gap-2 font-display text-[15px] font-bold text-primary">
            <Stethoscope size={17} className="text-secondary" /> طلب استشارة مجانية
          </p>
          <p className="mb-3 text-[12px] leading-relaxed text-primary/62">
            املأ البيانات التالية وسيتواصل معك فريق المعمل. لا تُطلب أي بيانات دفع.
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field label="الاسم بالكامل" error={errors.name} className="sm:col-span-2">
              <Input value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="اسمك الكامل" />
            </Field>
            <Field label="رقم الهاتف" error={errors.phone}>
              <Input value={form.phone} inputMode="tel" onChange={(e) => set({ phone: e.target.value })} placeholder="01xxxxxxxxx" />
            </Field>
            <Field label="رقم الواتساب" error={errors.whatsapp}>
              <Input value={form.whatsapp} inputMode="tel" onChange={(e) => set({ whatsapp: e.target.value })} placeholder="01xxxxxxxxx" />
            </Field>
            <Field label="السؤال أو الاستفسار" error={errors.question} className="sm:col-span-2">
              <Textarea
                value={form.question}
                onChange={(e) => set({ question: e.target.value })}
                placeholder="اكتب استفسارك عن التحاليل الطبية…"
              />
            </Field>
            <FileField
              label="إرفاق صورة طلب الطبيب (اختياري)"
              hint="اختياري — صورة واضحة لطلب التحاليل"
              url={form.doctorRequestUrl}
              busy={uploading === 'doctor'}
              onPick={(e) => pick('doctor', e)}
              onClear={() => set({ doctorRequestUrl: '' })}
            />
            <FileField
              label="إرفاق صورة نتيجة تحليل (اختياري)"
              hint="اختياري — صورة تحليل سابق تريد توضيحه"
              url={form.resultUrl}
              busy={uploading === 'result'}
              onPick={(e) => pick('result', e)}
              onClear={() => set({ resultUrl: '' })}
            />
            <Field label="ملاحظات إضافية (اختياري)" className="sm:col-span-2">
              <Textarea value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="أي تفاصيل تود إضافتها" />
            </Field>
          </div>
          {errors.submit ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-600">
              <AlertCircle size={14} className="mt-0.5 shrink-0" /> {errors.submit}
            </p>
          ) : null}
          <Btn type="submit" className="mt-3 w-full" loading={busy} disabled={busy}>
            <Gift size={16} /> طلب استشارة مجانية
          </Btn>
          <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/56">
            <ShieldCheck size={13} className="mt-0.5 shrink-0" />
            بياناتك وصورك المرفقة سرية ولا تظهر إلا لفريق المعمل المصرح له.
          </p>
        </form>

        {/* lookup + my consultations */}
        <div className="space-y-3">
          <form onSubmit={search} className="card p-4">
            <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-primary">
              <Search size={15} className="text-secondary" /> متابعة استشارتي
            </p>
            <div className="grid gap-2.5">
              <Field label="رقم الاستشارة">
                <Input value={lookup.number} onChange={(e) => setLookup({ ...lookup, number: e.target.value })} placeholder="ZC-000000-0000" />
              </Field>
              <Field label="رقم الهاتف المسجل">
                <Input value={lookup.phone} inputMode="tel" onChange={(e) => setLookup({ ...lookup, phone: e.target.value })} placeholder="01xxxxxxxxx" />
              </Field>
            </div>
            {lookError ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-600">
                <AlertCircle size={14} className="mt-0.5 shrink-0" /> {lookError}
              </p>
            ) : null}
            <Btn type="submit" variant="soft" className="mt-2.5 w-full" loading={lookBusy} disabled={lookBusy}>
              <Search size={15} /> عرض الاستشارة
            </Btn>
          </form>

          {found ? (
            <div className="card p-4">
              <p className="mb-2 text-[13px] font-bold text-primary">نتيجة البحث</p>
              <ConsultDetails c={found} />
            </div>
          ) : null}

          <div className="card p-4">
            <p className="text-[13px] font-bold text-primary">استشاراتي على هذا الجهاز</p>
            <p className="mt-1 text-[12px] leading-relaxed text-primary/62">
              الطلبات المرسلة من هذا الهاتف تظهر هنا وتتحدث حالتها والرد عليها لحظيًا.
            </p>
            {loading ? <Spinner label="جارٍ التحميل…" /> : null}
            {!loading && !myList.length ? (
              <p className="mt-3 rounded-2xl border border-dashed border-primary/20 px-3 py-5 text-center text-[12px] font-semibold text-primary/62">
                لا توجد استشارات محفوظة على هذا الجهاز
              </p>
            ) : null}
            <div className="mt-2.5 space-y-2">
              {myList.map((c) => {
                const open = openId === c.id
                return (
                  <div key={c.id} className="rounded-2xl border border-primary/12">
                    <button onClick={() => setOpenId(open ? null : c.id)} className="flex w-full items-center gap-2 px-3 py-2.5 text-right">
                      <span className="min-w-0 flex-1">
                        <span className="num block text-[12px] font-bold text-primary">{c.consultNumber}</span>
                        <span className="block truncate text-[12px] text-primary/62">{c.name}</span>
                      </span>
                      <StatusPill status={c.status} />
                      <ChevronDown size={15} className={`shrink-0 text-primary/30 transition ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open ? (
                      <div className="border-t border-primary/8 px-3 py-3"><ConsultDetails c={c} /></div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="card flex items-start gap-2.5 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <Brain size={17} />
            </span>
            <p className="text-[12px] leading-relaxed text-primary/70">
              الاستشارة إرشادية عن التحاليل الطبية، ولا تُعد تشخيصًا أو بديلًا عن زيارة الطبيب المختص.
            </p>
          </div>
        </div>
      </div>

      <div className="card mt-4 mb-4 flex flex-wrap gap-2 p-4">
        {CONSULT_STATUSES.map((s) => (
          <span key={s.key} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${s.tone}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} /> {s.label}
          </span>
        ))}
      </div>
    </div>
  )
}
