import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarPlus, Building2, FileText, SearchCheck, FlaskConical, Tag, Images, Stethoscope,
  Info, Phone, MapPin, MessageCircle, ChevronLeft, ChevronDown, LayoutDashboard,
  HelpCircle, ShieldCheck, ScrollText, Home as HomeIcon,
} from 'lucide-react'
import { useContact } from '../hooks/useContact'
import { Btn } from '../components/ui'

const SERVICES = [
  { to: '/book', label: 'احجز زيارة منزلية', desc: 'سحب العينات من منزلك', icon: CalendarPlus, tone: 'green' },
  { to: '/clinic', label: 'احجز موعدك بالمعمل', desc: 'زيارة داخل مقر المعمل', icon: Building2 },
  { to: '/results', label: 'نتائج التحاليل', desc: 'عرض التقرير وتحميله', icon: FileText },
  { to: '/track', label: 'متابعة الطلب', desc: 'مراحل الطلب حتى النتائج', icon: SearchCheck },
  { to: '/tests', label: 'كل التحاليل', desc: 'تصفح الأقسام والأسعار', icon: FlaskConical },
  { to: '/packages', label: 'الباقات', desc: 'باقات بأسعار مخفضة', icon: Tag },
  { to: '/offers', label: 'العروض الشهرية', desc: 'أحدث عروض المعمل', icon: Images },
  { to: '/consult', label: 'الاستشارات الطبية', desc: 'استشارة مجانية 100%', icon: Stethoscope },
  { to: '/portal', label: 'بوابة الأطباء والعيادات', desc: 'تسجيل الحالات ومتابعتها', icon: Stethoscope },
]

const ABOUT_LINKS = [
  { to: '/about', label: 'من نحن', icon: Info },
  { to: '/contact', label: 'تواصل معنا', icon: Phone },
  { to: '/', label: 'الصفحة الرئيسية', icon: HomeIcon },
]

const FAQ = [
  {
    q: 'كيف أحجز زيارة منزلية لسحب العينات؟',
    a: 'من «سحب منزلي» أدخل اسم المريض ورقم الهاتف، اختر التحاليل أو أرفق صورة طلب الطبيب، ثم حدد العنوان أو موقعك على الخريطة والفترة المناسبة. يصلك رقم طلب لمتابعة الحالة.',
  },
  {
    q: 'ما الفرق بين الزيارة المنزلية وموعد المعمل؟',
    a: 'الزيارة المنزلية يعنينا بسحب العينة من عنوانك. موعد المعمل يعني حضورك إلى مقر المعمل في الموعد الذي تختاره من جدول المواعيد المتاح. كل طلب له رقم مستقل ومتابعة مستقلة.',
  },
  {
    q: 'هل الحجز مؤكد بمجرد إرساله؟',
    a: 'لا. الطلب يُسجَّل ويصل لإدارة المعمل، وتؤكده الإدارة بعد التواصل معك على الهاتف أو واتساب. حالة الطلب تظهر لك من صفحة «متابعة الطلب».',
  },
  {
    q: 'كيف أحصل على نتيجة التحليل؟',
    a: 'من صفحة «نتائج التحاليل» أدخل رقم التقرير ورقم الهاتف أو رمز الوصول الذي أعطته لك الإدارة. التقرير محمي ولا يظهر إلا لمن يملك بياناته، ويمكنك تحميله كملف PDF.',
  },
  {
    q: 'هل بياناتي ونتائجي سرية؟',
    a: 'نعم. تظهر النتائج لأصحابها فقط بعد التحقق من بياناتهم، وبيانات الحجز لا تُعرض لأي عميل آخر.',
  },
  {
    q: 'كيف أعدّل أو ألغي موعدًا؟',
    a: 'تواصل مع المعمل على الهاتف أو واتساب برقم الحجز، وستقوم الإدارة بتعديل الموعد أو إلغائه.',
  },
]

const PRIVACY = [
  'نجمع فقط البيانات اللازمة لتنفيذ الخدمة: اسم المريض، رقم التواصل، العنوان أو الموقع، التحاليل المطلوبة، والموعد.',
  'تُستخدم هذه البيانات لتأكيد الحجز وتنفيذ الزيارة أو الموعد وإصدار النتائج فقط.',
  'نتائج التحاليل تظهر لمن يملك بيانات الوصول الخاصة بها فقط، ولا تُشارك مع أي جهة خارج المعمل.',
  'يمكنك طلب تعديل أو حذف بياناتك بالتواصل مع إدارة المعمل.',
]

const TERMS = [
  'إرسال الطلب يعني تسجيله لدى المعمل، ويصبح الموعد مؤكدًا بعد تأكيد الإدارة.',
  'الأسعار المعروضة تقديرية وقد تُراجع من الإدارة قبل تنفيذ التحليل، ويُبلغ بها العميل قبل السحب.',
  'يجب أن تكون البيانات المقدمة صحيحة (رقم الهاتف والعنوان) لضمان الوصول وتأكيد الموعد.',
  'الزيارة المنزلية متاحة في النطاق الجغرافي المعلن، وقد تُعتذر الإدارة عن المواعيد خارج النطاق.',
  'بعض التحاليل تتطلب صيامًا أو تحضيرًا خاصًا، وهو موضح في وصف التحليل داخل التطبيق.',
]

function Accordion({ title, icon: Icon, items, type = 'faq' }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card overflow-hidden p-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2.5 px-4 py-3.5 text-right"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary">
          <Icon size={16} />
        </span>
        <span className="flex-1 font-display text-[14px] font-bold text-primary">{title}</span>
        <ChevronDown size={17} className={`shrink-0 text-primary/56 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div className="border-t border-primary/8 px-4 py-3">
          {type === 'faq' ? (
            <div className="space-y-2.5">
              {items.map((f) => (
                <div key={f.q}>
                  <p className="text-[13px] font-bold text-primary">{f.q}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-primary/60">{f.a}</p>
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-2">
              {items.map((t, i) => (
                <li key={i} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/60">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-secondary" />
                  {t}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}

export default function MorePage() {
  const contact = useContact()

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise">
        <h1 className="page-title font-display text-[22px] font-bold text-primary md:text-[28px]">المزيد</h1>
        <p className="mt-1 text-[13px] text-primary/70">كل خدمات معامل زويل ومعلوماته في مكان واحد.</p>
      </div>

      {/* الحجز السريع */}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <Link
          to="/clinic"
          className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/8 text-primary"><Building2 size={18} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[14px] font-bold text-primary">احجز موعدك بالمعمل</span>
            <span className="block text-[12px] text-primary/66">اختر يومًا وساعة من جدول المواعيد</span>
          </span>
          <ChevronLeft size={16} className="text-primary/30" />
        </Link>
        <Link
          to="/book"
          className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary"><CalendarPlus size={18} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[14px] font-bold text-primary">احجز زيارة منزلية</span>
            <span className="block text-[12px] text-primary/66">سحب العينات من عنوانك</span>
          </span>
          <ChevronLeft size={16} className="text-primary/30" />
        </Link>
      </div>

      {/* كل الخدمات */}
      <section className="mt-5">
        <h2 className="mb-2.5 font-display text-[16px] font-semibold text-primary">كل الخدمات</h2>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {SERVICES.map((s) => {
            const Icon = s.icon
            return (
              <Link
                key={s.to}
                to={s.to}
                className="card flex items-start gap-2.5 p-3.5 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${s.tone === 'green' ? 'bg-secondary/10 text-secondary' : 'bg-primary/8 text-primary'}`}>
                  <Icon size={17} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold leading-tight text-primary">{s.label}</span>
                  <span className="mt-0.5 block text-[12px] leading-tight text-primary/62">{s.desc}</span>
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      {/* عن المعمل */}
      <section className="mt-5 grid gap-3 md:grid-cols-[1.15fr_1fr]">
        <div className="card p-4">
          <h2 className="font-display text-[15px] font-bold text-primary">عن المعمل والتواصل</h2>
          <div className="mt-2 space-y-1.5">
            {ABOUT_LINKS.filter((l) => l.to !== '/').map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="flex items-center gap-2.5 rounded-xl border border-primary/10 px-3 py-2.5 transition hover:border-primary/30 hover:bg-primary/4"
              >
                <l.icon size={15} className="text-secondary" />
                <span className="flex-1 text-[13px] font-semibold text-primary">{l.label}</span>
                <ChevronLeft size={15} className="text-primary/30" />
              </Link>
            ))}
            <Link
              to="/admin"
              className="flex items-center gap-2.5 rounded-xl bg-primary/5 px-3 py-2.5 transition hover:bg-primary/10"
            >
              <LayoutDashboard size={15} className="text-primary/60" />
              <span className="flex-1 text-[13px] font-semibold text-primary/70">دخول فريق المعمل</span>
              <ChevronLeft size={15} className="text-primary/30" />
            </Link>
          </div>
        </div>

        <div className="card p-4">
          <h2 className="font-display text-[15px] font-bold text-primary">بيانات التواصل</h2>
          <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/60">
            <MapPin size={14} className="mt-0.5 shrink-0 text-secondary" /> {contact.address}
          </p>
          <div className="mt-2.5 space-y-1.5">
            {contact.phones.map((p) => (
              <a
                key={p}
                href={`tel:${p}`}
                className="num flex items-center justify-between rounded-xl border border-primary/12 px-3 py-2 text-[13px] font-bold text-primary transition hover:border-primary/35"
              >
                {p} <Phone size={14} className="text-primary/56" />
              </a>
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <a href={contact.wa()} target="_blank" rel="noreferrer">
              <Btn variant="secondary" size="sm" className="w-full"><MessageCircle size={15} /> واتساب</Btn>
            </a>
            <Link to="/contact">
              <Btn variant="outline" size="sm" className="w-full"><MapPin size={14} /> الموقع</Btn>
            </Link>
          </div>
        </div>
      </section>

      {/* أسئلة شائعة + سياسات */}
      <section className="mt-5 grid gap-2.5 md:grid-cols-3 md:items-start">
        <Accordion title="الأسئلة الشائعة" icon={HelpCircle} items={FAQ} />
        <Accordion title="سياسة الخصوصية" icon={ShieldCheck} items={PRIVACY} type="list" />
        <Accordion title="الشروط والأحكام" icon={ScrollText} items={TERMS} type="list" />
      </section>

      <footer className="mt-5 border-t border-primary/10 py-5 text-center text-[12px] text-primary/56">
        © {new Date().getFullYear()} معامل زويل للتحاليل الطبية — Zewail Lab
      </footer>
    </div>
  )
}
