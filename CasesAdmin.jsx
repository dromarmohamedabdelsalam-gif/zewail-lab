import React, { useMemo, useState } from 'react'
import {
  Search, Stethoscope, House, Building2, ChevronDown, FileText, FlaskConical,
  Check, AlertCircle, Loader2, Hash,
} from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { Btn, Input, Select, Spinner, Empty, StatusPill } from '../ui'
import { arDate, money, periodOf } from '../../constants'
import { CASES, CASE_STATUSES, caseStatusOf, setCaseStatus } from '../../referrals'

const TABS = [
  { key: 'referrals', label: 'حالات الأطباء والعيادات', icon: Stethoscope },
  { key: 'orders', label: 'الزيارات المنزلية', icon: House },
  { key: 'clinic', label: 'حجوزات المعمل', icon: Building2 },
]

function CasePill({ status }) {
  const s = caseStatusOf(status)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${s.tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

export default function CasesAdmin() {
  const [tab, setTab] = useState('referrals')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [reportDraft, setReportDraft] = useState({})

  const { data: referrals, loading: l1 } = useLiveShared(CASES, { order: '-createdAt' })
  const { data: orders, loading: l2 } = useLiveShared('orders', { order: '-createdAt' })
  const { data: bookings, loading: l3 } = useLiveShared('clinicBookings', { order: '-createdAt' })

  const q = query.trim().toLowerCase()
  const match = (fields) => (!q ? true : fields.filter(Boolean).some((v) => String(v).toLowerCase().includes(q)))

  const refList = useMemo(() => (referrals || []).filter((r) => match([
    r.caseNumber, r.patientName, r.phone, r.providerName, r.doctorName, r.reportNumber,
  ])), [referrals, q])

  const orderList = useMemo(() => (orders || []).filter((o) => match([
    o.orderNumber, o.patientName, o.phone,
  ])), [orders, q])

  const clinicList = useMemo(() => (bookings || []).filter((b) => match([
    b.bookingNumber, b.patientName, b.phone,
  ])), [bookings, q])

  async function changeStatus(row, next) {
    setBusy(row.id)
    setErr('')
    try {
      await setCaseStatus(row, next, { by: 'إدارة المعمل', reportNumber: reportDraft[row.id] ?? row.reportNumber })
    } catch (e) {
      setErr(
        e?.code === 'RULE_DENIED'
          ? 'التعديل مرفوض بقواعد الصلاحيات.'
          : e?.code === 'CONFLICT'
            ? 'تغيّرت الحالة في نفس اللحظة — أعد المحاولة.'
            : 'تعذر تحديث حالة الحالة الآن.',
      )
    } finally {
      setBusy('')
    }
  }

  async function attachReport(row) {
    const value = String(reportDraft[row.id] ?? row.reportNumber ?? '').trim()
    setBusy(row.id)
    setErr('')
    try {
      await setCaseStatus(row, row.status, { by: 'إدارة المعمل', reportNumber: value })
    } catch {
      setErr('تعذر حفظ رقم النتيجة الآن.')
    } finally {
      setBusy('')
    }
  }

  const loading = (tab === 'referrals' && l1) || (tab === 'orders' && l2) || (tab === 'clinic' && l3)

  return (
    <div className="space-y-3">
      <div className="card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="page-title font-display text-[16px] font-semibold text-primary">إدارة الحالات</h2>
            <p className="mt-0.5 text-[12px] text-primary/70">
              كل الحالات في مكان واحد: من الأطباء والعيادات، الزيارات المنزلية، وحجوزات المعمل — مع بحث موحد.
            </p>
          </div>
        </div>

        <div className="relative mt-2.5">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <Input
            className="pr-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم المريض أو الهاتف أو رقم الطلب أو اسم الطبيب / العيادة"
          />
        </div>

        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((t) => {
            const count = t.key === 'referrals' ? refList.length : t.key === 'orders' ? orderList.length : clinicList.length
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold transition ${
                  tab === t.key ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60 hover:bg-primary/12'
                }`}
              >
                <t.icon size={14} /> {t.label}
                <span className={`num rounded-full px-1.5 text-[11px] ${tab === t.key ? 'bg-white/20' : 'bg-primary/10 text-primary/60'}`}>{count}</span>
              </button>
            )
          })}
        </div>

        {err ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}
      </div>

      {loading ? <Spinner label="جارٍ تحميل الحالات…" /> : null}

      {tab === 'referrals' ? (
        <>
          {!l1 && !refList.length ? (
            <Empty icon={<Stethoscope size={22} />} title="لا توجد حالات مطابقة" text="ستظهر هنا كل الحالات المسجلة من الأطباء والعيادات لحظة وصولها." />
          ) : null}
          <div className="space-y-2.5">
            {refList.map((row) => {
              const isOpen = open === row.id
              return (
                <div key={row.id} className="card overflow-hidden p-0">
                  <button onClick={() => setOpen(isOpen ? null : row.id)} className="flex w-full items-center gap-2 px-3.5 py-3 text-right">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="num text-[13px] font-bold text-primary">{row.caseNumber}</span>
                        <CasePill status={row.status} />
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-primary/65">{row.patientName}</span>
                      <span className="block truncate text-[12px] text-primary/62">
                        {row.providerName} · {row.createdAt ? arDate(String(row.createdAt).slice(0, 10)) : ''}
                      </span>
                    </span>
                    <span className="shrink-0 text-left">
                      <span className="num block text-[13px] font-bold text-secondary">{money(row.netTotal)}</span>
                      <span className="num block text-[11px] text-primary/62">خصم {row.discountPercent}%</span>
                    </span>
                    <ChevronDown size={16} className={`shrink-0 text-primary/30 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isOpen ? (
                    <div className="border-t border-primary/8 bg-[#F5F8F7]/60 px-3.5 py-3">
                      <div className="grid gap-1.5 text-[12px] text-primary/70 sm:grid-cols-2">
                        <p><span className="font-semibold text-primary/66">المريض: </span>{row.patientName}</p>
                        <p><span className="font-semibold text-primary/66">العمر: </span>{row.age ?? '—'}</p>
                        <p><span className="font-semibold text-primary/66">الهاتف: </span><span className="num">{row.phone}</span></p>
                        <p><span className="font-semibold text-primary/66">واتساب: </span><span className="num">{row.whatsapp}</span></p>
                        <p className="sm:col-span-2"><span className="font-semibold text-primary/66">العنوان: </span>{row.address || '—'}</p>
                        <p className="sm:col-span-2"><span className="font-semibold text-primary/66">الطبيب / العيادة: </span>{row.providerName} ({row.providerKind === 'clinic' ? 'عيادة' : 'طبيب'})</p>
                        {row.notes ? <p className="sm:col-span-2"><span className="font-semibold text-primary/66">ملاحظات: </span>{row.notes}</p> : null}
                      </div>

                      <div className="mt-2 rounded-xl border border-primary/10 bg-white p-2.5">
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
                          <span className="text-primary/60">قيمة {money(row.originalTotal)} · خصم {money(row.discountValue)}</span>
                          <span className="num font-bold text-secondary">{money(row.netTotal)}</span>
                        </div>
                      </div>

                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-[12px] font-semibold text-primary/60">تحديث الحالة</span>
                          <Select
                            className="!py-2 !text-[13px]"
                            value={row.status}
                            onChange={(e) => changeStatus(row, e.target.value)}
                            disabled={busy === row.id}
                          >
                            {CASE_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                          </Select>
                        </label>
                        <label className="block">
                          <span className="mb-1 flex items-center gap-1 text-[12px] font-semibold text-primary/60"><Hash size={11} /> رقم النتيجة (يظهر للطبيب)</span>
                          <div className="flex gap-1.5">
                            <Input
                              className="!py-2 !text-[13px]"
                              value={reportDraft[row.id] ?? row.reportNumber ?? ''}
                              onChange={(e) => setReportDraft((s) => ({ ...s, [row.id]: e.target.value }))}
                              placeholder="مثال: R-1024"
                            />
                            <Btn size="sm" variant="soft" onClick={() => attachReport(row)} disabled={busy === row.id}>
                              {busy === row.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                            </Btn>
                          </div>
                        </label>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {CASE_STATUSES.map((s) => (
                          <span key={s.key} className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${s.key === row.status ? s.tone : 'border-primary/10 bg-white text-primary/35'}`}>
                            {s.label}
                          </span>
                        ))}
                      </div>

                      {Array.isArray(row.updates) && row.updates.length ? (
                        <details className="mt-2 rounded-xl border border-primary/10 bg-white px-2.5 py-2">
                          <summary className="cursor-pointer text-[12px] font-bold text-primary/60">سجل الحالة ({row.updates.length})</summary>
                          <ul className="mt-1.5 space-y-1">
                            {row.updates.slice().reverse().map((u, i) => (
                              <li key={i} className="flex items-center justify-between text-[12px] text-primary/60">
                                <span>{u.label || caseStatusOf(u.status).label}{u.by ? ` · ${u.by}` : ''}</span>
                                <span className="num text-[11px] text-primary/56">{u.at ? new Date(u.at).toLocaleString('ar-EG') : ''}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </>
      ) : null}

      {tab === 'orders' ? (
        <>
          {!l2 && !orderList.length ? (
            <Empty icon={<House size={22} />} title="لا توجد زيارات مطابقة" text="جرّب بحثًا آخر أو راجع تبويب الطلبات في لوحة التحكم." />
          ) : null}
          <div className="space-y-2">
            {orderList.map((o) => (
              <div key={o.id} className="card flex items-center gap-2 px-3.5 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="num text-[12px] font-bold text-primary">{o.orderNumber}</span>
                    <StatusPill status={o.status} />
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-primary/65">{o.patientName}</span>
                  <span className="block truncate text-[12px] text-primary/62">
                    {o.date ? arDate(o.date) : ''}{o.period ? ` · ${periodOf(o.period).label}` : ''} · <span className="num">{o.phone}</span>
                  </span>
                </span>
                <span className="num shrink-0 text-[13px] font-bold text-secondary">{money(o.total || 0)}</span>
              </div>
            ))}
          </div>
          <p className="rounded-xl bg-primary/5 px-3 py-2 text-[12px] leading-relaxed text-primary/70">
            لتغيير حالة زيارة منزلية أو تعديل موعدها استخدم تبويب «الطلبات» — كل الوظائف هناك كما هي.
          </p>
        </>
      ) : null}

      {tab === 'clinic' ? (
        <>
          {!l3 && !clinicList.length ? (
            <Empty icon={<Building2 size={22} />} title="لا توجد حجوزات مطابقة" text="جرّب بحثًا آخر أو راجع تبويب حجز المعمل." />
          ) : null}
          <div className="space-y-2">
            {clinicList.map((b) => (
              <div key={b.id} className="card flex items-center gap-2 px-3.5 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="num text-[12px] font-bold text-primary">{b.bookingNumber}</span>
                    <StatusPill status={b.status} />
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-primary/65">{b.patientName}</span>
                  <span className="block truncate text-[12px] text-primary/62">
                    {b.date ? arDate(b.date) : ''}{b.time ? ` · ${b.time}` : ''} · <span className="num">{b.phone}</span>
                  </span>
                </span>
              </div>
            ))}
          </div>
          <p className="rounded-xl bg-primary/5 px-3 py-2 text-[12px] leading-relaxed text-primary/70">
            لتأكيد الحجز أو تعديل موعده استخدم تبويب «حجز المعمل».
          </p>
        </>
      ) : null}

      {!loading && !refList.length && !orderList.length && !clinicList.length && q ? (
        <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[12px] font-medium text-amber-800">
          <FileText size={14} /> لا نتائج مطابقة لكلمة «{query}» في كل الحالات.
        </p>
      ) : null}
    </div>
  )
}
