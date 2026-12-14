import React, { useEffect, useRef, useState, Suspense } from 'react'
import { HashRouter, Routes, Route, NavLink, useLocation, Link } from 'react-router-dom'
import {
  Home, CalendarPlus, FlaskConical, Tag, SearchCheck, FileText, Info, Phone,
  MoreHorizontal, MessageCircle, LayoutDashboard, ChevronLeft, Stethoscope, Images, Building2,
  Menu,
} from 'lucide-react'
import { BrandLock, Sheet, Spinner } from './components/ui'
import { useContact } from './hooks/useContact'
import { CONTACT, BRAND } from './constants'

import HomePage from './pages/Home'
import BookPage from './pages/Book'
import TestsPage from './pages/Tests'
import PackagesPage from './pages/Packages'
import OffersPage from './pages/Offers'
import ConsultPage from './pages/Consult'
import ClinicPage from './pages/Clinic'
import TrackPage from './pages/Track'
import ResultsPage from './pages/Results'
import AboutPage from './pages/About'
import ContactPage from './pages/Contact'
import MorePage from './pages/More'
const AdminPage = React.lazy(() => import('./pages/Admin'))
const PortalPage = React.lazy(() => import('./pages/Portal'))

/* الخدمات مرتبة حسب أولويتها للعميل: الحجز ← النتائج ← الاستشارات ← العروض ← التحاليل ← التواصل */
const NAV_GROUPS = [
  {
    title: 'الخدمات',
    items: [
      { to: '/', label: 'الرئيسية', icon: Home },
      { to: '/tests', label: 'خدماتنا والتحاليل', icon: FlaskConical },
      { to: '/offers', label: 'العروض والخصومات', icon: Images },
      { to: '/clinic', label: 'حجز في المعمل', icon: Building2 },
      { to: '/book', label: 'حجز زيارة منزلية', icon: CalendarPlus, primary: true },
      { to: '/consult', label: 'استشارة مجانية من فريق معامل زويل', icon: Stethoscope },
      { to: '/results', label: 'عرض نتائج التحاليل', icon: FileText },
      { to: '/track', label: 'متابعة الطلب', icon: SearchCheck },
      { to: '/packages', label: 'الباقات والعروض', icon: Tag },
    ],
  },
  {
    title: 'عن المعمل',
    items: [
      { to: '/about', label: 'عن المعمل', icon: Info },
      { to: '/contact', label: 'تواصل معنا', icon: Phone },
      { to: '/portal', label: 'تسجيل دخول الأطباء والعيادات', icon: Stethoscope },
      { to: '/more', label: 'المزيد', icon: MoreHorizontal },
    ],
  },
]

const NAV = [{ to: '/', label: 'الرئيسية', icon: Home }, ...NAV_GROUPS.flatMap((g) => g.items)]

function ScrollReset({ scrollRef }) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    window.scrollTo(0, 0)
  }, [pathname, scrollRef])
  return null
}

/** اختيار نوع الحجز من الشريط السفلي — زيارة منزلية أم موعد بالمعمل */
function BookChoice({ open, onClose }) {
  const contact = useContact()
  return (
    <Sheet open={open} onClose={onClose} title="اختر نوع الحجز">
      <div className="space-y-2.5">
        <Link
          to="/clinic"
          onClick={onClose}
          className="card card-hover flex items-center gap-3 px-4 py-3.5"
        >
          <span className="premium-navy flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_10px_22px_-14px_rgba(7,63,89,.95)]">
            <Building2 size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[15px] font-semibold text-primary">حجز في المعمل</span>
            <span className="block text-[13px] leading-[1.6] text-primary/60">اختر اليوم والساعة المتاحة للحضور إلى المعمل</span>
          </span>
          <ChevronLeft size={17} className="text-gold" />
        </Link>
        <Link
          to="/book"
          onClick={onClose}
          className="card card-hover flex items-center gap-3 px-4 py-3.5"
        >
          <span className="premium-teal flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_10px_22px_-14px_rgba(8,127,115,.95)]">
            <CalendarPlus size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[15px] font-semibold text-primary">حجز زيارة منزلية</span>
            <span className="block text-[13px] leading-[1.6] text-primary/60">سحب العينات من منزلك في الفترة المناسبة</span>
          </span>
          <ChevronLeft size={17} className="text-gold" />
        </Link>
        <a
          href={contact.wa()}
          target="_blank"
          rel="noreferrer"
          onClick={onClose}
          className="flex items-center gap-2 rounded-2xl border border-[#25D366]/25 bg-[#25D366]/8 px-4 py-3 text-[13px] font-semibold text-[#128C4B]"
        >
          <MessageCircle size={16} /> أو تواصل معنا على واتساب
        </a>
      </div>
    </Sheet>
  )
}

/** القائمة الجانبية — كل أقسام الموقع في مكان واحد */
function MenuDrawer({ open, onClose }) {
  const contact = useContact()
  return (
    <Sheet open={open} onClose={onClose} title="كل أقسام معامل زويل">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/clinic"
            onClick={onClose}
            className="premium-navy flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[13px] font-bold text-white"
          >
            <Building2 size={16} /> حجز في المعمل
          </Link>
          <Link
            to="/book"
            onClick={onClose}
            className="premium-teal flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[13px] font-bold text-white"
          >
            <CalendarPlus size={16} /> حجز زيارة منزلية
          </Link>
        </div>
        {NAV_GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-1.5 text-[12px] font-semibold tracking-[.06em] text-primary/45">{g.title}</p>
            <div className="space-y-1">
              {g.items.map((n) => (
                <Link
                  key={n.label}
                  to={n.to}
                  onClick={onClose}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-primary/78 transition hover:bg-primary/6"
                >
                  <n.icon size={16} className="text-secondary" /> {n.label}
                  <ChevronLeft size={14} className="ms-auto text-primary/25" />
                </Link>
              ))}
            </div>
          </div>
        ))}
        <div className="flex gap-2 border-t border-primary/8 pt-3">
          <a
            href={contact.wa()}
            target="_blank"
            rel="noreferrer"
            onClick={onClose}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#25D366]/25 bg-[#25D366]/8 px-3 py-2.5 text-[13px] font-bold text-[#128C4B]"
          >
            <MessageCircle size={15} /> واتساب
          </a>
          <a
            href={contact.tel()}
            onClick={onClose}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-primary/12 bg-white px-3 py-2.5 text-[13px] font-bold text-primary"
          >
            <Phone size={15} /> اتصل بنا
          </a>
        </div>
      </div>
    </Sheet>
  )
}

function Shell() {
  const scrollRef = useRef(null)
  const { pathname } = useLocation()
  const [bookOpen, setBookOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const contact = useContact()
  const fullBleed = pathname.startsWith('/book') || pathname.startsWith('/clinic')

  useEffect(() => { setBookOpen(false); setMenuOpen(false) }, [pathname])

  return (
    <div className="flex h-full w-full overflow-hidden bg-[rgb(var(--color-bg))]">
      {/* ============ desktop sidebar ============ */}
      <aside className="side-gradient hidden shrink-0 flex-col border-l border-primary/8 md:flex md:w-64 lg:w-72">
        <div className="px-5 pb-3 pt-[calc(env(safe-area-inset-top,0px)+1.25rem)]">
          <Link to="/" className="block">
            <BrandLock />
          </Link>
          <div className="rule-gold mt-3.5" />
        </div>

        <div className="space-y-2 px-3 pb-3">
          <Link
            to="/clinic"
            className="premium-navy gold-edge flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[14px] font-bold text-white shadow-[0_16px_32px_-20px_rgba(7,63,89,.95)] transition hover:brightness-110"
          >
            <Building2 size={17} /> حجز في المعمل
          </Link>
          <Link
            to="/book"
            className="premium-teal flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[14px] font-bold text-white shadow-[0_16px_32px_-20px_rgba(8,127,115,.95)] transition hover:brightness-110"
          >
            <CalendarPlus size={17} /> حجز زيارة منزلية
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {NAV_GROUPS.map((g) => (
            <div key={g.title} className="mb-2">
              <p className="px-3 pb-1.5 pt-2 text-[12px] font-semibold tracking-[.06em] text-primary/35">{g.title}</p>
              <div className="space-y-0.5">
                {g.items.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.to === '/'}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-semibold transition ${
                        isActive
                          ? 'bg-white text-primary shadow-[0_10px_26px_-22px_rgba(7,63,89,.9)] ring-1 ring-primary/10'
                          : 'text-primary/60 hover:bg-white/70 hover:text-primary'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`absolute inset-y-1.5 right-0 w-[2px] rounded-full transition ${
                            isActive ? 'bg-gold' : 'bg-transparent'
                          }`}
                        />
                        <n.icon size={17} className={isActive ? 'text-secondary' : 'text-primary/62'} />
                        {n.label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-primary/8 p-3">
          <a
            href={contact.wa()}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 rounded-xl border border-[#25D366]/20 bg-[#25D366]/8 px-3 py-2.5 text-[13px] font-semibold text-[#128C4B] transition hover:bg-[#25D366]/14"
          >
            <MessageCircle size={16} /> واتساب المعمل
          </a>
          <Link
            to="/admin"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-primary/56 transition hover:bg-white/70 hover:text-primary"
          >
            <LayoutDashboard size={16} /> دخول فريق المعمل
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ============ mobile header — صف واحد بارتفاع ثابت ============ */}
        <header className="shrink-0 md:hidden">
          <div className="nav-glass border-b border-primary/8">
            <div className="flex items-center gap-1 px-1.5 pb-1.5 pt-[calc(env(safe-area-inset-top,0px)+0.4rem)]">
              {/* القائمة */}
              <button
                onClick={() => setMenuOpen(true)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-primary/72 transition active:bg-primary/6"
                aria-label="كل الأقسام"
              >
                <Menu size={21} />
              </button>

              {/* الشعار */}
              <Link to="/" className="flex shrink-0 items-center" aria-label="الصفحة الرئيسية">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/10 bg-white p-0.5 shadow-[0_8px_18px_-14px_rgba(7,63,89,.9)]">
                  <img
                    src={BRAND.logo}
                    alt={BRAND.nameAr}
                    className="h-full w-full rounded-full object-contain"
                    onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
                  />
                </span>
              </Link>

              {/* الاسم */}
              <Link to="/" className="flex min-w-0 flex-1 items-center gap-1.5 ps-0.5">
                <span className="min-w-0">
                  <span className="block truncate text-[18px] font-bold leading-[1.2] tracking-[-0.01em] text-primary sm:text-[20px]">معامل زويل</span>
                  <span className="block truncate text-[11px] font-bold uppercase leading-[1.5] tracking-[.14em] text-secondary sm:text-[12px]" dir="ltr">
                    ZEWAIL LAB
                  </span>
                </span>
              </Link>

              {/* واتساب */}
              <a
                href={contact.wa()}
                target="_blank"
                rel="noreferrer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_16px_-10px_rgba(37,211,102,.9)]"
                aria-label="واتساب المعمل"
              >
                <MessageCircle size={17} />
              </a>

              {/* حجز زيارة */}
              <button
                onClick={() => setBookOpen(true)}
                className="premium-navy flex shrink-0 items-center gap-1 rounded-full px-2.5 py-2 text-[12px] font-bold text-white shadow-[0_10px_22px_-16px_rgba(7,63,89,.95)]"
                aria-label="حجز زيارة"
              >
                <CalendarPlus size={13} className="shrink-0" /> احجز زيارة
              </button>
            </div>
          </div>
        </header>

        <main ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <ScrollReset scrollRef={scrollRef} />
          <div className={fullBleed ? '' : 'pb-[calc(env(safe-area-inset-bottom,0px)+8.5rem)] md:pb-12'} style={{ scrollPaddingBottom: '9rem' }}>
            <Suspense fallback={<Spinner label="جارٍ التحميل…" />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/book" element={<BookPage />} />
              <Route path="/clinic" element={<ClinicPage />} />
              <Route path="/tests" element={<TestsPage />} />
              <Route path="/packages" element={<PackagesPage />} />
              <Route path="/offers" element={<OffersPage />} />
              <Route path="/consult" element={<ConsultPage />} />
              <Route path="/track" element={<TrackPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/more" element={<MorePage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/portal" element={<PortalPage />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
            </Suspense>
          </div>
        </main>

        {/* ============ mobile bottom nav — الرئيسية · النتائج · احجز · الاستشارات · المزيد ============ */}
        {!fullBleed && (
          <nav className="nav-glass fixed bottom-0 left-0 right-0 z-30 border-t border-primary/8 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-14px_34px_-30px_rgba(7,63,89,.55)] md:hidden">
            <div className="mx-auto flex max-w-lg items-end justify-between px-2 pb-1 pt-1.5">
              {[
                { to: '/', label: 'الرئيسية', icon: Home },
                { to: '/results', label: 'النتائج', icon: FileText },
                { book: true, label: 'احجز', icon: CalendarPlus },
                { to: '/consult', label: 'الاستشارات', icon: Stethoscope },
              ].map((t) => {
                if (t.book) {
                  return (
                    <button
                      key="book"
                      onClick={() => setBookOpen(true)}
                      className="flex flex-col items-center gap-0.5 px-2 -mt-5"
                      aria-label="احجز"
                    >
                      <span className="pulse-ring gold-edge flex h-[52px] w-[52px] items-center justify-center rounded-full bg-primary text-white shadow-[0_16px_30px_-16px_rgba(7,63,89,.95)]">
                        <t.icon size={22} />
                      </span>
                      <span className="text-[12px] font-semibold text-primary">{t.label}</span>
                    </button>
                  )
                }
                return (
                  <NavLink
                    key={t.to}
                    to={t.to}
                    end={t.to === '/'}
                    className={({ isActive }) =>
                      `relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[12px] font-medium transition ${
                        isActive ? 'text-primary' : 'text-primary/56'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <t.icon size={20} className={isActive ? 'text-secondary' : ''} />
                        {t.label}
                        <span className={`absolute -bottom-0.5 h-[3px] w-5 rounded-full transition ${isActive ? 'bg-gold' : 'bg-transparent'}`} />
                      </>
                    )}
                  </NavLink>
                )
              })}
              <NavLink
                to="/more"
                className={({ isActive }) =>
                  `relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[12px] font-medium transition ${
                    isActive ? 'text-primary' : 'text-primary/56'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <MoreHorizontal size={20} className={isActive ? 'text-secondary' : ''} />
                    المزيد
                    <span className={`absolute -bottom-0.5 h-[3px] w-5 rounded-full transition ${isActive ? 'bg-gold' : 'bg-transparent'}`} />
                  </>
                )}
              </NavLink>
            </div>
          </nav>
        )}
      </div>

      <BookChoice open={bookOpen} onClose={() => setBookOpen(false)} />
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  )
}

export default function App() {
  useEffect(() => {
    document.documentElement.lang = 'ar'
    document.documentElement.dir = 'rtl'
  }, [])
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
