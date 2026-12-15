import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText, Lock, Search, AlertCircle, Download, CalendarPlus, Eye, ShieldCheck, Clock,
  Trash2, KeyRound, ExternalLink, CheckCircle2, Bell,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { lookupReport } from '../api'
import { arDate, timeOf } from '../constants'
import { download } from '../lib/download'
import { push } from '../lib/push'
import { Btn, Field, Input, Spinner, Empty, Sheet } from '../components/ui'

const IDX_KEY = 'zw_result_index'

function readIndex() {
  try {
    const list = JSON.parse(localStorage.getItem(IDX_KEY) || '[]')
    return Array.isArray(list) ? list.filter((x) => x && x.number && x.phone).slice(0, 5) : []
  } catch {
    return []
  }
}

function writeIndex(list) {
  try { localStorage.setItem(IDX_KEY, JSON.stringify(list.slice(0, 5))) } catch { /* ignore */ }
}

function ReportState({ report }) {
  const ready = report.status === 'ready'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${
        ready ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ready ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {ready ? 'النتيجة جاهزة' : 'النتيجة قيد التجهيز'}
    </span>
  )
}

function ReportCard({ report, onOpen, onDownload, compact = false }) {
  const ready = report.status === 'ready'
  return (
    <div className="rounded-2xl border border-primary/12 bg-white p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="num text-[13px] font-bold text-primary">{report.reportNumber}</p>
          <p className="mt-0.5 truncate text-[12px] text-primary/62">
            {report.patientName}
            {report.orderNumber ? <span className="num"> · طلب {report.orderNumber}</span> : null}
          </p>
        </div>
        <ReportState report={report} />
      </div>

      <div className="mt-2 grid gap-1 text-[12px] text-primary/70 sm:grid-cols-2">
        {report.testDate ? <p>تاريخ التحليل: <span className="num font-semibold text-primary/70">{arDate(report.testDate)}</span></p> : null}
        {report.publishedAt ? <p>تاريخ الاعتماد: <span className="num font-semibold text-primary/70">{arDate(report.publishedAt)}</span></p> : null}
      </div>
      {report.tests ? (
        <p className="mt-1.5 whitespace-pre-line rounded-xl bg-primary/4 px-2.5 py-2 text-[12px] leading-relaxed text-primary/65">
          {report.tests}
        </p>
      ) : null}

      {!ready ? (
        <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-amber-50 px-2.5 py-2 text-[12px] font-medium leading-relaxed text-amber-700">
          <Clock size={13} className="mt-0.5 shrink-0" /> النتيجة قيد التجهيز — ستظهر هنا فور اعتمادها من المعمل.
        </p>
      ) : null}

      {ready && report.note ? (
        <p className="mt-2 whitespace-pre-line rounded-xl bg-secondary/6 px-2.5 py-2 text-[12px] leading-relaxed text-primary/70">
          {report.note}
        </p>
      ) : null}

      {ready ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {report.pdfUrl ? (
            <>
              <Btn size="sm" variant="soft" onClick={() => onOpen(report)}>
                <Eye size={14} /> عرض التقرير
              </Btn>
              <Btn size="sm" variant="secondary" onClick={() => onDownload(report)}>
                <Download size={14} /> تحميل PDF
              </Btn>
            </>
          ) : (
            <span className="text-[12px] text-primary/56">التقرير متاح لدى المعمل — تواصل معنا لاستلامه.</span>
          )}
        </div>
      ) : null}

      {!compact && report.status === 'ready' && report.reportNumber ? (
        <p className="mt-2 text-[12px] text-primary/35">رقم النتيجة: <span className="num">{report.reportNumber}</span></p>
      ) : null}
    </div>
  )
}

function NotifyCard() {
  const [diag, setDiag] = useState(() => {
    try { return push.diagnose() } catch { return null }
  })
  const [msg, setMsg] = useState('')

  async function enable() {
    try {
      const perm = await push.requestPermission()
      if (perm !== 'granted') {
        setMsg('لم يُمنح إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح أو من التطبيق المثبت.')
        return
      }
      await push.subscribe()
      setMsg('تم تفعيل الإشعارات — سيصلك تنبيه عند اعتماد نتيجتك.')
      try { setDiag(push.diagnose()) } catch { /* ignore */ }
    } catch {
      setMsg('تعذر تفعيل الإشعارات على هذا الجهاز الآن.')
    }
  }

  if (!diag) return null
  const on = diag.permission === 'granted'
  return (
    <div className="card mt-3 p-4">
      <p className="flex items-center gap-2 text-[13px] font-bold text-primary">
        <Bell size={15} className="text-secondary" /> إشعار عند تجهيز النتيجة
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
        {diag.hint || 'فعّل الإشعارات ليصلك تنبيه على هاتفك عند اعتماد نتيجتك.'}
      </p>
      {msg ? <p className="mt-2 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">{msg}</p> : null}
      <Btn size="sm" variant={on ? 'soft' : 'secondary'} className="mt-2" onClick={enable} disabled={!diag.supported}>
        <Bell size={14} /> {on ? 'الإشعارات مفعّلة' : 'تفعيل الإشعارات'}
      </Btn>
    </div>
  )
}

export default function ResultsPage() {
  const { data: myOrders, loading } = useLiveShared('orders', { order: '-createdAt' })
  const [number, setNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState(null)
  const [pending, setPending] = useState(null)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const [viewer, setViewer] = useState(null)
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)

  // النتائج المحفوظة على هذا الجهاز (صاحب الجهاز فقط) — تُعاد قراءتها لتحديث حالتها.
  useEffect(() => {
    let alive = true
    const saved = readIndex()
    if (!saved.length) { setHistoryLoading(false); return }
    ;(async () => {
      const out = []
      for (const item of saved) {
        try {
          const row = await lookupReport(item.number, item.phone)
          if (row) out.push(row)
        } catch { /* تخطَّ العناصر غير المتاحة */ }
      }
      if (alive) { setHistory(out); setHistoryLoading(false) }
    })()
    return () => { alive = false }
  }, [])

  const deviceReady = useMemo(
    () => (myOrders || []).filter((o) => o.resultsNote || o.resultsUrl || o.resultsAt || o.status === 'ready'),
    [myOrders],
  )

  function remember(row, ph) {
    const digits = String(ph || row.phone || '').replace(/\D/g, '')
    const key = row.reportNumber || row.orderNumber
    if (!key || !digits) return
    const next = [{ number: key, phone: digits }, ...readIndex().filter((x) => x.number !== key)]
    writeIndex(next)
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setPinError('')
    setReport(null)
    setPending(null)
    if (!number.trim() || !phone.trim()) {
      setError('أدخل رقم النتيجة أو رقم الطلب، ورقم الهاتف المسجل في الحجز.')
      return
    }
    setBusy(true)
    try {
      const row = await lookupReport(number, phone)
      if (!row) {
        setError('لم نجد نتيجة مطابقة لهذه البيانات. تأكد من رقم الطلب ورقم الهاتف المسجل.')
      } else if (row.accessPin) {
        setPending(row)
      } else {
        setReport(row)
        remember(row, phone)
      }
    } catch (err) {
      setError(err?.code === 'SECRET_ATTEMPTS' ? 'محاولات كثيرة. حاول مرة أخرى بعد دقيقة.' : 'تعذر التحقق الآن، حاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  function confirmPin(e) {
    e.preventDefault()
    setPinError('')
    if (!pending) return
    if (String(pin).replace(/\D/g, '') !== String(pending.accessPin)) {
      setPinError('رمز التحقق غير صحيح.')
      return
    }
    setReport(pending)
    remember(pending, phone)
    setPending(null)
    setPin('')
  }

  const openDoc = (row) => setViewer(row)
  const saveDoc = (row) => download.saveFile(row.pdfUrl, `نتيجة-${row.reportNumber || row.orderNumber}.pdf`)

  function forget(key) {
    writeIndex(readIndex().filter((x) => x.number !== key))
    setHistory((h) => h.filter((r) => (r.reportNumber || r.orderNumber) !== key))
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise">
        <h1 className="page-title font-display text-[22px] font-bold text-primary md:text-[28px]">نتائج التحاليل</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-primary/70">
          بوابة آمنة لنتائجك: لا تُعرض أي نتيجة إلا بعد التحقق من رقم الطلب أو رقم النتيجة ورقم الهاتف المسجل،
          ولا يمكن لأي شخص آخر الوصول إلى نتائجك.
        </p>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[1.05fr_.95fr]">
        <form onSubmit={submit} className="card h-fit p-4">
          <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-primary">
            <Lock size={15} className="text-secondary" /> التحقق من الهوية
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field label="رقم النتيجة أو رقم الطلب">
              <Input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="ZR-000000-0000 / ZL-…" />
            </Field>
            <Field label="رقم الهاتف المسجل">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="01xxxxxxxxx" />
            </Field>
          </div>
          {error ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-700">
              <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
            </p>
          ) : null}
          <Btn type="submit" className="mt-3 w-full" loading={busy} disabled={busy}>
            <Search size={16} /> عرض النتيجة
          </Btn>
          <p className="mt-2.5 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/56">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-secondary" />
            التحقق يتم على السيرفر: رقم الهاتف الصحيح وحده يفتح نتيجتك، والمحاولات الخاطئة المتكررة تُوقف مؤقتًا.
          </p>
        </form>

        <div className="card p-4">
          <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-primary">
            <CheckCircle2 size={15} className="text-secondary" /> نتيجتك
          </p>
          {!report && !pending ? (
            <p className="rounded-xl bg-primary/4 px-3 py-6 text-center text-[12px] leading-relaxed text-primary/62">
              أدخل بياناتك لعرض نتيجتك وحالتها. إذا كانت النتيجة قيد التجهيز ستظهر حالتها هنا وتُحدّث فور اعتمادها.
            </p>
          ) : null}

          {pending ? (
            <form onSubmit={confirmPin} className="rounded-2xl border border-primary/12 p-3">
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-primary">
                <KeyRound size={14} className="text-secondary" /> رمز التحقق
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
                هذه النتيجة محمية برمز تحقق إضافي. اطلبه من المعمل إن لم يكن بحوزتك.
              </p>
              <div className="mt-2 flex gap-2">
                <Input value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric" placeholder="••••" />
                <Btn type="submit" size="md">تأكيد</Btn>
              </div>
              {pinError ? <p className="mt-1.5 text-[12px] font-semibold text-rose-600">{pinError}</p> : null}
            </form>
          ) : null}

          {report ? (
            <ReportCard report={report} onOpen={openDoc} onDownload={saveDoc} />
          ) : null}
        </div>
      </div>

      <NotifyCard />

      {/* نتائج هذا الجهاز */}
      <div className="card mt-3 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-bold text-primary">نتائجك المحفوظة على هذا الجهاز</p>
          {history.length ? (
            <span className="rounded-full bg-primary/8 px-2 py-0.5 text-[12px] font-bold text-primary/66">{history.length}</span>
          ) : null}
        </div>
        {historyLoading ? <Spinner label="جارٍ التحقق…" /> : null}
        {!historyLoading && !history.length ? (
          <p className="text-[12px] leading-relaxed text-primary/62">
            ستظهر هنا النتائج التي تحققت منها على هذا الهاتف للرجوع إليها بسرعة. يمكنك حذف أي نتيجة من الجهاز في أي وقت.
          </p>
        ) : null}
        <div className="space-y-2">
          {history.map((row) => (
            <div key={row.reportNumber || row.orderNumber} className="relative">
              <ReportCard report={row} onOpen={openDoc} onDownload={saveDoc} />
              <button
                onClick={() => forget(row.reportNumber || row.orderNumber)}
                className="absolute left-2 top-2 rounded-lg bg-white/90 p-1.5 text-rose-400 hover:bg-rose-50"
                aria-label="إزالة من الجهاز"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* الطلبات على هذا الجهاز التي صدرت نتائجها من لوحة التحكم */}
      <div className="card mt-3 p-4">
        <p className="mb-2 text-[13px] font-bold text-primary">طلبات هذا الجهاز</p>
        {loading ? <Spinner /> : null}
        {!loading && !deviceReady.length ? (
          <p className="text-[12px] leading-relaxed text-primary/62">
            لا توجد طلبات صدرت نتائجها على هذا الجهاز بعد. تابع طلبك لمعرفة موعد ظهور النتيجة.
          </p>
        ) : null}
        <div className="space-y-2">
          {deviceReady.map((o) => (
            <div key={o.id} className="rounded-2xl border border-primary/12 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="num text-[13px] font-bold text-primary">{o.orderNumber}</p>
                  <p className="text-[12px] text-primary/62">{o.patientName} · {arDate(o.date)}</p>
                </div>
                <span className="rounded-full bg-primary/8 px-2 py-1 text-[12px] font-bold text-primary/66">
                  {o.resultsAt ? `صدرت ${arDate(o.resultsAt)}` : 'قيد التجهيز'}
                </span>
              </div>
              {o.resultsUrl ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Btn size="sm" variant="soft" onClick={() => setViewer(o)}>
                    <Eye size={13} /> عرض التقرير
                  </Btn>
                  <Btn size="sm" variant="outline" onClick={() => download.saveFile(o.resultsUrl, `نتائج-${o.orderNumber}.pdf`)}>
                    <Download size={13} /> تحميل
                  </Btn>
                </div>
              ) : null}
              <Link to="/track" className="mt-2 inline-block text-[12px] font-semibold text-secondary">متابعة الطلب</Link>
            </div>
          ))}
        </div>
      </div>

      {!loading && !deviceReady.length && !history.length ? (
        <div className="mt-3">
          <Empty
            icon={<FileText size={22} />}
            title="نتائجك في مكان آمن"
            text="احجز زيارة منزلية وسيظهر تقريرك هنا بعد اعتماده من المعمل — برقم النتيجة ورقم هاتفك فقط."
            action={<Link to="/book"><Btn size="sm" variant="soft"><CalendarPlus size={14} /> احجز زيارة منزلية</Btn></Link>}
          />
        </div>
      ) : null}

      <Sheet open={Boolean(viewer)} onClose={() => setViewer(null)} title="تقرير النتائج" size="lg">
        {viewer ? (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="num text-[13px] font-bold text-primary">{viewer.reportNumber || viewer.orderNumber}</p>
              <div className="flex gap-2">
                <a href={viewer.pdfUrl || viewer.resultsUrl} target="_blank" rel="noreferrer">
                  <Btn size="sm" variant="ghost"><ExternalLink size={13} /> فتح في نافذة</Btn>
                </a>
                <Btn size="sm" variant="secondary" onClick={() => download.saveFile(viewer.pdfUrl || viewer.resultsUrl, `نتيجة-${viewer.reportNumber || viewer.orderNumber}.pdf`)}>
                  <Download size={13} /> تحميل PDF
                </Btn>
              </div>
            </div>
            {viewer.pdfUrl || viewer.resultsUrl ? (
              <iframe
                title="تقرير النتائج"
                src={viewer.pdfUrl || viewer.resultsUrl}
                className="h-[62vh] w-full rounded-xl border border-primary/12 bg-white"
              />
            ) : (
              <p className="rounded-xl bg-primary/4 px-3 py-6 text-center text-[12px] text-primary/66">لا يوجد ملف مرفق لهذه النتيجة.</p>
            )}
            <p className="mt-2 text-[12px] leading-relaxed text-primary/56">
              إن لم يظهر التقرير داخل النافذة، استخدم «تحميل PDF» — بعض الهواتف لا تعرض ملفات PDF داخل الصفحة.
              {viewer.publishedAt ? ` · صدرت ${arDate(viewer.publishedAt)} ${timeOf(viewer.publishedAt)}` : ''}
            </p>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
