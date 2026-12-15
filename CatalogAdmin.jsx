import React, { useMemo, useState } from 'react'
import { Plus, Search, Pencil, Trash2, FlaskConical, Package, Check, BadgeCheck, EyeOff, Loader2 } from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { auth } from '../../lib/auth'
import { db } from '../../lib/db'
import { CATEGORIES, categoryLabel, money, priceOf } from '../../constants'
import { saveTest, savePackage, deleteRow, setTestPrice, teamGid } from '../../api'
import { Btn, Field, Input, Textarea, Select, Sheet, Spinner, Empty } from '../ui'

/**
 * تصحيح ظهور عناصر أُنشئت قبل تفعيل الظهور العام (المالك فقط).
 * يعيد حفظ كل صف بصلاحية ظهور عامة دون تغيير أي بيانات.
 */
function RevealToVisitors({ collection, rows }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  if (!auth.isAppOwner()) return null

  async function run() {
    const ids = (rows || []).map((r) => r.id).filter(Boolean)
    if (!ids.length) { setMsg('لا توجد عناصر لتحديث ظهورها.'); return }
    setBusy(true)
    setMsg('')
    try {
      const gid = await teamGid()
      let ok = 0
      let skipped = 0
      // دفعات: تحويل الظهور يتم على السيرفر لكل الصفوف المحددة في نداء واحد
      for (let i = 0; i < ids.length; i += 100) {
        const res = await db.migrateSharedToGroup(collection, ids.slice(i, i + 100), gid, { visibleTo: 'public' })
        for (const r of res?.results || []) {
          if (r.ok) ok += 1
          else skipped += 1
        }
      }
      setMsg(
        ok
          ? `تم نشر ${ok} عنصرًا للعملاء${skipped ? ` · ${skipped} عنصرًا أُنشئ بحساب آخر فلم يُقبل تحويله` : ''}. افتح الموقع في نافذة تصفح خاصة (بدون تسجيل دخول) للتأكد — وإن بقيت القائمة ناقصة أخبرني.`
          : 'لم يقبل الخادم تحويل الظهور الآن — أخبرني لأراجعه.',
      )
    } catch {
      setMsg('تعذر التحديث الآن، حاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-2 rounded-xl border border-[#C5A66A]/35 bg-[#C5A66A]/7 px-3 py-2.5">
      <p className="text-[12px] font-semibold leading-relaxed text-primary/75">
        إن ظهرت القائمة ناقصة لزائر غير مسجّل (اختبرها في نافذة تصفح خاصة)، اضغط الزر لنشر كل العناصر المحفوظة سابقًا للعملاء.
      </p>
      <button
        onClick={run}
        disabled={busy}
        className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-[12px] font-bold text-white disabled:opacity-50"
      >
        {busy ? <Loader2 size={12} className="animate-spin" /> : <BadgeCheck size={12} />} إظهار كل العناصر للعملاء
      </button>
      {msg ? <p className="mt-1.5 text-[12px] font-medium leading-relaxed text-primary/70">{msg}</p> : null}
    </div>
  )
}

const EMPTY_TEST = { name: '', category: 'blood', price: '', days: 'نفس اليوم', prep: '', active: true }
const EMPTY_PKG = { name: '', items: '', price: '', oldPrice: '', details: '', tag: '', active: true }

export function TestsAdmin() {
  const { data: tests, loading } = useLiveShared('tests')
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [edits, setEdits] = useState({})   // id → typed price
  const [savingId, setSavingId] = useState('')

  const list = useMemo(() => {
    const text = q.trim().toLowerCase()
    return (tests || [])
      .filter((t) => (text ? t.name.toLowerCase().includes(text) : true))
      .sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name, 'ar'))
  }, [tests, q])

  const missing = (tests || []).filter((t) => priceOf(t) === null).length

  async function save() {
    if (!form.name.trim()) { setMsg('اكتب اسم التحليل.'); return }
    setBusy(true)
    setMsg('')
    try {
      await saveTest(
        {
          name: form.name.trim(),
          category: form.category,
          price: Number(form.price) || 0,
          days: form.days || '',
          prep: form.prep || '',
          active: form.active !== false,
        },
        form.id,
      )
      setForm(null)
      setMsg('تم حفظ التحليل وسعره.')
    } catch {
      setMsg('تعذر الحفظ. التعديل متاح لمالك التطبيق ولمدير المعمل.')
    } finally {
      setBusy(false)
    }
  }

  async function approvePrice(t) {
    const typed = edits[t.id]
    const value = Number(String(typed ?? t.price ?? '').replace(/[^\d.]/g, ''))
    if (!value || value <= 0) { setMsg('اكتب سعرًا صحيحًا لاعتماده.'); return }
    setSavingId(t.id)
    setMsg('')
    try {
      await setTestPrice(t, value)
      setEdits((x) => { const next = { ...x }; delete next[t.id]; return next })
      setMsg(`تم اعتماد سعر «${t.name}» وظهر للعملاء.`)
    } catch {
      setMsg('تعذر اعتماد السعر، حاول مرة أخرى.')
    } finally {
      setSavingId('')
    }
  }

  async function remove(t) {
    if (!window.confirm(`حذف التحليل «${t.name}» من القائمة؟`)) return
    try {
      await deleteRow('tests', t.id)
      setMsg('تم حذف التحليل.')
    } catch {
      setMsg('تعذر الحذف، حاول مرة أخرى.')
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
            placeholder="ابحث عن تحليل للتعديل"
            className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[13px] outline-none focus:border-primary/60"
          />
        </div>
        <Btn size="sm" onClick={() => { setForm({ ...EMPTY_TEST }); setMsg('') }}><Plus size={15} /> تحليل جديد</Btn>
      </div>

      {missing ? (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-medium leading-relaxed text-amber-800">
          {missing} تحليلًا بلا سعر معتمد. السعر لا يظهر للعملاء إلا بعد كتابته هنا والضغط على ✓ — البيانات الحالية تجريبية حتى تعتمدها.
        </p>
      ) : null}

      {msg ? <p className="mt-2 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
      <RevealToVisitors collection="tests" rows={tests} />
      {loading ? <Spinner /> : null}
      {!loading && !list.length ? <div className="mt-3"><Empty icon={<FlaskConical size={20} />} title="لا توجد تحاليل" text="أضف أول تحليل ليظهر للعملاء في صفحة التحاليل." /></div> : null}

      <div className="mt-3 space-y-1.5">
        {list.map((t) => {
          const approved = priceOf(t) !== null
          return (
            <div key={t.id} className="card px-3 py-2.5">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-primary">{t.name}</p>
                  <p className="text-[12px] text-primary/62">
                    {categoryLabel(t.category)} · {t.days || '—'}
                    {t.active === false ? ' · موقوف' : ''}
                  </p>
                </div>
                <button onClick={() => { setForm({ ...t, price: String(t.price ?? '') }); setMsg('') }} className="rounded-lg p-1.5 text-primary/62 hover:bg-primary/8" aria-label="تعديل">
                  <Pencil size={15} />
                </button>
                <button onClick={() => remove(t)} className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-50" aria-label="حذف">
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-1.5 border-t border-primary/8 pt-2">
                <span className={`flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[12px] font-bold ${approved ? 'bg-secondary/10 text-secondary' : 'bg-amber-50 text-amber-700'}`}>
                  {approved ? <BadgeCheck size={11} /> : <EyeOff size={11} />}
                  {approved ? `معتمد: ${money(priceOf(t))}` : 'غير معتمد'}
                </span>
                <input
                  value={edits[t.id] ?? (approved ? String(t.price) : '')}
                  onChange={(e) => setEdits((x) => ({ ...x, [t.id]: e.target.value }))}
                  inputMode="decimal"
                  placeholder="السعر (ج.م)"
                  className="w-24 rounded-lg border border-primary/15 bg-white px-2 py-1 text-[12px] outline-none focus:border-primary/60"
                />
                <button
                  onClick={() => approvePrice(t)}
                  disabled={savingId === t.id}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/8 px-2 py-1.5 text-[12px] font-bold text-primary disabled:opacity-50"
                >
                  {savingId === t.id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} اعتماد السعر
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <Sheet
        open={Boolean(form)}
        onClose={() => setForm(null)}
        title={form?.id ? 'تعديل تحليل' : 'إضافة تحليل'}
        footer={<Btn className="w-full" onClick={save} loading={busy}><Check size={16} /> حفظ</Btn>}
      >
        {form ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="اسم التحليل" className="sm:col-span-2">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: صورة دم كاملة CBC" />
            </Field>
            <Field label="القسم">
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </Select>
            </Field>
            <Field label="السعر (ج.م)" hint="اكتب 0 لإخفاء السعر عن العملاء">
              <Input value={form.price} inputMode="decimal" onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="—" />
            </Field>
            <Field label="مدة ظهور النتيجة">
              <Input value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} placeholder="نفس اليوم / ٢٤ ساعة" />
            </Field>
            <Field label="الحالة">
              <Select value={form.active === false ? 'off' : 'on'} onChange={(e) => setForm({ ...form, active: e.target.value === 'on' })}>
                <option value="on">متاح للحجز</option>
                <option value="off">موقوف</option>
              </Select>
            </Field>
            <Field label="تعليمات التحضير" className="sm:col-span-2">
              <Textarea value={form.prep} onChange={(e) => setForm({ ...form, prep: e.target.value })} placeholder="مثال: صيام ٨ ساعات" />
            </Field>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}

export function PackagesAdmin() {
  const { data: packages, loading } = useLiveShared('packages')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const list = packages || []
  const published = list.filter((p) => priceOf(p) !== null && p.active !== false).length

  async function save() {
    if (!form.name.trim()) { setMsg('اكتب اسم الباقة.'); return }
    setBusy(true)
    setMsg('')
    try {
      const items = String(form.items || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      await savePackage(
        {
          name: form.name.trim(),
          items,
          price: Number(form.price) || 0,
          oldPrice: form.oldPrice ? Number(form.oldPrice) : 0,
          details: form.details || '',
          tag: form.tag || '',
          active: form.active !== false,
        },
        form.id,
      )
      setForm(null)
      setMsg('تم حفظ الباقة.')
    } catch {
      setMsg('تعذر الحفظ. التعديل متاح لمالك التطبيق ولمدير المعمل.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(p) {
    if (!window.confirm(`حذف الباقة «${p.name}»؟`)) return
    try {
      await deleteRow('packages', p.id)
      setMsg('تم حذف الباقة.')
    } catch {
      setMsg('تعذر الحذف، حاول مرة أخرى.')
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] leading-relaxed text-primary/66">
          الباقات تظهر للعملاء فقط عند كتابة سعر لها وتفعيلها. ({published} منشورة)
        </p>
        <Btn size="sm" onClick={() => { setForm({ ...EMPTY_PKG }); setMsg('') }}><Plus size={15} /> باقة جديدة</Btn>
      </div>

      {msg ? <p className="mt-2 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
      <RevealToVisitors collection="packages" rows={packages} />
      {loading ? <Spinner /> : null}
      {!loading && !list.length ? <div className="mt-3"><Empty icon={<Package size={20} />} title="لا توجد باقات" text="أنشئ باقة أو عرضًا خاصًا للزيارات المنزلية." /></div> : null}

      <div className="mt-3 space-y-2">
        {list.map((p) => {
          const approved = priceOf(p) !== null
          const live = approved && p.active !== false
          return (
            <div key={p.id} className="card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-primary">{p.name}</p>
                  <p className="num mt-0.5 text-[12px] text-primary/70">
                    {approved ? money(priceOf(p)) : 'بدون سعر'}
                    {Number(p.oldPrice) > 0 ? ` · قبل الخصم ${money(p.oldPrice)}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className={`rounded-lg px-1.5 py-1 text-[12px] font-bold ${live ? 'bg-secondary/10 text-secondary' : 'bg-amber-50 text-amber-700'}`}>
                    {live ? 'منشورة' : 'غير ظاهرة'}
                  </span>
                  <button
                    onClick={() => { setForm({ ...p, price: String(p.price ?? ''), oldPrice: p.oldPrice ? String(p.oldPrice) : '', items: (p.items || []).join('\n') }); setMsg('') }}
                    className="rounded-lg p-1.5 text-primary/62 hover:bg-primary/8"
                    aria-label="تعديل"
                  >
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => remove(p)} className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-50" aria-label="حذف">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <p className="mt-1 line-clamp-2 text-[12px] text-primary/62">{(p.items || []).join(' · ')}</p>
            </div>
          )
        })}
      </div>

      <Sheet
        open={Boolean(form)}
        onClose={() => setForm(null)}
        title={form?.id ? 'تعديل باقة' : 'إضافة باقة'}
        footer={<Btn className="w-full" onClick={save} loading={busy}><Check size={16} /> حفظ</Btn>}
      >
        {form ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="اسم الباقة" className="sm:col-span-2">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="اسم الباقة كما سيظهر للعميل" />
            </Field>
            <Field label="السعر (ج.م)" hint="اكتب 0 لإخفاء الباقة عن العملاء">
              <Input value={form.price} inputMode="decimal" onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="—" />
            </Field>
            <Field label="السعر قبل الخصم (اختياري)">
              <Input value={form.oldPrice} inputMode="decimal" onChange={(e) => setForm({ ...form, oldPrice: e.target.value })} placeholder="—" />
            </Field>
            <Field label="التحاليل داخل الباقة" hint="كل تحليل في سطر منفصل" className="sm:col-span-2">
              <Textarea value={form.items} onChange={(e) => setForm({ ...form, items: e.target.value })} placeholder={'اسم التحليل الأول\nاسم التحليل الثاني'} />
            </Field>
            <Field label="تفاصيل الباقة" className="sm:col-span-2">
              <Textarea value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="وصف مختصر يظهر للعميل" />
            </Field>
            <Field label="شارة العرض (اختياري)">
              <Input value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} placeholder="مثال: الأكثر طلبًا" />
            </Field>
            <Field label="الحالة">
              <Select value={form.active === false ? 'off' : 'on'} onChange={(e) => setForm({ ...form, active: e.target.value === 'on' })}>
                <option value="on">ظاهرة للعملاء</option>
                <option value="off">موقوفة</option>
              </Select>
            </Field>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
