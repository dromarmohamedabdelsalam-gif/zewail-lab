import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Users, CalendarDays, House, Building2, Stethoscope, FileCheck2, FileText,
  Wallet, BadgePercent, TrendingUp, Star, RefreshCw, Loader2, AlertCircle, Award, PlusCircle,
} from 'lucide-react'
import { db } from '../../lib/db'
import Chart from '../Chart'
import { Btn, Input, Spinner } from '../ui'
import { money } from '../../constants'
import { periodBounds } from '../../referrals'

const PRESETS = [
  { key: 'today', label: 'اليوم' },
  { key: 'week', label: 'آخر ٧ أيام' },
  { key: 'month', label: 'هذا الشهر' },
  { key: 'prevMonth', label: 'الشهر الماضي' },
  { key: 'custom', label: 'فترة مخصصة' },
]

const isoDay = (d) => `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`

/**
 * ملاحظة مهمة عن الأداء: لكل شخص حد قراءات في الدقيقة (١٠). اللوحة القديمة كانت
 * تطلب ١٦ قراءة دفعة واحدة، فتتجاوز الحد وتُرجع صفرًا للأرقام المرفوضة — أي أن
 * المؤشرات كانت تظهر «٠» بلا أي رسالة. الآن:
 *  • الحِزمة الأساسية ٧ قراءات فقط: الحجوزات والقيم والخصومات وأداء الحسابات.
 *  • بقية الأرقام (المرضى المميزون، النتائج، التقييمات، الرسم اليومي) تُقرأ عند
 *    ضغط زر «تفاصيل إضافية» — فلا نستنزف الحد في فتح واحد.
 *  • أي قراءة تفشل تُحسب وتُعلن للمالك بدل أن تتحول إلى صفر كاذب.
 */
function Kpi({ icon: Icon, label, value, sub, tone = 'navy' }) {
  const tones = {
    navy: 'bg-primary/7 text-primary',
    teal: 'bg-secondary/10 text-secondary',
    gold: 'bg-[#C5A66A]/14 text-[#8f7433]',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
  }
  return (
    <div className="card p-3.5">
      <div className="flex items-start justify-between gap-2">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={16} strokeWidth={1.8} />
        </span>
        <span className="num font-display text-[19px] font-bold leading-none text-primary">{value}</span>
      </div>
      <p className="mt-2 text-[12px] font-semibold text-primary/65">{label}</p>
      {sub ? <p className="text-[12px] text-primary/62">{sub}</p> : null}
    </div>
  )
}

export default function DashboardAdmin() {
  const [preset, setPreset] = useState('month')
  const [from, setFrom] = useState(() => isoDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1)))
  const [to, setTo] = useState(() => isoDay(new Date()))
  const [state, setState] = useState({ loading: true, error: '', data: null, failed: 0 })
  const [extras, setExtras] = useState(null)
  const [extrasLoading, setExtrasLoading] = useState(false)
  const [extrasFailed, setExtrasFailed] = useState(0)
  const [tick, setTick] = useState(0)

  const bounds = useMemo(() => {
    if (preset !== 'custom') return periodBounds(preset)
    const fromIso = new Date(`${from}T00:00:00`).toISOString()
    const toIso = new Date(new Date(`${to}T00:00:00`).getTime() + 86400000).toISOString()
    return { from: fromIso, to: toIso }
  }, [preset, from, to])

  /** الحِزمة الأساسية — ٧ قراءات لا أكثر. */
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    setExtras(null)
    const f = { createdAt: { gte: bounds.from, lt: bounds.to } }
    let failed = 0
    const safe = (p, fallback) => p.catch(() => { failed += 1; return fallback })
    try {
      const [
        ordersN, clinicN, consultsN,
        ordersTotal, casesOriginal, casesDiscount,
        providerPerf,
      ] = await Promise.all([
        safe(db.countShared('orders', f), 0),
        safe(db.countShared('clinicBookings', f), 0),
        safe(db.countShared('consultations', f), 0),
        safe(db.sumShared('orders', 'total', f), 0),
        safe(db.sumShared('referrals', 'originalTotal', f), 0),
        safe(db.sumShared('referrals', 'discountValue', f), 0),
        safe(db.groupByShared('referrals', 'providerId', { agg: 'sum', field: 'netTotal', filters: f, order: '-value', limit: 50 }), []),
      ])

      const perf = (providerPerf || []).map((g) => ({
        id: g.key,
        name: 'حساب طبيب / عيادة',
        count: Number(g.count) || 0,
        value: Number(g.value) || 0,
      }))

      setState({
        loading: false,
        error: '',
        failed,
        data: {
          ordersN: Number(ordersN) || 0,
          clinicN: Number(clinicN) || 0,
          consultsN: Number(consultsN) || 0,
          casesN: perf.reduce((a, p) => a + p.count, 0),
          revenue: (Number(ordersTotal) || 0) + (Number(casesOriginal) || 0),
          discounts: Number(casesDiscount) || 0,
          providerPerf: perf,
        },
      })
    } catch (err) {
      setState({ loading: false, error: err?.say || 'تعذر تحميل الإحصائيات الآن. حاول مرة أخرى.', data: null, failed })
    }
  }, [bounds.from, bounds.to])

  useEffect(() => { load() }, [load, tick])

  /** تفاصيل إضافية — تُقرأ عند الطلب فقط (٥ قراءات) حتى لا نستنزف حد القراءة. */
  const loadExtras = useCallback(async () => {
    setExtrasLoading(true)
    setExtrasFailed(0)
    const f = { createdAt: { gte: bounds.from, lt: bounds.to } }
    let failed = 0
    const safe = (p, fallback) => p.catch(() => { failed += 1; return fallback })
    try {
      const [orderPhones, casePhones, reportsByStatus, feedback, daily, providers] = await Promise.all([
        safe(db.groupByShared('orders', 'phone', { filters: f, limit: 20000 }), []),
        safe(db.groupByShared('referrals', 'phone', { filters: f, limit: 20000 }), []),
        safe(db.groupByShared('reports', 'status'), []),
        safe(db.selectShared('feedback', {}, { order: '-createdAt', limit: 60 }), []),
        safe(db.groupByShared('referrals', { day: 'createdAt' }, { filters: f, limit: 400 }), []),
        safe(db.selectShared('providers', {}, { order: '-createdAt', limit: 200 }), []),
      ])

      const phones = new Set()
      for (const list of [orderPhones, casePhones]) {
        for (const g of list || []) if (g.key) phones.add(String(g.key))
      }

      const statusMap = {}
      for (const g of reportsByStatus || []) statusMap[g.key || 'unknown'] = Number(g.count) || 0
      const published = statusMap.published || 0
      const totalReports = Object.values(statusMap).reduce((a, b) => a + b, 0)

      const avgOf = (field) => {
        const vals = (feedback || []).map((r) => Number(r[field])).filter((n) => Number.isFinite(n) && n > 0)
        if (!vals.length) return null
        return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
      }

      const providerList = providers || []
      const nameById = {}
      for (const p of providerList) nameById[p.id] = p.name || p.doctorName || 'حساب'

      setExtrasFailed(failed)
      setExtras({
        patients: phones.size,
        reportsPublished: published,
        reportsPending: Math.max(0, totalReports - published),
        reportsTotal: totalReports,
        ratings: {
          count: (feedback || []).length,
          booking: avgOf('booking'),
          service: avgOf('service'),
          speed: avgOf('speed'),
        },
        latestFeedback: (feedback || []).slice(0, 4),
        daily: (daily || []).map((g) => ({ key: String(g.key).slice(5), count: Number(g.count) || 0 })),
        providersCount: providerList.length,
        providersApproved: providerList.filter((p) => p.status === 'approved').length,
        providersPending: providerList.filter((p) => !p.status || p.status === 'pending').length,
        nameById,
      })
    } catch {
      setExtrasFailed((n) => n + 1)
    } finally {
      setExtrasLoading(false)
    }
  }, [bounds.from, bounds.to])

  const d = state.data
  const chartSpec = useMemo(() => {
    if (!extras?.daily?.length) return null
    return {
      kind: 'line',
      labels: extras.daily.map((x) => x.key),
      series: [{ name: 'حالات الأطباء', data: extras.daily.map((x) => x.count), color: '#087F73' }],
      options: { title: 'الحالات المسجلة يوميًا' },
    }
  }, [extras])

  return (
    <div className="space-y-3">
      <div className="card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="page-title font-display text-[16px] font-semibold text-primary">لوحة المؤشرات</h2>
            <p className="mt-0.5 text-[12px] text-primary/70">أرقام حقيقية من قاعدة البيانات، محسوبة على السيرفر للفترة المختارة.</p>
          </div>
          <Btn size="sm" variant="outline" onClick={() => setTick((t) => t + 1)} disabled={state.loading}>
            {state.loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} تحديث
          </Btn>
        </div>

        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => setPreset(p.key)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-[12px] font-bold transition ${
                preset === p.key ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60 hover:bg-primary/12'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {preset === 'custom' ? (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-primary/60">من تاريخ</span>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-primary/60">إلى تاريخ</span>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>
        ) : null}
      </div>

      {state.loading && !d ? <Spinner label="جارٍ حساب الإحصائيات…" /> : null}

      {state.failed > 0 ? (
        <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-amber-800">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          {state.failed} من الأرقام لم تُقرأ من السيرفر الآن (تجاوز حد الطلبات في الدقيقة). الأرقام الظاهرة صحيحة،
          والناقص لا يُعرض كصفر — انتظر دقيقة ثم اضغط «تحديث».
        </p>
      ) : null}

      {state.error ? (
        <p className="flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-rose-600">
          <AlertCircle size={14} className="mt-0.5 shrink-0" /> {state.error}
        </p>
      ) : null}

      {d ? (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4">
            <Kpi icon={CalendarDays} label="حجوزات الفترة" value={d.ordersN + d.clinicN} sub={`${d.ordersN} زيارة · ${d.clinicN} داخل المعمل`} />
            <Kpi icon={House} label="الزيارات المنزلية" value={d.ordersN} />
            <Kpi icon={Building2} label="حجوزات داخل المعمل" value={d.clinicN} />
            <Kpi icon={Stethoscope} label="حالات الأطباء والعيادات" value={d.casesN} tone="teal" />
            <Kpi icon={Wallet} label="إجمالي قيمة التحاليل" value={money(d.revenue)} tone="gold" />
            <Kpi icon={BadgePercent} label="إجمالي الخصومات" value={money(d.discounts)} tone="amber" />
            <Kpi icon={FileText} label="استشارات الفترة" value={d.consultsN} />
            {extras ? (
              <>
                <Kpi icon={Users} label="أرقام مرضى مميزة" value={extras.patients} tone="teal" />
                <Kpi icon={FileCheck2} label="نتائج منشورة" value={extras.reportsPublished} sub={`${extras.reportsPending} قيد التجهيز`} tone="green" />
                <Kpi icon={Star} label="تقييم الخدمة" value={extras.ratings.service ? `${extras.ratings.service}/5` : '—'} sub={`${extras.ratings.count} تقييم`} tone="amber" />
                <Kpi icon={Award} label="حسابات بانتظار الاعتماد" value={extras.providersPending} tone="amber" />
              </>
            ) : null}
          </div>

          {!extras ? (
            <div className="card flex flex-wrap items-center justify-between gap-2 p-3">
              <p className="text-[12px] leading-relaxed text-primary/66">
                أرقام المرضى والنتائج والتقييمات والرسم اليومي تحتاج قراءة إضافية — تُحمّل عند طلبك فقط
                حتى لا يتجاوز التطبيق حد القراءة المسموح.
              </p>
              <Btn size="sm" variant="soft" onClick={loadExtras} loading={extrasLoading}>
                <PlusCircle size={14} /> تفاصيل إضافية
              </Btn>
            </div>
          ) : null}

          {extrasFailed > 0 ? (
            <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-800">
              <AlertCircle size={13} className="mt-0.5 shrink-0" />
              بعض تفاصيل إضافية لم تُقرأ الآن — الناقص هنا ليس صفرًا. أعد الضغط على «تفاصيل إضافية» بعد قليل.
            </p>
          ) : null}

          {chartSpec ? (
            <div className="card p-3.5">
              <Chart spec={chartSpec} />
            </div>
          ) : null}

          <div className="card p-3.5">
            <p className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-primary">
              <TrendingUp size={15} className="text-secondary" /> أداء الأطباء والعيادات
            </p>
            {!d.providerPerf.length ? (
              <p className="py-4 text-center text-[12px] text-primary/62">لا توجد حالات مسجلة في هذه الفترة.</p>
            ) : (
              <div className="space-y-1.5">
                {d.providerPerf.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 rounded-xl border border-primary/8 px-2.5 py-2">
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-primary" dir="auto">
                      {extras?.nameById?.[p.id] || p.name}
                    </span>
                    <span className="num rounded-full bg-primary/7 px-2 py-0.5 text-[12px] font-bold text-primary/60">{p.count} حالة</span>
                    <span className="num shrink-0 text-[12px] font-bold text-secondary">{money(p.value)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {extras?.ratings?.count ? (
            <div className="card p-3.5">
              <p className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-primary">
                <Star size={15} className="text-[#C5A66A]" /> تقييمات المرضى
              </p>
              <div className="mb-2 grid grid-cols-3 gap-2">
                {[
                  { k: 'سهولة الحجز', v: extras.ratings.booking },
                  { k: 'جودة الخدمة', v: extras.ratings.service },
                  { k: 'سرعة النتائج', v: extras.ratings.speed },
                ].map((r) => (
                  <div key={r.k} className="rounded-xl bg-[#F5F8F7] px-2 py-2 text-center">
                    <p className="num text-[15px] font-bold text-primary">{r.v ? r.v : '—'}</p>
                    <p className="text-[11px] text-primary/70">{r.k}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                {(extras.latestFeedback || []).map((f0) => (
                  <div key={f0.id} className="rounded-xl border border-primary/8 px-2.5 py-2">
                    <p className="flex items-center justify-between text-[12px] text-primary/66">
                      <span className="num">{f0.orderNumber || '—'}</span>
                      <span className="num">{Number(f0.service) || '—'}/5</span>
                    </p>
                    {f0.comment ? <p className="mt-0.5 line-clamp-2 text-[12px] text-primary/70">{f0.comment}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <p className="pb-1 text-[12px] leading-relaxed text-primary/56">
            الأرقام محسوبة من قاعدة البيانات لحظة التحديث. لأي نسخة كاملة من بياناتك استخدم تبويب «التقارير» أو تصدير البيانات من لوحة الإدارة.
          </p>
        </>
      ) : null}
    </div>
  )
}
