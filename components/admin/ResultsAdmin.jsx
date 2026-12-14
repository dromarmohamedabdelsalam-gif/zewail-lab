import React, { useEffect, useMemo, useState } from 'react'
import {
  Plus, Search, FileText, Upload, Loader2, Check, Pencil, Trash2, Eye, EyeOff, Download,
  Link2, ShieldCheck, RefreshCw,
} from 'lucide-react'
import { db } from '../../lib/db'
import {
  saveReport, publishReport, unpublishReport, uploadReportFile, newReportNumber, deleteRow,
} from '../../api'
import { arDate, todayISO } from '../../constants'
import { download } from '../../lib/download'
import { Btn, Field, Input, Textarea, Select, Sheet, Spinner, Empty } from '../ui'

const EMPTY = {
  reportNumber: '', orderId: '', orderNumber: '', patientName: '', phone: '', tests: '',
  testDate: '', note: '', pdfUrl: '', accessPin: '', status: 'preparing',
}

const digits = (v) => String(v || '').replace(/\D/g, '')

export default function ResultsAdmin() {
  const [reports, setReports] = useState(null)
  const [orders, setOrders] = useState([])
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [form, setForm] = useState(null)
  const [prevPhone, setPrevPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function load() {
    setReports(null)
    try {
      const [r, o] = await Promise.all([
        db.selectAllShared('reports', {}, { max: 5000 }),
        db.selectAllShared('orders', {}, { max: 3000 }),
      ])
      setReports(r || [])
      setOrders((o || []).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))))
    } catch {
      setReports([])
    }
  }

  useEffect(() => { load() }, [])

  const list = useMemo(() => {
    const text = q.trim().toLowerCase()
    return (reports || [])
      .filter((r) => {
        if (filter === 'ready' && r.status !== 'ready') return false
        if (filter === 'preparing' && r.status === 'ready') return false
        if (!text) return true
        return [r.patientName, r.phone, r.orderNumber, r.reportNumber]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(text))
      })
      .sort((a, b) => String(b.createdAt || b.updatedAt || '').localeCompare(String(a.createdAt || a.updatedAt || '')))
  }, [reports, q, filter])

  const stats = useMemo(() => {
    const all = reports || []
    return {
      total: all.length,
      ready: all.filter((r) => r.status === 'ready').length,
      preparing: all.filter((r) => r.status !== 'ready').length,
    }
  }, [reports])

  function pickOrder(orderId) {
    const order = orders.find((o) => o.id === orderId)
    if (!order) {
      setForm((f) => ({ ...f, orderId: '', orderNumber: '' }))
      return
    }
    setForm((f) => ({
      ...f,
      orderId: order.id,
      orderNumber: order.orderNumber || '',
      patientName: f.patientName || order.patientName || '',
      phone: f.phone || order.phone || '',
      testDate: f.testDate || order.date || '',
      tests: f.tests || (order.tests || []).map((t) => t.name).join(' · ') || order.customTests || '',
    }))
  }

  async function pickFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!/pdf|image/.test(file.type) && !/\.pdf$/i.test(file.name)) {
      setErr('ارفع ملف PDF أو صورة للتقرير.')
      return
    }
    setUploading(true)
    setErr('')
    try {
      const url = await uploadReportFile(file)
      setForm((f) => ({ ...f, pdfUrl: url }))
    } catch (ex) {
      setErr(ex?.status === 413 ? 'حجم الملف أكبر من الحد المسموح.' : 'تعذر رفع الملف، حاول مرة أخرى.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  async function save(publishNow) {
    if (!form.patientName.trim()) { setErr('اكتب اسم المريض.'); return }
    if (!form.phone.trim()) { setErr('أدخل رقم الهاتف المسجل — هو مفتاح دخول المريض إلى نتيجته.'); return }
    setBusy(true)
    setErr('')
    try {
      const id = await saveReport(
        { ...form, status: publishNow ? 'ready' : form.status },
        form.id,
        prevPhone,
      )
      if (publishNow) {
        await publishReport({ ...form, id }, { syncOrder: true })
        setMsg('تم نشر النتيجة — تظهر الآن في بوابة نتائج المريض.')
      } else {
        setMsg(form.id ? 'تم تحديث النتيجة.' : 'تم حفظ النتيجة (غير منشورة بعد).')
      }
      setForm(null)
      setPrevPhone('')
      await load()
    } catch (ex) {
      setErr(ex?.status === 429 ? 'محاولات حفظ كثيرة الآن، انتظر قليلًا ثم أعد المحاولة.' : 'تعذر الحفظ. التعديل متاح لمالك التطبيق ولمدير المعمل.')
    } finally {
      setBusy(false)
    }
  }

  async function publish(r) {
    if (!window.confirm(`نشر نتيجة «${r.patientName}» للعميل؟`)) return
    try {
      await publishReport(r, { syncOrder: true })
      setMsg('تم نشر النتيجة للعميل وتحديث حالة الطلب.')
      await load()
    } catch {
      setErr('تعذر النشر، حاول مرة أخرى.')
    }
  }

  async function hide(r) {
    try {
      await unpublishReport(r)
      setMsg('تم إخفاء النتيجة مؤقتًا عن العميل.')
      await load()
    } catch {
      setErr('تعذر تغيير حالة النتيجة.')
    }
  }

  async function remove(r) {
    if (!window.confirm(`حذف نتيجة «${r.patientName}» نهائيًا؟`)) return
    try {
      await deleteRow('reports', r.id)
      setMsg('تم حذف النتيجة.')
      await load()
    } catch {
      setErr('تعذر الحذف، حاول مرة أخرى.')
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] leading-relaxed text-primary/66">
          إدارة نتائج المرضى: {stats.total} نتيجة · {stats.ready} منشورة · {stats.preparing} قيد التجهيز.
          النتيجة لا تظهر للعميل إلا بعد النشر.
        </p>
        <div className="flex gap-2">
          <Btn size="sm" variant="outline" onClick={load}><RefreshCw size={14} /> تحديث</Btn>
          <Btn
            size="sm"
            onClick={() => {
              setForm({ ...EMPTY, reportNumber: newReportNumber(), testDate: todayISO() })
              setPrevPhone('')
              setMsg('')
              setErr('')
            }}
          >
            <Plus size={15} /> نتيجة جديدة
          </Btn>
        </div>
      </div>

      {msg ? <p className="mt-2 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
      {err ? <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">{err}</p> : null}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث باسم المريض أو رقم الهاتف أو رقم الطلب أو رقم النتيجة"
            className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[13px] outline-none focus:border-primary/60"
          />
        </div>
        <div className="flex gap-1.5">
          {[
            { key: 'all', label: 'الكل' },
            { key: 'ready', label: 'منشورة' },
            { key: 'preparing', label: 'قيد التجهيز' },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-xl px-3 py-2 text-[12px] font-bold transition ${
                filter === f.key ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {reports === null ? <Spinner /> : null}

      {reports !== null && !list.length ? (
        <div className="mt-3">
          <Empty
            icon={<FileText size={20} />}
            title="لا توجد نتائج بعد"
            text="أنشئ نتيجة جديدة، اربطها بطلب المريض وارفع ملف التقرير ثم انشرها لتظهر في بوابة العميل."
          />
        </div>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((r) => {
          const ready = r.status === 'ready'
          return (
            <div key={r.id} className="card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-primary">{r.patientName}</p>
                  <p className="num text-[12px] text-primary/66">{r.reportNumber}</p>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-1.5 py-1 text-[12px] font-bold ${
                    ready ? 'bg-secondary text-white' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {ready ? 'منشورة' : 'قيد التجهيز'}
                </span>
              </div>
              <div className="mt-1.5 space-y-0.5 text-[12px] text-primary/66">
                <p className="num">هاتف: {r.phone}</p>
                {r.orderNumber ? <p className="num">طلب: {r.orderNumber}</p> : null}
                {r.testDate ? <p className="num">تاريخ التحليل: {arDate(r.testDate)}</p> : null}
                {r.accessPin ? <p className="flex items-center gap-1 text-secondary"><ShieldCheck size={11} /> محمية برمز تحقق</p> : null}
              </div>
              {r.tests ? <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-primary/62">{r.tests}</p> : null}
              <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-primary/8 pt-2">
                <button onClick={() => publish(r)} disabled={ready} className="rounded-lg p-1.5 text-primary/66 hover:bg-primary/8 disabled:opacity-30" aria-label="نشر">
                  <Check size={15} />
                </button>
                <button onClick={() => hide(r)} disabled={!ready} className="rounded-lg p-1.5 text-primary/66 hover:bg-primary/8 disabled:opacity-30" aria-label="إخفاء">
                  <EyeOff size={15} />
                </button>
                <button
                  onClick={() => { setForm({ ...EMPTY, ...r, accessPin: r.accessPin || '' }); setPrevPhone(r.phone); setMsg(''); setErr('') }}
                  className="rounded-lg p-1.5 text-primary/66 hover:bg-primary/8"
                  aria-label="تعديل"
                >
                  <Pencil size={15} />
                </button>
                {r.pdfUrl ? (
                  <>
                    <a href={r.pdfUrl} target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-primary/66 hover:bg-primary/8" aria-label="عرض">
                      <Eye size={15} />
                    </a>
                    <button
                      onClick={() => download.saveFile(r.pdfUrl, `نتيجة-${r.reportNumber || r.id}.pdf`)}
                      className="rounded-lg p-1.5 text-primary/66 hover:bg-primary/8"
                      aria-label="تحميل"
                    >
                      <Download size={15} />
                    </button>
                  </>
                ) : null}
                <button onClick={() => remove(r)} className="ms-auto rounded-lg p-1.5 text-rose-400 hover:bg-rose-50" aria-label="حذف">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <Sheet
        open={Boolean(form)}
        onClose={() => { setForm(null); setPrevPhone(''); }}
        title={form?.id ? 'تعديل نتيجة' : 'نتيجة جديدة'}
        size="lg"
        footer={
          <div className="flex flex-wrap gap-2">
            <Btn variant="secondary" className="flex-1" onClick={() => save(true)} loading={busy} disabled={uploading}>
              <Check size={16} /> حفظ ونشر للعميل
            </Btn>
            <Btn variant="outline" className="flex-1" onClick={() => save(false)} loading={busy} disabled={uploading}>
              حفظ بدون نشر
            </Btn>
          </div>
        }
      >
        {form ? (
          <div className="grid gap-3">
            <Field label="ربط بطلب المريض" hint="اختيار الطلب يملأ بيانات المريض والتحاليل تلقائيًا">
              <Select value={form.orderId || ''} onChange={(e) => pickOrder(e.target.value)}>
                <option value="">بدون ربط بطلب</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {`${o.orderNumber} — ${o.patientName || ''} — ${o.phone || ''}`}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="اسم المريض">
                <Input value={form.patientName} onChange={(e) => setForm({ ...form, patientName: e.target.value })} placeholder="اسم المريض بالكامل" />
              </Field>
              <Field label="رقم الهاتف المسجل" hint="مفتاح دخول المريض إلى نتيجته">
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" placeholder="01xxxxxxxxx" />
              </Field>
              <Field label="رقم النتيجة">
                <Input value={form.reportNumber} onChange={(e) => setForm({ ...form, reportNumber: e.target.value })} placeholder="ZR-000000-0000" />
              </Field>
              <Field label="تاريخ التحليل">
                <Input type="date" value={form.testDate || ''} onChange={(e) => setForm({ ...form, testDate: e.target.value })} />
              </Field>
            </div>
            <Field label="التحاليل الواردة في النتيجة">
              <Textarea
                value={form.tests}
                onChange={(e) => setForm({ ...form, tests: e.target.value })}
                placeholder="مثال: صورة دم كاملة · سكر صائم · وظائف كبد"
              />
            </Field>
            <Field label="ملف التقرير (PDF أو صورة)" hint="يُرفع كملف محمي — لا يفتح إلا بعد تحقق المريض">
              {form.pdfUrl ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 rounded-xl bg-secondary/8 px-3 py-2 text-[12px] font-semibold text-secondary">
                    <Link2 size={13} /> تم إرفاق ملف التقرير
                  </p>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 px-3 py-2.5 text-[12px] font-semibold text-primary/60 hover:border-primary/45">
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} استبدال الملف
                    <input type="file" accept="application/pdf,image/*" className="hidden" onChange={pickFile} disabled={uploading} />
                  </label>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 bg-primary/4 px-3 py-6 text-[13px] font-semibold text-primary/70 hover:border-primary/45">
                  {uploading ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} />}
                  {uploading ? 'جارٍ رفع الملف…' : 'اختيار ملف التقرير'}
                  <input type="file" accept="application/pdf,image/*" className="hidden" onChange={pickFile} disabled={uploading} />
                </label>
              )}
            </Field>
            <Field label="ملاحظات تظهر للمريض (اختياري)">
              <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="مثال: يُرجى مراجعة الطبيب المعالج لتفسير النتائج." />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="رمز تحقق اختياري" hint="أرقام فقط — يُطلب من المريض بعد رقم الهاتف">
                <Input value={form.accessPin} onChange={(e) => setForm({ ...form, accessPin: digits(e.target.value).slice(0, 6) })} inputMode="numeric" placeholder="اختياري" />
              </Field>
              <Field label="الحالة">
                <Select value={form.status === 'ready' ? 'ready' : 'preparing'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="preparing">قيد التجهيز (غير ظاهرة للعميل)</option>
                  <option value="ready">جاهزة — ظاهرة للعميل</option>
                </Select>
              </Field>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
