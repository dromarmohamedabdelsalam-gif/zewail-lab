import React from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Target, HeartHandshake, Microscope, Clock, MapPin, MessageCircle, CalendarPlus } from 'lucide-react'
import { BRAND } from '../constants'
import { useContact } from '../hooks/useContact'
import { Btn, Logo } from '../components/ui'

const VALUES = [
  { icon: Target, t: 'دقة في النتائج', d: 'أجهزة حديثة ومراجعة داخلية لكل تحليل قبل اعتماد النتيجة.' },
  { icon: ShieldCheck, t: 'خصوصية مطلقة', d: 'بيانات المرضى ونتائجهم لا تُعرض إلا لصاحب الطلب.' },
  { icon: Clock, t: 'التزام بالمواعيد', d: 'زيارة منزلية في الفترة التي تختارها مع إشعار عند تغير الحالة.' },
  { icon: HeartHandshake, t: 'اهتمام بالمريض', d: 'فريق مدرب على التعامل مع الأطفال وكبار السن وسحب آمن.' },
]

export default function AboutPage() {
  const contact = useContact()
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-4 md:px-8 md:pt-8">
      <section className="rise card overflow-hidden p-0">
        <div className="relative premium-navy px-5 py-7 text-white md:px-8 md:py-10">
          <div className="lab-grid absolute inset-0 opacity-30" />
          <div className="relative flex flex-col items-center gap-4 text-center">
            <div className="rounded-3xl border border-[#C5A66A]/45 bg-white p-2.5 shadow-xl">
              <Logo size={80} rounded={false} />
            </div>
            <div>
              <h1 className="font-display text-[21px] font-bold md:text-[27px]">{BRAND.nameAr}</h1>
              <p className="num mt-1 text-[12px] font-semibold tracking-[.26em] text-[#B8DCD2]/65">ZEWAIL LAB</p>
              <div className="mx-auto mt-2 h-px w-12 bg-[#C5A66A]/60" />
              <p className="mx-auto mt-2 max-w-xl text-[13px] leading-relaxed text-white/75">
                معامل تحاليل طبية متكاملة تقدم خدمة سحب العينات من المنزل بمعايير مهنية عالية،
                لتصبح التحاليل جزءًا سهلًا من رعايتك الصحية دون عناء التنقل والانتظار.
              </p>
            </div>
          </div>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2 md:gap-6 md:p-8">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-primary">رسالتنا</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-primary/65">
              نؤمن أن التحليل الطبي يبدأ من راحة المريض وثقته. لذلك بنينا خدمة زيارة منزلية بسيطة:
              تحجز في دقائق، يصل إليك مندوب متخصص بأدوات معقمة، وتصلك النتيجة معتمدة وآمنة.
              نحرص على الدقة في كل مرحلة — من سحب العينة حتى تسليم التقرير.
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-primary/65">
              خدمتنا متاحة للأفراد والأسر في مدينة 6 أكتوبر والمناطق المجاورة، مع إمكانية سحب عينات
              لأكثر من مريض في الزيارة الواحدة، ورفع صورة طلب الطبيب بدلًا من كتابة أسماء التحاليل.
            </p>
          </div>
          <div className="rounded-2xl border border-primary/10 bg-primary/3 p-4">
            <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-primary"><Microscope size={16} className="text-secondary" /> ما يميز زيارتنا المنزلية</p>
            <ul className="space-y-1.5 text-[13px] leading-relaxed text-primary/65">
              <li>• أدوات سحب معقمة تُستخدم مرة واحدة.</li>
              <li>• نقل العينات للمعمل في ظروف مناسبة للحفاظ على دقتها.</li>
              <li>• تعليمات تحضير واضحة قبل الزيارة (صيام / توقيت العينة).</li>
              <li>• متابعة حالة الطلب عبر رقم الطلب في أي وقت.</li>
              <li>• إمكانية إضافة أكثر من مريض في نفس الزيارة.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {VALUES.map((v) => (
          <div key={v.t} className="card flex items-start gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <v.icon size={18} />
            </span>
            <div>
              <p className="font-display text-[14px] font-bold text-primary">{v.t}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-primary/70">{v.d}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-display text-[16px] font-semibold text-primary">مكان المعمل</h2>
        <p className="mt-2 flex items-start gap-2 text-[13px] leading-relaxed text-primary/65">
          <MapPin size={15} className="mt-0.5 shrink-0 text-secondary" /> {contact.address}
        </p>
        <p className="mt-1.5 text-[12px] text-primary/62">{contact.coverage}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/book"><Btn size="sm"><CalendarPlus size={15} /> احجز زيارة منزلية</Btn></Link>
          <a href={contact.wa()} target="_blank" rel="noreferrer"><Btn size="sm" variant="secondary"><MessageCircle size={15} /> واتساب</Btn></a>
          <Link to="/contact"><Btn size="sm" variant="outline">تواصل معنا</Btn></Link>
        </div>
      </section>

      <p className="mb-4 mt-4 text-center text-[12px] leading-relaxed text-primary/56">
        النتائج تُعرض لصاحب الطلب فقط بعد التحقق من رقم الطلب ورقم الهاتف — حفاظًا على سرية بيانات المرضى.
      </p>
    </div>
  )
}
