import React, { useState } from 'react'
import { ImageIcon, Sparkles, Maximize2 } from 'lucide-react'
import { Sheet, Btn } from './ui'

/** صورة عرض شهري مع بديل أنيق لو تعذر تحميل الصورة */
function OfferImage({ offer, className = '', big = false }) {
  const [state, setState] = useState('loading')
  const src = offer.imageUrl || ''
  return (
    <div className={`relative overflow-hidden premium-navy ${className}`}>
      {src && state !== 'error' ? (
        <>
          {state === 'loading' ? (
            <div className="absolute inset-0 animate-pulse bg-white/10" />
          ) : null}
          <img
            src={src}
            alt={offer.title || 'عرض شهري'}
            loading={big ? 'eager' : 'lazy'}
            onLoad={() => setState('done')}
            onError={() => setState('error')}
            className={`h-full w-full ${big ? 'object-contain' : 'object-cover'} transition duration-500 ${state === 'done' ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 py-8 text-center text-white/85">
          <ImageIcon size={big ? 34 : 24} />
          <p className="text-[13px] font-semibold leading-snug">{offer.title || 'عرض من معامل زويل'}</p>
          {big && offer.details ? <p className="max-w-sm text-[12px] leading-relaxed text-white/70">{offer.details}</p> : null}
        </div>
      )}
    </div>
  )
}

export function OfferCard({ offer, onClick, index = 0 }) {
  return (
    <button
      onClick={onClick}
      className={`card group overflow-hidden p-0 text-right transition hover:-translate-y-0.5 hover:shadow-lg rise rise-${(index % 4) + 1}`}
    >
      <OfferImage offer={offer} className="aspect-[4/3] w-full" />
      <div className="flex items-start justify-between gap-2 px-3.5 py-3">
        <div className="min-w-0">
          <p className="truncate font-display text-[14px] font-bold text-primary">{offer.title || 'عرض شهري'}</p>
          {offer.details ? (
            <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-primary/66">{offer.details}</p>
          ) : null}
        </div>
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/8 text-primary/66 transition group-hover:bg-primary group-hover:text-white">
          <Maximize2 size={14} />
        </span>
      </div>
    </button>
  )
}

export default function OffersGallery({ offers = [], columns = 'sm:grid-cols-2 lg:grid-cols-3', layout = 'grid' }) {
  const [active, setActive] = useState(null)
  const list = offers || []

  if (!list.length) return null

  return (
    <>
      {layout === 'row' ? (
        <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0">
          {list.map((o, i) => (
            <div key={o.id} className="w-[74%] shrink-0 snap-start sm:w-[46%] md:w-auto">
              <OfferCard offer={o} index={i} onClick={() => setActive(o)} />
            </div>
          ))}
        </div>
      ) : (
        <div className={`grid grid-cols-1 gap-3 md:gap-4 ${columns}`}>
          {list.map((o, i) => (
            <OfferCard key={o.id} offer={o} index={i} onClick={() => setActive(o)} />
          ))}
        </div>
      )}

      <Sheet open={Boolean(active)} onClose={() => setActive(null)} title={active?.title || 'عرض شهري'} size="lg">
        {active ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-primary/10 bg-[#082c3a]">
              <OfferImage offer={active} big className="max-h-[70vh] w-full" />
            </div>
            {active.details ? (
              <p className="whitespace-pre-line text-[13px] leading-relaxed text-primary/70">{active.details}</p>
            ) : null}
            <p className="flex items-start gap-1.5 rounded-xl bg-secondary/8 px-3 py-2 text-[12px] leading-relaxed text-secondary">
              <Sparkles size={13} className="mt-0.5 shrink-0" />
              للحجز أو الاستفسار عن العرض تواصل مع المعمل، ويمكنك حجز زيارة منزلية مباشرة من التطبيق.
            </p>
            <Btn className="w-full" onClick={() => setActive(null)}>إغلاق</Btn>
          </div>
        ) : null}
      </Sheet>
    </>
  )
}
