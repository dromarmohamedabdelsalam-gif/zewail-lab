import React from 'react'
import { Link } from 'react-router-dom'
import { Package, Check, CalendarPlus, Sparkles, ArrowLeft } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { money, whatsappLink, priceOf, isPublishedPackage } from '../constants'
import { Btn, Spinner, Empty } from '../components/ui'
import { discountPercent } from '../api'

export default function PackagesPage() {
  const { data: packages, loading } = useLiveShared('packages')
  const list = (packages || []).filter(isPublishedPackage)

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise">
        <h1 className="page-title font-display text-[22px] font-bold text-primary md:text-[28px]">الباقات والعروض</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-primary/70">
          باقات تحاليل مجمعة بأسعار مخفضة، تشمل الزيارة المنزلية وسحب العينات. تُعدّل الأسعار والباقات من لوحة تحكم الإدارة.
        </p>
      </div>

      {loading ? <Spinner /> : null}

      {!loading && !list.length ? (
        <div className="mt-4">
          <Empty
            icon={<Package size={22} />}
            title="لا توجد باقات منشورة حاليًا"
            text="يمكنك اختيار التحاليل مباشرة من صفحة التحاليل وحجز زيارتك المنزلية."
            action={<Link to="/tests"><Btn size="sm">تصفح التحاليل</Btn></Link>}
          />
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => {
          const off = discountPercent(p)
          return (
            <article key={p.id} className="card flex flex-col overflow-hidden p-0">
              <div className="relative hero-navy px-4 py-4 text-white">
                <div className="lab-grid absolute inset-0 opacity-30" />
                {p.tag ? (
                  <span className="relative inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[12px] font-bold">
                    <Sparkles size={10} /> {p.tag}
                  </span>
                ) : null}
                <h2 className="relative mt-1 font-display text-[15.5px] font-bold leading-snug">{p.name}</h2>
                <div className="relative mt-2 flex items-end gap-2">
                  <span className="num text-[21px] font-bold">{money(priceOf(p))}</span>
                  {Number(p.oldPrice) > 0 ? <span className="num pb-1 text-[12px] text-white/55 line-through">{money(p.oldPrice)}</span> : null}
                  {off ? <span className="num mb-1 rounded-md bg-[#C5A66A] px-1.5 py-0.5 text-[12px] font-bold text-primary">-{off}%</span> : null}
                </div>
              </div>
              <div className="flex-1 px-4 py-3">
                {p.details ? <p className="mb-2.5 text-[13px] leading-relaxed text-primary/60">{p.details}</p> : null}
                <ul className="space-y-1.5">
                  {(p.items || []).map((t) => (
                    <li key={t} className="flex items-start gap-2 text-[13px] text-primary/75">
                      <Check size={13} className="mt-0.5 shrink-0 text-secondary" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center gap-2 border-t border-primary/8 px-4 py-3">
                <Link to={`/book?pkg=${p.id}`} className="flex-1">
                  <Btn size="sm" className="w-full"><CalendarPlus size={15} /> احجز الباقة</Btn>
                </Link>
                <a
                  href={whatsappLink(`مرحبًا، أستفسر عن باقة: ${p.name}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-primary/15 px-3 py-2 text-[12px] font-semibold text-primary/60"
                >
                  استفسار
                </a>
              </div>
            </article>
          )
        })}
      </div>

      <div className="card mt-4 mb-4 flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <p className="text-[13px] leading-relaxed text-primary/60">
          تحتاج باقة مخصصة أو عرضًا خاصًا للزيارات المنزلية؟ تواصل معنا وسنجهز لك العرض المناسب.
        </p>
        <Link to="/contact">
          <Btn variant="outline" size="sm">تواصل معنا <ArrowLeft size={14} /></Btn>
        </Link>
      </div>
    </div>
  )
}
