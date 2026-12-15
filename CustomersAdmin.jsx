import React, { useEffect, useMemo, useState } from 'react'
import { Search, Phone, Users, ChevronDown } from 'lucide-react'
import { db } from '../../lib/db'
import { arDate, money, periodOf } from '../../constants'
import { Spinner, Empty, StatusPill } from '../ui'

export default function CustomersAdmin() {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState('')

  useEffect(() => {
    let alive = true
    db.selectAllShared('orders', {}, { max: 5000 })
      .then((r) => { if (alive) setRows(r) })
      .catch(() => { if (alive) setRows([]) })
    return () => { alive = false }
  }, [])

  const customers = useMemo(() => {
    const map = new Map()
    ;(rows || []).forEach((o) => {
      const key = o.phone || o.orderNumber
      if (!map.has(key)) {
        map.set(key, { phone: o.phone, name: o.patientName, orders: [], total: 0, lastDate: o.date })
      }
      const c = map.get(key)
      c.orders.push(o)
      c.total += Number(o.total || 0)
      if (String(o.date || '') > String(c.lastDate || '')) c.lastDate = o.date
    })
    return [...map.values()].sort((a, b) => String(b.lastDate).localeCompare(String(a.lastDate)))
  }, [rows])

  const filtered = useMemo(() => {
    const text = q.trim().toLowerCase()
    if (!text) return customers
    return customers.filter((c) => [c.name, c.phone].filter(Boolean).some((v) => String(v).toLowerCase().includes(text)))
  }, [customers, q])

  if (rows === null) return <Spinner />

  return (
    <div>
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث بالاسم أو رقم الهاتف"
          className="w-full rounded-xl border border-primary/15 bg-white py-2.5 pr-9 pl-3 text-[13px] outline-none focus:border-primary/60"
        />
      </div>

      <p className="mt-2 text-[12px] text-primary/56">
        بيانات العملاء ظاهرة لفريق المعمل فقط، ولا تُعرض لأي عميل آخر داخل التطبيق.
      </p>

      {!filtered.length ? (
        <div className="mt-3"><Empty icon={<Users size={20} />} title="لا يوجد عملاء بعد" text="ستُجمع بيانات العملاء تلقائيًا من طلبات الزيارات المنزلية." /></div>
      ) : null}

      <div className="mt-3 space-y-2">
        {filtered.map((c) => {
          const isOpen = open === c.phone
          return (
            <div key={c.phone || c.name} className="card overflow-hidden p-0">
              <button onClick={() => setOpen(isOpen ? '' : c.phone)} className="flex w-full items-center gap-3 px-3.5 py-3 text-right">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/8 text-[12px] font-bold text-primary">
                  {(c.name || '؟').trim().charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-primary">{c.name || 'بدون اسم'}</span>
                  <span className="num block text-[12px] text-primary/62">{c.phone} · {c.orders.length} طلب · آخر زيارة {arDate(c.lastDate)}</span>
                </span>
                <span className="num shrink-0 text-[12px] font-bold text-primary/70">
                    {Number(c.total) > 0 ? money(c.total) : '—'}
                  </span>
                <ChevronDown size={15} className={`shrink-0 text-primary/30 transition ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen ? (
                <div className="border-t border-primary/8 bg-primary/2 px-3.5 py-2.5">
                  <a href={`tel:${c.phone}`} className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-secondary">
                    <Phone size={12} /> اتصال بالعميل
                  </a>
                  <div className="space-y-1.5">
                    {c.orders.map((o) => (
                      <div key={o.id} className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-white px-2.5 py-2">
                        <span className="num text-[12px] font-bold text-primary">{o.orderNumber}</span>
                        <span className="num text-[12px] text-primary/62">{arDate(o.date)} · {periodOf(o.period).label}</span>
                        <StatusPill status={o.status} />
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
