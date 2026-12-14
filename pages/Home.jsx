import React from 'react'
import { Link } from 'react-router-dom'
import {
  Home as HomeIcon, Clock, BellRing, Phone, MessageCircle,
  ArrowLeft, ChevronLeft, FlaskConical, ShieldCheck, MapPin,
  Stethoscope, FileText, Images, CalendarCheck, Building2,
  LayoutGrid, Package, Crown, Sparkles, Users,
  ArrowUp, Droplet, Baby, Activity, Dna, HeartPulse, TestTube,
  Beaker, Filter, Bug, ShieldPlus, Sun, Thermometer, ClipboardList, Gift,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { BRAND, CATEGORIES, money, priceOf, isPublishedPackage } from '../constants'
import { useContact } from '../hooks/useContact'
import { Btn } from '../components/ui'
import OffersCarousel from '../components/OffersCarousel'

const HERO_IMG =
  'https://api.whacka.app/storage/v1/object/public/app-images/projects/dda8b7a3-7fdc-4e53-bae0-9f0fa3ca5d73/gen-559e4a69-1795863951266.webp'

/* الشبكة السريعة — 3 أعمدة × صفين، أيقونة مميزة لكل زر */
const QUICK = [
  { to: '/book', label: 'سحب منزلي', icon: HomeIcon, tint: 'bg-[#DDF3ED] text-secondary' },
  { to: '/clinic', label: 'حجز بالمعمل', icon: CalendarCheck, tint: 'bg-[#E4EEF5] text-primary' },
  { to: '/results', label: 'نتائج التحاليل', icon: FileText, tint: 'bg-[#DDF3ED] text-secondary' },
  { to: '/tests', label: 'التحاليل والباقات', icon: FlaskConical, tint: 'bg-[#E4EEF5] text-primary' },
  { to: '/offers', label: 'العروض الشهرية', icon: Gift, tint: 'bg-[#F7EEDC] text-[#9c7c3f]' },
  { to: '/consult', label: 'الاستشارات الطبية', icon: Stethoscope, tint: 'bg-[#DDF3ED] text-secondary' },
]

/* أيقونة مستقلة لكل قسم — لا تكرار */
const CATEGORY_ICONS = {
  blood: Droplet,
  sugar: Activity,
  liver: Beaker,
  kidney: Filter,
  lipids: TestTube,
  thyroid: Thermometer,
  vitamins: Sun,
  hormones: HeartPulse,
  immunity: ShieldPlus,
  infection: Bug,
  tumor: Dna,
  kids: Baby,
  other: FlaskConical,
}

const RAIL_CATS = ['blood', 'sugar', 'liver', 'kidney', 'lipids', 'hormones']

/* العنوان في سطور واضحة بدل سطر واحد طويل */
const addressLines = (addr) =>
  String(addr || '')
    .split(/\s*[–—]\s*|\s+-\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

function SectionHead({ title, to, linkLabel, icon: Icon }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        {Icon ? (
          <Icon size={17} className="text-secondary" strokeWidth={2} />
        ) : (
          <span className="h-[15px] w-[3px] rounded-full bg-gold" />
        )}
        <h2 className="font-display text-[18px] font-bold text-primary md:text-[21px]">{title}</h2>
      </div>
      {to ? (
        <Link to={to} className="group flex shrink-0 items-center gap-1 text-[13px] font-semibold text-secondary">
          {linkLabel}
          <ArrowLeft size={14} className="transition group-hover:-translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  )
}

/* ——— البانر: صورة الأنبوبة على اليسار، والنص على اليمين ——— */
function Hero() {
  return (
    <section className="rise relative mt-3 flex h-[196px] w-full items-center gap-1.5 overflow-hidden rounded-[1.35rem] bg-[linear-gradient(155deg,#eef7fd_0%,#e3f1fa_52%,#dbeaf6_100%)] px-3 md:h-[248px] md:gap-6 md:px-7">
      {/* النص — يظهر أولًا في RTL فيقف على اليمين */}
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <p className="font-display text-[20px] font-bold leading-[1.34] text-primary sm:text-[23px] md:text-[31px]">
          دقة في النتائج ..
          <br />
          ثقة في الخدمة
        </p>
        <svg viewBox="0 0 96 10" className="mt-1.5 h-[8px] w-[70px] md:h-[10px] md:w-[96px]" aria-hidden="true">
          <path d="M2 7 C 26 1, 54 1, 94 5" fill="none" stroke="#087f73" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <p className="mt-1.5 text-[12px] leading-[1.7] text-primary/60 md:text-[14px]">
          تحاليل دقيقة بفريق متخصص
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Link
            to="/clinic"
            className="rounded-full bg-primary px-2.5 py-1.5 text-[12px] font-semibold text-white shadow-[0_10px_22px_-16px_rgba(7,63,89,.9)]"
          >
            حجز في المعمل
          </Link>
          <Link
            to="/book"
            className="rounded-full border border-primary/15 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-primary"
          >
            حجز زيارة منزلية
          </Link>
        </div>
      </div>

      {/* صورة الأنبوبة والقفاز الطبي — على اليسار */}
      <div className="relative h-full w-[44%] shrink-0 overflow-hidden rounded-[1.1rem] md:w-[46%]">
        <img
          src={HERO_IMG}
          alt="سحب عينة دم في معمل زويل"
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover"
          onError={(e) => { e.currentTarget.style.opacity = '0' }}
        />
        <span
          className="pointer-events-none absolute inset-y-0 start-0 w-[52%] bg-[linear-gradient(90deg,transparent,rgba(227,241,250,.95))]"
          aria-hidden="true"
        />
      </div>
    </section>
  )
}

/* ——— شبكة الاختصارات ——— */
function QuickGrid() {
  return (
    <section className="mt-3 grid grid-cols-3 gap-2">
      {QUICK.map((q) => (
        <Link
          key={q.to}
          to={q.to}
          className="card card-hover flex flex-col items-center justify-center gap-1.5 px-1 py-3 text-center"
        >
          <span className={`flex h-[38px] w-[38px] items-center justify-center rounded-full ${q.tint}`}>
            <q.icon size={18} strokeWidth={1.8} />
          </span>
          <span className="balance text-[12px] font-semibold leading-[1.35] text-primary">{q.label}</span>
        </Link>
      ))}
    </section>
  )
}

/* ——— متابعة الطلب ——— */
function TrackBar() {
  return (
    <section className="mt-3">
      <Link
        to="/track"
        className="group relative flex items-center gap-2.5 overflow-hidden rounded-[1.2rem] border border-secondary/18 bg-[linear-gradient(105deg,#eef8f5_0%,#DDF3ED_58%,#f6fbfa_100%)] px-3 py-3 transition hover:border-secondary/40"
      >
        <span className="pointer-events-none absolute -left-6 -top-8 h-20 w-20 rounded-full bg-white/55 blur-xl" />
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-secondary shadow-[0_10px_20px_-16px_rgba(8,127,115,.9)]">
          <Package size={20} strokeWidth={1.7} />
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="block font-display text-[15px] font-semibold leading-tight text-primary">متابعة طلبك</span>
          <span className="block text-[12px] font-normal leading-[1.6] text-primary/62">تابع مراحل طلبك حتى جاهزية النتائج.</span>
        </span>
        <span className="relative flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-primary shadow-[0_8px_18px_-14px_rgba(7,63,89,.8)] transition group-hover:bg-secondary group-hover:text-white">
          عرض الحالة <ArrowLeft size={11} />
        </span>
      </Link>
    </section>
  )
}

function PackageCard({ pkg }) {
  const price = priceOf(pkg)
  const old = Number(pkg.oldPrice) > 0 ? Number(pkg.oldPrice) : null
  return (
    <div className="overflow-hidden rounded-[1.15rem] border border-primary/8 bg-white shadow-[0_16px_34px_-30px_rgba(7,63,89,.8)]">
      <div className="premium-navy relative px-3 py-2.5 text-white">
        <div className="lab-grid absolute inset-0 opacity-25" />
        <p className="balance relative font-display text-[15px] font-bold leading-tight">{pkg.name}</p>
        <div className="relative mt-1 flex items-end gap-1.5">
          <span className="num text-[17px] font-bold tracking-tight">{money(price)}</span>
          {old && price && old > price ? (
            <span className="num text-[12px] font-normal text-white/45 line-through">{money(old)}</span>
          ) : null}
        </div>
      </div>
      <ul className="space-y-1 px-3 py-2">
        {(pkg.items || []).slice(0, 2).map((t) => (
          <li key={t} className="flex items-start gap-1.5 text-[12.5px] font-normal leading-[1.6] text-primary/68">
            <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold" />
            <span className="line-clamp-1">{t}</span>
          </li>
        ))}
        {(pkg.items || []).length > 2 ? (
          <li className="text-[12px] font-semibold text-secondary">+{(pkg.items || []).length - 2} تحاليل أخرى</li>
        ) : null}
      </ul>
      <div className="border-t border-primary/6 px-3 py-2">
        <Link to={`/book?pkg=${pkg.id}`}>
          <Btn size="sm" className="w-full">احجز الباقة</Btn>
        </Link>
      </div>
    </div>
  )
}

/** الباقة الذهبية — بانر مستقل */
function GoldBanner({ pkg }) {
  if (!pkg) return null
  const price = priceOf(pkg)
  return (
    <div className="gold-edge relative overflow-hidden rounded-[1.2rem] border border-[#C5A66A]/35 bg-[linear-gradient(115deg,#fffdf7_0%,#fbf1d8_46%,#ffffff_100%)] shadow-[0_20px_42px_-34px_rgba(197,166,106,.85)]">
      <div className="absolute -left-10 -top-12 h-32 w-32 rounded-full bg-[#C5A66A]/18 blur-2xl" />
      <div className="relative flex items-center gap-2.5 px-3.5 py-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[11.5px] font-semibold text-[#9c7c3f]">
            <Sparkles size={12} /> الباقة الذهبية
          </p>
          <p className="balance mt-0.5 font-display text-[15px] font-bold leading-snug text-primary">{pkg.name}</p>
          <p className="mt-0.5 line-clamp-1 text-[12px] font-normal leading-[1.6] text-primary/62">
            مجموعة شاملة من أهم التحاليل
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {price ? <span className="num font-display text-[16px] font-bold text-primary">{money(price)}</span> : null}
            <Link
              to={`/book?pkg=${pkg.id}`}
              className="rounded-full bg-primary px-3 py-1.5 text-[12px] font-semibold text-white shadow transition hover:brightness-110"
            >
              احجز الآن
            </Link>
          </div>
        </div>
        <div className="relative flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full bg-[radial-gradient(circle,#f2dfae,#d8b571)] shadow-inner">
          <span className="absolute inset-1 rounded-full border border-white/60" />
          <Crown size={24} className="text-white drop-shadow" />
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const { data: packages } = useLiveShared('packages')
  const { data: offerRows } = useLiveShared('offers')
  const contact = useContact()
  const publishedPackages = (packages || []).filter(isPublishedPackage)
  const featured = publishedPackages[0] || null
  const packagesRail = publishedPackages.slice(0, 6)
  const monthly = (offerRows || [])
    .filter((o) => o.active !== false)
    .sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0))
  // موقع المعمل يأتي من إعدادات لوحة التحكم (قسم الموقع الجغرافي) — لا إحداثيات مكتوبة في الكود
  const mapUrl = contact.mapUrl
  const addrLines = addressLines(contact.address)

  const toTop = () => {
    const el = typeof document !== 'undefined' ? document.querySelector('main') : null
    if (el) el.scrollTo({ top: 0, behavior: 'smooth' })
    else if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3.5 md:px-6">
      <Hero />
      <QuickGrid />
      <TrackBar />

      {/* ============ العروض الشهرية ============ */}
      {monthly.length ? (
        <section className="mt-5">
          <SectionHead title="العروض الشهرية" to="/offers" linkLabel="كل العروض" icon={Images} />
          <OffersCarousel offers={monthly} />
        </section>
      ) : null}

      {/* ============ تصفح التحاليل بالأقسام — شريط أفقي ============ */}
      <section className="mt-5">
        <div className="mb-2 flex items-center gap-1.5">
          <LayoutGrid size={17} className="text-secondary" />
          <h2 className="font-display text-[18px] font-bold text-primary md:text-[21px]">تصفح التحاليل بالأقسام</h2>
        </div>
        <div className="scrollbar-none -mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1">
          {RAIL_CATS.map((key) => {
            const cat = CATEGORIES.find((c) => c.key === key)
            const Icon = CATEGORY_ICONS[key] || FlaskConical
            if (!cat) return null
            return (
              <Link
                key={key}
                to={`/tests?cat=${key}`}
                className="flex shrink-0 items-center gap-1.5 rounded-xl border border-primary/10 bg-white px-3 py-2 text-[12.5px] font-semibold text-primary shadow-[0_10px_22px_-24px_rgba(7,63,89,.9)] transition hover:border-secondary/35 hover:text-secondary"
              >
                <Icon size={14} strokeWidth={1.9} className="text-secondary" />
                {cat.label}
              </Link>
            )
          })}
          <Link
            to="/tests"
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-secondary/30 bg-[#DDF3ED] px-3 py-2 text-[12.5px] font-semibold text-secondary"
          >
            <LayoutGrid size={14} /> المزيد
          </Link>
        </div>
      </section>

      {/* ============ الباقات المميزة ============ */}
      {publishedPackages.length ? (
        <section className="mt-5">
          <SectionHead title="الباقات المميزة" to="/packages" linkLabel="كل الباقات" icon={Crown} />
          <GoldBanner pkg={featured} />
          {packagesRail.length > 1 ? (
            <div className="scrollbar-none -mx-3.5 mt-2.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3.5 pb-1">
              {packagesRail.map((p) => (
                <div key={p.id} className="w-[64%] shrink-0 snap-center sm:w-[42%] md:w-[31%]">
                  <PackageCard pkg={p} />
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* ============ لماذا تختار معامل زويل ============ */}
      <section className="mt-5">
        <SectionHead title="لماذا تختار معامل زويل؟" icon={ShieldCheck} />
        <div className="card grid grid-cols-1 divide-y divide-primary/8 px-3.5 py-0.5 sm:grid-cols-3 sm:divide-x sm:divide-x-reverse sm:divide-y-0">
          {[
            { icon: ShieldCheck, title: 'أمان وخصوصية بياناتك', text: 'نتائجك وبياناتك لا تظهر إلا لك.' },
            { icon: Clock, title: 'نتائج دقيقة وفي وقت قياسي', text: 'متابعة مباشرة لكل مرحلة حتى التسليم.' },
            { icon: BellRing, title: 'متابعة ودعم مستمر', text: 'فريق معامل زويل يتابع طلبك خطوة بخطوة.' },
          ].map((w) => (
            <div key={w.title} className="flex items-start gap-2 px-1 py-2.5 sm:justify-center sm:px-2.5 sm:text-center">
              <w.icon size={19} strokeWidth={1.7} className="mt-0.5 shrink-0 text-secondary" />
              <div>
                <p className="balance text-[14px] font-semibold leading-[1.4] text-primary">{w.title}</p>
                <p className="mt-0.5 text-[12px] font-normal leading-[1.6] text-primary/58">{w.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ============ خدمات إضافية ============ */}
      <section className="mt-5">
        <SectionHead title="خدمات إضافية" icon={Sparkles} />
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Link to="/consult" className="card card-hover flex items-center gap-2.5 bg-[linear-gradient(110deg,#ffffff,#f2fbf9)] px-3 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DDF3ED] text-secondary">
              <Stethoscope size={20} strokeWidth={1.7} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="balance block font-display text-[14.5px] font-semibold leading-[1.35] text-primary">
                استشارة مجانية من فريق معامل زويل
              </span>
              <span className="block text-[12px] font-normal leading-[1.6] text-primary/60">اسأل عن أي تحليل أو نتيجة قبل الحجز.</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1.5 text-[11.5px] font-semibold text-white">
              اسأل الآن <ArrowLeft size={11} />
            </span>
          </Link>

          <Link to="/more" className="card card-hover flex items-center gap-2.5 px-3 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary">
              <ClipboardList size={20} strokeWidth={1.7} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="balance block font-display text-[14.5px] font-semibold leading-[1.35] text-primary">
                كل خدمات معامل زويل
              </span>
              <span className="block text-[12px] font-normal leading-[1.6] text-primary/60">التحاليل والباقات والزيارات المنزلية.</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full border border-primary/15 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-primary">
              استعرض <ChevronLeft size={11} />
            </span>
          </Link>
        </div>
      </section>

      {/* ============ من نحن ============ */}
      <section className="mt-5">
        <div className="card p-3.5 md:p-5">
          <h3 className="flex items-center gap-2 font-display text-[16px] font-bold text-primary">
            <span className="h-[14px] w-[3px] rounded-full bg-gold" /> من نحن
          </h3>
          <p className="mt-1.5 text-[13px] font-normal leading-[1.8] text-primary/62">
            {BRAND.nameAr} — دقة في التحليل، اهتمام بالعميل، وسهولة في الحصول على الخدمة.
            نسعى أن تصل التحاليل الطبية إليك بأعلى معايير الجودة والسرية.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Link to="/about"><Btn variant="soft" size="sm">اقرأ المزيد</Btn></Link>
            <Link to="/contact"><Btn variant="outline" size="sm"><MapPin size={14} /> تواصل معنا</Btn></Link>
          </div>
        </div>
      </section>

      {/* ============ بوابة الأطباء والعيادات — زر واحد ============ */}
      <section className="mt-4">
        <div className="hero-navy gold-edge relative overflow-hidden rounded-[1.25rem] px-3.5 py-3.5 text-white md:px-6 md:py-5">
          <div className="molecule-field absolute inset-0 opacity-45" />
          <div className="relative flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#B8DCD2]/80">
                <span className="h-[3px] w-[3px] rounded-full bg-[#C5A66A]" /> لأطباء وعيادات
              </p>
              <h2 className="balance mt-0.5 font-display text-[16px] font-bold">بوابة الأطباء والعيادات</h2>
              <p className="mt-0.5 max-w-lg text-[12px] font-normal leading-[1.65] text-white/72">
                أسعار موحدة وخصم معتمد لحسابك، وتتابع الحالات والمبالغ من مكان واحد.
              </p>
            </div>
            <Link
              to="/portal"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[13px] font-semibold text-primary shadow-[0_14px_28px_-20px_rgba(0,0,0,.8)] transition hover:bg-[#f5f8f7]"
            >
              <Building2 size={14} className="text-secondary" /> دخول البوابة <ChevronLeft size={13} className="text-gold" />
            </Link>
          </div>
        </div>
      </section>

      {/* ============ الفوتر ============ */}
      <footer className="premium-navy relative mt-5 overflow-hidden rounded-t-[1.5rem] text-white md:rounded-[1.4rem]">
        <div className="molecule-field absolute inset-0 opacity-40" />
        <div className="relative px-3.5 py-4 md:px-6 md:py-5">
          <div className="flex items-center gap-2">
            <span className="h-[3px] w-7 rounded-full bg-[#C5A66A]" />
            <p className="font-display text-[15px] font-semibold">{BRAND.nameAr}</p>
          </div>
          <div className="mt-2 flex items-start gap-1.5 text-[12.5px] font-normal leading-[1.7] text-white/72">
            <MapPin size={14} className="mt-0.5 shrink-0 text-[#B8DCD2]" />
            <div className="space-y-0.5">
              {addrLines.length ? addrLines.map((line) => <p key={line}>{line}</p>) : <p>{contact.address}</p>}
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {(contact.phones || []).slice(0, 3).map((p) => (
              <a
                key={p}
                href={`tel:${p}`}
                className="num flex items-center gap-1.5 rounded-xl border border-white/16 bg-white/6 px-2.5 py-1.5 text-[12.5px] font-semibold text-white/90 transition hover:bg-white/12"
              >
                <Phone size={12} /> {p}
              </a>
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <a
              href={contact.tel()}
              className="premium-teal flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-semibold text-white"
            >
              <Phone size={15} /> اتصال مباشر
            </a>
            <a
              href={contact.wa()}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2.5 text-[13px] font-semibold text-white transition hover:brightness-105"
            >
              <MessageCircle size={15} /> راسلنا واتساب
            </a>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/12 pt-2.5">
            <a
              href={mapUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-[12.5px] font-normal text-[#B8DCD2]"
            >
              <MapPin size={14} /> موقعنا على الخريطة
            </a>
            <button
              onClick={toTop}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/18"
              aria-label="العودة إلى أعلى الصفحة"
            >
              <ArrowUp size={16} />
            </button>
          </div>
          <p className="mt-2.5 text-center text-[11.5px] font-normal text-white/45">
            © {new Date().getFullYear()} {BRAND.nameAr}
          </p>
        </div>
      </footer>
    </div>
  )
}
