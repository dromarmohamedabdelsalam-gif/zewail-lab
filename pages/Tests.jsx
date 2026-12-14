import React, { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Search, FlaskConical, Clock, Info, ChevronDown, CalendarPlus, AlertCircle } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { CATEGORIES, categoryLabel, money, priceOf } from '../constants'
import { Btn, Spinner, Empty } from '../components/ui'

export default function TestsPage() {
  const location = useLocation()
  const initialCat = new URLSearchParams(location.search).get('cat') || 'all'
  const [cat, setCat] = useState(initialCat)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(null)

  // قسم مُختار من رابط (?cat=…) يتغير دون إعادة تحميل الصفحة
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('cat')
    if (q) setCat(q)
  }, [location.search])
  const { data: tests, loading } = useLiveShared('tests')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (tests || [])
      .filter((t) => t.active !== false)
      .filter((t) => (cat === 'all' ? true : t.category === cat))
      .filter((t) => (q ? t.name.toLowerCase().includes(q) : true))
  }, [tests, cat, query])

  const grouped = useMemo(() => {
    const map = new Map()
    filtered.forEach((t) => {
      const k = t.category || 'other'
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(t)
    })
    return [...map.entries()].map(([k, list]) => [k, list.sort((a, b) => a.name.localeCompare(b.name, 'ar'))])
  }, [filtered])

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title font-display text-[22px] font-bold text-primary md:text-[28px]">التحاليل</h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-primary/70">
            تصفح التحاليل بالأقسام، واعرف مدة ظهور النتيجة وتعليمات التحضير قبل الزيارة.
          </p>
        </div>
        <Link to="/book">
          <Btn size="sm"><CalendarPlus size={15} /> احجز زيارة منزلية</Btn>
        </Link>
      </div>

      <div className="sticky top-0 z-20 -mx-4 mt-4 bg-[rgb(var(--color-bg))]/95 px-4 py-2 backdrop-blur md:mx-0 md:px-0">
        <div className="relative">
          <Search size={17} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم التحليل… مثال: CBC أو فيتامين د"
            className="w-full rounded-xl border border-primary/15 bg-white py-3 pr-10 pl-3 text-[14px] outline-none transition placeholder:text-primary/30 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
          />
        </div>
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>كل الأقسام</Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c.key} active={cat === c.key} onClick={() => setCat(c.key)}>{c.label}</Chip>
          ))}
        </div>
      </div>

      {loading ? <Spinner /> : null}

      {!loading && !filtered.length ? (
        <div className="mt-4">
          <Empty
            icon={<FlaskConical size={22} />}
            title="لا يوجد تحليل مطابق"
            text="جرّب كلمة بحث أخرى، أو احجز زيارة وأرفق صورة طلب الطبيب وسنتولى الباقي."
            action={<Link to="/book"><Btn size="sm">احجز بدون تحديد التحليل</Btn></Link>}
          />
        </div>
      ) : null}

      <div className="mt-3 space-y-5 pb-4">
        {grouped.map(([catKey, list]) => (
          <section key={catKey}>
            <h2 className="mb-2 flex items-center gap-2 font-display text-[15px] font-bold text-primary">
              <FlaskConical size={16} className="text-secondary" />
              {categoryLabel(catKey)}
              <span className="num rounded-full bg-primary/8 px-2 py-0.5 text-[12px] font-bold text-primary/66">{list.length}</span>
            </h2>
            <div className="card divide-y divide-primary/8 overflow-hidden p-0">
              {list.map((t) => {
                const isOpen = open === t.id
                return (
                  <div key={t.id}>
                    <button
                      onClick={() => setOpen(isOpen ? null : t.id)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-right transition hover:bg-primary/3"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-primary">{t.name}</span>
                        <span className="mt-0.5 flex items-center gap-2 text-[12px] text-primary/62">
                          {t.days ? <span className="flex items-center gap-1"><Clock size={11} /> النتيجة {t.days}</span> : null}
                          {t.prep ? <span className="flex items-center gap-1"><Info size={11} /> {t.prep}</span> : null}
                        </span>
                      </span>
                      <span className={`shrink-0 text-[12px] font-bold ${priceOf(t) ? 'num text-primary' : 'text-primary/35'}`}>
                        {priceOf(t) ? money(priceOf(t)) : 'بعد المراجعة'}
                      </span>
                      <ChevronDown size={16} className={`shrink-0 text-primary/30 transition ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen ? (
                      <div className="border-t border-primary/8 bg-primary/2 px-4 py-3">
                        <div className="grid gap-2 text-[13px] text-primary/65 sm:grid-cols-2">
                          <p><span className="font-semibold text-primary/66">القسم: </span>{categoryLabel(t.category)}</p>
                          <p><span className="font-semibold text-primary/66">مدة النتيجة: </span>{t.days || 'حسب نوع التحليل'}</p>
                          <p className="sm:col-span-2">
                            <span className="font-semibold text-primary/66">تعليمات التحضير: </span>
                            {t.prep || 'لا توجد تعليمات خاصة، يمكنك سحب العينة في أي وقت.'}
                          </p>
                        </div>
                        <Link to={`/book?test=${t.id}`} className="mt-2.5 inline-block">
                          <Btn size="sm" variant="soft"><CalendarPlus size={14} /> احجز هذا التحليل في زيارة منزلية</Btn>
                        </Link>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="card mb-4 flex items-start gap-3 p-4">
        <AlertCircle size={18} className="mt-0.5 shrink-0 text-secondary" />
        <p className="text-[12px] leading-relaxed text-primary/60">
          الأسعار تُعتمد من إدارة المعمل، ويُعتمد السعر النهائي بعد مراجعة الطلب.
          بعض التحاليل تتطلب صيامًا أو عينة صباحية — ستجد التعليمات أعلى كل تحليل.
        </p>
      </div>
    </div>
  )
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
        active ? 'bg-primary text-white' : 'bg-primary/8 text-primary/60 hover:bg-primary/12'
      }`}
    >
      {children}
    </button>
  )
}
