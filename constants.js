export const BRAND = {
  nameAr: 'معامل زويل للتحاليل الطبية',
  nameEn: 'Zewail Lab',
  service: 'خدمة سحب العينات من المنزل',
  logo: 'https://api.whacka.app/storage/v1/object/public/app-images/platform/chat/image/04aa855d-7026-4070-98a7-f6cb7397c716/422d08f1-889d-41ef-a218-5c1fd236dff6.png',
}

export const CONTACT = {
  address:
    'مدينة 6 أكتوبر – ميدان الحصري – أبراج الأمريكية 5 – مدخل البرج أمام بلبن – الدور الرابع بالأسنسير',
  landmark: 'ميدان الحصري – 6 أكتوبر',
  phones: ['01105286688', '01208390693', '01055970488'],
  whatsapp: '201105286688',
  coords: [29.9353, 30.9182],
  coverage: 'خدمة الزيارات المنزلية متاحة حاليًا في مدينة 6 أكتوبر والمناطق المجاورة لها.',
}

export const whatsappLink = (message) =>
  `https://wa.me/${toIntlPhone(CONTACT.whatsapp)}?text=${encodeURIComponent(message || 'مرحبًا، أرغب في حجز زيارة منزلية لسحب عينات التحاليل.')}`

/** رقم واتساب قابل للتغيير من لوحة التحكم — يستخدم الرقم الافتراضي إن لم يُحدَّد. */
export const waLink = (number, message) =>
  `https://wa.me/${toIntlPhone(number || CONTACT.whatsapp)}?text=${encodeURIComponent(
    message || 'مرحبًا، أرغب في حجز زيارة منزلية لسحب عينات التحاليل.',
  )}`

export const STATUSES = [
  { key: 'received', label: 'تم استلام الطلب', short: 'تم الاستلام', tone: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
  { key: 'review', label: 'جاري مراجعة الطلب', short: 'قيد المراجعة', tone: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  { key: 'contacting', label: 'جارٍ التواصل مع العميل', short: 'جارٍ التواصل', tone: 'bg-violet-50 text-violet-700 border-violet-200', dot: 'bg-violet-500' },
  { key: 'confirmed', label: 'تم تأكيد الحجز', short: 'تم التأكيد', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  { key: 'onway', label: 'المندوب في الطريق', short: 'في الطريق', tone: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' },
  { key: 'arrived', label: 'المندوب وصل للعنوان', short: 'وصل المندوب', tone: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' },
  { key: 'collected', label: 'تم سحب العينة', short: 'تم سحب العينة', tone: 'bg-teal-50 text-teal-700 border-teal-200', dot: 'bg-teal-500' },
  { key: 'lab', label: 'تم استلام العينات بالمعمل', short: 'بالمعمل', tone: 'bg-cyan-50 text-cyan-700 border-cyan-200', dot: 'bg-cyan-500' },
  { key: 'ready', label: 'النتائج جاهزة', short: 'النتائج جاهزة', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-600' },
  { key: 'closed', label: 'تم إغلاق الطلب', short: 'مكتمل', tone: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
  { key: 'cancelled', label: 'تم إلغاء الطلب', short: 'ملغي', tone: 'bg-rose-50 text-rose-600 border-rose-200', dot: 'bg-rose-500' },
]

/** اختصارات لوحة الحجوزات: جديد / جارٍ التواصل / تم التأكيد / مكتمل / ملغي */
export const BOOKING_QUICK = [
  { key: 'received', label: 'جديد' },
  { key: 'contacting', label: 'جارٍ التواصل' },
  { key: 'confirmed', label: 'تم التأكيد' },
  { key: 'closed', label: 'مكتمل' },
  { key: 'cancelled', label: 'ملغي' },
]

/** أسباب فشل إرسال تنبيه الحجز — تُعرض للمالك كما هي بدل رسالة عامة. */
export const ALERT_ERRORS = {
  NO_CONNECTION: 'لم يتم ربط واتساب المعمل بعد — أكمل ربط رقم واتساب الأعمال من كرت الربط في المحادثة، ثم اضغط «تحديث حالة الربط» هنا.',
  WINDOW_CLOSED: 'نافذة الـ24 ساعة مغلقة على واتساب: أرسل رسالة من هاتفك إلى رقم واتساب الأعمال لفتحها ثم تُستأنف التنبيهات.',
  TEMPLATE_NOT_ALLOWED: 'قالب الرسالة يحتاج موافقة، أو أرسل رسالة أولًا من هاتفك إلى رقم الأعمال.',
  TEMPLATE_UNAVAILABLE: 'القالب المطلوب غير متاح في حساب واتساب.',
  BAD_RECIPIENT: 'رقم استقبال التنبيهات غير صالح أو هو نفسه رقم واتساب الأعمال.',
  ACCOUNT_LIMITED: 'حساب واتساب قيد التفعيل لدى المزوّد — أكمل التفعيل ثم أعد المحاولة.',
  QUOTA_EXCEEDED: 'تم الوصول إلى الحد اليومي للإرسال.',
  RATE_LIMITED: 'محاولات إرسال كثيرة — أعد المحاولة بعد قليل.',
  WHATSAPP_PROVIDER: 'المزوّد رفض الإرسال — راجع حالة الحساب.',
  INVALID_NUMBER: 'رقم استقبال التنبيهات غير مكتمل أو غير صالح — اكتبه بصيغة دولية كاملة (مثال: 201012345678).',
  SEND_FAILED: 'تعذر إرسال التنبيه.',
}

/** أرقام الهاتف فقط. */
export const phoneDigits = (v) => String(v || '').replace(/\D/g, '')

/**
 * يحوّل رقمًا محليًا إلى الصيغة الدولية التي يقبلها واتساب.
 * الأرقام المصرية المحلية (01xxxxxxxxx أو 1xxxxxxxxx) تُصبح 201xxxxxxxxx،
 * والأرقام التي تبدأ بـ 00 تُحذف أصفارها. أي رقم آخر يُعاد كما هو.
 */
export const toIntlPhone = (value) => {
  let d = phoneDigits(value)
  if (!d) return ''
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('20')) return d
  if (d.startsWith('0')) return `20${d.slice(1)}`
  if (d.length === 10 && d.startsWith('1')) return `20${d}`
  return d
}

/**
 * ملاحظة عن رقم استقبال تنبيهات واتساب:
 * '' = يبدو سليمًا، أو نص يوضح المشكلة قبل الإرسال.
 */
export const alertNumberIssue = (value) => {
  const d = phoneDigits(value)
  if (!d) return 'اكتب رقم واتساب تستقبل عليه التنبيهات.'
  if (d.length > 17) return 'الرقم أطول من المعتاد — راجعه.'
  // رقم مصري محلي مكتمل — يُحوَّل تلقائيًا للصيغة الدولية عند الإرسال
  if (d.startsWith('01') && d.length === 11) return ''
  const intl = toIntlPhone(d)
  if (intl.startsWith('20')) {
    return intl.length === 12 ? '' : 'الرقم الدولي المصري 12 رقمًا يبدأ بـ 20 — يبدو ناقصًا رقمًا.'
  }
  if (intl.length < 11) return 'الرقم يبدو ناقصًا — اكتبه كاملًا بصيغة دولية (مثال: 201012345678).'
  if (intl.length > 15) return 'الرقم أطول من المعتاد — راجعه.'
  return ''
}

export const alertErrorLabel = (code) => ALERT_ERRORS[code] || (code ? `رمز الخطأ: ${code}` : '')

export const statusOf = (key) => STATUSES.find((s) => s.key === key) || STATUSES[0]
export const statusIndex = (key) => Math.max(0, STATUSES.findIndex((s) => s.key === key))

export const PERIODS = [
  { key: 'morning', label: 'الفترة الصباحية', time: '٩ ص – ١٢ م' },
  { key: 'noon', label: 'الفترة الظهرية', time: '١٢ م – ٤ م' },
  { key: 'evening', label: 'الفترة المسائية', time: '٤ م – ٩ م' },
]

export const periodOf = (key) => PERIODS.find((p) => p.key === key) || PERIODS[0]
export const SLOT_CAPACITY = 8

/** صيغة ساعة مقروءة للعميل: «14:30» ← «٢:٣٠ م» */
export const timeLabel = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':')
  const hour = Number(h)
  if (!h || Number.isNaN(hour)) return String(hhmm || '')
  const suffix = hour < 12 ? 'ص' : 'م'
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12}:${String(m || '00').padStart(2, '0')} ${suffix}`
}

export const CATEGORIES = [
  { key: 'blood', label: 'تحاليل الدم' },
  { key: 'sugar', label: 'تحاليل السكر' },
  { key: 'liver', label: 'وظائف الكبد' },
  { key: 'kidney', label: 'وظائف الكلى' },
  { key: 'lipids', label: 'تحاليل الدهون' },
  { key: 'thyroid', label: 'الغدة الدرقية' },
  { key: 'vitamins', label: 'الفيتامينات' },
  { key: 'hormones', label: 'الهرمونات' },
  { key: 'immunity', label: 'تحاليل المناعة' },
  { key: 'infection', label: 'تحاليل العدوى' },
  { key: 'tumor', label: 'تحاليل الأورام' },
  { key: 'kids', label: 'تحاليل الأطفال' },
  { key: 'other', label: 'تحاليل أخرى' },
]

export const categoryLabel = (key) => (CATEGORIES.find((c) => c.key === key) || {}).label || 'تحاليل أخرى'

export const FEATURES = [
  { icon: 'Home', title: 'سحب العينات من المنزل', text: 'مندوب متخصص يأتي إليك في الموعد المتفق عليه.' },
  { icon: 'Clock', title: 'توفير الوقت والمجهود', text: 'لا انتظار ولا مواصلات، الخدمة في مكانك.' },
  { icon: 'Zap', title: 'حجز سهل وسريع', text: 'خمس خطوات بسيطة ويصلك تأكيد الطلب.' },
  { icon: 'Award', title: 'خدمة احترافية', text: 'أدوات معقمة وسحب آمن على يد فريق مدرب.' },
  { icon: 'BellRing', title: 'متابعة حالة الطلب', text: 'تابع كل مرحلة حتى تجهيز النتائج.' },
  { icon: 'Lock', title: 'سرية وخصوصية تامة', text: 'بياناتك ونتائجك لا تظهر إلا لك.' },
]

export const money = (n) => `${Number(n || 0).toLocaleString('en-US')} ج.م`

/**
 * A price only counts once the lab approves it from the control panel.
 * Rows saved before approval (trial data) carry a price but no priceSet flag,
 * so they are never shown to a customer as a real price.
 */
export const priceOf = (row) => {
  const p = Number(row?.price)
  return row?.priceSet === true && p > 0 ? p : null
}

export const priceLabel = (row) => {
  const p = priceOf(row)
  return p === null ? 'السعر بعد المراجعة' : money(p)
}

export const isPublishedPackage = (pkg) => Boolean(pkg) && pkg.active !== false && priceOf(pkg) !== null

export const arDate = (iso) => {
  if (!iso) return ''
  try {
    const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso)
    return d.toLocaleDateString('ar-EG-u-nu-latn', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: iso.length <= 10 ? undefined : 'Africa/Cairo',
    })
  } catch {
    return iso
  }
}

// كل الأوقات المعروضة (سجلات، اختبارات، نتائج) بتوقيت القاهرة دائمًا،
// مهما كان إعداد المنطقة الزمنية على جهاز من يفتح اللوحة.
export const CLINIC_TZ = 'Africa/Cairo'

export const timeOf = (iso) => {
  try {
    return new Date(iso).toLocaleTimeString('ar-EG-u-nu-latn', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: CLINIC_TZ,
    })
  } catch {
    return ''
  }
}

export const todayISO = () => {
  const d = new Date()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export const STATUS_FLOW = ['received', 'review', 'contacting', 'confirmed', 'onway', 'arrived', 'collected', 'lab', 'ready', 'closed']

/** حالات طلب الاستشارة الطبية */
export const CONSULT_STATUSES = [
  { key: 'new', label: 'طلب جديد', tone: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
  { key: 'review', label: 'جاري المراجعة', tone: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  { key: 'replied', label: 'تم الرد', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-600' },
  { key: 'awaiting', label: 'في انتظار رد العميل', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  { key: 'closed', label: 'تم إغلاق الاستشارة', tone: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
]

export const consultStatusOf = (key) => CONSULT_STATUSES.find((s) => s.key === key) || CONSULT_STATUSES[0]

/** صلاحيات الفريق: مالك التطبيق (كل الصلاحيات) ثم مدير المعمل ثم موظف سحب العينات. */
export const ROLES = [
  { name: 'manager', label: 'مدير المعمل (صلاحيات كاملة)', admin: true },
  { name: 'collector', label: 'موظف سحب العينات (زياراته فقط)', powers: [] },
]
