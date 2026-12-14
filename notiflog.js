/**
 * سجل الإشعارات — مصدر الحقيقة الوحيد لكل رسالة يحاول المعمل إرسالها.
 *
 * لماذا وُجد هذا الملف: قبل ذلك كانت نتيجة الإرسال تُكتب على صف الحدث نفسه
 * (order.waStatus) فلا يعرف المالك إلّا آخر محاولة، ولا يوجد سجل لكل رسالة،
 * ولا إعادة إرسال، ولا سبب فشل واضح. هنا كل محاولة تصبح صفًا مستقلًا بحالة
 * حقيقية: في الانتظار ← جارٍ الإرسال ← تم الإرسال / فشل، مع عدد المحاولات
 * ووقت آخر محاولة وسبب الفشل، وإمكانية إعادة الإرسال بنفس مفتاح التكرار
 * (idempotencyKey) فلا تتكرر رسالة مرتين عند إعادة المحاولة.
 *
 * حالة «تم التسليم» لا تُكتب إلا إذا أعادها المزوّد فعلًا؛ وإلا تبقى الرسالة
 * «تم الإرسال» ويُوضّح للمالك أن المزوّد لا يوفّر إشعار تسليم — لا نختلق حالة.
 *
 * الصفوف خاصة: تُقرأ لمالك التطبيق وفريق المعمل فقط (بيانات مرضى وأرقام هواتف).
 */
import { db } from './lib/db'
import { whatsapp } from './lib/whatsapp'
import { email } from './lib/email'
import { ALERT_ERRORS, toIntlPhone } from './constants'

export const LOG_COLLECTION = 'notificationLog'

export const STATUS_LABELS = {
  pending: 'في الانتظار',
  sending: 'جارٍ الإرسال',
  sent: 'تم الإرسال',
  delivered: 'تم التسليم',
  failed: 'فشل',
  skipped: 'لم يُرسل',
}

export const CHANNEL_LABELS = {
  whatsapp: 'واتساب',
  email: 'بريد إلكتروني',
  push: 'إشعار هاتف',
}

export const EVENT_LABELS = {
  order: 'زيارة منزلية جديدة',
  clinic: 'حجز موعد بالمعمل',
  consult: 'استشارة جديدة',
  referral: 'حالة من طبيب / عيادة',
  provider: 'حساب طبيب / عيادة جديد',
  cancelled: 'إلغاء حجز',
  rescheduled: 'تعديل موعد حجز',
  test: 'اختبار إرسال',
  report: 'نتيجة جاهزة',
  manual: 'إرسال يدوي',
}

/** رموز أخطاء إضافية لا يعرفها قاموس التنبيهات العام. */
export const EXTRA_ERRORS = {
  EMAIL_PAUSED: 'إرسال البريد متوقف مؤقتًا على مستوى المنصة من جهة الخدمة — هذا ليس خطأ في إعداداتك، وسيعود تلقائيًا. التنبيهات البديلة تعمل.',
  BAD_RECIPIENT: 'المستقبل غير صالح (بريد خاطئ أو رقم مرفوض من واتساب).',
  FORBIDDEN: 'الإرسال مسموح لمالك التطبيق أو مدير الفريق فقط.',
  DAILY_LIMIT: 'تم بلوغ الحد اليومي لإرسال البريد.',
  EMAIL_PROVIDER: 'خدمة البريد رفضت الرسالة من جهتها.',
  INVALID_NUMBER: ALERT_ERRORS.INVALID_NUMBER,
  NO_RECIPIENT: 'لا يوجد رقم أو بريد مستقبل مضبوط في الإعدادات.',
}

export const errorLabel = (code) => ALERT_ERRORS[code] || EXTRA_ERRORS[code] || (code ? `رمز الخطأ: ${code}` : '')

/** أخطاء مؤقتة يُعاد المحاولة فيها تلقائيًا؛ ما عداها (مثل عدم الربط) لا يُعاد. */
const TRANSIENT = new Set([
  'NETWORK', 'TIMEOUT', 'RATE_LIMITED', 'INTERNAL', 'SERVER_ERROR',
  'SEND_FAILED', 'WHATSAPP_PROVIDER', 'EMAIL_PROVIDER',
])

const MAX_ATTEMPTS = 2
const RETRY_DELAY_MS = 1400
const TEXT_CAP = 4000

const nowISO = () => new Date().toISOString()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export const maskPhone = (v) => {
  const d = String(v || '').replace(/\D/g, '')
  if (!d) return ''
  return d.length <= 4 ? d : `…${d.slice(-4)}`
}

export const maskEmail = (v) => {
  const s = String(v || '').trim()
  const at = s.indexOf('@')
  if (at < 1) return s ? '…' : ''
  return `${s.slice(0, 2)}…${s.slice(at)}`
}

/**
 * صف السجل خاص افتراضيًا: يقرأه من كتبه (جهاز العميل) ومالك التطبيق ومشرفوه فقط.
 * هذا يضمن وصول السجل للمالك دائمًا، ولا يعتمد على عضوية مجموعة أو معرفة بها.
 */

/** لا تُكسر العملية إن فشل تسجيل الصف — التنبيه أهم من السجل. */
async function insertEntry(row) {
  try {
    await db.insertShared(LOG_COLLECTION, row, row.id)
    return row.id
  } catch {
    return ''
  }
}

async function patchEntry(id, patch) {
  if (!id) return
  try { await db.updateShared(LOG_COLLECTION, id, patch) } catch { /* السجل مساعد، لا يُفشل التنبيه */ }
}

const entryId = (channel, key) => `${channel}-${String(key || 'x').replace(/[^A-Za-z0-9_.:-]/g, '-').slice(0, 120)}`

/**
 * محاولة إرسال واتساب واحدة مع تسجيلها في السجل.
 * لا ترمي استثناءً أبدًا: فشل التنبيه لا يجب أن يُفقد الحجز.
 * @returns {Promise<{ok: boolean, status: string, code: string, id: string}>}
 */
export async function sendWhatsappLogged({
  to, text, key, event = 'manual', refType = '', refNumber = '', name = '',
}) {
  const id = entryId('whatsapp', key)
  // واتساب لا يقبل الأرقام المحلية (01…): تُحوَّل للصيغة الدولية في كل مسارات الإرسال
  const digits = toIntlPhone(to)
  const base = {
    id,
    channel: 'whatsapp',
    event,
    eventLabel: EVENT_LABELS[event] || event,
    refType,
    refNumber: String(refNumber || ''),
    name: String(name || ''),
    recipient: maskPhone(digits),
    key: String(key || ''),
    text: String(text || '').slice(0, TEXT_CAP),
    createdAt: nowISO(),
    attempts: 0,
    status: 'pending',
    deliveryKnown: false,
  }

  if (!digits) {
    await insertEntry({ ...base, status: 'skipped', errorCode: 'NO_RECIPIENT', errorWhy: errorLabel('NO_RECIPIENT') })
    return { ok: false, status: 'skipped', code: 'NO_RECIPIENT', id }
  }

  await insertEntry(base)

  let attempts = 0
  let lastCode = ''
  while (attempts < MAX_ATTEMPTS) {
    attempts += 1
    await patchEntry(id, { status: 'sending', attempts, lastAttemptAt: nowISO() })
    try {
      const res = await whatsapp.send({ to: digits, text, idempotencyKey: key })
      const delivered = Boolean(res?.deliveredAt || res?.deliveryStatus === 'delivered')
      await patchEntry(id, {
        status: delivered ? 'delivered' : 'sent',
        errorCode: '',
        errorWhy: '',
        messageId: String(res?.messageId || ''),
        deliveryKnown: delivered,
        deduped: Boolean(res?.deduped),
        sentAt: nowISO(),
        lastAttemptAt: nowISO(),
        attempts,
      })
      return { ok: true, status: delivered ? 'delivered' : 'sent', code: '', id }
    } catch (err) {
      lastCode = err?.code || 'SEND_FAILED'
      const transient = TRANSIENT.has(lastCode)
      if (transient && attempts < MAX_ATTEMPTS) {
        await patchEntry(id, { status: 'pending', errorCode: lastCode, errorWhy: errorLabel(lastCode) })
        await wait(RETRY_DELAY_MS)
        continue
      }
      await patchEntry(id, {
        status: 'failed',
        errorCode: lastCode,
        errorWhy: errorLabel(lastCode),
        lastAttemptAt: nowISO(),
        attempts,
      })
      return { ok: false, status: 'failed', code: lastCode, id }
    }
  }
  return { ok: false, status: 'failed', code: lastCode || 'SEND_FAILED', id }
}

/** إرسال بريد مع تسجيله في السجل. */
export async function sendEmailLogged({
  to, subject, body, key, event = 'manual', refType = '', refNumber = '', name = '', skipReason = '',
}) {
  const id = entryId('email', key)
  const addr = String(to || '').trim()

  if (skipReason) {
    await insertEntry({
      id,
      channel: 'email',
      event,
      eventLabel: EVENT_LABELS[event] || event,
      refType,
      refNumber: String(refNumber || ''),
      name: String(name || ''),
      recipient: maskEmail(addr),
      key: String(key || ''),
      text: String(body || '').slice(0, TEXT_CAP),
      subject: String(subject || ''),
      createdAt: nowISO(),
      attempts: 0,
      status: 'skipped',
      deliveryKnown: false,
      errorCode: skipReason,
      errorWhy: skipReason === 'SERVER_TRIGGER'
        ? 'البريد مُفعَّل على السيرفر لهذا الحدث — لا يُرسل من المتصفح تفاديًا لتكرار الرسالة.'
        : errorLabel(skipReason),
    })
    return { ok: false, status: 'skipped', code: skipReason, id }
  }

  if (!addr) {
    await insertEntry({
      id,
      channel: 'email',
      event,
      eventLabel: EVENT_LABELS[event] || event,
      refType,
      refNumber: String(refNumber || ''),
      name: String(name || ''),
      recipient: '',
      key: String(key || ''),
      createdAt: nowISO(),
      attempts: 0,
      status: 'skipped',
      deliveryKnown: false,
      errorCode: 'NO_RECIPIENT',
      errorWhy: errorLabel('NO_RECIPIENT'),
    })
    return { ok: false, status: 'skipped', code: 'NO_RECIPIENT', id }
  }

  await insertEntry({
    id,
    channel: 'email',
    event,
    eventLabel: EVENT_LABELS[event] || event,
    refType,
    refNumber: String(refNumber || ''),
    name: String(name || ''),
    recipient: maskEmail(addr),
    key: String(key || ''),
    text: String(body || '').slice(0, TEXT_CAP),
    subject: String(subject || ''),
    createdAt: nowISO(),
    attempts: 0,
    status: 'pending',
    deliveryKnown: false,
  })

  await patchEntry(id, { status: 'sending', attempts: 1, lastAttemptAt: nowISO() })
  try {
    const res = await email.send({ to: addr, subject, body, idempotencyKey: key })
    await patchEntry(id, {
      status: 'sent',
      errorCode: '',
      errorWhy: '',
      messageId: String(res?.messageId || ''),
      sentAt: nowISO(),
      lastAttemptAt: nowISO(),
      attempts: 1,
      deliveryKnown: false,
    })
    return { ok: true, status: 'sent', code: '', id }
  } catch (err) {
    const raw = err?.code || 'SEND_FAILED'
    const paused = raw.includes('PAUSED') || String(err?.message || '').toLowerCase().includes('paused')
    const code = paused ? 'EMAIL_PAUSED' : raw
    await patchEntry(id, {
      status: 'failed',
      errorCode: code,
      errorWhy: errorLabel(code),
      lastAttemptAt: nowISO(),
      attempts: 1,
    })
    return { ok: false, status: 'failed', code, id }
  }
}

/**
 * إعادة إرسال صف فاشل بنفس مفتاح التكرار → لا رسالة مكررة عند الإرسال الناجح.
 * يعيد الصف المحدّث.
 */
export async function retryEntry(row) {
  if (!row) return null
  const key = row.key || row.id
  const recipientRaw = row.__to || ''
  if (row.channel === 'whatsapp') {
    if (!recipientRaw) {
      await patchEntry(row.id, {
        errorCode: 'NO_RECIPIENT_RETRY',
        errorWhy: 'لا يمكن إعادة الإرسال من السجل: الرقم مخفي في السجل. أعد الاختبار من قسم «ربط واتساب» بعد ضبط الرقم.',
        lastAttemptAt: nowISO(),
      })
      return null
    }
    return sendWhatsappLogged({
      to: recipientRaw,
      text: row.text || '',
      key,
      event: row.event || 'manual',
      refType: row.refType || '',
      refNumber: row.refNumber || '',
      name: row.name || '',
    })
  }
  return null
}

/** إعادة المحاولة لصف واتساب: يستخدم رقم التنبيهات المضبوط حاليًا في الإعدادات. */
export async function retryWithTarget(row, target) {
  if (!row) return null
  const key = `${row.key || row.id}-r${Number(row.attempts || 0) + 1}`
  if (row.channel === 'whatsapp') {
    return sendWhatsappLogged({
      to: target,
      text: row.text || '',
      key: row.key || key,
      event: row.event || 'manual',
      refType: row.refType || '',
      refNumber: row.refNumber || '',
      name: row.name || '',
    })
  }
  if (row.channel === 'email') {
    return sendEmailLogged({
      to: target,
      subject: row.subject || 'تنبيه من معامل زويل',
      body: row.text || '',
      key: row.key || key,
      event: row.event || 'manual',
      refType: row.refType || '',
      refNumber: row.refNumber || '',
      name: row.name || '',
    })
  }
  return null
}

/** آخر الصفوف للسجل الإداري. */
export async function listEntries({ limit = 60 } = {}) {
  try {
    const rows = await db.selectShared(LOG_COLLECTION, {}, { order: '-createdAt', limit })
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

/** إجماليات دقيقة على السيرفر (لا حساب في المتصفح). */
export async function statusTotals() {
  try {
    const rows = await db.groupByShared(LOG_COLLECTION, 'status', { limit: 10 })
    const out = {}
    for (const g of rows || []) out[g.key || 'unknown'] = Number(g.count) || 0
    return out
  } catch {
    return {}
  }
}

export const isTransient = (code) => TRANSIENT.has(code)
