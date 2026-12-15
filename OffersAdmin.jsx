import React, { useState } from 'react'
import {
  Plus, Pencil, Trash2, Eye, EyeOff, Upload, Loader2, Check, ImageIcon, ArrowUp, ArrowDown,
} from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { saveOffer, setOfferActive, uploadOfferImage, deleteRow } from '../../api'
import { Btn, Field, Input, Textarea, Select, Sheet, Spinner, Empty } from '../ui'

const EMPTY = { title: '', details: '', imageUrl: '', sort: 0, active: true }

export default function OffersAdmin() {
  const { data: offers, loading } = useLiveShared('offers')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const list = (offers || []).slice().sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0))

  async function pickImage(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setErr('')
    try {
      const url = await uploadOfferImage(file)
      setForm((f) => ({ ...f, imageUrl: url }))
    } catch {
      setErr('تعذر رفع الصورة، حاول مرة أخرى.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  async function save() {
    if (!form.title.trim()) { setErr('اكتب اسم العرض.'); return }
    if (!form.imageUrl) { setErr('ارفع صورة العرض أولًا.'); return }
    setBusy(true)
    setErr('')
    try {
      await saveOffer({
        title: form.title.trim(),
        details: form.details || '',
        imageUrl: form.imageUrl,
        sort: Number(form.sort) || 0,
        active: form.active !== false,
      }, form.id)
      setForm(null)
      setMsg('تم حفظ العرض.')
    } catch {
      setErr('تعذر الحفظ. التعديل متاح لمالك التطبيق ولمدير المعمل.')
    } finally {
      setBusy(false)
    }
  }

  async function toggle(o) {
    try {
      await setOfferActive(o)
      setMsg(o.active === false ? 'تم إظهار العرض للعملاء.' : 'تم إخفاء العرض مؤقتًا.')
    } catch {
      setErr('تعذر تغيير حالة العرض.')
    }
  }

  async function move(o, dir) {
    try {
      const order = list.map((x) => x.id)
      const i = order.indexOf(o.id)
      const j = i + dir
      if (j < 0 || j >= order.length) return
      const next = [...list]
      const [row] = next.splice(i, 1)
      next.splice(j, 0, row)
      await Promise.all(next.map((row2, idx) => saveOffer({
        title: row2.title, details: row2.details, imageUrl: row2.imageUrl, sort: idx, active: row2.active !== false,
      }, row2.id)))
      setMsg('تم تحديث ترتيب العروض.')
    } catch {
      setErr('تعذر تحديث الترتيب.')
    }
  }

  async function remove(o) {
    if (!window.confirm(`حذف عرض «${o.title || 'بدون اسم'}»؟`)) return
    try {
      await deleteRow('offers', o.id)
      setMsg('تم حذف العرض.')
    } catch {
      setErr('تعذر الحذف، حاول مرة أخرى.')
    }
  }

  const liveCount = list.filter((o) => o.active !== false).length

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] leading-relaxed text-primary/66">
          صور العروض الشهرية التي تظهر للعملاء ({liveCount} ظاهر من {list.length}).
        </p>
        <Btn size="sm" onClick={() => { setForm({ ...EMPTY, sort: list.length }); setMsg(''); setErr('') }}>
          <Plus size={15} /> عرض جديد
        </Btn>
      </div>

      {msg ? <p className="mt-2 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
      {err ? <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">{err}</p> : null}
      {loading ? <Spinner /> : null}

      {!loading && !list.length ? (
        <div className="mt-3">
          <Empty icon={<ImageIcon size={20} />} title="لا توجد عروض بعد" text="ارفع صورة العرض الشهري ليظهر في الصفحة الرئيسية وصفحة العروض." />
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((o, i) => {
          const live = o.active !== false
          return (
            <div key={o.id} className="card overflow-hidden p-0">
              <div className="relative aspect-[4/3] w-full bg-primary/10">
                {o.imageUrl ? (
                  <img src={o.imageUrl} alt={o.title || 'عرض'} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-primary/30"><ImageIcon size={26} /></div>
                )}
                <span className={`absolute right-2 top-2 rounded-lg px-1.5 py-1 text-[12px] font-bold ${live ? 'bg-secondary text-white' : 'bg-white/90 text-amber-700'}`}>
                  {live ? 'ظاهر للعملاء' : 'مخفي'}
                </span>
              </div>
              <div className="px-3 py-2.5">
                <p className="truncate text-[13px] font-bold text-primary">{o.title || 'بدون اسم'}</p>
                <p className="mt-0.5 line-clamp-2 text-[12px] text-primary/62">{o.details || '—'}</p>
                <div className="mt-2 flex items-center gap-1 border-t border-primary/8 pt-2">
                  <button onClick={() => toggle(o)} className="rounded-lg p-1.5 text-primary/66 hover:bg-primary/8" aria-label="إظهار / إخفاء">
                    {live ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  <button onClick={() => move(o, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-primary/66 disabled:opacity-30 hover:bg-primary/8" aria-label="أعلى">
                    <ArrowUp size={15} />
                  </button>
                  <button onClick={() => move(o, 1)} disabled={i === list.length - 1} className="rounded-lg p-1.5 text-primary/66 disabled:opacity-30 hover:bg-primary/8" aria-label="أسفل">
                    <ArrowDown size={15} />
                  </button>
                  <span className="num ml-auto text-[12px] text-primary/35">ترتيب {Number(o.sort) || 0}</span>
                  <button onClick={() => { setForm({ ...o, active: o.active !== false }); setMsg(''); setErr('') }} className="rounded-lg p-1.5 text-primary/66 hover:bg-primary/8" aria-label="تعديل">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => remove(o)} className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-50" aria-label="حذف">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <Sheet
        open={Boolean(form)}
        onClose={() => setForm(null)}
        title={form?.id ? 'تعديل عرض شهري' : 'إضافة عرض شهري'}
        footer={<Btn className="w-full" onClick={save} loading={busy} disabled={uploading}><Check size={16} /> حفظ العرض</Btn>}
      >
        {form ? (
          <div className="grid gap-3">
            <Field label="صورة العرض" hint="ارفع تصميم العرض كما سيظهر للعملاء (JPG / PNG)">
              {form.imageUrl ? (
                <div className="space-y-2">
                  <img src={form.imageUrl} alt="معاينة" className="max-h-64 w-full rounded-xl border border-primary/10 object-contain bg-primary/5" />
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 px-3 py-2.5 text-[12px] font-semibold text-primary/60 hover:border-primary/45">
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} استبدال الصورة
                    <input type="file" accept="image/*" className="hidden" onChange={pickImage} disabled={uploading} />
                  </label>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 bg-primary/4 px-3 py-7 text-[13px] font-semibold text-primary/70 hover:border-primary/45">
                  {uploading ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} />}
                  {uploading ? 'جارٍ رفع الصورة…' : 'اختيار صورة العرض'}
                  <input type="file" accept="image/*" className="hidden" onChange={pickImage} disabled={uploading} />
                </label>
              )}
            </Field>
            <Field label="اسم العرض">
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثال: عرض شهر ديسمبر" />
            </Field>
            <Field label="تفاصيل العرض (اختياري)">
              <Textarea value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="تفاصيل تظهر عند فتح صورة العرض" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ترتيب الظهور" hint="الأصغر يظهر أولًا">
                <Input value={form.sort} inputMode="numeric" onChange={(e) => setForm({ ...form, sort: e.target.value })} placeholder="0" />
              </Field>
              <Field label="الحالة">
                <Select value={form.active === false ? 'off' : 'on'} onChange={(e) => setForm({ ...form, active: e.target.value === 'on' })}>
                  <option value="on">ظاهر للعملاء</option>
                  <option value="off">مخفي مؤقتًا</option>
                </Select>
              </Field>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
