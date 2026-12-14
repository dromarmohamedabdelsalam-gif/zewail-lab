/**
 * محرّك واتساب: تطبيع الكلمات العربية، مطابقة الردود الجاهزة، قراءة الرسائل
 * الواردة من الويب هوك بصيغ مزوّدين مختلفة، وإرسال حقيقي مع تسجيل النتيجة.
 */
import { whatsapp } from './lib/whatsapp'
import { db } from './lib/db'
import { team } from './lib/team'
import { CONTACT } from './constants'

export const WA = { inbox: 'waInbox', outbox: 'waOutbox', replies: 'waReplies' }

export const WA_ERRORS = {
  NO_CONNECTION: 'رقم واتساب الأعمال غير مرتبط بعد — أكمل كرت الربط في المحادثة أولًا.',
  WINDOW_CLOSED: 'انتهت نافذة الـ24 ساعة لهذا الرقم — لا تُقبل رسالة حرة إلا بعد أن يراسلنا العميل، أو استخدم قالبًا معتمدًا.',
  TEMPLATE_NOT_ALLOWED: 'القالب لهذا الرقم يحتاج إرسالًا من مالك التطبيق أو مشرف فريق المعمل.',
  TEMPLATE_UNAVAILABLE: 'القالب غير موجود أو غير معتمد عند المزوّد.',
  BAD_RECIPIENT: 'رقم غير صالح أو أنه رقم واتساب الأعمال نفسه — الرقم لا يراسل نفسه.',
  ACCOUNT_LIMITED: 'حساب المزوّد غير مكتمل التفعيل — أكمل إعداد الرقم عند المزوّد.',
  QUOTA_EXCEEDED: 'تجاوزت حد الإرسال اليومي.',
  RATE_LIMITED: 'إرسال كثير في وقت قصير — انتظر قليلًا ثم أعد المحاولة.',
  SEND_FAILED: 'تعذر إرسال الرسالة.',
}

export const waErrorLabel = (code) => WA_ERRORS[code] || (code ? `تعذر الإرسال (${code}).` : 'تعذر الإرسال.')

/** تطبيع نص عربي/إنجليزي للمقارنة: بلا تشكيل، أ/إ/آ→ا، ى→ي، ة→ه، بلا ترقيم. */
export function normalizeText(input) {
  return String(input ?? '')
    .toLowerCase()
    .replace(/[\u0617-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** كلمات رد واحد: مصفوفة أو نص مفصول بفواصل/أسطر. */
export function keywordsOf(rule) {
  const raw = rule?.keywords
  if (Array.isArray(raw)) return raw.map((k) => String(k || '').trim()).filter(Boolean)
  return String(raw || '')
    .split(/[,،\n\r]+/)
    .map((k) => k.trim())
    .filter(Boolean)
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * يعيد أفضل رد مطابق لرسالة العميل.
 * whole = الكلمة ككلمة مستقلة، partial = الكلمة داخل النص.
 * الأولوية: priority تنازليًا، ثم طول الكلمة المفتاحية (الأخص أولًا).
 */
export function matchRule(rules, message) {
  const text = normalizeText(message)
  if (!text) return null
  const scored = []
  for (const rule of rules || []) {
    if (!rule || rule.active === false) continue
    const partial = rule.matchMode === 'partial'
    for (const raw of keywordsOf(rule)) {
      const kw = normalizeText(raw)
      if (!kw) continue
      const hit = partial
        ? text.includes(kw)
        : new RegExp(`(^|\\s)${escapeRe(kw)}(\\s|$)`).test(text)
      if (hit) {
        scored.push({ rule, weight: Number(rule.priority || 0) * 1000 + kw.length })
        break
      }
    }
  }
  if (!scored.length) return null
  scored.sort((a, b) => b.weight - a.weight)
  return scored[0].rule
}

const TYPE_LABELS = {
  image: '📷 صورة', audio: '🎧 رسالة صوتية', voice: '🎧 رسالة صوتية',
  video: '🎬 فيديو', document: '📄 ملف', location: '📍 موقع',
  sticker: '🎨 ملصق', contacts: '👤 جهة اتصال',
}

/** يقرأ صفًا ورد من الويب هوك بأي صيغة مزوّد (Meta / YCloud) ويعيد حقولًا موحّدة. */
export function parseInbound(row) {
  const out = {
    id: '', from: '', name: '', type: 'text', text: '',
    at: row?.createdAt || row?.__createdAt || '', raw: row?.raw || null,
  }
  if (!row) return out
  if (row.from) out.from = String(row.from)
  if (row.sender) out.name = String(row.sender)
  if (row.text) out.text = String(row.text)
  if (row.type) out.type = String(row.type)

  const raw = row.raw
  if (raw && typeof raw === 'object') {
    const m = raw?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]
    const c = raw?.entry?.[0]?.changes?.[0]?.value?.contacts?.[0]
    if (m && typeof m === 'object') {
      if (!out.from && m.from) out.from = String(m.from)
      if (m.type) out.type = String(m.type)
      if (!out.id && m.id) out.id = String(m.id)
      const t = m.text?.body || m.button?.text || m.interactive?.button_reply?.title
        || m.interactive?.list_reply?.title || ''
      if (!out.text && t) out.text = String(t)
      if (!out.name && c?.profile?.name) out.name = String(c.profile.name)
    }
    const w = raw.whatsappInboundMessage || raw.message || raw.data
    if (w && typeof w === 'object') {
      if (!out.from) out.from = String(w.from || w.customerPhone || w.phone || '')
      if (w.type) out.type = String(w.type)
      if (!out.id) out.id = String(w.id || w.wamid || '')
      const t = (typeof w.text === 'string' ? w.text : w.text?.body)
        || w.button?.text || w.interactive?.button_reply?.title || ''
      if (!out.text && t) out.text = String(t)
      if (!out.name) out.name = String(w.customerProfile?.name || w.profileName || '')
    }
  }
  if (!out.text) out.text = TYPE_LABELS[out.type] || 'رسالة'
  return out
}

export const digitsOf = (v) => String(v || '').replace(/\D/g, '')

/**
 * يستبدل {location} أو {map} داخل نص الرد برابط موقع المعمل المحفوظ حاليًا
 * (قسم «الموقع الجغرافي» في لوحة التحكم) — فلا يبقى في الردود رابط قديم.
 */
export async function fillMapLink(text) {
  const body = String(text || '')
  if (!/\{\s*(location|map)\s*\}/i.test(body)) return body
  let lat = CONTACT.coords[0]
  let lng = CONTACT.coords[1]
  try {
    const row = await db.getShared('settings', 'main')
    if (row?.locationLat != null && row?.locationLng != null) {
      const la = Number(row.locationLat)
      const ln = Number(row.locationLng)
      if (Number.isFinite(la) && Number.isFinite(ln) && !(la === 0 && ln === 0)) { lat = la; lng = ln }
    }
  } catch { /* يبقى الموقع الافتراضي */ }
  const link = `https://maps.google.com/?q=${lat},${lng}`
  return body.replace(/\{\s*(location|map)\s*\}/gi, link)
}

/** مفتاح المحادثة: آخر 9 أرقام، فلا يفرّق بين 2011… و011… */
export const convKey = (phone) => digitsOf(phone).slice(-9)

async function groupId() {
  try { return await team.groupId() } catch { return null }
}

async function logOutgoing({ to, text, status, code = '', ruleId = '', messageId = '' }) {
  const gid = await groupId()
  const row = {
    to, text: String(text || '').slice(0, 4000), status,
    error: code, ruleId, messageId,
    at: new Date().toISOString(),
  }
  try {
    await db.insertShared(
      WA.outbox, row,
      `out-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      gid ? { groupId: gid, visibleTo: 'group' } : undefined,
    )
  } catch { /* التسجيل تحسين إضافي — الإرسال نفسه تم أو فشل */ }
}

/** يزيد عدّاد استخدام الرد ويحدّث آخر استخدام. */
export async function bumpRuleUse(ruleId) {
  if (!ruleId) return
  try { await db.incrementShared(WA.replies, ruleId, 'used', 1) } catch { /* العدّاد تحسين */ }
  try {
    const gid = await groupId()
    await db.updateShared(WA.replies, ruleId, { lastUsedAt: new Date().toISOString() },
      gid ? { groupId: gid } : undefined)
  } catch { /* تحسين */ }
}

/** إرسال حقيقي من رقم واتساب الأعمال — يسجّل النتيجة والفشل بسببه. */
export async function sendText({ to, text, ruleId = '' }) {
  const digits = digitsOf(to)
  if (!digits) return { ok: false, code: 'BAD_RECIPIENT', message: WA_ERRORS.BAD_RECIPIENT }
  try {
    const res = await whatsapp.send({ to: digits, text })
    await logOutgoing({ to: digits, text, status: 'sent', messageId: res?.messageId || '' })
    await bumpRuleUse(ruleId)
    return { ok: true, deduped: res?.deduped === true }
  } catch (err) {
    const code = err?.code || 'SEND_FAILED'
    const message = err?.say || waErrorLabel(code)
    await logOutgoing({ to: digits, text, status: 'failed', code, ruleId })
    return { ok: false, code, message }
  }
}

/** الردود الابتدائية المعتمدة — يمكن تعديلها وحذفها بالكامل من لوحة التحكم. */
export const STARTER_REPLIES = [
  {
    name: 'العنوان والموقع',
    keywords: ['عنوان', 'عنوانكم', 'فين', 'مكان', 'مكانكم', 'اللوكيشن', 'لوكيشن', 'موقع', 'موقعكم', 'address', 'location'],
    matchMode: 'whole',
    priority: 9,
    text: 'عنوان معامل زويل: مدينة 6 أكتوبر – ميدان الحصري – أبراج الأمريكية 5 – مدخل البرج أمام بلبلن – الدور الرابع بالأسانسير.\nاللوكيشن على الخريطة: https://maps.google.com/?q=29.9353,30.9182\nمواعيد العمل: يوميًا من 8 صباحًا حتى 10 مساءً.',
  },
  {
    name: 'الأسعار',
    keywords: ['سعر', 'أسعار', 'اسعار', 'بكام', 'الكشف', 'price', 'prices'],
    matchMode: 'whole',
    priority: 8,
    text: 'قائمة الأسعار المعتمدة موجودة على صفحة التحاليل في موقعنا، ويمكنك أيضًا كتابة اسم التحليل هنا وسأرسل لك سعره فورًا.',
  },
  {
    name: 'الحجز',
    keywords: ['حجز', 'احجز', 'أحجز', 'موعد', 'booking', 'book'],
    matchMode: 'whole',
    priority: 8,
    text: 'يمكنك الحجز مباشرة من موقعنا: اختر «حجز في المعمل» أو «حجز زيارة منزلية» من الصفحة الرئيسية، وأكمل بياناتك في دقيقة.',
  },
  {
    name: 'الزيارة المنزلية',
    keywords: ['زيارة منزلية', 'سحب منزلي', 'منزلي', 'البيت', 'في البيت', 'home visit'],
    matchMode: 'partial',
    priority: 7,
    text: 'خدمة سحب العينات من المنزل متاحة داخل مدينة 6 أكتوبر والمناطق المجاورة. يمكنك طلبها من الصفحة الرئيسية بضغط «حجز زيارة منزلية»، ويصلك فني السحب في الموعد الذي تختاره.',
  },
  {
    name: 'مواعيد العمل',
    keywords: ['مواعيد', 'مواعيد العمل', 'مفتوح', 'بتفتحوا', 'ساعات العمل', 'hours'],
    matchMode: 'partial',
    priority: 7,
    text: 'مواعيد العمل: يوميًا من 8 صباحًا حتى 10 مساءً، والجمعة من 2 ظهرًا حتى 10 مساءً.',
  },
  {
    name: 'العروض والخصومات',
    keywords: ['عرض', 'عروض', 'خصم', 'خصومات', 'offer', 'discount'],
    matchMode: 'whole',
    priority: 6,
    text: 'عروض الشهر الحالية معروضة على الصفحة الرئيسية في قسم «عروض الشهر». أخبرني بالعرض الذي يهمك وأرسل لك تفاصيله.',
  },
  {
    name: 'النتائج',
    keywords: ['نتيجة', 'نتائج', 'النتيجة', 'نتيجتي', 'result', 'results'],
    matchMode: 'whole',
    priority: 6,
    text: 'لاستلام نتائجك: افتح صفحة «نتائج التحاليل» في الموقع، وأدخل رقم الفاتورة ورمز التحقق الذي استلمته. النتائج لا تظهر لأي شخص آخر.',
  },
  {
    name: 'فيتامين د',
    keywords: ['فيتامين د', 'فيتامين d', 'vitamin d', 'فيتامين'],
    matchMode: 'partial',
    priority: 5,
    text: 'تحليل فيتامين د (Vitamin D) متاح لدينا، وسعره معتمد على صفحة التحاليل. تحضير التحليل: لا يحتاج صيامًا.',
  },
  {
    name: 'صورة الدم CBC',
    keywords: ['صورة دم', 'cbc', 'صورة الدم', 'تحليل دم'],
    matchMode: 'partial',
    priority: 5,
    text: 'تحليل صورة الدم الكاملة (CBC) متاح لدينا، وسعره معتمد على صفحة التحاليل. لا يحتاج صيامًا ويمكن إجراؤه في أي وقت.',
  },
  {
    name: 'تحويل لموظف',
    keywords: ['موظف', 'خدمة العملاء', 'أتكلم مع حد', 'حد يرد', 'human', 'agent'],
    matchMode: 'partial',
    priority: 10,
    text: 'تمام، سأحوّل محادثتك إلى أحد موظفي خدمة العملاء وسيرد عليك في أقرب وقت خلال ساعات العمل.',
  },
]
