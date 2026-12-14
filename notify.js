/**
 * تنبيهات المعمل — إرسال حقيقي (لا واجهة شكلية):
 *
 * 1) واتساب فوري لحظة الحدث، عبر رقم واتساب الأعمال الذي يربطه المالك.
 * 2) بريد إلكتروني احتياطي يعمل على السيرفر (trigger) حتى لو أُغلق المتصفح.
 *
 * الأحداث المغطاة: زيارة منزلية جديدة، حجز موعد بالمعمل، استشارة/حالة جديدة،
 * إلغاء حجز، وتعديل موعد الحجز.
 *
 * كل محاولة إرسال تُسجّل نتيجتها (sent / failed + رمز سبب الفشل) على صف الحدث
 * نفسه، فتظهر للمالك في لوحة التحكم ولا يبقى أي فشل صامت.
 */
import { db } from './lib/db'
import { whatsapp } from './lib/whatsapp'
import { triggers } from './lib/triggers'
import { team } from './lib/team'
import { getSettings, saveSettings } from './api'
import { sendWhatsappLogged, sendEmailLogged } from './notiflog'
import { arDate, periodOf, toIntlPhone } from './constants'

const digits = (v) => String(v || '').replace(/\D/g, '')

/**
 * يجهّز رقم استقبال التنبيهات: يعيد { to, issue }.
 * issue = '' جاهز للإرسال · 'unset' لا رقم مضبوط · 'invalid' رقم غير صالح
 * (لا نحاول إرسالًا محكومًا بالفشل فنربك المالك برمز خطأ غامض).
 */
function alertTarget(raw) {
  const d = digits(raw)
  if (!d) return { to: '', issue: 'unset' }
  // الرقم المحلي (01xxxxxxxxx) غير صالح لواجهة واتساب — يُحوَّل للصيغة الدولية
  const to = toIntlPhone(d)
  if (to.length < 11 || to.length > 15) return { to, issue: 'invalid' }
  return { to, issue: '' }
}

/**
 * محاولة إرسال واحدة على واتساب — كل محاولة تُسجَّل صفًا في سجل الإشعارات.
 * تُرجع { waStatus, waError } لتُدمج في صف الحدث (توافقًا مع الشاشات الحالية).
 * لا ترمي استثناءً أبدًا: فشل التنبيه لا يجب أن يُفقد الحجز.
 */
async function deliverWhatsapp({ text, key, settings, event, refType, refNumber, name }) {
  const wa = alertTarget(settings?.alertWhatsapp)
  if (wa.issue) {
    await sendWhatsappLogged({ to: '', text, key, event, refType, refNumber, name })
    return {
      waStatus: wa.issue === 'invalid' ? 'failed' : 'unset',
      waError: wa.issue === 'invalid' ? 'INVALID_NUMBER' : '',
    }
  }
  const res = await sendWhatsappLogged({ to: wa.to, text, key, event, refType, refNumber, name })
  const ok = res.status === 'sent' || res.status === 'delivered'
  return { waStatus: ok ? 'sent' : 'failed', waError: ok ? '' : (res.code || 'SEND_FAILED') }
}

/**
 * البريد الاحتياطي — القناة التي تعمل حتى لو كان واتساب غير مربوط أو فاشلًا.
 * عند تفعيل تنبيه السيرفر لهذا الحدث لا نُرسل من المتصفح (تفاديًا للتكرار)،
 * وتُسجَّل المحاولة كـ «لم يُرسل» مع سببها الصريح بدل أن تختفي بلا أثر.
 */
async function deliverBackupEmail({ settings, key, event, refType, refNumber, name, subject, body }) {
  const mailTo = String(settings?.alertEmail || '').trim()
  if (!mailTo) return { emailStatus: 'unset', emailError: '' }
  const mailKey = `${key}-mail`
  if (settings?.emailTriggerOn) {
    await sendEmailLogged({
      to: mailTo, subject, body, key: mailKey, event, refType, refNumber, name, skipReason: 'SERVER_TRIGGER',
    })
    return { emailStatus: 'server', emailError: '' }
  }
  const res = await sendEmailLogged({ to: mailTo, subject, body, key: mailKey, event, refType, refNumber, name })
  if (res.ok) return { emailStatus: 'sent', emailError: '' }
  if (res.status === 'skipped') return { emailStatus: 'unset', emailError: res.code || '' }
  return { emailStatus: 'failed', emailError: res.code || 'SEND_FAILED' }
}

/** نص التنبيه الذي يصل لإدارة المعمل على واتساب. */
export function buildOrderAlert(order) {
  const p = periodOf(order.period)
  const tests = order.testsText
    || (Array.isArray(order.tests) && order.tests.length ? order.tests.map((t) => t.name).join('، ') : '')
    || order.customTests
    || 'لم يحدد العميل التحاليل'
  const patients = Array.isArray(order.patients) ? order.patients : []
  const lines = [
    '🔔 حجز زيارة منزلية جديد',
    `رقم الحجز: ${order.orderNumber}`,
  ]
  if (patients.length > 1) {
    lines.push(`عدد المرضى: ${patients.length}`)
    patients.forEach((pt, i) => {
      lines.push(`  ${i + 1}) ${pt.name}${pt.age ? ` — ${pt.age} سنة` : ''}${pt.gender ? ` — ${pt.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}`)
    })
  } else {
    lines.push(`المريض: ${order.patientName}${order.age ? ` — ${order.age} سنة` : ''}${order.gender ? ` — ${order.gender === 'male' ? 'ذكر' : 'أنثى'}` : ''}`)
  }
  lines.push(`الهاتف: ${order.phone}`)
  if (order.whatsapp && digits(order.whatsapp) !== digits(order.phone)) lines.push(`واتساب: ${order.whatsapp}`)
  lines.push(`التحاليل: ${tests}`)
  if (order.package?.name) lines.push(`الباقة: ${order.package.name}`)
  lines.push(`العنوان: ${order.addressText || `${order.gov || ''} ${order.city || ''} ${order.area || ''}`}`)
  if (order.lat && order.lng) lines.push(`الموقع: https://www.google.com/maps/search/?api=1&query=${order.lat},${order.lng}`)
  lines.push(`الموعد: ${arDate(order.date)} — ${p.label} (${p.time})`)
  if (order.prescriptionUrl) lines.push('مرفق: صورة طلب الطبيب')
  if (order.notes) lines.push(`ملاحظات: ${order.notes}`)
  lines.push('', 'من تطبيق معامل زويل للتحاليل الطبية')
  return lines.join('\n')
}

/** رسالة البريد الاحتياطية التي يرسلها السيرفر لحظة الحجز. */
export const ORDER_EMAIL_SUBJECT = 'حجز زيارة منزلية جديد — {{orderNumber}}'
export const ORDER_EMAIL_BODY = [
  'وصلك حجز زيارة منزلية جديد من تطبيق معامل زويل.',
  '',
  'رقم الحجز: {{orderNumber}}',
  'المريض: {{patientName}}',
  'عدد المرضى: {{patientsCount}}',
  'الهاتف: {{phone}}',
  'واتساب: {{whatsapp}}',
  'التحاليل: {{testsText}}',
  'العنوان: {{addressText}}',
  'الموعد: {{date}} — {{periodLabel}}',
  'ملاحظات: {{notes}}',
].join('\n')

/**
 * يرسل تنبيه الحجز فورًا (واتساب) + يسجّل نتيجة كل قناة على الطلب.
 * لا يرمي استثناءً أبدًا: فشل التنبيه لا يجب أن يُفقد الحجز.
 */
export async function sendBookingAlerts(order) {
  let settings = null
  try { settings = await getSettings() } catch { settings = null }

  const patch = await deliverWhatsapp({
    text: buildOrderAlert(order),
    key: `order-${order.orderNumber}-admin-alert`,
    settings,
    event: 'order',
    refType: 'order',
    refNumber: order.orderNumber,
    name: order.patientName,
  })
  patch.waAt = new Date().toISOString()

  Object.assign(patch, await deliverBackupEmail({
    settings,
    key: `order-${order.orderNumber}-admin`,
    event: 'order',
    refType: 'order',
    refNumber: order.orderNumber,
    name: order.patientName,
    subject: `حجز زيارة منزلية جديد — ${order.orderNumber}`,
    body: buildOrderAlert(order),
  }))

  try {
    await db.updateShared('orders', order.orderNumber, patch)
  } catch { /* تسجيل النتيجة تحسين إضافي — الحجز محفوظ بالفعل */ }
  return patch
}

/** نسخة غير معطِّلة لواجهة الحجز: تُطلق التنبيه دون انتظار النتيجة. */
export function notifyNewOrder(order) {
  return sendBookingAlerts(order).catch(() => ({}))
}

// ── تنبيه حجز موعد بالمعمل (نظام مستقل عن الزيارات المنزلية) ───────────────

export function buildClinicAlert(b) {
  const lines = [
    '🔔 حجز موعد جديد بالمعمل',
    `رقم الحجز: ${b.bookingNumber}`,
    `المريض: ${b.patientName}`,
    `الهاتف: ${b.phone}`,
    `التحاليل: ${b.testsText || 'لم يحدد العميل التحاليل'}`,
    `الموعد: ${b.dateLabel || b.date} — ${b.timeLabel || b.time}`,
  ]
  if (b.notes) lines.push(`ملاحظات: ${b.notes}`)
  lines.push('', 'حجز داخل مقر المعمل — من تطبيق معامل زويل للتحاليل الطبية')
  return lines.join('\n')
}

export const CLINIC_EMAIL_SUBJECT = 'حجز موعد بالمعمل جديد — {{bookingNumber}}'
export const CLINIC_EMAIL_BODY = [
  'وصلك حجز موعد جديد داخل المعمل من تطبيق معامل زويل.',
  '',
  'رقم الحجز: {{bookingNumber}}',
  'المريض: {{patientName}}',
  'الهاتف: {{phone}}',
  'التحاليل: {{testsText}}',
  'الموعد: {{dateLabel}} — {{timeLabel}}',
  'ملاحظات: {{notes}}',
].join('\n')

/** يرسل تنبيه الحجز (واتساب فوري + بريد احتياطي) ويسجّل نتيجة كل قناة على الحجز. */
export async function sendClinicAlerts(booking) {
  let settings = null
  try { settings = await getSettings() } catch { settings = null }

  const patch = await deliverWhatsapp({
    text: buildClinicAlert(booking),
    key: `clinic-${booking.bookingNumber}-admin-alert`,
    settings,
    event: 'clinic',
    refType: 'clinicBooking',
    refNumber: booking.bookingNumber,
    name: booking.patientName,
  })
  patch.waAt = new Date().toISOString()

  Object.assign(patch, await deliverBackupEmail({
    settings,
    key: `clinic-${booking.bookingNumber}-admin`,
    event: 'clinic',
    refType: 'clinicBooking',
    refNumber: booking.bookingNumber,
    name: booking.patientName,
    subject: `حجز موعد بالمعمل جديد — ${booking.bookingNumber}`,
    body: buildClinicAlert(booking),
  }))

  try {
    await db.updateShared('clinicBookings', booking.bookingNumber, patch)
  } catch { /* تسجيل النتيجة تحسين إضافي — الحجز محفوظ بالفعل */ }
  return patch
}

/** نسخة غير معطِّلة لواجهة الحجز. */
export function notifyNewClinicBooking(booking) {
  return sendClinicAlerts(booking).catch(() => ({}))
}

// ── إلغاء حجز / تعديل موعد حجز ────────────────────────────────────────────

const KIND_LABEL = {
  cancelled: 'إلغاء حجز',
  rescheduled: 'تعديل موعد الحجز',
}

/** نص تنبيه تغيير حالة/موعد حجز (زيارة منزلية أو موعد بالمعمل). */
export function buildStatusAlert({ kind, refNumber, patientName, phone, from, to, by }) {
  const lines = [`🔔 ${KIND_LABEL[kind] || 'تحديث حجز'}`, `رقم الحجز: ${refNumber}`]
  if (patientName) lines.push(`المريض: ${patientName}`)
  if (phone) lines.push(`الهاتف: ${phone}`)
  if (from) lines.push(`${kind === 'cancelled' ? 'الموعد الملغى' : 'الموعد السابق'}: ${from}`)
  if (to) lines.push(`الموعد الجديد: ${to}`)
  if (by) lines.push(`بواسطة: ${by}`)
  lines.push('', 'من تطبيق معامل زويل للتحاليل الطبية')
  return lines.join('\n')
}

/**
 * تنبيه إلغاء أو تعديل موعد زيارة منزلية — يُستدعى بعد تحديث الصف فعليًا.
 * يحترم مفتاح التشغيل في الإعدادات (alertOnCancel / alertOnReschedule).
 */
export async function notifyOrderStatus(order, kind, extra = {}) {
  let settings = null
  try { settings = await getSettings() } catch { settings = null }
  if (kind === 'cancelled' && settings?.alertOnCancel === false) return { skipped: true }
  if (kind === 'rescheduled' && settings?.alertOnReschedule === false) return { skipped: true }

  const from = extra.from || (kind === 'cancelled'
    ? `${arDate(order.date)} — ${periodOf(order.period).label}`
    : '')
  const to = extra.to || ''
  const alertText = buildStatusAlert({
    kind,
    refNumber: order.orderNumber,
    patientName: order.patientName,
    phone: order.phone,
    from,
    to,
    by: extra.by || 'المعمل',
  })
  const key = `order-${order.orderNumber}-${kind}-${Date.now()}`
  const patch = await deliverWhatsapp({
    text: alertText,
    key,
    settings,
    event: kind,
    refType: 'order',
    refNumber: order.orderNumber,
    name: order.patientName,
  })
  patch.waAt = new Date().toISOString()
  patch.lastAlertKind = kind
  Object.assign(patch, await deliverBackupEmail({
    settings,
    key: `order-${order.orderNumber}-${kind}`,
    event: kind,
    refType: 'order',
    refNumber: order.orderNumber,
    name: order.patientName,
    subject: `${kind === 'cancelled' ? 'إلغاء حجز زيارة منزلية' : 'تعديل موعد زيارة منزلية'} — ${order.orderNumber}`,
    body: alertText,
  }))
  try { await db.updateShared('orders', order.id, patch) } catch { /* تسجيل النتيجة تحسين إضافي */ }
  return patch
}

/** تنبيه إلغاء أو تعديل موعد حجز بالمعمل. */
export async function notifyClinicStatus(booking, kind, extra = {}) {
  let settings = null
  try { settings = await getSettings() } catch { settings = null }
  if (kind === 'cancelled' && settings?.alertOnCancel === false) return { skipped: true }
  if (kind === 'rescheduled' && settings?.alertOnReschedule === false) return { skipped: true }

  const from = extra.from || (booking.dateLabel || booking.date
    ? `${booking.dateLabel || arDate(booking.date)} — ${booking.timeLabel || booking.time || ''}`
    : '')
  const to = extra.to || ''
  const alertText = buildStatusAlert({
    kind,
    refNumber: booking.bookingNumber,
    patientName: booking.patientName,
    phone: booking.phone,
    from,
    to,
    by: extra.by || 'المعمل',
  })
  const patch = await deliverWhatsapp({
    text: alertText,
    key: `clinic-${booking.bookingNumber}-${kind}-${Date.now()}`,
    settings,
    event: kind,
    refType: 'clinicBooking',
    refNumber: booking.bookingNumber,
    name: booking.patientName,
  })
  patch.waAt = new Date().toISOString()
  patch.lastAlertKind = kind
  Object.assign(patch, await deliverBackupEmail({
    settings,
    key: `clinic-${booking.bookingNumber}-${kind}`,
    event: kind,
    refType: 'clinicBooking',
    refNumber: booking.bookingNumber,
    name: booking.patientName,
    subject: `${kind === 'cancelled' ? 'إلغاء حجز موعد بالمعمل' : 'تعديل موعد حجز بالمعمل'} — ${booking.bookingNumber}`,
    body: alertText,
  }))
  try { await db.updateShared('clinicBookings', booking.id, patch) } catch { /* تحسين إضافي */ }
  return patch
}

// ── استشارة / حالة جديدة من طبيب أو عيادة ──────────────────────────────────

export function buildConsultAlert(c) {
  const lines = [
    '🔔 استشارة / حالة جديدة من طبيب أو عيادة',
    `رقم الاستشارة: ${c.consultNumber}`,
    `الاسم: ${c.name}`,
    `الهاتف: ${c.phone}`,
  ]
  if (c.whatsapp && digits(c.whatsapp) !== digits(c.phone)) lines.push(`واتساب: ${c.whatsapp}`)
  lines.push(`السؤال: ${String(c.question || '').slice(0, 400)}`)
  if (c.doctorRequestUrl) lines.push('مرفق: صورة طلب الطبيب')
  if (c.resultUrl) lines.push('مرفق: صورة نتيجة تحليل')
  if (c.notes) lines.push(`ملاحظات: ${String(c.notes).slice(0, 200)}`)
  lines.push('', 'من تطبيق معامل زويل للتحاليل الطبية')
  return lines.join('\n')
}

export const CONSULT_EMAIL_SUBJECT = 'استشارة طبية جديدة — {{consultNumber}}'
export const CONSULT_EMAIL_BODY = [
  'وصلك طلب استشارة طبية جديد من تطبيق معامل زويل.',
  '',
  'رقم الاستشارة: {{consultNumber}}',
  'الاسم: {{name}}',
  'الهاتف: {{phone}}',
  'السؤال: {{question}}',
  'ملاحظات: {{notes}}',
].join('\n')

/** تنبيه استشارة جديدة — واتساب فوري + بريد احتياطي، ويُسجَّل على صف الاستشارة. */
export async function notifyNewConsultation(consult) {
  let settings = null
  try { settings = await getSettings() } catch { settings = null }
  if (settings?.alertOnConsult === false) return { skipped: true }

  const patch = await deliverWhatsapp({
    text: buildConsultAlert(consult),
    key: `consult-${consult.consultNumber}-admin-alert`,
    settings,
    event: 'consult',
    refType: 'consultation',
    refNumber: consult.consultNumber,
    name: consult.name,
  })
  patch.waAt = new Date().toISOString()

  Object.assign(patch, await deliverBackupEmail({
    settings,
    key: `consult-${consult.consultNumber}-admin`,
    event: 'consult',
    refType: 'consultation',
    refNumber: consult.consultNumber,
    name: consult.name,
    subject: `استشارة طبية جديدة — ${consult.consultNumber}`,
    body: buildConsultAlert(consult),
  }))

  try { await db.updateShared('consultations', consult.consultNumber, patch) } catch { /* تحسين إضافي */ }
  return patch
}

export function notifyConsultation(consult) {
  return notifyNewConsultation(consult).catch(() => ({}))
}

// ── التحقق الحقيقي من ربط واتساب ──────────────────────────────────────────

/**
 * اختبار إرسال حقيقي: لا يُعتبر الرقم «متحققًا» إلا بعد نجاح رسالة فعلية.
 * يسجّل { waTestAt, waTestError, waVerifiedAt } في الإعدادات ويعيد النتيجة.
 */
export async function verifyWhatsapp(to) {
  const target = alertTarget(to)
  const stamp = new Date().toISOString()
  if (target.issue) {
    const patch = { waTestAt: stamp, waTestError: target.issue === 'invalid' ? 'INVALID_NUMBER' : 'UNSET', waVerifiedAt: '' }
    try { await saveSettings(patch) } catch { /* الإعدادات قد تكون لمالك فقط */ }
    return { ok: false, code: patch.waTestError }
  }
  const testText = [
    '✅ تم ربط واتساب معامل زويل بنجاح',
    '',
    'هذه رسالة اختبار حقيقية من تطبيق معامل زويل. من الآن يصل تنبيه كل حجز جديد على هذا الرقم.',
    'للتنبيهات الفورية أبقِ نافذة المحادثة مفتوحة بإرسال رسالة من هاتفك إلى رقم واتساب الأعمال.',
  ].join('\n')

  const res = await sendWhatsappLogged({
    to: target.to,
    text: testText,
    key: `wa-verify-${Date.now()}`,
    event: 'test',
    refType: 'settings',
    refNumber: 'wa-test',
    name: 'اختبار ربط واتساب',
  })
  if (!res.ok) {
    try { await saveSettings({ waTestAt: stamp, waTestError: res.code || 'SEND_FAILED', waVerifiedAt: '' }) } catch { /* ignore */ }
    return { ok: false, code: res.code || 'SEND_FAILED', logId: res.id }
  }
  const conn = await whatsapp.isConnected().catch(() => ({ connected: false }))
  try {
    await saveSettings({
      waTestAt: stamp,
      waTestError: '',
      waVerifiedAt: stamp,
      waVerifiedNumber: target.to,
      waConnectedNumber: conn?.number || '',
    })
  } catch { /* ignore */ }
  return { ok: true, code: '' }
}

// ── تنبيهات السيرفر (تعمل حتى لو أُغلق المتصفح) ────────────────

const ALERT_COLLECTIONS = ['orders', 'clinicBookings', 'consultations']

export async function listOrderTriggers() {
  const all = await triggers.list()
  return (Array.isArray(all) ? all : []).filter((t) => ALERT_COLLECTIONS.includes(t.collection))
}

/** مصادر التنبيه: الزيارة المنزلية + الحجز داخل المعمل + الاستشارات */
const ALERT_SOURCES = [
  {
    collection: 'orders',
    subject: ORDER_EMAIL_SUBJECT,
    body: ORDER_EMAIL_BODY,
    pushTitle: 'حجز زيارة منزلية جديد',
    pushBody: '{{patientName}} — {{orderNumber}} · {{date}}',
  },
  {
    collection: 'clinicBookings',
    subject: CLINIC_EMAIL_SUBJECT,
    body: CLINIC_EMAIL_BODY,
    pushTitle: 'حجز موعد جديد بالمعمل',
    pushBody: '{{patientName}} — {{bookingNumber}} · {{dateLabel}} {{timeLabel}}',
  },
  {
    collection: 'consultations',
    subject: CONSULT_EMAIL_SUBJECT,
    body: CONSULT_EMAIL_BODY,
    pushTitle: 'استشارة طبية جديدة',
    pushBody: '{{name}} — {{consultNumber}}',
  },
]

/** أحداث التغيير التي يجب أن تصل للإدارة حتى والتطبيق مغلق */
const STATUS_SOURCES = [
  {
    collection: 'orders',
    when: { status: 'cancelled' },
    subject: 'إلغاء حجز زيارة منزلية — {{orderNumber}}',
    body: 'تم إلغاء الحجز {{orderNumber}} للمريض {{patientName}} ({{phone}}). الموعد كان {{date}} — {{periodLabel}}.',
    pushTitle: 'إلغاء حجز زيارة منزلية',
    pushBody: '{{patientName}} — {{orderNumber}}',
  },
  {
    collection: 'clinicBookings',
    when: { status: 'cancelled' },
    subject: 'إلغاء حجز موعد بالمعمل — {{bookingNumber}}',
    body: 'تم إلغاء الحجز {{bookingNumber}} للمريض {{patientName}} ({{phone}}). الموعد كان {{dateLabel}} — {{timeLabel}}.',
    pushTitle: 'إلغاء حجز موعد بالمعمل',
    pushBody: '{{patientName}} — {{bookingNumber}}',
  },
]

/**
 * يُفعّل تنبيهات السيرفر: بريد + إشعار هاتف لكل حجز جديد (من الثلاثة أنواع)
 * ولحظة إلغاء أي حجز. يعيد { ids, pushIds, emailError, pushError }.
 */
export async function activateServerAlerts() {
  const settings = await getSettings()
  const mailTo = String(settings.alertEmail || '').trim()
  const ids = []
  const pushIds = []
  const out = { ids, pushIds, emailError: '', pushError: '', sources: ALERT_SOURCES.map((s) => s.collection) }

  if (mailTo) {
    for (const src of ALERT_SOURCES) {
      try {
        const t = await triggers.create({
          collection: src.collection,
          on: ['insert'],
          action: 'email',
          to: [mailTo],
          subject: src.subject,
          body: src.body,
        })
        if (t?.id) ids.push(t.id)
      } catch (err) {
        out.emailError = err?.code || 'EMAIL_TRIGGER_FAILED'
      }
    }
    if (settings.alertOnCancel !== false) {
      for (const src of STATUS_SOURCES) {
        try {
          const t = await triggers.create({
            collection: src.collection,
            on: ['update'],
            when: src.when,
            action: 'email',
            to: [mailTo],
            subject: src.subject,
            body: src.body,
          })
          if (t?.id) ids.push(t.id)
        } catch (err) {
          out.emailError = err?.code || 'EMAIL_TRIGGER_FAILED'
        }
      }
    }
  } else {
    out.emailError = 'NO_EMAIL'
  }

  try {
    const gid = await team.groupId()
    if (gid) {
      for (const src of ALERT_SOURCES) {
        try {
          const t = await triggers.create({
            collection: src.collection,
            on: ['insert'],
            action: 'push',
            title: src.pushTitle,
            body: src.pushBody,
            url: '#/admin',
            target: { groupId: gid },
          })
          if (t?.id) pushIds.push(t.id)
        } catch (err) {
          out.pushError = err?.code || 'PUSH_TRIGGER_FAILED'
        }
      }
      if (settings.alertOnCancel !== false) {
        for (const src of STATUS_SOURCES) {
          try {
            const t = await triggers.create({
              collection: src.collection,
              on: ['update'],
              when: src.when,
              action: 'push',
              title: src.pushTitle,
              body: src.pushBody,
              url: '#/admin',
              target: { groupId: gid },
            })
            if (t?.id) pushIds.push(t.id)
          } catch (err) {
            out.pushError = err?.code || 'PUSH_TRIGGER_FAILED'
          }
        }
      }
    } else {
      out.pushError = 'NO_GROUP'
    }
  } catch (err) {
    out.pushError = err?.code || 'PUSH_TRIGGER_FAILED'
  }

  const allIds = [...ids, ...pushIds]
  try {
    await saveAlertSettings({ emailTriggerOn: ids.length > 0, alertTriggerIds: allIds })
  } catch { /* الإعدادات تُحدّث لاحقًا */ }
  return out
}

export async function deactivateServerAlerts(ids = []) {
  const results = []
  for (const id of ids) {
    try {
      await triggers.remove(id)
      results.push({ id, ok: true })
    } catch (err) {
      results.push({ id, ok: false, error: err?.code || 'REMOVE_FAILED' })
    }
  }
  try {
    await saveAlertSettings({ emailTriggerOn: false, alertTriggerIds: [] })
  } catch { /* ignore */ }
  return results
}

async function saveAlertSettings(patch) {
  return saveSettings(patch)
}

// ── حالة جديدة من طبيب أو عيادة (نظام الإحالات الطبية) ─────────────────────

const fmtMoney = (n) => `${Number(n || 0).toLocaleString('ar-EG')} ج.م`

export function buildReferralAlert(c) {
  const lines = [
    '🔔 حالة جديدة من طبيب / عيادة',
    `رقم الحالة: ${c.caseNumber}`,
    `الحساب: ${c.providerName || ''} (${c.providerKind === 'clinic' ? 'عيادة / مركز' : 'طبيب'})`,
    `المريض: ${c.patientName}`,
    `العمر: ${c.age ?? '—'}`,
    `الهاتف: ${c.phone}`,
    `التحاليل: ${c.testsText || '—'}`,
    `قيمة التحاليل: ${fmtMoney(c.originalTotal)}`,
    `الخصم (${c.discountPercent}%): ${fmtMoney(c.discountValue)}`,
    `المطلوب تحصيله: ${fmtMoney(c.netTotal)}`,
  ]
  if (c.address) lines.push(`العنوان: ${c.address}`)
  if (c.notes) lines.push(`ملاحظات: ${String(c.notes).slice(0, 200)}`)
  lines.push('', 'من بوابة الأطباء والعيادات — معامل زويل للتحاليل الطبية')
  return lines.join('\n')
}

/** تنبيه حالة جديدة من طبيب/عيادة — واتساب فوري + بريد احتياطي، ويُسجَّل على صف الحالة. */
export async function notifyNewReferral(c) {
  let settings = null
  try { settings = await getSettings() } catch { settings = null }

  const patch = await deliverWhatsapp({
    text: buildReferralAlert(c),
    key: `referral-${c.caseNumber}-admin-alert`,
    settings,
    event: 'referral',
    refType: 'referral',
    refNumber: c.caseNumber,
    name: c.patientName,
  })
  patch.waAt = new Date().toISOString()

  Object.assign(patch, await deliverBackupEmail({
    settings,
    key: `referral-${c.caseNumber}-admin`,
    event: 'referral',
    refType: 'referral',
    refNumber: c.caseNumber,
    name: c.patientName,
    subject: `حالة جديدة من طبيب / عيادة — ${c.caseNumber}`,
    body: buildReferralAlert(c),
  }))

  try { await db.updateShared('referrals', c.id || c.caseNumber, patch) } catch { /* تسجيل النتيجة تحسين إضافي */ }
  return patch
}

export function notifyReferral(c) {
  return notifyNewReferral(c).catch(() => ({}))
}

/** تنبيه الإدارة عند تسجيل حساب طبيب/عيادة جديد بانتظار الاعتماد. */
export async function notifyNewProvider(p) {
  let settings = null
  try { settings = await getSettings() } catch { settings = null }
  const text = [
    '🔔 طلب فتح حساب طبيب / عيادة',
    `الاسم: ${p.name}`,
    `النوع: ${p.kind === 'clinic' ? 'عيادة / مركز طبي' : 'طبيب'}`,
    p.doctorName ? `الطبيب المسؤول: ${p.doctorName}` : '',
    `الهاتف: ${p.phone}`,
    p.city ? `المدينة: ${p.city}` : '',
    '',
    'يحتاج اعتماد ونسبة خصم من لوحة التحكم — بوابة الأطباء',
  ].filter(Boolean).join('\n')

  const patch = await deliverWhatsapp({
    text,
    key: `provider-${p.userId}-signup`,
    settings,
    event: 'provider',
    refType: 'provider',
    refNumber: p.name,
    name: p.name,
  })
  patch.waAt = new Date().toISOString()
  Object.assign(patch, await deliverBackupEmail({
    settings,
    key: `provider-${p.userId}-signup`,
    event: 'provider',
    refType: 'provider',
    refNumber: p.name,
    name: p.name,
    subject: `طلب حساب ${p.kind === 'clinic' ? 'عيادة' : 'طبيب'} — ${p.name}`,
    body: text,
  }))
  try { await db.updateShared('providers', p.userId, patch) } catch { /* تحسين إضافي */ }
  return patch
}
