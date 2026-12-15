import React, { useEffect, useMemo, useState } from 'react'
import {
  MessageCircle, Check, AlertCircle, RefreshCw, Send, Loader2, ShieldCheck,
  ShieldAlert, Info, Inbox, Bell, Plug, RotateCw, Save, Mail,
} from 'lucide-react'
import { whatsapp } from '../../lib/whatsapp'
import { db } from '../../lib/db'
import { getSettings, saveSettings } from '../../api'
import { verifyWhatsapp, activateServerAlerts, listOrderTriggers } from '../../notify'
import { alertErrorLabel, alertNumberIssue, phoneDigits, timeOf, arDate } from '../../constants'
import { Btn, Field, Input, Spinner } from '../ui'

/**
 * صفحة «ربط واتساب» — تشخيص حقيقي لا واجهة شكلية:
 * الحالة تُقرأ من السيرفر فعلًا، والرقم لا يُعتبر متحققًا إلا بعد نجاح رسالة
 * اختبار حقيقية. كل فشل يظهر بسببه ورمز الخطأ، مع خطوات الإصلاح.
 */
export default function WhatsAppAdmin() {
  const [conn, setConn] = useState(null)
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [testResult, setTestResult] = useState(null)
  const [log, setLog] = useState([])
  const [logLoading, setLogLoading] = useState(true)
  const [triggerCount, setTriggerCount] = useState(null)

  useEffect(() => {
    let alive = true
    refreshStatus()
    getSettings().then((s) => { if (alive) setForm(s) }).catch(() => { if (alive) setForm(null) })
    loadLog()
    listOrderTriggers().then((t) => { if (alive) setTriggerCount((t || []).length) }).catch(() => { if (alive) setTriggerCount(null) })
    return () => { alive = false }
  }, [])

  async function refreshStatus() {
    setBusy('conn')
    try {
      const r = await whatsapp.isConnected()
      setConn(r || { connected: false })
    } catch {
      setConn({ connected: false })
    } finally {
      setBusy('')
    }
  }

  async function loadLog() {
    setLogLoading(true)
    try {
      const [orders, clinic, consults] = await Promise.all([
        db.selectShared('orders', {}, { order: '-createdAt', limit: 15 }).catch(() => []),
        db.selectShared('clinicBookings', {}, { order: '-createdAt', limit: 15 }).catch(() => []),
        db.selectShared('consultations', {}, { order: '-createdAt', limit: 15 }).catch(() => []),
      ])
      const rows = [
        ...(orders || []).map((o) => ({
          key: `o-${o.id}`, kind: 'زيارة منزلية', ref: o.orderNumber, name: o.patientName,
          waStatus: o.waStatus, waError: o.waError, at: o.waAt || o.createdAt,
        })),
        ...(clinic || []).map((b) => ({
          key: `c-${b.id}`, kind: 'موعد بالمعمل', ref: b.bookingNumber, name: b.patientName,
          waStatus: b.waStatus, waError: b.waError, at: b.waAt || b.createdAt,
        })),
        ...(consults || []).map((c) => ({
          key: `s-${c.id}`, kind: 'استشارة', ref: c.consultNumber, name: c.name,
          waStatus: c.waStatus, waError: c.waError, at: c.waAt || c.createdAt,
        })),
      ].filter((r) => r.waStatus)
      rows.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
      setLog(rows.slice(0, 12))
    } catch {
      setLog([])
    } finally {
      setLogLoading(false)
    }
  }

  async function runVerify() {
    setMsg('')
    setErr('')
    setTestResult(null)
    const issue = alertNumberIssue(form?.alertWhatsapp)
    if (issue) { setErr(issue); return }
    setBusy('verify')
    try {
      const res = await verifyWhatsapp(form.alertWhatsapp)
      setTestResult(res)
      if (res.ok) {
        setMsg('نجح الاختبار: وصلت رسالة حقيقية على واتساب هذا الرقم. الربط متحقق الآن.')
        setForm(await getSettings())
        await loadLog()
      } else {
        setErr(alertErrorLabel(res.code) || 'تعذر إرسال رسالة الاختبار.')
      }
      setConn(await whatsapp.isConnected().catch(() => ({ connected: false })))
    } catch {
      setErr('تعذر تنفيذ الاختبار الآن، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function saveTarget() {
    setMsg('')
    setErr('')
    const issue = alertNumberIssue(form?.alertWhatsapp)
    if (issue) { setErr(issue); return }
    setBusy('save')
    try {
      await saveSettings({ alertWhatsapp: form.alertWhatsapp || '' })
      setMsg('تم حفظ رقم استقبال التنبيهات. أرسل اختبارًا حقيقيًا للتأكد.')
      setForm(await getSettings())
    } catch {
      setErr('تعذر الحفظ — هذه الإعدادات متاحة لمالك التطبيق فقط.')
    } finally {
      setBusy('')
    }
  }

  async function toggleAlerts(key, value) {
    setMsg('')
    setErr('')
    setBusy(key)
    try {
      await saveSettings({ [key]: value })
      setForm(await getSettings())
      setMsg('تم تحديث أحداث التنبيه.')
    } catch {
      setErr('تعذر الحفظ — هذه الإعدادات متاحة لمالك التطبيق فقط.')
    } finally {
      setBusy('')
    }
  }

  async function activateBackground() {
    setMsg('')
    setErr('')
    setBusy('bg')
    try {
      const res = await activateServerAlerts()
      if (res.emailError && res.emailError !== 'NO_EMAIL') {
        setErr(
          res.emailError === 'TRIGGER_LIMIT'
            ? 'خطتك الحالية لا تسمح بعدد تنبيهات سيرفر إضافي.'
            : `تعذر تفعيل تنبيهات السيرفر (${res.emailError}).`,
        )
      } else if (res.emailError === 'NO_EMAIL') {
        setErr('أضف بريدًا احتياطيًا من تبويب «الإشعارات» أولًا.')
      } else {
        setMsg(`تم تفعيل تنبيهات السيرفر: ${res.ids.length + res.pushIds.length} تنبيهًا تعمل حتى والتطبيق مغلق.`)
      }
      if (res.pushError && res.pushError !== 'NO_GROUP') {
        setErr(`تنبيهات البريد تعمل، وإشعار الهاتف لم يُفعّل (${res.pushError}).`)
      }
      setForm(await getSettings())
      setTriggerCount((await listOrderTriggers().catch(() => [])).length)
    } catch (ex) {
      setErr(ex?.code === 'OWNER_REQUIRED' ? 'هذا الإجراء لمالك التطبيق فقط.' : 'تعذر تفعيل تنبيهات السيرفر.')
    } finally {
      setBusy('')
    }
  }

  const issue = form ? alertNumberIssue(form.alertWhatsapp) : ''
  const connected = conn?.connected === true
  const verified = Boolean(form?.waVerifiedAt)
  const sameAsBusiness = useMemo(() => {
    const target = phoneDigits(form?.alertWhatsapp)
    const business = phoneDigits(conn?.number)
    if (!target || !business) return false
    return target.length >= 4 && target.slice(-4) === business.slice(-4)
  }, [form?.alertWhatsapp, conn?.number])

  const toggleRow = (key, label, hint) => (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-primary/10 px-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-primary/80">{label}</span>
        <span className="mt-0.5 block text-[12px] leading-relaxed text-primary/62">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={form?.[key] !== false}
        disabled={!form || Boolean(busy)}
        onChange={(e) => toggleAlerts(key, e.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-[rgb(var(--color-primary))]"
      />
    </label>
  )

  return (
    <div>
      {/* ── حالة الربط الحقيقية ── */}
      <div className="card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
            <Plug size={16} className="text-secondary" /> ربط واتساب الأعمال
          </p>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold ${
            connected && verified
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : connected
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-rose-200 bg-rose-50 text-rose-600'
          }`}>
            {connected && verified ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
            {connected ? (verified ? 'مرتبط ومتحقق' : 'مرتبط — لم يُتحقق بعد') : 'غير مرتبط'}
          </span>
        </div>

        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <Stat
            label="حالة الاتصال عند المزوّد"
            value={conn === null ? '…' : connected ? `متصل ${conn?.number ? `…${conn.number}` : ''}` : 'غير متصل'}
            tone={connected ? 'text-emerald-700' : 'text-rose-600'}
          />
          <Stat
            label="آخر اختبار إرسال حقيقي"
            value={form?.waTestAt ? `${arDate(form.waTestAt)} · ${timeOf(form.waTestAt)}` : 'لم يُجرَّب بعد'}
          />
          <Stat
            label="تنبيهات السيرفر المفعّلة"
            value={triggerCount === null ? '…' : `${triggerCount}`}
          />
        </div>

        {form?.waTestError ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] leading-relaxed text-rose-700">
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            آخر اختبار فشل: {alertErrorLabel(form.waTestError)} <span className="num">({form.waTestError})</span>
          </p>
        ) : null}

        <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/62">
          <Info size={12} className="mt-0.5 shrink-0" />
          الربط الفعلي يتم من كرت إعداد واتساب في المحادثة (حساب مزوّد WhatsApp Business). ما تحتاجه هناك: مفتاح
          API لحساب المزوّد ورقم واتساب أعمال متحقق منه. لا حاجة لإدخال Access Token أو Phone Number ID أو
          Webhook هنا — المزوّد يتولى ذلك من جهته.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <Btn size="sm" onClick={runVerify} loading={busy === 'verify'} disabled={!form || Boolean(issue)}>
            <Send size={14} /> اختبار إرسال حقيقي
          </Btn>
          <Btn size="sm" variant="outline" onClick={refreshStatus} loading={busy === 'conn'}>
            <RotateCw size={14} /> إعادة قراءة حالة الاتصال
          </Btn>
          <Btn size="sm" variant="soft" onClick={activateBackground} loading={busy === 'bg'}>
            <Bell size={14} /> تفعيل تنبيهات تعمل والتطبيق مغلق
          </Btn>
        </div>

        {msg ? (
          <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">
            <Check size={14} /> {msg}
          </p>
        ) : null}
        {err ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}
        {testResult && !testResult.ok ? (
          <p className="num mt-1 text-[12px] text-primary/62">رمز الفشل: {testResult.code}</p>
        ) : null}
      </div>

      {/* ── رقم الاستقبال ── */}
      <div className="card mt-3 p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <MessageCircle size={16} className="text-secondary" /> رقم استقبال التنبيهات
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
          الرسائل تُرسل من رقم واتساب الأعمال إلى هذا الرقم (هاتف المعمل/الإدارة). يجب أن يكون رقمًا مختلفًا عن
          رقم الأعمال نفسه — الرقم لا يستطيع مراسلة نفسه.
        </p>

        {form ? (
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Field label="رقم واتساب التنبيهات" hint="مثال: 201012345678 أو 01012345678">
              <Input
                value={form.alertWhatsapp || ''}
                inputMode="tel"
                onChange={(e) => setForm({ ...form, alertWhatsapp: e.target.value })}
                placeholder="01xxxxxxxxx"
              />
              {String(form.alertWhatsapp || '').trim() && issue ? (
                <p className="mt-1 flex items-start gap-1 text-[12px] leading-relaxed text-amber-700">
                  <AlertCircle size={11} className="mt-0.5 shrink-0" /> {issue}
                </p>
              ) : null}
              {sameAsBusiness ? (
                <p className="mt-1 flex items-start gap-1 text-[12px] leading-relaxed text-amber-700">
                  <AlertCircle size={11} className="mt-0.5 shrink-0" />
                  هذا يبدو نفس رقم واتساب الأعمال — استخدم رقمًا آخر (هاتف شخصي/إداري) وإلا سيُرفض الإرسال.
                </p>
              ) : null}
            </Field>
            <Field label="بريد احتياطي" hint="يعمل من السيرفر حتى لو أُغلق التطبيق">
              <Input
                value={form.alertEmail || ''}
                type="email"
                inputMode="email"
                onChange={(e) => setForm({ ...form, alertEmail: e.target.value })}
                placeholder="lab@example.com"
              />
            </Field>
          </div>
        ) : <Spinner label="جارٍ تحميل الإعدادات…" />}

        <div className="mt-2 flex flex-wrap gap-2">
          <Btn size="sm" onClick={async () => {
            const bad = alertNumberIssue(form?.alertWhatsapp)
            if (bad) { setErr(bad); return }
            setBusy('save2'); setMsg(''); setErr('')
            try {
              await saveSettings({ alertWhatsapp: form.alertWhatsapp || '', alertEmail: form.alertEmail || '' })
              setMsg('تم حفظ قنوات التنبيه.')
              setForm(await getSettings())
            } catch {
              setErr('تعذر الحفظ — متاح لمالك التطبيق فقط.')
            } finally { setBusy('') }
          }} loading={busy === 'save2'} disabled={!form}>
            <Save size={14} /> حفظ
          </Btn>
          <a
            href={`https://wa.me/${phoneDigits(form?.alertWhatsapp) || ''}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/20 px-3 py-2 text-[12px] font-semibold text-primary/70"
          >
            <MessageCircle size={14} /> فتح محادثة هذا الرقم
          </a>
        </div>
      </div>

      {/* ── أحداث التنبيه ── */}
      <div className="card mt-3 p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <Bell size={16} className="text-secondary" /> أحداث تُرسل تنبيهًا للإدارة
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
          الحجز الجديد (زيارة منزلية أو موعد بالمعمل) يُنبّه دائمًا. يمكنك إيقاف بقية الأحداث من هنا.
        </p>
        <div className="mt-2 space-y-2">
          {toggleRow('alertOnConsult', 'استشارة / حالة جديدة من طبيب أو عيادة', 'يصل تنبيه لحظة إرسال العميل طلب استشارة.')}
          {toggleRow('alertOnCancel', 'إلغاء حجز', 'يصل تنبيه عند إلغاء حجز زيارة منزلية أو موعد بالمعمل.')}
          {toggleRow('alertOnReschedule', 'تعديل موعد الحجز', 'يصل تنبيه عند تغيير تاريخ أو ساعة الحجز من لوحة التحكم.')}
        </div>
      </div>

      {/* ── آخر محاولات الإرسال ── */}
      <div className="card mt-3 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
            <Inbox size={16} className="text-secondary" /> آخر محاولات الإرسال
          </p>
          <button
            onClick={loadLog}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary/8 px-2 py-1 text-[12px] font-bold text-primary/60"
          >
            <RefreshCw size={11} className={logLoading ? 'animate-spin' : ''} /> تحديث
          </button>
        </div>
        <div className="mt-2 space-y-1.5">
          {logLoading ? (
            <p className="flex items-center gap-1.5 text-[12px] text-primary/62">
              <Loader2 size={12} className="animate-spin" /> جارٍ قراءة السجل…
            </p>
          ) : log.length ? (
            log.map((r) => (
              <div key={r.key} className="rounded-xl border border-primary/10 px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-primary/70">
                    {r.kind} · <span className="num">{r.ref}</span> — {r.name || ''}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-[12px] font-bold ${
                    r.waStatus === 'sent'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : r.waStatus === 'failed'
                        ? 'border-rose-200 bg-rose-50 text-rose-600'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}>
                    {r.waStatus === 'sent' ? 'وصل' : r.waStatus === 'failed' ? 'فشل' : 'لم يُرسل'}
                  </span>
                </div>
                {r.waStatus === 'failed' && r.waError ? (
                  <p className="mt-1 text-[12px] leading-relaxed text-rose-600">
                    {alertErrorLabel(r.waError)} <span className="num">({r.waError})</span>
                  </p>
                ) : null}
                {r.at ? <p className="num mt-0.5 text-[12px] text-primary/35">{arDate(r.at)} · {timeOf(r.at)}</p> : null}
              </div>
            ))
          ) : (
            <p className="rounded-xl bg-primary/4 px-3 py-2 text-[12px] leading-relaxed text-primary/66">
              لا محاولات إرسال مسجّلة بعد.
            </p>
          )}
        </div>
      </div>

      {/* ── استقبال الرسائل ── */}
      <div className="card mt-3 p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <Mail size={16} className="text-secondary" /> استقبال الرسائل والردود
        </p>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-relaxed text-primary/70">
          <li>• إرسال التنبيهات من التطبيق اتجاه واحد: رسائل تصل على واتساب المعمل، وردود العملاء تصل على هاتفك مباشرة ولا تُقرأ داخل التطبيق.</li>
          <li>• واتساب لا يسمح برسائل مجانية إلا داخل نافذة 24 ساعة من آخر رسالة أرسلها المستلم إلى رقم الأعمال — أرسل رسالة من هاتفك إلى رقم الأعمال لفتح النافذة قبل الاختبار.</li>
          <li>• خارج النافذة تحتاج «قالب رسالة» معتمدًا من المزوّد؛ التنبيهات الفورية بالبريد وإشعارات الهاتف تعمل دائمًا بلا هذه القيود.</li>
          <li>• لا يوجد رد تلقائي ولا قراءة لمحادثات الرقم — هذا قيد واتساب نفسه وليس إعدادًا ناقصًا.</li>
        </ul>
      </div>
    </div>
  )
}

function Stat({ label, value, tone = 'text-primary' }) {
  return (
    <div className="rounded-xl border border-primary/10 bg-primary/4 px-3 py-2">
      <p className="text-[12px] font-semibold text-primary/62">{label}</p>
      <p className={`num mt-0.5 text-[13px] font-bold ${tone}`}>{value}</p>
    </div>
  )
}
