import React, { useEffect, useMemo, useState } from 'react'
import {
  Search, Users, ChevronDown, FlaskConical, Phone, FileText, Download, Eye, CalendarDays, RefreshCw,
} from 'lucide-react'
import { db } from '../../lib/db'
import { arDate, periodOf, statusOf } from '../../constants'
import { download } from '../../lib/download'
import { Spinner, Empty, StatusPill, Btn, Sheet } from '../ui'

const digits = (v) => String(v || '').replace(/\D/g, '')

/**
 * ملف المريض: يُجمع من طلبات الزيارات المنزلية ومن نتائج المعمل، ويُربط بالهاتف
 * ورقم الطلب حتى لا تختلط بيانات المرضى. يظهر لفريق المعمل فقط.
 */
export default function PatientsAdmin() {
  const [rows, setRows] = useState(null)
  const [reports, setReports] = useState([])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState('')
  const [viewer, setViewer] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      db.selectAllShared('orders', {}, { max: 5000 }).catch(() => []),
      db.selectAllShared('reports', {}, { max: 5000 }).catch(() => []),
    ]).then(([orders, reps]) => {
      if (!alive) return
      setRows(orders || [])
      setReports(reps || [])
    })
    return () => { alive = false }
  }, [])

  const patients = useMemo(() => {
    const map = new Map()
    const touch = (key, seed) => {
      if (!map.has(key)) map.set(key, { key, ...seed, visits: [], results: [] })
      return map.get(key)
    }
    ;(rows || []).forEach((o) => {
      const list = Array.isArray(o.patients) && o.patients.length
        ? o.patients
        : [{ name: o.patientName, age: o.age, gender: o.gender }]
      list.forEach((p) => {
        if (!p?.name) return
        const key = `${p.name}-${o.phone || ''}`
        const entry = touch(key, { name: p.name, phone: o.phone })
        entry.visits.push({ order: o, patient: p })
      })
    })
    ;(reports || []).forEach((r) => {
      if (!r.patientName) return
      const key = `${r.patientName}-${r.phone || ''}`
      const entry = touch(key, { name: r.patientName, phone: r.phone })
      entry.results.push(r)
    })
    return [...map.values()].map((p) => ({
      ...p,
      visits: p.visits.sort((a, b) => String(b.order.date || '').localeCompare(String(a.order.date || ''))),
      results: p.results.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))),
    })).sort((a, b) => {
      const la = a.visits[0]?.order?.date || a.results[0]?.createdAt || ''
      const lb = b.visits[0]?.order?.date || b.results[0]?.createdAt || ''
      return String(lb).localeCompare(String(la))
    })
  }, [rows, reports])

  const filtered = useMemo(() => {
    const text = q.trim().toLowerCase()
    if (!text) return patients
    return patients.filter((p) => {
      const hay = [p.name, p.phone, ...p.visits.map((v) => v.order.orderNumber), ...p.results.map((r) => r.reportNumber || r.orderNumber)]
      return hay.filter(Boolean).some((v) => String(v).toLowerCase().includes(text))
    })
  }, [patients, q])

  if (rows === null) return <Spinner />

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث باسم المريض أو رقم الهاتف أو رقم الطلب أو رقم النتيجة"
            className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[13px] outline-none focus:border-primary/60"
          />
        </div>
        <Btn size="sm" variant="outline" onClick={() => window.location.reload()}><RefreshCw size={14} /> تحديث</Btn>
      </div>

      <p className="mt-2 text-[12px] leading-relaxed text-primary/56">
        ملفات المرضى تُبنى من الطلبات والنتائج المرتبطة بالهاتف ورقم الطلب، وتظهر لفريق المعمل فقط.
      </p>

      {!filtered.length ? (
        <div className="mt-3">
          <Empty icon={<Users size={20} />} title="لا يوجد مرضى بعد" text="ستُجمع ملفات المرضى تلقائيًا من الطلبات والنتائج." />
        </div>
      ) : null}

      <div className="mt-3 space-y-2">
        {filtered.map((p) => {
          const isOpen = open === p.key
          const last = p.visits[0]
          return (
            <div key={p.key} className="card overflow-hidden p-0">
              <button onClick={() => setOpen(isOpen ? '' : p.key)} className="flex w-full items-center gap-3 px-3.5 py-3 text-right">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/8 text-[12px] font-bold text-primary">
                  {p.name.trim().charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-primary">{p.name}</span>
                  <span className="num block text-[12px] text-primary/62">
                    {p.phone || '—'} · {p.visits.length} زيارة · {p.results.length} نتيجة
                  </span>
                </span>
                <ChevronDown size={15} className={`shrink-0 text-primary/30 transition ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen ? (
                <div className="border-t border-primary/8 bg-primary/2 px-3.5 py-2.5">
                  <div className="mb-2 flex flex-wrap items-center gap-3">
                    {p.phone ? (
                      <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1.5 text-[12px] font-bold text-secondary">
                        <Phone size={12} /> اتصال
                      </a>
                    ) : null}
                    <span className="num text-[12px] text-primary/56">
                      {last ? `آخر زيارة ${arDate(last.order.date)}` : 'لا زيارات مسجلة'}
                    </span>
                  </div>

                  {p.visits.length ? (
                    <p className="mb-1 flex items-center gap-1.5 text-[12px] font-bold text-primary/62">
                      <CalendarDays size={12} /> الزيارات المنزلية
                    </p>
                  ) : null}
                  <div className="space-y-1.5">
                    {p.visits.map(({ order, patient }, i) => {
                      const tests = (order.tests || []).filter((t) => !t.patientName || t.patientName === patient.name)
                      return (
                        <div key={`${order.id}-${i}`} className="rounded-xl bg-white p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="num text-[12px] font-bold text-primary">{order.orderNumber}</span>
                            <span className="num text-[12px] text-primary/62">{arDate(order.date)} · {periodOf(order.period).label}</span>
                            <StatusPill status={order.status} />
                          </div>
                          <p className="mt-1 text-[12px] text-primary/62">
                            {statusOf(order.status).label}
                            {patient.age ? <span className="num"> · {patient.age} سنة</span> : null}
                            {patient.gender ? ` · ${patient.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}
                          </p>
                          {tests.length ? (
                            <p className="mt-1 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/60">
                              <FlaskConical size={12} className="mt-0.5 shrink-0 text-secondary" />
                              {tests.map((t) => t.name).join(' · ')}
                            </p>
                          ) : null}
                          {order.customTests ? <p className="mt-1 text-[12px] text-primary/62">مكتوبة: {order.customTests}</p> : null}
                        </div>
                      )
                    })}
                  </div>

                  {p.results.length ? (
                    <p className="mb-1 mt-2.5 flex items-center gap-1.5 text-[12px] font-bold text-primary/62">
                      <FileText size={12} /> النتائج
                    </p>
                  ) : null}
                  <div className="space-y-1.5">
                    {p.results.map((r) => (
                      <div key={r.id} className="rounded-xl bg-white p-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="num text-[12px] font-bold text-primary">{r.reportNumber}</span>
                          <span
                            className={`rounded-lg px-1.5 py-0.5 text-[11px] font-bold ${
                              r.status === 'ready' ? 'bg-secondary/12 text-secondary' : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {r.status === 'ready' ? 'منشورة' : 'قيد التجهيز'}
                          </span>
                        </div>
                        <p className="num mt-0.5 text-[12px] text-primary/62">
                          {r.testDate ? arDate(r.testDate) : arDate(r.createdAt)}
                          {r.orderNumber ? ` · طلب ${r.orderNumber}` : ''}
                        </p>
                        {r.tests ? <p className="mt-0.5 line-clamp-2 text-[12px] text-primary/66">{r.tests}</p> : null}
                        {r.pdfUrl ? (
                          <div className="mt-1 flex gap-2">
                            <button onClick={() => setViewer(r)} className="inline-flex items-center gap-1 text-[12px] font-bold text-secondary">
                              <Eye size={12} /> عرض
                            </button>
                            <button
                              onClick={() => download.saveFile(r.pdfUrl, `نتيجة-${r.reportNumber}.pdf`)}
                              className="inline-flex items-center gap-1 text-[12px] font-bold text-primary/60"
                            >
                              <Download size={12} /> تحميل
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      <Sheet open={Boolean(viewer)} onClose={() => setViewer(null)} title="تقرير النتيجة" size="lg">
        {viewer ? (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-bold text-primary">{viewer.patientName} · <span className="num">{viewer.reportNumber}</span></p>
              <Btn size="sm" variant="secondary" onClick={() => download.saveFile(viewer.pdfUrl, `نتيجة-${viewer.reportNumber}.pdf`)}>
                <Download size={13} /> تحميل
              </Btn>
            </div>
            <iframe title="التقرير" src={viewer.pdfUrl} className="h-[62vh] w-full rounded-xl border border-primary/12 bg-white" />
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
