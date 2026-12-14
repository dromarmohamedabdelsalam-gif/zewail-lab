import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SearchCheck, Search, ShieldCheck, CalendarPlus, ChevronDown, Loader2, AlertCircle } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { lookupOrder } from '../api'
import { arDate, periodOf } from '../constants'
import { Btn, Field, Input, Spinner, StatusPill, Empty } from '../components/ui'
import OrderDetails from '../components/OrderDetails'
import RateService from '../components/RateService'

export default function TrackPage() {
  const { data: myOrders, loading } = useLiveShared('orders', { order: '-createdAt' })
  const location = useLocation()
  const [number, setNumber] = useState(() => new URLSearchParams(location.search).get('n') || '')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [found, setFound] = useState(null)
  const [open, setOpen] = useState(null)

  async function search(e) {
    e.preventDefault()
    setError('')
    setFound(null)
    if (!number.trim() || !phone.trim()) {
      setError('أدخل رقم الطلب ورقم الهاتف المسجل في الحجز.')
      return
    }
    setBusy(true)
    try {
      const order = await lookupOrder(number, phone)
      if (!order) setError('لم نجد طلبًا مطابقًا. تأكد من رقم الطلب ورقم الهاتف كما تم إدخالهما في الحجز.')
      else { setFound(order); setOpen(null) }
    } catch (err) {
      setError(err?.code === 'SECRET_ATTEMPTS' ? 'محاولات كثيرة. حاول مرة أخرى بعد دقيقة.' : 'تعذر التحقق الآن، حاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  const orders = myOrders || []

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="rise">
        <h1 className="page-title font-display text-[22px] font-bold text-primary md:text-[28px]">متابعة طلبك</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-primary/70">
          أدخل رقم الطلب ورقم الهاتف لمعرفة حالة الزيارة، أو تابع الطلبات المحفوظة على هذا الجهاز مباشرة.
        </p>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[1.1fr_1fr]">
        <form onSubmit={search} className="card p-4">
          <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-primary"><SearchCheck size={16} className="text-secondary" /> بحث برقم الطلب</p>
          <div className="grid gap-2.5">
            <Field label="رقم الطلب">
              <Input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="ZL-000000-0000" />
            </Field>
            <Field label="رقم الهاتف المسجل">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="01xxxxxxxxx" />
            </Field>
          </div>
          {error ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-600">
              <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
            </p>
          ) : null}
          <Btn type="submit" className="mt-3 w-full" loading={busy} disabled={busy}>
            <Search size={16} /> عرض حالة الطلب
          </Btn>
          <p className="mt-2.5 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/56">
            <ShieldCheck size={13} className="mt-0.5 shrink-0" />
            بياناتك محمية: لا يمكن لأي شخص آخر الوصول إلى طلبك أو نتائجك بدون رقم الطلب ورقم هاتفك.
          </p>
        </form>

        <div className="card p-4">
          <p className="text-[13px] font-bold text-primary">طلباتي على هذا الجهاز</p>
          <p className="mt-1 text-[12px] leading-relaxed text-primary/62">
            الطلبات التي تم حجزها من هذا الهاتف تظهر تلقائيًا وتتحدث حالتها لحظيًا.
          </p>
          {loading ? <Spinner label="جارٍ التحميل…" /> : null}
          {!loading && !orders.length ? (
            <div className="mt-3 rounded-2xl border border-dashed border-primary/20 px-3 py-6 text-center">
              <p className="text-[13px] font-semibold text-primary/70">لا توجد طلبات محفوظة على هذا الجهاز</p>
              <Link to="/book" className="mt-2 inline-block">
                <Btn size="sm" variant="soft"><CalendarPlus size={14} /> احجز زيارة منزلية</Btn>
              </Link>
            </div>
          ) : null}
          <div className="mt-3 space-y-2">
            {orders.map((o) => {
              const isOpen = open === o.id
              return (
                <div key={o.id} className="rounded-2xl border border-primary/12">
                  <button onClick={() => setOpen(isOpen ? null : o.id)} className="flex w-full items-center gap-2 px-3 py-2.5 text-right">
                    <span className="min-w-0 flex-1">
                      <span className="num block text-[13px] font-bold text-primary">{o.orderNumber}</span>
                      <span className="block truncate text-[12px] text-primary/62">
                        {arDate(o.date)} · {periodOf(o.period).label}
                      </span>
                    </span>
                    <StatusPill status={o.status} />
                    <ChevronDown size={15} className={`shrink-0 text-primary/30 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-primary/8 px-3 py-3">
                      <OrderDetails order={o} />
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {found ? (
        <div className="mt-3">
          <div className="card p-4">
            <p className="mb-3 text-[13px] font-bold text-primary">نتيجة البحث</p>
            <OrderDetails order={found} />
          </div>
          {['ready', 'closed', 'delivered'].includes(found.status) ? (
            <RateService orderNumber={found.orderNumber} />
          ) : null}
        </div>
      ) : null}

      {!loading && !orders.length && !found ? (
        <div className="mt-3">
          <Empty
            icon={<SearchCheck size={22} />}
            title="متابعة كل خطوة"
            text="بمجرد تأكيد الحجز ستحصل على رقم طلب يمكنك من خلاله معرفة حالة الزيارة حتى تجهيز النتائج."
          />
        </div>
      ) : null}
    </div>
  )
}
