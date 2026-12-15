import React from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, CalendarPlus, ImageIcon } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { whatsappLink } from '../constants'
import { Btn, Spinner, Empty } from '../components/ui'
import OffersGallery from '../components/OffersGallery'

export default function OffersPage() {
  const { data: offers, loading } = useLiveShared('offers')
  const list = (offers || [])
    .filter((o) => o.active !== false)
    .sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0))

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/10 px-3 py-1 text-[12px] font-bold text-secondary">
          <Sparkles size={12} /> تُحدَّث من إدارة المعمل
        </span>
        <h1 className="mt-2 page-title font-display text-[22px] font-bold text-primary md:text-[28px]">العروض الشهرية</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-primary/70">
          أحدث عروض وباقات معامل زويل للتحاليل الطبية. اضغط على أي عرض لعرضه بحجم أكبر مع تفاصيله.
        </p>
      </div>

      {loading ? <Spinner label="جارٍ تحميل العروض…" /> : null}

      {!loading && !list.length ? (
        <div className="mt-4">
          <Empty
            icon={<ImageIcon size={22} />}
            title="لا توجد عروض منشورة حاليًا"
            text="تابعنا قريبًا لعروض هذا الشهر، أو احجز زيارة منزلية واختر التحاليل التي تحتاجها."
            action={<Link to="/book"><Btn size="sm"><CalendarPlus size={15} /> احجز زيارة منزلية</Btn></Link>}
          />
        </div>
      ) : null}

      {list.length ? <div className="mt-4"><OffersGallery offers={list} /></div> : null}

      {list.length ? (
        <div className="card mt-4 mb-4 flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <p className="text-[13px] leading-relaxed text-primary/60">
            تحتاج عرضًا خاصًا لزيارة منزلية أو باقة مخصصة؟ تواصل معنا وسنجهز لك ما تحتاجه.
          </p>
          <a href={whatsappLink('مرحبًا، أستفسر عن العروض الشهرية لمعامل زويل.')} target="_blank" rel="noreferrer">
            <Btn variant="secondary" size="sm">تواصل عبر واتساب</Btn>
          </a>
        </div>
      ) : null}
    </div>
  )
}
