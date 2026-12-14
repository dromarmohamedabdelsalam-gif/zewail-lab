import React, { useEffect, useMemo, useState } from 'react'
import {
  MessageCircle, Search, Send, AlertCircle, Check, Sparkles, Loader2,
  Inbox, User, ArrowRight, RefreshCw,
} from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { parseInbound, matchRule, sendText, convKey, digitsOf, WA, fillMapLink } from '../../waEngine'
import { timeOf } from '../../constants'
import { Btn, Input, Spinner, Empty } from '../ui'

/** محادثات واتساب الواردة من الويب هوك + إرسال حقيقي من رقم واتساب الأعمال. */
export default function WhatsAppInbox() {
  const { data: inbound, loading, refetch } = useLiveShared(WA.inbox, { limit: 400 })
  const { data: outbound } = useLiveShared(WA.outbox, { limit: 400 })
  const { data: rules } = useLiveShared(WA.replies)
  const [q, setQ] = useState('')
  const [openKey, setOpenKey] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)

  // تجميع الرسائل في محادثات حسب رقم العميل
  const conversations = useMemo(() => {
    const map = new Map()
    const touch = (key, patch) => {
      const cur = map.get(key) || { key, phone: '', name: '', messages: [], lastAt: '' }
      map.set(key, { ...cur, ...patch, messages: [...(cur.messages || []), ...(patch.messages || [])] })
    }
    for (const row of inbound || []) {
      const msg = parseInbound(row)
      const key = convKey(msg.from)
      if (!key) continue
      touch(key, {
        phone: msg.from || key,
        name: msg.name || '',
        messages: [{ dir: 'in', text: msg.text, at: msg.at, type: msg.type, id: msg.id }],
      })
    }
    for (const row of outbound || []) {
      const key = convKey(row.to)
      if (!key) continue
      touch(key, {
        phone: row.to || key,
        messages: [{ dir: 'out', text: row.text, at: row.at, status: row.status, error: row.error }],
      })
    }
    return [...map.values()]
      .map((c) => {
        const messages = [...c.messages].sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))
        const last = messages[messages.length - 1] || null
        return { ...c, messages, last, lastAt: last?.at || '' }
      })
      .filter((c) => (q.trim()
        ? `${c.name} ${c.phone}`.toLowerCase().includes(q.trim().toLowerCase())
        : true))
      .sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)))
  }, [inbound, outbound, q])

  const active = conversations.find((c) => c.key === openKey) || null
  const lastInbound = useMemo(() => {
    if (!active) return null
    const ins = active.messages.filter((m) => m.dir === 'in')
    return ins.length ? ins[ins.length - 1] : null
  }, [active])
  const suggested = useMemo(
    () => (lastInbound ? matchRule(rules, lastInbound.text) : null),
    [rules, lastInbound],
  )
  // نص الرد الجاهز بعد استبدال {location} برابط موقع المعمل المحفوظ حاليًا
  const [suggestedText, setSuggestedText] = useState('')
  useEffect(() => {
    let alive = true
    const raw = suggested?.text || ''
    if (!raw) { setSuggestedText(''); return undefined }
    fillMapLink(raw)
      .then((t) => { if (alive) setSuggestedText(t) })
      .catch(() => { if (alive) setSuggestedText(raw) })
    return () => { alive = false }
  }, [suggested])

  async function send(textToSend, ruleId) {
    const body = String(textToSend || '').trim()
    if (!body || !active) return
    setBusy(true)
    setFeedback(null)
    const res = await sendText({ to: active.phone, text: body, ruleId })
    setBusy(false)
    if (res.ok) {
      setDraft('')
      setFeedback({ ok: true, text: 'تم إرسال الرسالة من رقم واتساب الأعمال.' })
    } else {
      setFeedback({ ok: false, text: res.message, code: res.code })
    }
  }

  if (loading) return <Spinner label="جارٍ تحميل المحادثات…" />

  if (!conversations.length) {
    return (
      <div className="space-y-3">
        <Empty
          icon={<Inbox size={24} />}
          title="لا رسائل واردة بعد"
          text="الرسائل تظهر هنا فور ربط ويب هوك المزوّد بعنوان المنصة. الحجز والتنبيهات تعمل بلا هذا القسم — هذا صندوق محادثات إضافي."
          action={<Btn size="sm" variant="outline" onClick={() => refetch()}><RefreshCw size={14} /> تحديث</Btn>}
        />
        <div className="card p-4 text-[13px] leading-relaxed text-primary/70">
          <p className="mb-1 font-semibold text-primary/80">ما يفعله هذا القسم فعلًا</p>
          <ul className="space-y-1">
            <li>• الرسائل الواردة من العملاء تصل عبر ويب هوك المزوّد (YCloud / Meta) إلى قاعدة البيانات.</li>
            <li>• الرد من هنا يخرج من رقم واتساب الأعمال داخل نافذة 24 ساعة.</li>
            <li>• لا يمكن مزامنة محادثات تطبيق واتساب على الهاتف القديمة — واتساب لا يسمح بقراءتها.</li>
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-3 md:grid-cols-[300px_1fr]">
      {/* قائمة المحادثات */}
      <div className={`card overflow-hidden ${active ? 'hidden md:block' : ''}`}>
        <div className="border-b border-primary/10 p-3">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث بالاسم أو الرقم"
              className="!py-2 pr-9 text-[14px]"
            />
          </div>
        </div>
        <div className="max-h-[62vh] overflow-y-auto">
          {conversations.map((c) => (
            <button
              key={c.key}
              onClick={() => { setOpenKey(c.key); setFeedback(null); setDraft('') }}
              className={`flex w-full items-start gap-2.5 border-b border-primary/8 px-3 py-2.5 text-right transition hover:bg-primary/5 ${
                openKey === c.key ? 'bg-secondary/8' : ''
              }`}
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary/12 text-secondary">
                <User size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[14px] font-semibold text-primary">
                    {c.name || c.phone}
                  </span>
                  <span className="num shrink-0 text-[12px] text-primary/40">{timeOf(c.lastAt)}</span>
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-primary/62">{c.last?.text}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* المحادثة */}
      <div className={`card flex min-h-[62vh] flex-col ${active ? '' : 'hidden md:flex'}`}>
        {!active ? (
          <div className="flex flex-1 items-center justify-center px-6 text-center text-[13px] text-primary/60">
            اختر محادثة من القائمة لعرض الرسائل والرد عليها.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-primary/10 px-3 py-2.5">
              <button
                onClick={() => setOpenKey('')}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary/60 md:hidden"
              >
                <ArrowRight size={15} /> القائمة
              </button>
              <div className="min-w-0 flex-1 text-center md:text-right">
                <p className="truncate text-[14px] font-bold text-primary">{active.name || active.phone}</p>
                <p className="num text-[12px] text-primary/50" dir="ltr">{active.phone}</p>
              </div>
              <a
                href={`https://wa.me/${digitsOf(active.phone)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[12px] font-bold text-emerald-700"
              >
                <MessageCircle size={13} /> واتساب
              </a>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto bg-primary/3 px-3 py-3" style={{ maxHeight: '46vh' }}>
              {active.messages.map((m, i) => (
                <div key={`${m.at}-${i}`} className={`flex ${m.dir === 'out' ? 'justify-start' : 'justify-end'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed shadow-sm ${
                      m.dir === 'out'
                        ? 'bg-secondary text-white'
                        : 'border border-primary/10 bg-white text-primary/85'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    <p className={`mt-1 flex items-center gap-1 text-[11px] ${m.dir === 'out' ? 'text-white/70' : 'text-primary/40'}`}>
                      <span className="num">{timeOf(m.at)}</span>
                      {m.dir === 'out' ? (
                        m.status === 'sent'
                          ? <Check size={11} />
                          : <span className="text-rose-100">فشل</span>
                      ) : null}
                    </p>
                    {m.dir === 'out' && m.status === 'failed' && m.error ? (
                      <p className="mt-1 text-[11px] font-semibold text-rose-100">رمز الخطأ: {m.error}</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {suggested ? (
              <div className="border-t border-secondary/25 bg-secondary/8 px-3 py-2">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-secondary">
                  <Sparkles size={13} /> رد جاهز مطابق: {suggested.name}
                </p>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[12px] leading-relaxed text-primary/70">
                  {suggestedText || suggested.text}
                </p>
                <button
                  onClick={() => setDraft(`${suggestedText || suggested.text}${suggested.link ? `\n${suggested.link}` : ''}`)}
                  className="mt-1.5 rounded-lg bg-secondary px-2.5 py-1 text-[12px] font-bold text-white"
                >
                  ضع الرد في المربع
                </button>
              </div>
            ) : null}

            {feedback ? (
              <p className={`mx-3 mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-[12px] leading-relaxed ${
                feedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
              }`}>
                {feedback.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertCircle size={13} className="mt-0.5 shrink-0" />}
                <span>
                  {feedback.text}
                  {feedback.code ? <span className="num block mt-0.5 opacity-70">({feedback.code})</span> : null}
                </span>
              </p>
            ) : null}

            <div className="border-t border-primary/10 p-2.5">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                placeholder="اكتب الرد… (يخرج من رقم واتساب الأعمال)"
                className="w-full resize-none rounded-xl border border-primary/12 bg-white px-3 py-2 text-[14px] text-[#0b3346] outline-none focus:border-secondary/60"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] leading-relaxed text-primary/50">
                  الرسائل الحرة تصل داخل 24 ساعة من آخر رسالة للعميل فقط.
                </p>
                <Btn size="sm" onClick={() => send(draft, suggested?.id)} loading={busy} disabled={!draft.trim()}>
                  <Send size={14} /> إرسال
                </Btn>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
