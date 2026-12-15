import React, { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ImageIcon, ArrowLeft } from 'lucide-react'
import { Sheet, Btn } from './ui'

/** صورة العرض مع بديل أنيق عند تعذّر التحميل */
function SlideImage({ offer, big = false, className = '' }) {
  const [state, setState] = useState('loading')
  const src = offer.imageUrl || ''
  return (
    <div className={`relative overflow-hidden bg-[linear-gradient(145deg,#0a566f,#073f59)] ${className}`}>
      {src && state !== 'error' ? (
        <>
          {state === 'loading' ? <div className="absolute inset-0 animate-pulse bg-white/10" /> : null}
          <img
            src={src}
            alt={offer.title || 'عرض شهري'}
            loading={big ? 'eager' : 'lazy'}
            onLoad={() => setState('done')}
            onError={() => setState('error')}
            className={`h-full w-full ${big ? 'object-contain' : 'object-cover'} transition duration-500 ${
              state === 'done' ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-3 text-center text-white/85">
          <ImageIcon size={big ? 34 : 22} />
          <p className="text-[12px] font-semibold leading-snug">{offer.title || 'عرض من معامل زويل'}</p>
        </div>
      )}
    </div>
  )
}

/**
 * كاروسيل العروض الشهرية — ٣ بطاقات ظاهرة، الوسطى أكبر، ونقاط تنقّل تعكس
 * العرض المعروض فعلًا. لا يعتمد على اتجاه الصفحة: يقارن مركز كل بطاقة بالإطار.
 */
export default function OffersCarousel({ offers = [] }) {
  const trackRef = useRef(null)
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(null)
  const list = offers || []

  const sync = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const box = el.getBoundingClientRect()
    const mid = box.left + box.width / 2
    let best = 0
    let bestD = Infinity
    Array.from(el.children).forEach((kid, i) => {
      const r = kid.getBoundingClientRect()
      const d = Math.abs(r.left + r.width / 2 - mid)
      if (d < bestD) {
        bestD = d
        best = i
      }
    })
    setActive(best)
  }, [])

  const goTo = (i) => {
    const el = trackRef.current
    const kid = el?.children?.[i]
    if (kid) kid.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    setActive(i)
  }

  if (!list.length) return null

  return (
    <>
      <div
        ref={trackRef}
        onScroll={sync}
        className="scrollbar-none -mx-3.5 flex snap-x snap-mandatory items-center gap-2.5 overflow-x-auto px-3.5 py-1"
      >
        {list.map((o, i) => (
          <div
            key={o.id}
            className={`w-[56%] shrink-0 snap-center transition-transform duration-300 sm:w-[40%] md:w-[30%] ${
              i === active ? 'scale-100' : 'scale-[.93] opacity-85'
            }`}
          >
            <div className="overflow-hidden rounded-[1.15rem] border border-primary/8 bg-white shadow-[0_16px_34px_-30px_rgba(7,63,89,.8)]">
              <SlideImage offer={o} className="aspect-[4/3] w-full" />
              <div className="px-2.5 pb-2.5 pt-2 text-center">
                <p className="balance line-clamp-2 font-display text-[13px] font-semibold leading-[1.4] text-primary">
                  {o.title || 'عرض شهري'}
                </p>
                <button
                  onClick={() => setOpen(o)}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[12px] font-semibold text-white transition hover:brightness-115"
                >
                  اعرف المزيد
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {list.length > 1 ? (
        <div className="mt-2.5 flex items-center justify-center gap-1.5">
          {list.map((o, i) => (
            <button
              key={o.id}
              onClick={() => goTo(i)}
              aria-label={`العرض ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === active ? 'w-4 bg-secondary' : 'w-1.5 bg-primary/20'
              }`}
            />
          ))}
        </div>
      ) : null}

      <Sheet open={Boolean(open)} onClose={() => setOpen(null)} title={open?.title || 'عرض شهري'} size="lg">
        {open ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-primary/10 bg-[#082c3a]">
              <SlideImage offer={open} big className="max-h-[70vh] w-full" />
            </div>
            {open.details ? (
              <p className="whitespace-pre-line text-[13px] leading-relaxed text-primary/70">{open.details}</p>
            ) : null}
            <div className="flex gap-2">
              <Link to="/book" className="flex-1" onClick={() => setOpen(null)}>
                <Btn className="w-full">احجز زيارة منزلية</Btn>
              </Link>
              <Link to="/clinic" className="flex-1" onClick={() => setOpen(null)}>
                <Btn variant="outline" className="w-full">حجز بالمعمل</Btn>
              </Link>
            </div>
            <Link
              to="/offers"
              onClick={() => setOpen(null)}
              className="flex items-center justify-center gap-1 text-[13px] font-semibold text-secondary"
            >
              كل العروض <ArrowLeft size={13} />
            </Link>
          </div>
        ) : null}
      </Sheet>
    </>
  )
}
