import React from 'react'
import { Check, Clock, MapPin, FlaskConical, Download, FileText, Stethoscope, Package, Users } from 'lucide-react'
import { STATUSES, statusOf, statusIndex, periodOf, money, arDate, timeOf, whatsappLink } from '../constants'
import { download } from '../lib/download'
import { Btn, StatusPill } from './ui'

export default function OrderDetails({ order, showResults = true }) {
  const idx = statusIndex(order.status)
  const current = statusOf(order.status)
  const tests = order.tests || []
  const patients = Array.isArray(order.patients) ? order.patients : []
  const multiPatients = patients.length > 1
  const updates = (Array.isArray(order.updates) ? order.updates : []).filter((u) => u && u.status)
  const hasResults = Boolean(order.resultsNote || order.resultsUrl || order.resultsAt)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="num font-display text-[15px] font-bold text-primary">{order.orderNumber}</p>
          <p className="text-[12px] text-primary/62">{order.patientName} · {order.phone}</p>
        </div>
        <StatusPill status={order.status} size="md" />
      </div>

      {/* progress */}
      {order.status === 'cancelled' ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-[13px] font-semibold leading-relaxed text-rose-700">
          تم إلغاء هذا الطلب. للاستفسار أو إعادة الحجز تواصل معنا عبر واتساب أو الهاتف.
        </div>
      ) : (
      <div className="rounded-2xl border border-primary/10 bg-white p-3.5">
        <p className="mb-2 text-[12px] font-bold text-primary/62">مراحل الطلب</p>
        <ol className="space-y-0">
          {STATUSES.filter((s) => s.key !== 'arrived' && s.key !== 'cancelled').map((s, i, arr) => {
            const done = STATUSES.findIndex((x) => x.key === s.key) <= idx
            const isNow = s.key === order.status
            return (
              <li key={s.key} className="relative flex gap-2.5 pb-2.5 last:pb-0">
                <span className="relative flex w-4 shrink-0 justify-center">
                  <span
                    className={`z-10 mt-1 flex h-3 w-3 items-center justify-center rounded-full border-2 ${
                      done ? 'border-secondary bg-secondary' : 'border-primary/20 bg-white'
                    }`}
                  />
                  {i < arr.length - 1 ? (
                    <span className={`absolute top-3 h-full w-0.5 ${done ? 'bg-secondary/40' : 'bg-primary/10'}`} />
                  ) : null}
                </span>
                <span className={`text-[13px] leading-tight ${isNow ? 'font-bold text-primary' : done ? 'font-semibold text-primary/70' : 'text-primary/35'}`}>
                  {s.label}
                  {isNow ? <span className="mr-1.5 text-[12px] font-bold text-secondary">— الآن</span> : null}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
      )}

      {updates.length ? (
        <div className="rounded-2xl border border-primary/10 bg-white p-3.5">
          <p className="mb-2 text-[12px] font-bold text-primary/62">تحديثات الطلب</p>
          <ul className="space-y-1.5">
            {updates.slice().reverse().map((u, i) => (
              <li key={`${u.status}-${u.at}-${i}`} className="flex items-start justify-between gap-3">
                <span className="flex items-start gap-1.5 text-[13px] font-semibold text-primary/75">
                  <Check size={13} className="mt-0.5 shrink-0 text-secondary" />
                  {statusOf(u.status).label}
                </span>
                <span className="num shrink-0 text-[12px] text-primary/56">{arDate(u.at)} · {timeOf(u.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-2xl border border-primary/10 bg-white p-3.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-primary/62"><Clock size={12} /> الموعد</p>
          <p className="text-[13px] font-semibold text-primary/80">{arDate(order.date)}</p>
          <p className="text-[12px] text-primary/66">{periodOf(order.period).label} ({periodOf(order.period).time})</p>
        </div>
        <div className="rounded-2xl border border-primary/10 bg-white p-3.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-primary/62"><MapPin size={12} /> عنوان الزيارة</p>
          <p className="text-[12px] leading-relaxed text-primary/70">{order.addressText || `${order.city} - ${order.area}`}</p>
        </div>
      </div>

      {multiPatients ? (
        <div className="rounded-2xl border border-primary/10 bg-white p-3.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-primary/62"><Users size={12} /> المرضى</p>
          <ul className="space-y-1">
            {patients.map((p, i) => (
              <li key={`${p.key || p.name}-${i}`} className="flex items-center justify-between gap-2 text-[13px] text-primary/70">
                <span>{p.name}</span>
                <span className="text-[12px] text-primary/62">
                  {p.age ? <span className="num">{p.age} سنة</span> : null}
                  {p.gender ? ` · ${p.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-2xl border border-primary/10 bg-white p-3.5">
        <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-primary/62"><FlaskConical size={12} /> التحاليل المطلوبة</p>
        {order.package?.name ? <p className="mb-1 text-[13px] font-bold text-secondary">باقة: {order.package.name}</p> : null}
        <ul className="space-y-1">
          {tests.map((t, i) => (
            <li key={`${t.id}-${i}`} className="flex items-center justify-between gap-2 text-[13px] text-primary/70">
              <span>
                {t.name}
                {multiPatients && t.patientName ? (
                  <span className="mr-1 text-[12px] text-primary/56">— {t.patientName}</span>
                ) : null}
              </span>
              {t.price ? <span className="num text-[12px] text-primary/62">{money(t.price)}</span> : null}
            </li>
          ))}
          {!tests.length && order.customTests ? <li className="text-[13px] text-primary/70">{order.customTests}</li> : null}
        </ul>
        {order.customTests && tests.length ? (
          <p className="mt-1 text-[12px] text-primary/66">ملاحظات التحاليل: {order.customTests}</p>
        ) : null}
        {order.prescriptionUrl ? (
          <a href={order.prescriptionUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-secondary">
            <FileText size={13} /> صورة طلب الطبيب المرفقة
          </a>
        ) : null}
        {order.notes ? <p className="mt-2 rounded-lg bg-primary/4 px-2.5 py-1.5 text-[12px] text-primary/70">ملاحظاتك: {order.notes}</p> : null}
        {order.total ? (
          <div className="mt-2 flex items-center justify-between border-t border-primary/8 pt-2">
            <span className="text-[12px] font-bold text-primary/60">الإجمالي التقديري</span>
            <span className="num text-[14px] font-bold text-primary">{money(order.total)}</span>
          </div>
        ) : null}
      </div>

      {showResults && hasResults ? (
        <div className="rounded-2xl border border-secondary/30 bg-secondary/6 p-3.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-secondary"><Stethoscope size={14} /> نتائج التحاليل</p>
          {order.resultsNote ? (
            <p className="whitespace-pre-line rounded-xl bg-white/80 p-2.5 text-[13px] leading-relaxed text-primary/75">{order.resultsNote}</p>
          ) : null}
          {order.resultsUrl ? (
            <Btn
              size="sm"
              variant="secondary"
              className="mt-2"
              onClick={() => download.saveFile(order.resultsUrl, `نتائج-${order.orderNumber}.pdf`)}
            >
              <Download size={14} /> تحميل تقرير النتائج
            </Btn>
          ) : null}
          {order.resultsAt ? <p className="mt-1.5 text-[12px] text-secondary/70">صدرت بتاريخ {arDate(order.resultsAt)}</p> : null}
        </div>
      ) : null}

      {showResults && !hasResults ? (
        <div className="rounded-2xl border border-primary/10 bg-white p-3 text-center text-[12px] text-primary/62">
          النتائج ستظهر هنا بمجرد اعتمادها من المعمل — ستُعلم بحالة الطلب «النتائج جاهزة».
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <a href={whatsappLink(`مرحبًا، أستفسر عن الطلب رقم ${order.orderNumber}`)} target="_blank" rel="noreferrer">
          <Btn size="sm" variant="soft">استفسار عبر واتساب</Btn>
        </a>
        {order.collectorName ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-primary/6 px-2.5 py-2 text-[12px] font-semibold text-primary/60">
            <Package size={13} /> مندوب الزيارة: {order.collectorName}
          </span>
        ) : null}
      </div>
    </div>
  )
}
