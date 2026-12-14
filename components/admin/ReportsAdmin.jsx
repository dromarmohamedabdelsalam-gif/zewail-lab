import React, { useEffect, useState } from 'react'
import { BarChart3, ClipboardList, Stethoscope, FlaskConical, ImageIcon, RefreshCw, FileText } from 'lucide-react'
import { db } from '../../lib/db'
import { useLiveShared } from '../../lib/useLive'
import { STATUSES, CONSULT_STATUSES } from '../../constants'
import { Btn, Spinner } from '../ui'

function Stat({ label, value, tone = 'primary' }) {
  return (
    <div className="card p-3.5">
      <p className="text-[12px] font-semibold text-primary/62">{label}</p>
      <p className={`num mt-1 font-display text-[22px] font-bold ${tone === 'secondary' ? 'text-secondary' : 'text-primary'}`}>{value}</p>
    </div>
  )
}

export default function ReportsAdmin() {
  const { data: tests } = useLiveShared('tests')
  const { data: offers } = useLiveShared('offers')
  const [stats, setStats] = useState(null)
  const [busy, setBusy] = useState(true)

  async function load() {
    setBusy(true)
    try {
      const values = await Promise.all([
        db.countShared('orders'),
        db.countShared('consultations'),
        db.countShared('reports'),
        db.countShared('reports', { status: 'ready' }),
        ...STATUSES.map((s) => db.countShared('orders', { status: s.key })),
        ...CONSULT_STATUSES.map((s) => db.countShared('consultations', { status: s.key })),
      ])
      const total = values[0]
      const totalConsults = values[1]
      const totalReports = values[2]
      const publishedReports = values[3]
      const rest = values.slice(4)
      const byStatus = {}
      STATUSES.forEach((s, i) => { byStatus[s.key] = rest[i] })
      const byConsult = {}
      CONSULT_STATUSES.forEach((s, i) => { byConsult[s.key] = rest[STATUSES.length + i] })
      setStats({
        total: total || 0,
        totalConsults: totalConsults || 0,
        totalReports: totalReports || 0,
        publishedReports: publishedReports || 0,
        byStatus,
        byConsult,
      })
    } catch {
      setStats({ total: 0, totalConsults: 0, byStatus: {}, byConsult: {}, error: true })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { load() }, [])

  if (busy && !stats) return <Spinner label="جارٍ تجهيز الإحصائيات…" />

  const openOrders = (stats?.byStatus?.closed ? stats.total - stats.byStatus.closed : stats?.total) || 0

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] leading-relaxed text-primary/66">أرقام مباشرة من قاعدة بيانات التطبيق.</p>
        <Btn size="sm" variant="soft" onClick={load} loading={busy}><RefreshCw size={14} /> تحديث</Btn>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Stat label="إجمالي طلبات الزيارات" value={stats?.total ?? 0} />
        <Stat label="طلبات مفتوحة" value={openOrders} />
        <Stat label="طلبات استشارة" value={stats?.totalConsults ?? 0} tone="secondary" />
        <Stat label="نتائج منشورة" value={stats?.publishedReports ?? 0} tone="secondary" />
        <Stat label="كل نتائج المرضى" value={stats?.totalReports ?? 0} />
        <Stat label="عروض منشورة" value={(offers || []).filter((o) => o.active !== false).length} tone="secondary" />
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="card p-4">
          <p className="flex items-center gap-2 text-[13px] font-bold text-primary">
            <ClipboardList size={15} className="text-secondary" /> الزيارات حسب الحالة
          </p>
          <div className="mt-2.5 space-y-1.5">
            {STATUSES.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-2 rounded-lg bg-primary/4 px-2.5 py-1.5">
                <span className="flex items-center gap-1.5 text-[12px] text-primary/70">
                  <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} /> {s.label}
                </span>
                <span className="num text-[13px] font-bold text-primary">{stats?.byStatus?.[s.key] ?? 0}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-4">
          <p className="flex items-center gap-2 text-[13px] font-bold text-primary">
            <Stethoscope size={15} className="text-secondary" /> الاستشارات حسب الحالة
          </p>
          <div className="mt-2.5 space-y-1.5">
            {CONSULT_STATUSES.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-2 rounded-lg bg-primary/4 px-2.5 py-1.5">
                <span className="flex items-center gap-1.5 text-[12px] text-primary/70">
                  <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} /> {s.label}
                </span>
                <span className="num text-[13px] font-bold text-primary">{stats?.byConsult?.[s.key] ?? 0}</span>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2 rounded-lg bg-primary/4 px-2.5 py-2">
              <FlaskConical size={15} className="text-primary/66" />
              <div>
                <p className="text-[12px] text-primary/62">تحاليل في القائمة</p>
                <p className="num text-[13px] font-bold text-primary">{(tests || []).length}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-primary/4 px-2.5 py-2">
              <ImageIcon size={15} className="text-primary/66" />
              <div>
                <p className="text-[12px] text-primary/62">كل العروض</p>
                <p className="num text-[13px] font-bold text-primary">{(offers || []).length}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {stats?.error ? (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-800">
          تعذر قراءة بعض الأرقام الآن. اضغط «تحديث» للمحاولة مرة أخرى.
        </p>
      ) : null}

      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-primary/35">
        <BarChart3 size={12} /> السجلات الكاملة والتصدير متاحة من صفحة بيانات التطبيق في مساحة العمل.
      </p>
    </div>
  )
}
