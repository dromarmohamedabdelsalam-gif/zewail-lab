import React, { useEffect, useState } from 'react'
import { Save, Settings2, ShieldCheck, AlertCircle, PhoneCall } from 'lucide-react'
import { getSettings, saveSettings } from '../../api'
import { CONTACT, BRAND } from '../../constants'
import { Btn, Field, Input, Textarea, Select, Spinner } from '../ui'

export default function SettingsAdmin() {
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    let alive = true
    getSettings()
      .then((s) => { if (alive) setForm(s) })
      .catch(() => {
        if (alive) setForm({ bookOpen: true, capacity: 8, coverageNote: '', contactPhones: '', contactWhatsapp: '', contactAddress: '', contactLandmark: '' })
      })
    return () => { alive = false }
  }, [])

  async function save() {
    setBusy(true)
    setMsg('')
    setErr('')
    try {
      await saveSettings({
        bookOpen: form.bookOpen !== false,
        capacity: Number(form.capacity) || 8,
        coverageNote: form.coverageNote || '',
        contactPhones: form.contactPhones || '',
        contactWhatsapp: form.contactWhatsapp || '',
        contactAddress: form.contactAddress || '',
        contactLandmark: form.contactLandmark || '',
      })
      setMsg('تم حفظ الإعدادات وظهرت للعملاء.')
    } catch {
      setErr('تعذر الحفظ. الإعدادات متاحة لمالك التطبيق فقط.')
    } finally {
      setBusy(false)
    }
  }

  if (!form) return <Spinner label="جارٍ تحميل الإعدادات…" />

  return (
    <div className="mx-auto max-w-2xl">
      <div className="card p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <Settings2 size={17} className="text-secondary" /> إعدادات استقبال الحجوزات
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/62">
          تحكم في استقبال طلبات الزيارات المنزلية وعدد الزيارات المتاحة في كل فترة.
        </p>

        <div className="mt-3 grid gap-3">
          <Field label="استقبال الحجوزات">
            <Select
              value={form.bookOpen === false ? 'closed' : 'open'}
              onChange={(e) => setForm({ ...form, bookOpen: e.target.value === 'open' })}
            >
              <option value="open">مفتوح — يمكن للعملاء الحجز</option>
              <option value="closed">مغلق مؤقتًا — إيقاف الحجز الجديد</option>
            </Select>
          </Field>
          <Field label="عدد الزيارات المتاحة في كل فترة" hint="ينطبق على كل فترة من فترات اليوم (صباحية / ظهرية / مسائية)">
            <Input
              value={form.capacity}
              inputMode="numeric"
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              placeholder="8"
            />
          </Field>
          <Field label="ملاحظة نطاق التغطية (تظهر في صفحة الحجز)" hint="اتركها فارغة لاستخدام النص الافتراضي">
            <Textarea
              value={form.coverageNote || ''}
              onChange={(e) => setForm({ ...form, coverageNote: e.target.value })}
              placeholder={CONTACT.coverage}
            />
          </Field>
        </div>

        {msg ? <p className="mt-2 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
        {err ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}
      </div>

      <div className="card mt-3 p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <PhoneCall size={17} className="text-secondary" /> بيانات التواصل الظاهرة للعملاء
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/62">
          تظهر في الرئيسية وصفحة «تواصل معنا» والمزيد. اترك الحقل فارغًا لاستخدام البيانات الحالية.
        </p>

        <div className="mt-3 grid gap-3">
          <Field label="أرقام الهاتف" hint="اكتب الأرقام مفصولة بفاصلة، ويُستخدم الأول كرقم الاتصال السريع">
            <Input
              value={form.contactPhones || ''}
              inputMode="tel"
              onChange={(e) => setForm({ ...form, contactPhones: e.target.value })}
              placeholder={CONTACT.phones.join(', ')}
            />
          </Field>
          <Field label="رقم واتساب" hint="بصيغة دولية بدون علامة +، مثال: 201208390693">
            <Input
              value={form.contactWhatsapp || ''}
              inputMode="tel"
              onChange={(e) => setForm({ ...form, contactWhatsapp: e.target.value })}
              placeholder={CONTACT.whatsapp}
            />
          </Field>
          <Field label="عنوان المعمل">
            <Textarea
              value={form.contactAddress || ''}
              onChange={(e) => setForm({ ...form, contactAddress: e.target.value })}
              placeholder={CONTACT.address}
            />
          </Field>
          <Field label="علامة مميزة للعنوان (تظهر أسفل الخريطة)">
            <Input
              value={form.contactLandmark || ''}
              onChange={(e) => setForm({ ...form, contactLandmark: e.target.value })}
              placeholder={CONTACT.landmark}
            />
          </Field>
        </div>

        <Btn className="mt-3 w-full" onClick={save} loading={busy} disabled={busy}>
          <Save size={16} /> حفظ كل الإعدادات
        </Btn>
      </div>

      <div className="card mt-3 p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <ShieldCheck size={17} className="text-secondary" /> بيانات المعمل
        </p>
        <div className="mt-2 space-y-2 text-[13px] leading-relaxed text-primary/65">
          <p><span className="font-bold text-primary">{BRAND.nameAr}</span> · {BRAND.nameEn}</p>
          <p>الحقول الفارغة أعلاه تعني استخدام البيانات المضمّنة في هوية التطبيق.</p>
        </div>
      </div>
    </div>
  )
}
