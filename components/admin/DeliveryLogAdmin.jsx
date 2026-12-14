import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Inbox, RefreshCw, Loader2, AlertCircle, Check, RotateCw, MessageCircle, Mail,
  ShieldAlert, Info, Clock, ChevronDown, Send, Ban,
} from 'lucide-react'
import {
  listEntries, statusTotals, retryWithTarget, STATUS_LABELS, CHANNEL_LABELS, EVENT_LABELS, errorLabel,
} from '../../notiflog'
import { getSettings } from '../../api'
import { arDate, timeOf, alertNumberIssue, phoneDigits } from '../../constants'
import { Btn, Spinner } from '../ui'

/**
 * سجل الإرسال — كل رسالة حاول التطبيق إرسالها، بحالتها الحقيقية.
 *
 * الفصل بين الحالات مقصود: «في الانتظار» لم تُرسل بعد، «جارٍ الإرسال» محاولة
 * جارية، «تم الإرسال» خرجت من عندنا، «تم التسليم» لا تُكتب إلا إذا أعادها
 * المزوّد، «فشل» لم تخرج — وتحت كل فشل سببه ورمزه وإمكانية إعادة المحاولة.
 */
const STATUS_TONE = {
  pending: 'border-amber-200 bg-amber-50 text-amber-700',
  sending: 'border-sky-200 bg-sky-50 text-sky-700',
  sent: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  delivered: 'border-emerald-300 bg-emerald-100 text-emerald-800',
  failed: 'border-rose-200 bg-rose-50 text-rose-600',
  skipped: 'border-slate-200 bg-slate-50 text-slate-600',
}

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'failed', label: 'فشل' },
  { key: 'sent', label: 'تم الإرسال' },
  { key: 'whatsapp', label: 'واتساب' },
  { key: 'email', label: 'بريد' },
]

export default function DeliveryLogAdmin() {
  const [rows, setRows] = useState([])
  const [totals, setTotals] = useState({})
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [openId, setOpenId] = useState('')
  const [busyId, setBusyId] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [settings, setSettings] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const [list, sums, s] = await Promise.all([
        listEntries({ limit: 60 }),
        statusTotals(),
        getSettings().catch(() => null),
      ])
      setRows(list)
      setTotals(sums)
      setSettings(s)
    } catch {
      setErr('تعذر قراءة سجل الإرسال الآن. أعد التحديث بعد قليل.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const shown = useMemo(() => {
    if (filter === 'all') return rows
    if (filter === 'failed') return rows.filter((r) => r.status === 'failed')
    if (filter === 'sent') return rows.filter((r) => r.status === 'sent' || r.status === 'delivered')
    return rows.filter((r) => r.channel === filter)
  }, [rows, filter])

  const total = Object.values(totals).reduce((a, b) => a + Number(b || 0), 0)

  async function retry(row) {
    setMsg('')
    setErr('')
    setBusyId(row.id)
    try {
      const target = row.channel === 'email'
        ? String(settings?.alertEmail || '').trim()
        : phoneDigits(settings?.alertWhatsapp)
      if (!target) {
        setErr(row.channel === 'email'
          ? 'لا يوجد بريد مضبوط لإعادة الإرسال — اضبطه من قسم «ربط واتساب» ثم أعد المحاولة.'
          : 'لا يوجد رقم تنبيهات مضبوط لإعادة الإرسال — اضبطه من قسم «ربط واتساب» أولًا.')
        return
      }
      if (row.channel === 'whatsapp' && alertNumberIssue(settings?.alertWhatsapp)) {
        setErr(alertNumberIssue(settings?.alertWhatsapp))
        return
      }
      const res = await retryWithTarget(row, target)
      if (!res) { setErr('نوع هذه الرسالة لا يدعم إعادة الإرسال من هنا.'); return }
      if (res.ok) setMsg('نجحت إعادة الإرسال — الرسالة خرجت للمستقبل الآن.')
      else if (res.status === 'skipped') setErr(`لم تُرسل: ${errorLabel(res.code) || 'سبب غير معروف'}`)
      else setErr(`فشلت إعادة المحاولة: ${errorLabel(res.code) || res.code}`)
      await load()
    } catch {
      setErr('تعذر تنفيذ إعادة الإرسال الآن.')
    } finally {
      setBusyId('')
    }
  }

  const stat = (key, label, tone) => (
    <div className={`rounded-xl border px-2.5 py-2 ${tone}`}>
      <p className="text-[12px] font-semibold opacity-80">{label}</p>
      <p className="num mt-0.5 text-[15px] font-bold">{Number(totals[key] || 0)}</p>
    </div>
  )

  return (
    <div>
      <div className="card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
            <Inbox size={16} className="text-secondary" /> سجل الإرسال
          </p>
          <Btn size="sm" variant="outline" onClick={load} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> تحديث
          </Btn>
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
          كل رسالة يحاول المعمل إرسالها تُسجَّل هنا بحالتها الحقيقية: في الانتظار، جارٍ الإرسال،
          تم الإرسال، فشل — ولا تُكتب «تم التسليم» إلا إذا أعادها مزوّد الخدمة فعلًا.
        </p>

        <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {stat('', 'كل الرسائل', 'border-primary/12 bg-primary/4 text-primary')}
          {stat('sent', 'تم الإرسال', 'border-emerald-200 bg-emerald-50 text-emerald-700')}
          {stat('delivered', 'تم التسليم', 'border-emerald-300 bg-emerald-100 text-emerald-800')}
          {stat('failed', 'فشل', 'border-rose-200 bg-rose-50 text-rose-600')}
          {stat('pending', 'في الانتظار', 'border-amber-200 bg-amber-50 text-amber-700')}
          {stat('skipped', 'لم تُرسل', 'border-slate-200 bg-slate-50 text-slate-600')}
        </div>

        <p className="mt-1.5 text-[12px] text-primary/55">
          إجمالي كل السجلات على السيرفر: <span className="num font-bold">{total}</span> · المعروض هنا آخر ٦٠ رسالة.
        </p>

        {msg ? (
          <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">
            <Check size={14} /> {msg}
          </p>
        ) : null}
        {err ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold leading-relaxed text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}

        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-[12px] font-bold transition ${
                filter === f.key ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60 hover:bg-primary/12'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card mt-3 p-3 md:p-4">
        {loading && !rows.length ? (
          <Spinner label="جارٍ قراءة السجل…" />
        ) : !shown.length ? (
          <div className="px-2 py-8 text-center">
            <p className="text-[13px] font-semibold text-primary/70">لا رسائل في هذا التصنيف بعد.</p>
            <p className="mt-1 text-[12px] leading-relaxed text-primary/56">
              يظهر هنا كل تنبيه يُطلق مع أول حجز أو استشارة أو حالة، وكذلك رسائل الاختبار.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {shown.map((r) => {
              const isOpen = openId === r.id
              const Icon = r.channel === 'email' ? Mail : MessageCircle
              return (
                <div key={r.id} className="rounded-xl border border-primary/10">
                  <button
                    onClick={() => setOpenId(isOpen ? '' : r.id)}
                    className="flex w-full items-start gap-2 px-2.5 py-2 text-right"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/6 text-primary/60">
                      <Icon size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-bold text-primary/80">
                          {r.eventLabel || EVENT_LABELS[r.event] || 'تنبيه'}
                        </span>
                        <span className={`rounded-full border px-1.5 py-0.5 text-[11px] font-bold ${STATUS_TONE[r.status] || STATUS_TONE.pending}`}>
                          {STATUS_LABELS[r.status] || r.status}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-primary/60">
                        {CHANNEL_LABELS[r.channel] || r.channel}
                        {r.refNumber ? ` · ${r.refNumber}` : ''}
                        {r.name ? ` — ${r.name}` : ''}
                        {r.recipient ? ` · ${r.recipient}` : ''}
                      </span>
                      {r.status === 'failed' && r.errorWhy ? (
                        <span className="mt-0.5 block text-[12px] leading-relaxed text-rose-600">{r.errorWhy}</span>
                      ) : null}
                    </span>
                    <ChevronDown size={14} className={`mt-1 shrink-0 text-primary/35 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isOpen ? (
                    <div className="border-t border-primary/8 px-2.5 py-2">
                      <div className="grid gap-1 text-[12px] text-primary/62 sm:grid-cols-2">
                        <p className="flex items-center gap-1"><Clock size={11} /> أُنشئت: {r.createdAt ? `${arDate(r.createdAt)} · ${timeOf(r.createdAt)}` : '—'}</p>
                        <p className="flex items-center gap-1"><RotateCw size={11} /> عدد المحاولات: <span className="num font-bold">{Number(r.attempts || 0)}</span></p>
                        <p className="flex items-center gap-1"><Send size={11} /> آخر محاولة: {r.lastAttemptAt ? `${arDate(r.lastAttemptAt)} · ${timeOf(r.lastAttemptAt)}` : '—'}</p>
                        <p className="flex items-center gap-1">
                          <ShieldAlert size={11} /> حالة التسليم:{' '}
                          {r.status === 'delivered' ? 'أكدها المزوّد' : 'لا يوفّرها المزوّد لهذه الرسالة'}
                        </p>
                      </div>

                      {r.errorCode ? (
                        <p className="mt-1.5 rounded-lg bg-rose-50 px-2 py-1.5 text-[12px] leading-relaxed text-rose-700">
                          {errorLabel(r.errorCode)} <span className="num">({r.errorCode})</span>
                        </p>
                      ) : null}

                      {r.text ? (
                        <details className="mt-1.5">
                          <summary className="cursor-pointer text-[12px] font-bold text-primary/60">نص الرسالة</summary>
                          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-primary/4 px-2 py-1.5 text-[12px] leading-relaxed text-primary/70">{r.text}</pre>
                        </details>
                      ) : null}

                      {r.status === 'failed' || r.status === 'skipped' ? (
                        <Btn
                          size="sm"
                          variant="outline"
                          className="mt-2"
                          onClick={() => retry(r)}
                          loading={busyId === r.id}
                        >
                          <RotateCw size={13} /> إعادة المحاولة الآن
                        </Btn>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="card mt-3 p-4">
        <p className="flex items-center gap-2 font-display text-[14px] font-bold text-primary">
          <Info size={15} className="text-secondary" /> كيف تُقرأ هذه الحالات
        </p>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-relaxed text-primary/70">
          <li className="flex items-start gap-1.5">
            <Clock size={12} className="mt-0.5 shrink-0 text-amber-600" />
            «في الانتظار» و«جارٍ الإرسال»: لم تخرج بعد — إمّا محاولة جارية أو محاولة ستُعاد تلقائيًا لأن الخطأ مؤقت.
          </li>
          <li className="flex items-start gap-1.5">
            <Send size={12} className="mt-0.5 shrink-0 text-emerald-600" />
            «تم الإرسال»: خرجت من عندنا ووصلت لخدمة واتساب/البريد. «تم التسليم» تُضاف فقط لو أرجع المزوّد تأكيدًا.
          </li>
          <li className="flex items-start gap-1.5">
            <AlertCircle size={12} className="mt-0.5 shrink-0 text-rose-600" />
            «فشل»: لم تخرج، والسبب ورمزه مكتوبان فوقه. إعادة المحاولة تستخدم نفس مفتاح الرسالة فلا تصل مرتين.
          </li>
          <li className="flex items-start gap-1.5">
            <Ban size={12} className="mt-0.5 shrink-0 text-slate-500" />
            «لم تُرسل»: لم تُحاول أصلًا — لا رقم مضبوط، أو أن السيرفر يتولى البريد لهذا الحدث.
          </li>
        </ul>
      </div>
    </div>
  )
}
