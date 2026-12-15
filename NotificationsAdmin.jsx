import React, { useEffect, useState } from 'react'
import {
  Bell, Send, Info, Check, AlertCircle, Smartphone, RefreshCw, MessageCircle,
  Mail, Save, Zap, Trash2, Loader2, ShieldAlert,
} from 'lucide-react'
import { push } from '../../lib/push'
import { whatsapp } from '../../lib/whatsapp'
import { email } from '../../lib/email'
import { getSettings, saveSettings } from '../../api'
import {
  activateServerAlerts, deactivateServerAlerts, listOrderTriggers, buildOrderAlert, verifyWhatsapp,
} from '../../notify'
import { CONTACT, alertErrorLabel, alertNumberIssue, phoneDigits } from '../../constants'
import { Btn, Field, Input, Textarea, Spinner } from '../ui'

/**
 * إدارة الإشعارات:
 * - تنبيه وصول حجز جديد: واتساب فوري + بريد احتياطي.
 * - تنبيه البريد يعمل على السيرفر (يصل حتى لو أُغلق المتصفح فور الحجز).
 * - إشعارات العملاء (push) على أجهزتهم المثبّتة.
 */
export default function NotificationsAdmin({ owner = false }) {
  const [diag, setDiag] = useState(() => {
    try { return push.diagnose() } catch { return null }
  })
  const [title, setTitle] = useState('معامل زويل للتحاليل الطبية')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // إعدادات تنبيه الحجز
  const [form, setForm] = useState(null)
  const [waConn, setWaConn] = useState(null)
  const [triggersList, setTriggersList] = useState(null)
  const [alertMsg, setAlertMsg] = useState('')
  const [alertErr, setAlertErr] = useState('')

  useEffect(() => {
    let alive = true
    getSettings()
      .then((s) => { if (alive) setForm(s) })
      .catch(() => { if (alive) setForm({ alertWhatsapp: '', alertEmail: '', emailTriggerOn: false, alertTriggerIds: [] }) })
    whatsapp.isConnected()
      .then((r) => { if (alive) setWaConn(r) })
      .catch(() => { if (alive) setWaConn({ connected: false }) })
    refreshTriggers()
    return () => { alive = false }
  }, [])

  async function refreshConn() {
    setAlertMsg('')
    setAlertErr('')
    setBusy('conn')
    try {
      const r = await whatsapp.isConnected()
      setWaConn(r || { connected: false })
      if (r?.connected) setAlertMsg('رقم واتساب الأعمال مرتبط بهذا التطبيق الآن.')
      else setAlertErr('رقم واتساب الأعمال غير مرتبط بعد — أكمل كرت الربط في المحادثة ثم اضغط تحديث الحالة.')
    } catch {
      setWaConn({ connected: false })
      setAlertErr('تعذر قراءة حالة الربط الآن، أعد المحاولة.')
    } finally {
      setBusy('')
    }
  }

  async function refreshTriggers() {
    try {
      const list = await listOrderTriggers()
      setTriggersList(list)
    } catch {
      setTriggersList([])
    }
  }

  async function sendNow() {
    setMsg('')
    setErr('')
    if (!body.trim()) { setErr('اكتب نص الإشعار أولًا.'); return }
    setBusy('push')
    try {
      const res = await push.broadcast({ title: title.trim() || 'معامل زويل', body: body.trim(), url: '#/' })
      setMsg(`تم إرسال الإشعار — وصل إلى ${res?.sent ?? 0} جهاز.`)
      setBody('')
    } catch (ex) {
      setErr(
        ex?.status === 403
          ? 'إرسال إشعار عام متاح لمالك التطبيق فقط.'
          : 'تعذر الإرسال الآن. تأكد أن التطبيق منشور ومثبّت على أجهزة العملاء.',
      )
    } finally {
      setBusy('')
    }
  }

  async function saveAlertConfig() {
    setAlertMsg('')
    setAlertErr('')
    const issue = alertNumberIssue(form.alertWhatsapp)
    if (String(form.alertWhatsapp || '').trim() && issue) { setAlertErr(issue); return }
    setBusy('save')
    try {
      await saveSettings({
        alertWhatsapp: form.alertWhatsapp || '',
        alertEmail: form.alertEmail || '',
      })
      setAlertMsg('تم حفظ قنوات التنبيه. سيصل تنبيه كل حجز جديد عليها.')
      await refreshTriggers()
    } catch {
      setAlertErr('تعذر الحفظ. هذه الإعدادات متاحة لمالك التطبيق فقط.')
    } finally {
      setBusy('')
    }
  }

  async function testWhatsapp() {
    setAlertMsg('')
    setAlertErr('')
    const issue = alertNumberIssue(form?.alertWhatsapp)
    if (issue) { setAlertErr(issue); return }
    setBusy('wa')
    try {
      // اختبار حقيقي: لا يُعتبر الرقم متحققًا إلا بعد نجاح إرسال فعلي
      const res = await verifyWhatsapp(form?.alertWhatsapp)
      if (res.ok) {
        setAlertMsg('نجح الاختبار: وصلت رسالة حقيقية على واتساب — الربط متحقق الآن.')
        setForm(await getSettings())
      } else {
        setAlertErr(`${alertErrorLabel(res.code) || 'تعذر إرسال التنبيه التجريبي.'}${res.code ? ` (${res.code})` : ''}`)
      }
    } catch {
      setAlertErr('تعذر تنفيذ الاختبار الآن، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function testEmail() {
    setAlertMsg('')
    setAlertErr('')
    const to = String(form?.alertEmail || '').trim()
    if (!to) { setAlertErr('أدخل بريد استقبال التنبيهات ثم احفظ أولًا.'); return }
    setBusy('mail')
    try {
      await email.send({
        to,
        subject: 'رسالة اختبار — تنبيهات معامل زويل',
        body: 'هذه رسالة اختبار من لوحة تحكم معامل زويل. سيصلك تنبيه مثلها عند كل حجز زيارة منزلية جديد.',
      })
      setAlertMsg('تم إرسال البريد التجريبي بنجاح.')
    } catch (ex) {
      const paused = String(ex?.code || '').includes('PAUSED')
        || String(ex?.message || '').toLowerCase().includes('paused')
      setAlertErr(
        paused
          ? 'إرسال البريد متوقف مؤقتًا على مستوى المنصة من جهة الخدمة — ليس خطأ في إعداداتك، ويعود تلقائيًا. التنبيهات واتساب وإشعارات الهاتف لا تتأثر، وسبب التوقف مسجّل في «سجل الإرسال».'
          : ex?.code === 'QUOTA_EXCEEDED' || ex?.code === 'DAILY_LIMIT'
            ? 'تم استهلاك الحد اليومي لإرسال البريد — جرّب غدًا.'
            : ex?.code === 'RATE_LIMITED'
              ? 'محاولات كثيرة إلى نفس البريد — انتظر قليلًا.'
              : 'تعذر إرسال البريد التجريبي.',
      )
    } finally {
      setBusy('')
    }
  }

  async function activateServer() {
    setAlertMsg('')
    setAlertErr('')
    setBusy('trigger')
    try {
      const res = await activateServerAlerts()
      if (res.emailError && res.emailError !== 'NO_EMAIL') {
        setAlertErr(
          res.emailError === 'TRIGGER_LIMIT'
            ? 'خطتك الحالية لا تسمح بتنبيهات إضافية على السيرفر.'
            : `تعذر تفعيل تنبيه البريد (${res.emailError}).`,
        )
      } else if (res.emailError === 'NO_EMAIL') {
        setAlertErr('أدخل بريد استقبال التنبيهات أولًا ثم أعد المحاولة.')
      } else {
        setAlertMsg('تم تفعيل تنبيه البريد على السيرفر — يصل حتى لو أغلق العميل المتصفح فور الحجز.')
      }
      if (res.pushError && res.pushError !== 'NO_GROUP') {
        setAlertMsg((m) => m || `تنبيه البريد يعمل، لكن إشعار الهاتف لم يُفعّل (${res.pushError}).`)
      }
      setForm(await getSettings())
      await refreshTriggers()
    } catch (ex) {
      setAlertErr(ex?.code === 'OWNER_REQUIRED' ? 'هذا الإجراء لمالك التطبيق فقط.' : 'تعذر تفعيل التنبيهات على السيرفر.')
    } finally {
      setBusy('')
    }
  }

  async function deactivateServer() {
    setAlertMsg('')
    setAlertErr('')
    setBusy('trigger')
    try {
      const ids = [
        ...(Array.isArray(form?.alertTriggerIds) ? form.alertTriggerIds : []),
        ...((triggersList || []).map((t) => t.id)),
      ]
      await deactivateServerAlerts([...new Set(ids)])
      setAlertMsg('تم إيقاف تنبيهات السيرفر — سيبقى تنبيه واتساب الفوري كما هو.')
      setForm(await getSettings())
      await refreshTriggers()
    } catch {
      setAlertErr('تعذر إيقاف التنبيهات، حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  const waConnected = waConn?.connected === true
  const activeTriggers = (triggersList || []).filter((t) => t.action === 'email' || t.action === 'push')

  return (
    <div>
      {/* ── تنبيه وصول حجز جديد ── */}
      <div className="card p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <Bell size={16} className="text-secondary" /> تنبيه وصول حجز جديد
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
          كل حجز (زيارة منزلية أو موعد داخل المعمل) يُحفظ أولًا، ثم يُرسل تنبيه فوري على واتساب الإدارة، وبريد
          إلكتروني احتياطي يعمل على السيرفر حتى لو أغلق العميل المتصفح بعد الحجز. نتيجة كل محاولة إرسال تظهر داخل
          تفاصيل الطلب أو الحجز.
        </p>

        {/* حالة الربط — تشخيص حقيقي لثلاث خطوات */}
        <div className={`mt-2 rounded-xl border px-3 py-2.5 text-[12px] leading-relaxed ${
          waConnected && !alertNumberIssue(form?.alertWhatsapp) && String(form?.alertWhatsapp || '').trim()
            ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
            : 'border-amber-200 bg-amber-50/60 text-amber-800'
        }`}>
          <p className="flex items-center justify-between gap-2 font-bold">
            <span className="flex items-center gap-1.5">
              <MessageCircle size={13} className="shrink-0" />
              رقم واتساب الأعمال: {waConnected ? `مرتبط ${waConn?.number ? `(…${waConn.number})` : ''}` : 'غير مرتبط بعد'}
            </span>
            {!waConnected ? <ShieldAlert size={14} className="shrink-0" /> : <Check size={14} className="shrink-0" />}
          </p>

          <ol className="mt-2 space-y-1.5">
            <li className="flex items-start gap-1.5">
              <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                waConnected ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
              }`}>{waConnected ? '✓' : '1'}</span>
              <span>
                ربط رقم واتساب الأعمال بالمعمل من كرت الإعداد في المحادثة (يحتاج حساب مزوّد WhatsApp Business).
                {!waConnected ? ' هذا هو السبب المباشر لعدم وصول التنبيهات الآن.' : ''}
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                String(form?.alertWhatsapp || '').trim() && !alertNumberIssue(form?.alertWhatsapp)
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-600 text-white'
              }`}>
                {String(form?.alertWhatsapp || '').trim() && !alertNumberIssue(form?.alertWhatsapp) ? '✓' : '2'}
              </span>
              <span>حفظ رقم واتساب تستقبل عليه التنبيهات (رقم هاتف شخصي للمعمل، وليس نفس رقم واتساب الأعمال).</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-bold text-primary">3</span>
              <span>
                أرسل رسالة واحدة من هاتفك إلى رقم واتساب الأعمال لتفتح نافذة الاستقبال، ثم اضغط «اختبار واتساب».
                الرسائل المجانية تصل فقط خلال 24 ساعة من آخر رسالة أرسلتها إلى رقم الأعمال.
              </span>
            </li>
          </ol>

          <button
            onClick={refreshConn}
            disabled={busy === 'conn'}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2 py-1 text-[12px] font-bold text-primary/70 disabled:opacity-60"
          >
            <RefreshCw size={11} className={busy === 'conn' ? 'animate-spin' : ''} /> تحديث حالة الربط
          </button>
        </div>

        {form ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field
              label="رقم واتساب لاستقبال التنبيهات"
              hint="بصيغة دولية أو محلية مثل 01012345678 — ويجب ألا يكون نفس رقم واتساب الأعمال"
            >
              <Input
                value={form.alertWhatsapp || ''}
                inputMode="tel"
                onChange={(e) => setForm({ ...form, alertWhatsapp: e.target.value })}
                placeholder="01xxxxxxxxx"
              />
              {String(form.alertWhatsapp || '').trim() && alertNumberIssue(form.alertWhatsapp) ? (
                <p className="mt-1 flex items-start gap-1 text-[12px] leading-relaxed text-amber-700">
                  <AlertCircle size={11} className="mt-0.5 shrink-0" /> {alertNumberIssue(form.alertWhatsapp)}
                </p>
              ) : null}
            </Field>
            <Field label="بريد إلكتروني احتياطي" hint="يصل عليه تنبيه كل حجز جديد">
              <Input
                value={form.alertEmail || ''}
                type="email"
                inputMode="email"
                onChange={(e) => setForm({ ...form, alertEmail: e.target.value })}
                placeholder="lab@example.com"
              />
            </Field>
          </div>
        ) : <Spinner label="جارٍ تحميل إعدادات التنبيه…" />}

        <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-primary/56">
          <Info size={12} className="mt-0.5 shrink-0" />
          يُحفظ الرقم والبريد في إعدادات التطبيق العامة لأن العميل هو من يُطلق التنبيه لحظة الحجز — استخدم رقمًا
          مخصصًا للمعمل وليس رقمًا شخصيًا حساسًا.
        </p>

        {alertMsg ? (
          <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary">
            <Check size={14} /> {alertMsg}
          </p>
        ) : null}
        {alertErr ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {alertErr}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <Btn size="sm" onClick={saveAlertConfig} loading={busy === 'save'} disabled={!form}>
            <Save size={14} /> حفظ قنوات التنبيه
          </Btn>
          <Btn size="sm" variant="outline" onClick={testWhatsapp} loading={busy === 'wa'} disabled={!form}>
            <MessageCircle size={14} /> اختبار واتساب
          </Btn>
          <Btn size="sm" variant="outline" onClick={testEmail} loading={busy === 'mail'} disabled={!form}>
            <Mail size={14} /> اختبار البريد
          </Btn>
        </div>
      </div>

      {/* ── تنبيهات السيرفر ── */}
      <div className="card mt-3 p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <Zap size={16} className="text-secondary" /> تنبيهات تعمل والتطبيق مغلق
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
          هذه تنبيهات ينفّذها السيرفر لحظة حفظ الحجز، فلا تعتمد على بقاء صفحة العميل مفتوحة: بريد إلكتروني فوري
          للإدارة، ومحاولة إشعار هاتف لأعضاء فريق المعمل المشتركين في الإشعارات.
        </p>

        <div className="mt-2 flex flex-wrap gap-2">
          <Btn size="sm" variant="secondary" onClick={activateServer} loading={busy === 'trigger'}>
            <Zap size={14} /> تفعيل / تحديث تنبيهات السيرفر
          </Btn>
          <Btn size="sm" variant="outline" onClick={deactivateServer} loading={busy === 'trigger'}>
            <Trash2 size={14} /> إيقاف
          </Btn>
          <Btn size="sm" variant="ghost" onClick={refreshTriggers} loading={busy === 'refresh'}>
            <RefreshCw size={14} /> تحديث الحالة
          </Btn>
        </div>

        <div className="mt-3 space-y-1.5">
          {triggersList === null ? (
            <p className="flex items-center gap-1.5 text-[12px] text-primary/62"><Loader2 size={12} className="animate-spin" /> جارٍ قراءة التنبيهات…</p>
          ) : activeTriggers.length ? (
            activeTriggers.map((t) => (
              <div key={t.id} className="rounded-xl border border-primary/10 px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-primary/70">
                    {t.action === 'email' ? 'بريد إلكتروني' : 'إشعار هاتف للفريق'} ·{' '}
                    {t.collection === 'clinicBookings' ? 'موعد بالمعمل' : 'زيارة منزلية'}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-[12px] font-bold ${
                    t.status === 'active' || t.status === 'waiting'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {t.status || 'active'}{t.waitsForPlan ? ' · ينتظر الخطة' : ''}
                  </span>
                </div>
                <p className="num mt-1 text-[12px] text-primary/62">
                  عدد مرات التشغيل: {t.fireCount ?? 0}
                  {t.lastFiredAt ? ` · آخر مرة: ${new Date(t.lastFiredAt).toLocaleString('ar-EG-u-nu-latn')}` : ''}
                </p>
                {t.lastError ? (
                  <p className="mt-1 text-[12px] leading-relaxed text-rose-600">آخر خطأ: {t.lastError}</p>
                ) : null}
              </div>
            ))
          ) : (
            <p className="rounded-xl bg-primary/4 px-3 py-2 text-[12px] leading-relaxed text-primary/66">
              لا توجد تنبيهات سيرفر مُفعّلة حاليًا. اضغط «تفعيل» مرة واحدة ليصلك تنبيه البريد حتى لو أغلق العميل
              المتصفح بعد الحجز.
            </p>
          )}
        </div>
      </div>

      {/* ── إشعارات العملاء ── */}
      <div className="card mt-3 p-4">
        <p className="flex items-center gap-2 text-[13px] font-bold text-primary">
          <Smartphone size={15} className="text-secondary" /> إشعارات العملاء
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
          يُرسل الإشعار من السيرفر ويظهر كإشعار عادي على هاتف العميل حتى لو كان التطبيق مغلقًا.
          على الآيفون يجب تثبيت التطبيق من رابطه العام («إضافة إلى الشاشة الرئيسية») قبل وصول الإشعارات.
        </p>

        <div className="mt-2 grid gap-1.5 rounded-xl bg-primary/4 px-3 py-2.5 text-[12px] text-primary/60">
          <p className="flex items-center gap-1.5">
            <Smartphone size={13} className="shrink-0 text-primary/56" />
            حالة هذه الجلسة: {diag?.supported ? 'مدعومة' : 'غير مدعومة'} ·
            {diag?.installed ? ' التطبيق مثبّت' : ' غير مثبّت على هذا الجهاز'} ·
            إذن الإشعارات: {diag?.permission || 'غير معروف'}
          </p>
          {diag?.hint ? <p className="flex items-start gap-1.5 text-primary/62"><Info size={13} className="mt-0.5 shrink-0" /> {diag.hint}</p> : null}
          <button
            onClick={() => { try { setDiag(push.diagnose()) } catch { setDiag(null) } }}
            className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-lg bg-white px-2 py-1 text-[12px] font-bold text-primary/60"
          >
            <RefreshCw size={11} /> تحديث الحالة
          </button>
        </div>
      </div>

      <div className="card mt-3 p-4">
        <p className="text-[13px] font-bold text-primary">إرسال إشعار لكل العملاء المشتركين</p>
        {msg ? <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold text-secondary"><Check size={14} /> {msg}</p> : null}
        {err ? <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600"><AlertCircle size={14} /> {err}</p> : null}
        <div className="mt-2 grid gap-3">
          <Field label="عنوان الإشعار">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="معامل زويل للتحاليل الطبية" />
          </Field>
          <Field label="نص الإشعار" hint="مثال: عروض الشهر الجديد متاحة الآن — راجع قسم العروض الشهرية.">
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="اكتب الرسالة التي ستظهر على هاتف العميل…" />
          </Field>
          <Btn onClick={sendNow} loading={busy === 'push'} disabled={busy === 'push' || !owner}>
            <Send size={16} /> إرسال الإشعار
          </Btn>
          {!owner ? (
            <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-amber-700">
              <AlertCircle size={13} className="mt-0.5 shrink-0" /> الإرسال العام متاح لمالك التطبيق فقط.
            </p>
          ) : null}
        </div>
      </div>

      <div className="card mt-3 p-4">
        <p className="text-[13px] font-bold text-primary">إشعارات تلقائية داخل التطبيق</p>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-relaxed text-primary/70">
          <li>• عند نشر نتيجة في «نتائج المرضى» يُرسل إشعار لصاحب الطلب على هاتفه إن كان قد فعّل الإشعارات.</li>
          <li>• العميل يفعّل الإشعارات من صفحة «نتائج التحاليل» أو من التطبيق المثبّت.</li>
          <li>• تحديثات حالة الطلب تظهر لحظيًا داخل التطبيق لصاحب الطلب فقط.</li>
        </ul>
      </div>
    </div>
  )
}
