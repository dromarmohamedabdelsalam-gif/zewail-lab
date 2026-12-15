import React from 'react'
import { Link } from 'react-router-dom'
import { Phone, MessageCircle, MapPin, Clock, CalendarPlus, Navigation, Building2 } from 'lucide-react'
import MapView from '../components/MapView'
import { useContact } from '../hooks/useContact'
import { Btn } from '../components/ui'

export default function ContactPage() {
  const contact = useContact()

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise">
        <h1 className="page-title font-display text-[22px] font-bold text-primary md:text-[28px]">تواصل معنا</h1>
        <p className="mt-1 text-[13px] text-primary/70">فريق معامل زويل جاهز للرد على استفساراتك وتأكيد موعدك.</p>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-3">
          <div className="card p-4">
            <p className="flex items-center gap-2 text-[13px] font-bold text-primary"><MapPin size={16} className="text-secondary" /> عنوان المعمل</p>
            <p className="mt-2 text-[13px] leading-relaxed text-primary/65">{contact.address}</p>
            <p className="mt-1.5 rounded-xl bg-secondary/8 px-3 py-2 text-[12px] leading-relaxed text-secondary">{contact.coverage}</p>
          </div>

          <div className="card p-4">
            <p className="flex items-center gap-2 text-[13px] font-bold text-primary"><Phone size={16} className="text-secondary" /> أرقام الهاتف والواتساب</p>
            <div className="mt-2.5 space-y-2">
              {contact.phones.map((p) => (
                <div key={p} className="flex items-center gap-2">
                  <a href={`tel:${p}`} className="flex flex-1 items-center justify-between rounded-xl border border-primary/12 px-3 py-2.5 transition hover:border-primary/30">
                    <span className="num text-[14px] font-bold text-primary">{p}</span>
                    <Phone size={15} className="text-primary/56" />
                  </a>
                  <a
                    href={contact.wa('مرحبًا، أرغب في حجز زيارة منزلية لسحب عينات التحاليل.')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366]/12 text-[#128C4B]"
                    aria-label={`واتساب ${p}`}
                  >
                    <MessageCircle size={17} />
                  </a>
                </div>
              ))}
            </div>
            <a href={contact.wa()} target="_blank" rel="noreferrer" className="mt-2.5 block">
              <Btn variant="secondary" className="w-full"><MessageCircle size={17} /> تواصل معنا عبر واتساب</Btn>
            </a>
          </div>

          <div className="card p-4">
            <p className="flex items-center gap-2 text-[13px] font-bold text-primary"><Clock size={16} className="text-secondary" /> مواعيد الخدمة</p>
            <ul className="mt-2 space-y-1 text-[13px] text-primary/65">
              <li>الفترة الصباحية: ٩ ص – ١٢ م</li>
              <li>الفترة الظهرية: ١٢ م – ٤ م</li>
              <li>الفترة المسائية: ٤ م – ٩ م</li>
            </ul>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link to="/clinic">
                <Btn className="w-full"><Building2 size={16} /> احجز بالمعمل</Btn>
              </Link>
              <Link to="/book">
                <Btn variant="secondary" className="w-full"><CalendarPlus size={16} /> زيارة منزلية</Btn>
              </Link>
            </div>
          </div>
        </div>

        <div className="card overflow-hidden p-0">
          <MapView
            center={contact.coords}
            zoom={15}
            markers={[{ lat: contact.coords[0], lng: contact.coords[1], label: 'معامل زويل', popup: contact.landmark }]}
            showUserLocation
            className="h-[320px] w-full md:h-[460px]"
          />
          <div className="flex items-center justify-between gap-2 border-t border-primary/10 px-4 py-3">
            <p className="text-[12px] leading-relaxed text-primary/66">{contact.landmark}</p>
            <a
              href={contact.directions}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary/8 px-3 py-2 text-[12px] font-bold text-primary"
            >
              <Navigation size={13} /> الاتجاهات
            </a>
          </div>
        </div>
      </div>

      <p className="mb-4 mt-4 text-center text-[12px] text-primary/56">
        للاستفسار عن تحليل معين أو تعديل موعد، اتصل بنا أو راسلنا على واتساب برقم الحجز.
      </p>
    </div>
  )
}
