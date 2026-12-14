/**
 * نظام الإحالات الطبية — حسابات الأطباء والعيادات والحالات المسجلة منهم.
 *
 * كل صف مربوط بمجموعة الإحالات (REF_GROUP) وبصلاحية قراءة:
 *  - providers: حساب الطبيب/العيادة — يراه صاحبه وإدارة المعمل فقط.
 *  - providerRates: نسبة الخصم المعتمدة لكل حساب — يكتبها المالك فقط.
 *  - referrals: الحالات — يراها من سجّلها وإدارة المعمل فقط.
 */
import { auth } from './lib/auth'
import { db } from './lib/db'

/** المجموعة التي تضبط من هو «المشرف» على صفوف الإحالات (المالك). */
export const REF_GROUP = 'key:medical-referrals'

export const PROVIDERS = 'providers'
export const RATES = 'providerRates'
export const CASES = 'referrals'

export const KIND_LABELS = {
  doctor: 'طبيب',
  clinic: 'عيادة / مركز طبي',
}

export const PROVIDER_STATUS = {
  pending: { key: 'pending', label: 'قيد المراجعة', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  approved: { key: 'approved', label: 'حساب معتمد', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  suspended: { key: 'suspended', label: 'حساب موقوف', tone: 'bg-rose-50 text-rose-600 border-rose-200' },
}

export const providerStatusOf = (k) => PROVIDER_STATUS[k] || PROVIDER_STATUS.pending

/** سلسلة حالة الحالة الطبية كما طلبها المعمل. */
export const CASE_STATUSES = [
  { key: 'new', label: 'طلب جديد', tone: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
  { key: 'confirmed', label: 'تم تأكيد الطلب', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  { key: 'collected', label: 'تم سحب العينة', tone: 'bg-teal-50 text-teal-700 border-teal-200', dot: 'bg-teal-500' },
  { key: 'processing', label: 'قيد إجراء التحاليل', tone: 'bg-cyan-50 text-cyan-700 border-cyan-200', dot: 'bg-cyan-500' },
  { key: 'ready', label: 'النتيجة جاهزة', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  { key: 'published', label: 'تم نشر النتيجة', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-600' },
  { key: 'delivered', label: 'تم تسليم النتيجة', tone: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
  { key: 'cancelled', label: 'تم إلغاء الطلب', tone: 'bg-rose-50 text-rose-600 border-rose-200', dot: 'bg-rose-500' },
]

export const caseStatusOf = (k) => CASE_STATUSES.find((s) => s.key === k) || CASE_STATUSES[0]

export const percentOf = (v) => {
  const n = Number(v)
  if (!Number.isFinite(n)) return 0
  return Math.min(100, Math.max(0, Math.round(n * 100) / 100))
}

/** حساب الخصم والمبلغ النهائي من الأسعار الموحدة + نسبة الحساب. */
export function computeTotals(tests = [], discountPercent = 0) {
  const original = (tests || []).reduce((sum, t) => sum + (Number(t.price) || 0), 0)
  const pct = percentOf(discountPercent)
  const discountValue = Math.round(original * (pct / 100) * 100) / 100
  const net = Math.round((original - discountValue) * 100) / 100
  return {
    originalTotal: Math.round(original * 100) / 100,
    discountPercent: pct,
    discountValue,
    netTotal: net,
  }
}

export function newCaseNumber() {
  const d = new Date()
  const stamp = `${`${d.getFullYear()}`.slice(2)}${`${d.getMonth() + 1}`.padStart(2, '0')}${`${d.getDate()}`.padStart(2, '0')}`
  const rnd = `${Math.floor(1000 + Math.random() * 9000)}`
  return `MR-${stamp}-${rnd}`
}

export const currentUser = () => auth.getCurrentUser()

/** حساب الطبيب/العيادة الخاص بالمستخدم المسجل الآن (أو null). */
export async function myProvider() {
  const user = auth.getCurrentUser()
  if (!user) return null
  try {
    return await db.getShared(PROVIDERS, user.id)
  } catch {
    return null
  }
}

/**
 * إنشاء أو تحديث حساب الطبيب/العيادة.
 * الحالة (status) تُكتب عند الإنشاء فقط بـ pending — لا يستطيع صاحب الحساب اعتماد نفسه.
 */
export async function registerProvider(data) {
  const user = auth.getCurrentUser()
  if (!user) throw new Error('SIGN_IN_REQUIRED')
  const existing = await myProvider()
  const row = {
    userId: user.id,
    ownerEmail: user.email || '',
    kind: data.kind === 'clinic' ? 'clinic' : 'doctor',
    name: String(data.name || '').trim(),
    doctorName: String(data.doctorName || '').trim(),
    phone: String(data.phone || '').replace(/\D/g, ''),
    whatsapp: String(data.whatsapp || data.phone || '').replace(/\D/g, ''),
    city: String(data.city || '').trim(),
    address: String(data.address || '').trim(),
    notes: String(data.notes || '').trim(),
    displayName: user.displayName || '',
    updatedAt: new Date().toISOString(),
    ...(existing ? {} : { status: 'pending', createdAt: new Date().toISOString() }),
  }
  await db.upsertShared(PROVIDERS, row, user.id, {
    groupId: REF_GROUP,
    visibleTo: 'creator-and-admin',
  })
  return user.id
}

/** كل حسابات الأطباء والعيادات — للإدارة. */
export async function listProviders() {
  try {
    const rows = await db.selectAllShared(PROVIDERS, {}, { max: 2000 })
    return (rows || []).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  } catch {
    return []
  }
}

export async function setProviderStatus(providerId, status) {
  if (!providerId) throw new Error('BAD_INPUT')
  await db.updateShared(PROVIDERS, providerId, { status, statusAt: new Date().toISOString() })
}

/** نسبة الخصم المعتمدة لحساب معيّن. */
export async function getRate(providerId) {
  if (!providerId) return { discountPercent: 0, unset: true, note: '' }
  try {
    const row = await db.getShared(RATES, providerId)
    if (!row) return { discountPercent: 0, unset: true, note: '' }
    return { discountPercent: percentOf(row.discountPercent), unset: false, note: row.note || '' }
  } catch {
    return { discountPercent: 0, unset: true, note: '' }
  }
}

/** اعتماد نسبة الخصم — يكتبها المالك فقط (محمي بقواعد الكتابة). */
export async function setRate(providerId, discountPercent, note = '') {
  if (!providerId) throw new Error('BAD_INPUT')
  await db.upsertShared(
    RATES,
    {
      providerId,
      discountPercent: percentOf(discountPercent),
      note: String(note || '').trim(),
      updatedAt: new Date().toISOString(),
    },
    providerId,
    { groupId: REF_GROUP, visibleTo: `user:${providerId}`, writableBy: 'admins' },
  )
}

/** كل نسب الخصم المعتمدة — للإدارة. */
export async function listRates() {
  try {
    const rows = await db.selectAllShared(RATES, {}, { max: 2000 })
    const map = {}
    for (const r of rows || []) map[r.id] = r
    return map
  } catch {
    return {}
  }
}

/** تسجيل حالة جديدة من طبيب أو عيادة. */
export async function createCase(payload) {
  const user = auth.getCurrentUser()
  if (!user) throw new Error('SIGN_IN_REQUIRED')
  const caseNumber = payload.caseNumber || newCaseNumber()
  const totals = computeTotals(payload.tests, payload.discountPercent)
  const row = {
    caseNumber,
    providerId: payload.providerId || user.id,
    providerKind: payload.providerKind === 'clinic' ? 'clinic' : 'doctor',
    providerName: String(payload.providerName || '').trim(),
    doctorName: String(payload.doctorName || '').trim(),
    patientName: String(payload.patientName || '').trim(),
    age: payload.age === '' || payload.age == null ? null : Number(payload.age),
    phone: String(payload.phone || '').replace(/\D/g, ''),
    whatsapp: String(payload.whatsapp || payload.phone || '').replace(/\D/g, ''),
    address: String(payload.address || '').trim(),
    tests: (payload.tests || []).map((t) => ({
      id: t.id || '',
      name: t.name || '',
      price: Number(t.price) || 0,
      category: t.category || '',
    })),
    testsText: (payload.tests || []).map((t) => t.name).join('، '),
    originalTotal: totals.originalTotal,
    discountPercent: totals.discountPercent,
    discountValue: totals.discountValue,
    netTotal: totals.netTotal,
    notes: String(payload.notes || '').trim(),
    status: 'new',
    waStatus: 'pending',
    reportNumber: '',
    updates: [{ status: 'new', at: new Date().toISOString(), by: 'الطبيب / العيادة' }],
  }
  await db.insertShared(CASES, row, caseNumber, {
    groupId: REF_GROUP,
    visibleTo: 'creator-and-admin',
    writableBy: 'members',
  })
  return row
}

/** تغيير حالة الحالة مع تسجيل كل خطوة في سجل الحالة. */
export async function setCaseStatus(caseRow, nextKey, extra = {}) {
  const meta = caseStatusOf(nextKey)
  const patch = {
    status: nextKey,
    updates: [
      ...(Array.isArray(caseRow.updates) ? caseRow.updates : []),
      { status: nextKey, at: new Date().toISOString(), by: extra.by || 'إدارة المعمل', label: meta.label },
    ],
  }
  if (extra.reportNumber !== undefined) patch.reportNumber = String(extra.reportNumber || '').trim()
  await db.updateShared(CASES, caseRow.id, patch)
  return { ...caseRow, ...patch }
}

/** هل الحالة تنتمي لهذا اليوم / الشهر؟ (مقارنة نصية على تاريخ الإنشاء) */
export function inRange(iso, from, to) {
  const at = String(iso || '')
  if (!at) return false
  return at >= from && at < to
}

/** بدايات الفترات المحلية لحساب الإحصائيات. */
export function periodBounds(preset = 'today') {
  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const iso = (d) => d.toISOString()
  if (preset === 'week') {
    const from = new Date(startOfDay)
    from.setDate(from.getDate() - 6)
    const to = new Date(startOfDay)
    to.setDate(to.getDate() + 1)
    return { from: iso(from), to: iso(to) }
  }
  if (preset === 'month') {
    return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(new Date(now.getFullYear(), now.getMonth() + 1, 1)) }
  }
  if (preset === 'prevMonth') {
    return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 1)) }
  }
  return { from: iso(startOfDay), to: iso(new Date(startOfDay.getTime() + 86400000)) }
}
