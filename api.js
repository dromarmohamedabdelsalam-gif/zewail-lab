import { db } from './lib/db'
import { storage } from './lib/storage'
import { team } from './lib/team'
import { push } from './lib/push'
import { whatsapp } from './lib/whatsapp'
import { SLOT_CAPACITY, statusOf, consultStatusOf, periodOf, arDate, timeLabel } from './constants'

const onlyDigits = (v) => String(v || '').replace(/\D/g, '')

let gidPromise = null

export async function teamGid() {
  if (!gidPromise) {
    gidPromise = team
      .groupId()
      .catch(() => {
        try { return localStorage.getItem('zw_gid') } catch { return null }
      })
  }
  const gid = await gidPromise
  if (gid) {
    try { localStorage.setItem('zw_gid', gid) } catch { /* ignore */ }
    return gid
  }
  gidPromise = null
  return 'key:zewail-lab'
}

export function newOrderNumber() {
  const d = new Date()
  const stamp = `${`${d.getFullYear()}`.slice(2)}${`${d.getMonth() + 1}`.padStart(2, '0')}${`${d.getDate()}`.padStart(2, '0')}`
  const rnd = `${Math.floor(1000 + Math.random() * 9000)}`
  return `ZL-${stamp}-${rnd}`
}

export const slotId = (date, period) => `${date}:${period}`

/** إحداثيات محفوظة من لوحة التحكم — تُهمَل إن كانت فارغة أو غير صالحة. */
const coordOrNull = (v, min, max) => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < min || n > max) return null
  return n
}

/** Lab-wide settings the owner edits from the control panel. */
export const DEFAULT_SETTINGS = {
  bookOpen: true,
  capacity: SLOT_CAPACITY,
  coverageNote: '',
  alertWhatsapp: '',
  alertEmail: '',
  emailTriggerOn: false,
  alertTriggerIds: [],
  alertOnCancel: true,
  alertOnReschedule: true,
  alertOnConsult: true,
  waVerifiedAt: '',
  waVerifiedNumber: '',
  waTestAt: '',
  waTestError: '',
  waConnectedNumber: '',
  contactPhones: '',
  contactWhatsapp: '',
  contactAddress: '',
  contactLandmark: '',
  locationLat: null,
  locationLng: null,
}

export async function getSettings() {
  try {
    const row = await db.getShared('settings', 'main')
    if (!row) return { ...DEFAULT_SETTINGS }
    return {
      bookOpen: row.bookOpen !== false,
      capacity: Number(row.capacity) > 0 ? Number(row.capacity) : SLOT_CAPACITY,
      coverageNote: row.coverageNote || '',
      alertWhatsapp: onlyDigits(row.alertWhatsapp),
      alertEmail: row.alertEmail || '',
      emailTriggerOn: row.emailTriggerOn === true,
      alertTriggerIds: Array.isArray(row.alertTriggerIds) ? row.alertTriggerIds : [],
      alertOnCancel: row.alertOnCancel !== false,
      alertOnReschedule: row.alertOnReschedule !== false,
      alertOnConsult: row.alertOnConsult !== false,
      waVerifiedAt: row.waVerifiedAt || '',
      waVerifiedNumber: onlyDigits(row.waVerifiedNumber),
      waTestAt: row.waTestAt || '',
      waTestError: row.waTestError || '',
      waConnectedNumber: String(row.waConnectedNumber || ''),
      contactPhones: row.contactPhones || '',
      contactWhatsapp: row.contactWhatsapp || '',
      contactAddress: row.contactAddress || '',
      contactLandmark: row.contactLandmark || '',
      locationLat: coordOrNull(row.locationLat, -90, 90),
      locationLng: coordOrNull(row.locationLng, -180, 180),
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export async function saveSettings(patch) {
  const current = await getSettings()
  const next = { ...current, ...patch }
  const row = {
    bookOpen: next.bookOpen !== false,
    capacity: Number(next.capacity) > 0 ? Number(next.capacity) : SLOT_CAPACITY,
    coverageNote: next.coverageNote || '',
    alertWhatsapp: onlyDigits(next.alertWhatsapp),
    alertEmail: String(next.alertEmail || '').trim(),
    emailTriggerOn: next.emailTriggerOn === true,
    alertTriggerIds: Array.isArray(next.alertTriggerIds) ? next.alertTriggerIds : [],
    alertOnCancel: next.alertOnCancel !== false,
    alertOnReschedule: next.alertOnReschedule !== false,
    alertOnConsult: next.alertOnConsult !== false,
    waVerifiedAt: String(next.waVerifiedAt || ''),
    waVerifiedNumber: onlyDigits(next.waVerifiedNumber),
    waTestAt: String(next.waTestAt || ''),
    waTestError: String(next.waTestError || ''),
    waConnectedNumber: String(next.waConnectedNumber || ''),
    contactPhones: String(next.contactPhones || '').trim(),
    contactWhatsapp: onlyDigits(next.contactWhatsapp),
    contactAddress: String(next.contactAddress || '').trim(),
    contactLandmark: String(next.contactLandmark || '').trim(),
    locationLat: coordOrNull(next.locationLat, -90, 90),
    locationLng: coordOrNull(next.locationLng, -180, 180),
  }
  await db.upsertShared('settings', row, 'main', { visibleTo: 'public' })
  return row
}

export async function slotAvailability(date, period) {
  const settings = await getSettings()
  const capacity = settings.capacity
  if (!date || !period) return { available: capacity, capacity, booked: 0 }
  try {
    const row = await db.getShared('slots', slotId(date, period))
    const booked = Number(row?.booked || 0)
    return { available: Math.max(0, capacity - booked), capacity, booked }
  } catch {
    return { available: capacity, capacity, booked: 0 }
  }
}

/** Reserves one place in a visit period. Returns true when the period had room. */
export async function reserveSlot(date, period) {
  const settings = await getSettings()
  const capacity = settings.capacity
  const id = slotId(date, period)
  let booked = null
  try {
    const updated = await db.incrementShared('slots', id, 'booked', 1)
    booked = updated ? Number(updated.booked || 1) : null
  } catch {
    booked = null
  }
  if (booked === null) {
    // no counter row yet — create it with this booking as the first one
    try {
      await db.upsertShared(
        'slots',
        { date, period, booked: 1, capacity },
        id,
        { visibleTo: 'public', writableBy: 'anyone' },
      )
      return true
    } catch {
      return true
    }
  }
  if (booked > capacity) {
    try { await db.incrementShared('slots', id, 'booked', -1) } catch { /* ignore */ }
    return false
  }
  return true
}

/** يُرجع مكانًا محجوزًا إذا فشل حفظ الطلب — حتى لا تظهر الفترة ممتلئة بدون حجز. */
export async function releaseSlot(date, period) {
  if (!date || !period) return
  try {
    await db.incrementShared('slots', slotId(date, period), 'booked', -1)
  } catch { /* تحرير المكان تحسين إضافي */ }
}

export async function uploadFile(file, folder = 'order-files') {
  const { url } = await storage.upload(file, `${folder}/${Date.now()}-${file.name || 'file'}`)
  return url
}

/**
 * Creates the home-visit order. The row is readable by its creator (this device /
 * account) and by the lab's admins, and writable by the lab's team so the staff can
 * move it along.
 */
export async function createOrder(order) {
  const gid = await teamGid()
  if (!gid) throw new Error('GROUP_UNAVAILABLE')
  const payload = {
    ...order,
    // نصّان جاهزان للاستخدام في رسائل التنبيه (واتساب / البريد)
    testsText: Array.isArray(order.tests) && order.tests.length
      ? order.tests.map((t) => (t.patientName && order.patientsCount > 1 ? `${t.name} (${t.patientName})` : t.name)).join('، ')
      : (order.customTests || (order.package?.name ? `باقة: ${order.package.name}` : 'لم يحدد العميل التحاليل')),
    periodLabel: periodOf(order.period).label,
    status: 'received',
    waStatus: 'pending',
    updates: [{ status: 'received', at: new Date().toISOString(), by: 'النظام' }],
  }
  const base = { groupId: gid, visibleTo: 'creator-and-admin' }
  try {
    await db.insertShared('orders', payload, order.orderNumber, { ...base, writableBy: 'members' })
  } catch (err) {
    gidPromise = null
    await db.insertShared('orders', payload, order.orderNumber, base)
  }
  // order number + phone is the customer's key for tracking on another device
  try {
    await db.setSecret('orders', order.orderNumber, 'code', String(order.phone).replace(/\D/g, ''))
  } catch { /* tracking by device still works */ }
  return order.orderNumber
}

/** Looks an order up by its number + the phone used at booking. */
export async function lookupOrder(orderNumber, phone) {
  const number = String(orderNumber || '').trim().toUpperCase()
  const digits = String(phone || '').replace(/\D/g, '')
  if (!number || !digits) return null
  try {
    return await db.checkSecret('orders', { orderNumber: number }, 'code', digits)
  } catch (err) {
    if (err?.code === 'SECRET_ATTEMPTS') throw err
    return null
  }
}

export function statusPatch(order, nextKey, extra = {}) {
  const label = statusOf(nextKey).label
  const updates = [
    ...(Array.isArray(order.updates) ? order.updates : []),
    { status: nextKey, at: new Date().toISOString(), by: extra.by || '', label },
  ]
  return { status: nextKey, updates, ...(extra.fields || {}) }
}

export async function setOrderStatus(order, nextKey, extra = {}) {
  const patch = statusPatch(order, nextKey, extra)
  await db.updateShared('orders', order.id, patch)
  return patch
}

/**
 * تعديل موعد زيارة منزلية (تاريخ + فترة) مع نقل المقعد المحجوز من الفترة القديمة
 * إلى الجديدة، فلا يبقى مقعد محتجزًا على الموعد القديم ولا يتجاوز الجديد سعته.
 * يعيد الصف المحدَّث، ويرمي SLOT_FULL إذا امتلأت الفترة الجديدة.
 */
export async function rescheduleOrder(order, { date, period, by = 'المعمل' } = {}) {
  if (!date || !period) throw new Error('BAD_INPUT')
  const same = order.date === date && order.period === period
  if (!same) {
    const old = { date: order.date, period: order.period }
    if (old.date && old.period) await releaseSlot(old.date, old.period)
    const ok = await reserveSlot(date, period)
    if (!ok) {
      if (old.date && old.period) await reserveSlot(old.date, old.period)
      throw new Error('SLOT_FULL')
    }
  }
  const label = `تعديل الموعد إلى ${arDate(date)} — ${periodOf(period).label}`
  const updates = [
    ...(Array.isArray(order.updates) ? order.updates : []),
    { status: order.status, at: new Date().toISOString(), by, label },
  ]
  const patch = { date, period, periodLabel: periodOf(period).label, updates }
  await db.updateShared('orders', order.id, patch)
  return { ...order, ...patch }
}

/** Assigns a visit to a phlebotomist — they only see visits addressed to them. */
export async function assignVisit(order, collector) {
  const gid = await teamGid()
  if (!gid) throw new Error('GROUP_UNAVAILABLE')
  const visit = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    patientName: order.patientName,
    phone: order.phone,
    address: order.addressText,
    lat: order.lat ?? null,
    lng: order.lng ?? null,
    patients: (order.patients || []).map((p) => p.name),
    tests: (order.tests || []).map((t) => (t.patientName ? `${t.name} — ${t.patientName}` : t.name)),
    date: order.date,
    period: order.period,
    notes: order.notes || '',
    status: 'confirmed',
    collectorId: collector.userId,
    collectorName: collector.displayName || collector.handle,
  }
  const rows = await db.selectShared('visits', { orderId: order.id })
  const existing = rows && rows[0]
  let visitId = existing?.id
  if (existing && existing.collectorId === collector.userId) {
    await db.updateShared('visits', existing.id, visit)
  } else {
    // a different collector: a new row (its readers are fixed at insert), then drop the old one
    visitId = `visit-${order.id}-${Date.now()}`
    await db.insertShared('visits', visit, visitId, {
      groupId: gid,
      visibleTo: `user:${collector.userId}`,
    })
    if (existing) await db.deleteShared('visits', existing.id).catch(() => {})
  }
  await db.updateShared('orders', order.id, {
    collectorId: collector.userId,
    collectorName: visit.collectorName,
    visitId,
  })
  return visitId
}

export async function releaseVisit(visit) {
  await db.updateShared('visits', visit.id, { collectorId: null, collectorName: '' })
}

export async function saveTest(test, id) {
  // priceSet marks a price the lab approved from the control panel — until then
  // the customer never sees a number.
  const row = { ...test, priceSet: Number(test.price) > 0 }
  if (id) {
    await db.updateShared('tests', id, row)
    return id
  }
  const newId = `test-${Date.now()}`
  await db.insertShared('tests', row, newId, { visibleTo: 'public' })
  return newId
}

/** Approves (or clears) one test's price without opening the full form. */
export async function setTestPrice(test, price) {
  const n = Number(price)
  await db.updateShared('tests', test.id, { price: n > 0 ? n : 0, priceSet: n > 0 })
  return n
}

export async function deleteRow(collection, id) {
  await db.deleteShared(collection, id)
}

export async function savePackage(pkg, id) {
  const row = { ...pkg, priceSet: Number(pkg.price) > 0, oldPriceSet: Number(pkg.oldPrice) > 0 }
  if (id) {
    await db.updateShared('packages', id, row)
    return id
  }
  const newId = `pkg-${Date.now()}`
  await db.insertShared('packages', row, newId, { visibleTo: 'public' })
  return newId
}

// ── العروض الشهرية ────────────────────────────────────────────
export async function saveOffer(offer, id) {
  const row = {
    title: offer.title || '',
    details: offer.details || '',
    imageUrl: offer.imageUrl || '',
    sort: Number(offer.sort) || 0,
    active: offer.active !== false,
    updatedAt: new Date().toISOString(),
  }
  if (id) {
    await db.updateShared('offers', id, row)
    return id
  }
  const newId = `offer-${Date.now()}`
  await db.insertShared('offers', { ...row, createdAt: new Date().toISOString() }, newId, { visibleTo: 'public' })
  return newId
}

export async function setOfferActive(offer) {
  await db.updateShared('offers', offer.id, { active: offer.active === false })
}

export async function uploadOfferImage(file) {
  return uploadFile(file, 'offers')
}

// ── الاستشارات الطبية ────────────────────────────────────────
export function newConsultNumber() {
  const d = new Date()
  const stamp = `${`${d.getFullYear()}`.slice(2)}${`${d.getMonth() + 1}`.padStart(2, '0')}${`${d.getDate()}`.padStart(2, '0')}`
  const rnd = `${Math.floor(1000 + Math.random() * 9000)}`
  return `ZC-${stamp}-${rnd}`
}

export async function createConsultation(data) {
  const gid = await teamGid()
  const payload = {
    ...data,
    status: 'new',
    reply: '',
    updates: [{ status: 'new', at: new Date().toISOString() }],
    createdAt: new Date().toISOString(),
  }
  const base = gid ? { groupId: gid, visibleTo: 'creator-and-admin' } : { visibleTo: 'creator-and-admin' }
  try {
    await db.insertShared('consultations', payload, data.consultNumber, { ...base, writableBy: 'members' })
  } catch (err) {
    gidPromise = null
    await db.insertShared('consultations', payload, data.consultNumber, base)
  }
  try {
    await db.setSecret('consultations', data.consultNumber, 'code', String(data.phone).replace(/\D/g, ''))
  } catch { /* following from this device still works */ }
  return data.consultNumber
}

/** A customer reaches their own consultation with its number + the phone they typed. */
export async function lookupConsultation(number, phone) {
  const num = String(number || '').trim().toUpperCase()
  const digits = String(phone || '').replace(/\D/g, '')
  if (!num || !digits) return null
  try {
    return await db.checkSecret('consultations', { consultNumber: num }, 'code', digits)
  } catch (err) {
    if (err?.code === 'SECRET_ATTEMPTS') throw err
    return null
  }
}

export async function setConsultation(consult, nextKey, reply) {
  const patch = { status: nextKey }
  if (reply !== undefined) patch.reply = reply
  if (nextKey === 'replied') patch.repliedAt = new Date().toISOString()
  const updates = [
    ...(Array.isArray(consult.updates) ? consult.updates : []),
    { status: nextKey, at: new Date().toISOString(), label: consultStatusOf(nextKey).label },
  ]
  patch.updates = updates
  await db.updateShared('consultations', consult.id, patch)
  return patch
}

// ── نتائج المرضى (بوابة النتائج) ─────────────────────────────
export function newReportNumber() {
  const d = new Date()
  const stamp = `${`${d.getFullYear()}`.slice(2)}${`${d.getMonth() + 1}`.padStart(2, '0')}${`${d.getDate()}`.padStart(2, '0')}`
  const rnd = `${Math.floor(1000 + Math.random() * 9000)}`
  return `ZR-${stamp}-${rnd}`
}

export const digitsOf = (v) => String(v || '').replace(/\D/g, '')

/** تقرير النتيجة يُرفع كملف خاص: لا يفتح لأحد إلا بعد التحقق من بيانات المريض. */
export async function uploadReportFile(file) {
  const safe = (file.name || 'report.pdf').replace(/[^\w.\-]+/g, '_')
  const { url } = await storage.upload(file, `results/${Date.now()}-${safe}`, { private: true })
  return url
}

export async function saveReport(report, id, prevPhone) {
  const gid = await teamGid()
  const row = {
    reportNumber: report.reportNumber || '',
    orderId: report.orderId || '',
    orderNumber: report.orderNumber || '',
    patientName: (report.patientName || '').trim(),
    phone: report.phone || '',
    tests: report.tests || '',
    testDate: report.testDate || '',
    note: report.note || '',
    pdfUrl: report.pdfUrl || '',
    accessPin: String(report.accessPin || '').replace(/\D/g, '').slice(0, 6),
    status: report.status === 'ready' ? 'ready' : 'preparing',
    updatedAt: new Date().toISOString(),
  }
  const opts = gid
    ? { groupId: gid, visibleTo: 'group', writableBy: 'members' }
    : { visibleTo: 'group', writableBy: 'members' }
  let reportId = id
  if (id) {
    await db.updateShared('reports', id, row)
  } else {
    reportId = row.reportNumber || newReportNumber()
    await db.insertShared('reports', { ...row, reportNumber: reportId, createdAt: new Date().toISOString() }, reportId, opts)
  }
  // رقم الهاتف المسجل هو مفتاح دخول العميل إلى نتيجته — يُحفظ على السيرفر ولا يُقرأ.
  const digits = digitsOf(row.phone)
  if (digits) {
    try {
      const current = digitsOf(prevPhone)
      await db.setSecret('reports', reportId, 'code', digits, current && current !== digits ? { current } : undefined)
    } catch {
      // تعديل رقم الهاتف يحتاج مالك التطبيق — بقية الحقول تُحفظ بشكل طبيعي.
    }
  }
  return reportId
}

/** نشر النتيجة للعميل: تصبح «جاهزة» وتظهر في بوابة النتائج الخاصة به. */
export async function publishReport(report, { syncOrder = true } = {}) {
  const at = new Date().toISOString()
  await db.updateShared('reports', report.id, { status: 'ready', publishedAt: at, updatedAt: at })
  if (syncOrder && report.orderId) {
    try {
      const order = await db.getShared('orders', report.orderId)
      if (order) {
        const patch = {
          resultsAt: at,
          ...(report.pdfUrl ? { resultsUrl: report.pdfUrl } : {}),
          ...(report.note ? { resultsNote: report.note } : {}),
        }
        if (order.status !== 'closed') patch.status = 'ready'
        await db.updateShared('orders', report.orderId, patch)
        // إشعار صاحب الطلب على هاتفه إن كان قد فعّل الإشعارات
        const ownerId = order.__createdBy || order.createdBy || order.userId
        if (ownerId) {
          try {
            await push.send(ownerId, {
              title: 'نتيجة تحاليلك جاهزة',
              body: `أصبحت نتيجة ${report.reportNumber || order.orderNumber} متاحة الآن في بوابة النتائج.`,
              url: '#/results',
            })
          } catch { /* الإشعار اختياري — النتيجة محفوظة على أي حال */ }
        }
      }
    } catch { /* مزامنة الطلب تحسين إضافي فقط */ }
  }

  // إشعار المريض على واتساب برقم هاتفه المسجل — يُسجَّل النجاح أو سبب الفشل على صف النتيجة
  try {
    const to = String(report.phone || '').replace(/\D/g, '')
    if (to.length >= 10) {
      let waPatch
      try {
        await whatsapp.send({
          to,
          text: [
            '🧪 نتيجة تحاليلك جاهزة — معامل زويل للتحاليل الطبية',
            `المريض: ${report.patientName || ''}`,
            `رقم التقرير: ${report.reportNumber || report.orderNumber || report.id}`,
            'اعرض النتيجة من صفحة «نتائج التحاليل» في التطبيق باستخدام رقم التقرير ورقم هاتفك.',
          ].join('\n'),
          idempotencyKey: `report-${report.reportNumber || report.id}-ready`,
        })
        waPatch = { waStatus: 'sent', waError: '', waAt: at }
      } catch (err) {
        waPatch = { waStatus: 'failed', waError: err?.code || 'SEND_FAILED', waAt: at }
      }
      try { await db.updateShared('reports', report.id, waPatch) } catch { /* تحسين إضافي */ }
    }
  } catch { /* إشعار المريض اختياري — النتيجة محفوظة */ }

  return at
}

export async function unpublishReport(report) {
  await db.updateShared('reports', report.id, { status: 'preparing', updatedAt: new Date().toISOString() })
}

/**
 * العميل يتحقق برقم النتيجة أو رقم الطلب + رقم الهاتف المسجل.
 * التحقق يتم على السيرفر عبر السر المحفوظ، فلا تُعاد أي نتيجة إلا لصاحبها.
 */
export async function lookupReport(number, phone) {
  const num = String(number || '').trim().toUpperCase()
  const digits = digitsOf(phone)
  if (!num || !digits) return null
  const tryFind = async (where) => {
    try {
      return await db.checkSecret('reports', where, 'code', digits)
    } catch (err) {
      if (err?.code === 'SECRET_ATTEMPTS') throw err
      return null
    }
  }
  const byReport = await tryFind({ reportNumber: num })
  if (byReport) return byReport
  return tryFind({ orderNumber: num })
}

export const discountPercent = (pkg) => {
  const price = Number(pkg?.price || 0)
  const old = Number(pkg?.oldPrice || 0)
  if (!old || old <= price) return 0
  return Math.round(((old - price) / old) * 100)
}

// ── حجز موعد بالمعمل (نظام مستقل تمامًا عن الزيارات المنزلية) ──────────────
// جدول مواعيد حقيقي: كل موعد صف مستقل في clinicSlots (تاريخ + ساعة + سعة + عدد
// المحجوز). الحجز يزيد العدّاد بشكل ذرّي فلا يمكن حجز نفس الموعد مرتين بعد اكتماله.
// الأيام المغلقة تُسجَّل في clinicDays.

export const clinicSlotId = (date, time) => `${date}::${time}`

export function newClinicNumber() {
  const d = new Date()
  const stamp = `${`${d.getFullYear()}`.slice(2)}${`${d.getMonth() + 1}`.padStart(2, '0')}${`${d.getDate()}`.padStart(2, '0')}`
  const rnd = `${Math.floor(1000 + Math.random() * 9000)}`
  return `ZCL-${stamp}-${rnd}`
}

const clinicSlotRow = (r) => {
  const [idDate, idTime] = String(r.id || '').split('::')
  return {
    id: r.id,
    date: r.date || idDate || '',
    time: r.time || idTime || '',
    capacity: Math.max(1, Number(r.capacity) || 1),
    booked: Math.max(0, Number(r.booked) || 0),
    closed: r.closed === true,
  }
}

/** الموعد متاح للحجز؟ (غير مغلق ولم تكتمل سعته) */
export const clinicSlotFree = (s) => Boolean(s) && !s.closed && s.booked < s.capacity

/** كل مواعيد نافذة زمنية معيّنة — تُستخدم لعرض المواعيد وتحديد الأيام المتاحة. */
export async function clinicWindow(fromDate, toDate) {
  const [slots, days] = await Promise.all([
    db.selectShared('clinicSlots', { date: { gte: fromDate, lte: toDate } }).catch(() => []),
    db.selectShared('clinicDays', { date: { gte: fromDate, lte: toDate } }).catch(() => []),
  ])
  const out = {}
  const dayOf = (date) => {
    if (!out[date]) out[date] = { date, closed: false, slots: [] }
    return out[date]
  }
  for (const row of slots || []) {
    const s = clinicSlotRow(row)
    if (!s.date) continue
    dayOf(s.date).slots.push(s)
  }
  for (const day of days || []) {
    const date = day.date || day.id
    if (!date) continue
    const d = dayOf(date)
    d.closed = day.closed === true
    d.reason = day.reason || ''
  }
  Object.values(out).forEach((d) => d.slots.sort((a, b) => String(a.time).localeCompare(String(b.time))))
  return out
}

export async function clinicSlotsFor(date) {
  if (!date) return { date: '', closed: false, slots: [] }
  const win = await clinicWindow(date, date)
  return win[date] || { date, closed: false, slots: [] }
}

/** يحجز مقعدًا في موعد واحد — يرفض إذا امتلأ الموعد للتو. */
export async function reserveClinicSlot(slot) {
  if (!slot?.id) return false
  try {
    const updated = await db.incrementShared('clinicSlots', slot.id, 'booked', 1)
    if (!updated) return false
    if (Number(updated.booked || 0) > Number(slot.capacity || 1)) {
      try { await db.incrementShared('clinicSlots', slot.id, 'booked', -1) } catch { /* ignore */ }
      return false
    }
    return true
  } catch {
    return false
  }
}

/** يُرجع المقعد إذا فشل حفظ الحجز بعد حجزه. */
export async function releaseClinicSlot(slot) {
  if (!slot?.id) return
  try { await db.incrementShared('clinicSlots', slot.id, 'booked', -1) } catch { /* تحسين إضافي */ }
}

export async function createClinicBooking(data) {
  const gid = await teamGid()
  const payload = {
    ...data,
    status: 'received',
    waStatus: 'pending',
    updates: [{ status: 'received', at: new Date().toISOString(), by: 'النظام' }],
  }
  const base = gid
    ? { groupId: gid, visibleTo: 'creator-and-admin', writableBy: 'members' }
    : { visibleTo: 'creator-and-admin' }
  try {
    await db.insertShared('clinicBookings', payload, data.bookingNumber, base)
  } catch (err) {
    gidPromise = null
    await db.insertShared('clinicBookings', payload, data.bookingNumber, { visibleTo: 'creator-and-admin' })
  }
  // رقم الحجز + الهاتف مفتاح العميل على أي جهاز
  try {
    await db.setSecret('clinicBookings', data.bookingNumber, 'code', String(data.phone).replace(/\D/g, ''))
  } catch { /* المتابعة من نفس الجهاز تبقى متاحة */ }
  return data.bookingNumber
}

export async function setClinicBookingStatus(booking, nextKey, extra = {}) {
  const label = statusOf(nextKey).label
  const patch = {
    status: nextKey,
    updates: [
      ...(Array.isArray(booking.updates) ? booking.updates : []),
      { status: nextKey, at: new Date().toISOString(), by: extra.by || '', label },
    ],
  }
  await db.updateShared('clinicBookings', booking.id, patch)
  return patch
}

/**
 * تعديل موعد حجز داخل المعمل (تاريخ + ساعة) مع نقل المقعد بين الموعدين.
 * يرمي SLOT_MISSING إذا لم يعد الموعد الجديد موجودًا، وSLOT_FULL إذا اكتملت سعته.
 */
export async function rescheduleClinicBooking(booking, { date, time, by = 'المعمل' } = {}) {
  if (!date || !time) throw new Error('BAD_INPUT')
  const nextId = clinicSlotId(date, time)
  const prevId = clinicSlotId(booking.date, booking.time)
  if (nextId !== prevId) {
    const row = await db.getShared('clinicSlots', nextId)
    if (!row) throw new Error('SLOT_MISSING')
    const target = clinicSlotRow(row)
    if (!clinicSlotFree(target)) throw new Error('SLOT_FULL')
    const taken = await reserveClinicSlot(target)
    if (!taken) throw new Error('SLOT_FULL')
    await releaseClinicSlot({ id: prevId })
  }
  const label = `تعديل الموعد إلى ${arDate(date)} — ${timeLabel(time)}`
  const updates = [
    ...(Array.isArray(booking.updates) ? booking.updates : []),
    { status: booking.status, at: new Date().toISOString(), by, label },
  ]
  const patch = { date, time, dateLabel: arDate(date), timeLabel: timeLabel(time), updates }
  await db.updateShared('clinicBookings', booking.id, patch)
  return { ...booking, ...patch }
}

// ── إدارة المواعيد من لوحة التحكم ─────────────────────────────
/**
 * يضيف موعدًا واحدًا (تاريخ + ساعة + سعة). لا يوجد أي حد أقصى لعدد المواعيد
 * في اليوم: كل موعد صف مستقل معرّفه "التاريخ::الساعة"، وتكرار نفس الساعة في
 * نفس اليوم يُحدّث سعتها بدل إنشاء صف مكرر.
 * يُرجع { id, created } — created=false يعني أن الموعد كان موجودًا وتم تحديثه.
 */
export async function saveClinicSlot({ date, time, capacity }) {
  const gid = await teamGid()
  const id = clinicSlotId(date, time)
  const cap = Math.max(1, Number(capacity) || 1)
  const opts = { visibleTo: 'public', ...(gid ? { groupId: gid } : {}) }
  const existing = await db.getShared('clinicSlots', id).catch(() => undefined)
  if (existing) {
    await db.updateShared('clinicSlots', id, { capacity: cap, closed: false })
    return { id, created: false }
  }
  try {
    await db.insertShared('clinicSlots', { date, time, capacity: cap, booked: 0, closed: false }, id, opts)
    return { id, created: true }
  } catch (e) {
    // الصف موجود بالفعل (سبق إنشاؤه أو أنشأه جهاز آخر): لا نفشّل الإضافة — نحدّث السعة فقط
    const again = await db.getShared('clinicSlots', id).catch(() => undefined)
    if (!again) throw e
    await db.updateShared('clinicSlots', id, { capacity: cap, closed: false })
    return { id, created: false }
  }
}

export async function setClinicSlotClosed(id, closed) {
  await db.updateShared('clinicSlots', id, { closed: closed === true })
}

export async function deleteClinicSlot(id) {
  await db.deleteShared('clinicSlots', id)
}

export async function setClinicDayClosed(date, closed, reason = '') {
  const gid = await teamGid()
  await db.upsertShared(
    'clinicDays',
    { date, closed: closed === true, reason: String(reason || '') },
    date,
    { visibleTo: 'public', ...(gid ? { groupId: gid } : {}) },
  )
}
