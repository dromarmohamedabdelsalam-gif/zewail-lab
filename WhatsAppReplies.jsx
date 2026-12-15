import React, { useMemo, useState } from 'react'
import {
  Plus, Pencil, Trash2, Send, Eye, Save, Sparkles, AlertCircle, Check,
  Tag, ListOrdered, Power,
} from 'lucide-react'
import { useLiveShared } from '../../lib/useLive'
import { db } from '../../lib/db'
import { team } from '../../lib/team'
import { keywordsOf, sendText, STARTER_REPLIES, WA } from '../../waEngine'
import { arDate } from '../../constants'
import { Btn, Field, Input, Select, Textarea, Sheet, Spinner, Empty } from '../ui'

const BLANK = {
  name: '', keywords: '', matchMode: 'whole', priority: 5,
  text: '', link: '', active: true,
}

export default function WhatsAppReplies() {
  const { data: rules, loading } = useLiveShared(WA.replies)
  const [editing, setEditing] = useState(null)     // { id?, ...fields }
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState(null)
  const [testTo, setTestTo] = useState('')
  const [testResult, setTestResult] = useState(null)

  const sorted = useMemo(
    () => [...(rules || [])].sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0)),
    [rules],
  )

  async function save() {
    if (!editing) return
    if (!editing.name.trim() || !editing.text.trim()) {
      setNote({ ok: false, text: 'اسم الرد ونص الرسالة مطلوبان.' })
      return
    }
    setBusy('save')
    setNote(null)
    try {
      const gid = await team.groupId().catch(() => null)
      const opts = gid ? { groupId: gid, visibleTo: 'group', writableBy: 'members' } : undefined
      const row = {
        name: editing.name.trim(),
        keywords: keywordsOf(editing),
        matchMode: editing.matchMode === 'partial' ? 'partial' : 'whole',
        priority: Number(editing.priority || 0),
        text: editing.text.trim(),
        link: String(editing.link || '').trim(),
        active: editing.active !== false,
      }
      if (editing.id) {
        await db.updateShared(WA.replies, editing.id, row, gid ? { groupId: gid } : undefined)
      } else {
        await db.insertShared(
          WA.replies, { ...row, used: 0, createdAt: new Date().toISOString() },
          `r-${Date.now()}`, opts,
        )
      }
      setNote({ ok: true, text: 'تم الحفظ — التعديل يسري فورًا على كل الأجهزة.' })
      setEditing(null)
    } catch {
      setNote({ ok: false, text: 'تعذر الحفظ. هذه القائمة متاحة لمالك التطبيق أو مشرف الفريق.' })
    } finally {
      setBusy('')
    }
  }

  async function toggle(rule) {
    setBusy(`t-${rule.id}`)
    try {
      const gid = await team.groupId().catch(() => null)
      await db.updateShared(WA.replies, rule.id, { active: rule.active === false },
        gid ? { groupId: gid } : undefined)
    } catch {
      setNote({ ok: false, text: 'تعذر تغيير حالة الرد.' })
    } finally { setBusy('') }
  }

  async function remove(rule) {
    setBusy(`d-${rule.id}`)
    try {
      const gid = await team.groupId().catch(() => null)
      await db.deleteShared(WA.replies, rule.id, gid ? { groupId: gid } : undefined)
      setNote({ ok: true, text: 'تم حذف الرد.' })
    } catch {
      setNote({ ok: false, text: 'تعذر الحذف — الحذف متاح للمالك أو مشرف الفريق.' })
    } finally { setBusy('') }
  }

  async function seedStarters() {
    setBusy('seed')
    try {
      const gid = await team.groupId().catch(() => null)
      const existing = new Set((rules || []).map((r) => r.name))
      const rows = STARTER_REPLIES.filter((r) => !existing.has(r.name)).map((r, i) => ({
        ...r, used: 0, active: true, createdAt: new Date().toISOString(),
      }))
      if (!rows.length) {
        setNote({ ok: true, text: 'الردود الابتدائية موجودة بالفعل.' })
      } else {
        await db.insertManyShared(WA.replies, rows,
          gid ? { groupId: gid, visibleTo: 'group', writableBy: 'members' } : undefined)
        setNote({ ok: true, text: `أُضيف ${rows.length} ردًا ابتدائيًا — عدّلها كما تريد.` })
      }
    } catch {
      setNote({ ok: false, text: 'تعذرت الإضافة. متاح لمالك التطبيق أو مشرف الفريق.' })
    } finally { setBusy('') }
  }

  async function testSend() {
    if (!editing || !testTo.trim()) {
      setNote({ ok: false, text: 'أدخل رقمًا لإرسال تجربة.' })
      return
    }
    setBusy('test')
    setTestResult(null)
    const body = `${editing.text}${editing.link ? `\n${editing.link}` : ''}`
    const res = await sendText({ to: testTo, text: body })
    setTestResult(res)
    setBusy('')
    if (res.ok) await db.incrementShared(WA.replies, editing.id, 'used', 1).catch(() => {})
  }

  if (loading) return <Spinner label="جارٍ تحميل الردود…" />

  return (
    <div className="space-y-3">
      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display text-[15px] font-bold text-primary">
              الردود الجاهزة بالكلمات المفتاحية
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-primary/66">
              عند وصول رسالة تطابق كلمات الرد، يظهر الرد جاهزًا أعلى المحادثة بضغطة واحدة.
              الإرسال يتم من موظف — واتساب لا يسمح للخادم بإرسال رد دون تدخل بشري في هذه المنصة.
            </p>
          </div>
          <div className="flex gap-2">
            <Btn size="sm" variant="outline" onClick={seedStarters} loading={busy === 'seed'}>
              <Sparkles size={14} /> ردود ابتدائية
            </Btn>
            <Btn size="sm" onClick={() => { setEditing({ ...BLANK }); setNote(null); setTestResult(null) }}>
              <Plus size={14} /> رد جديد
            </Btn>
          </div>
        </div>
        {note ? (
          <p className={`mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-[12px] leading-relaxed ${
            note.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
          }`}>
            {note.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertCircle size={13} className="mt-0.5 shrink-0" />}
            {note.text}
          </p>
        ) : null}
      </div>

      {!sorted.length ? (
        <Empty
          icon={<Sparkles size={24} />}
          title="لا ردود بعد"
          text="ابدأ من «ردود ابتدائية» لإضافة عشرة ردود معتمدة (العنوان، الأسعار، الحجز…) ثم عدّلها كما تريد."
        />
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {sorted.map((r) => (
            <div key={r.id} className={`card p-3 ${r.active === false ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-[14px] font-bold text-primary">{r.name}</p>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  r.active === false ? 'bg-primary/8 text-primary/50' : 'bg-emerald-50 text-emerald-700'
                }`}>
                  {r.active === false ? 'موقوف' : 'مفعّل'}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap gap-1">
                {keywordsOf(r).slice(0, 6).map((k) => (
                  <span key={k} className="rounded-md bg-primary/7 px-1.5 py-0.5 text-[11px] font-semibold text-primary/65">
                    {k}
                  </span>
                ))}
                {keywordsOf(r).length > 6 ? (
                  <span className="text-[11px] text-primary/45">+{keywordsOf(r).length - 6}</span>
                ) : null}
              </div>

              <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap text-[12px] leading-relaxed text-primary/65">
                {r.text}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-primary/50">
                <span className="inline-flex items-center gap-1"><ListOrdered size={11} /> أولوية {Number(r.priority || 0)}</span>
                <span className="inline-flex items-center gap-1"><Tag size={11} /> {r.matchMode === 'partial' ? 'مطابقة جزئية' : 'كلمة كاملة'}</span>
                <span className="num">استُخدم {Number(r.used || 0)} مرة</span>
                {r.lastUsedAt ? <span className="num">آخر استخدام {arDate(r.lastUsedAt)}</span> : null}
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  onClick={() => { setEditing({ ...r, keywords: keywordsOf(r).join('، ') }); setNote(null); setTestResult(null) }}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/7 px-2 py-1 text-[12px] font-bold text-primary/70"
                >
                  <Pencil size={12} /> تعديل
                </button>
                <button
                  onClick={() => toggle(r)}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/7 px-2 py-1 text-[12px] font-bold text-primary/70"
                >
                  <Power size={12} /> {r.active === false ? 'تشغيل' : 'إيقاف'}
                </button>
                <button
                  onClick={() => remove(r)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[12px] font-bold text-rose-600"
                >
                  <Trash2 size={12} /> حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Sheet
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'تعديل الرد' : 'رد جديد'}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Btn size="sm" variant="ghost" onClick={() => setEditing(null)}>إلغاء</Btn>
            <Btn size="sm" onClick={save} loading={busy === 'save'}><Save size={14} /> حفظ</Btn>
          </div>
        }
      >
        {editing ? (
          <div className="space-y-3">
            <Field label="اسم الرد">
              <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="مثال: العنوان والموقع" />
            </Field>

            <Field label="الكلمات المفتاحية" hint="افصل بينها بفاصلة. العربية والإنجليزية مدعومتان، وتُطابق أ/إ/آ وى/ي وة/ه تلقائيًا.">
              <Textarea
                value={editing.keywords}
                onChange={(e) => setEditing({ ...editing, keywords: e.target.value })}
                placeholder="عنوان، فين، مكانكم، location"
                className="min-h-[70px]"
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نوع المطابقة">
                <Select
                  value={editing.matchMode || 'whole'}
                  onChange={(e) => setEditing({ ...editing, matchMode: e.target.value })}
                >
                  <option value="whole">الكلمة ككلمة مستقلة (أدق)</option>
                  <option value="partial">الكلمة داخل النص (أوسع)</option>
                </Select>
              </Field>
              <Field label="الأولوية" hint="الأعلى يُرجَّح عند تطابق أكثر من كلمة.">
                <Input
                  type="number" min="0" max="20"
                  value={editing.priority}
                  onChange={(e) => setEditing({ ...editing, priority: e.target.value })}
                />
              </Field>
            </div>

            <Field label="نص الرسالة">
              <Textarea
                value={editing.text}
                onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                placeholder="نص الرد الذي سيُرسل للعميل"
                className="min-h-[120px]"
              />
            </Field>

            <Field label="رابط إضافي (اختياري)" hint="خرائط، صفحة حجز، صورة معتمدة…">
              <Input
                dir="ltr"
                value={editing.link}
                onChange={(e) => setEditing({ ...editing, link: e.target.value })}
                placeholder="https://…"
              />
            </Field>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-primary/10 px-3 py-2.5">
              <span className="text-[13px] font-semibold text-primary/75">الرد مفعّل</span>
              <input
                type="checkbox"
                checked={editing.active !== false}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                className="h-5 w-5 accent-[rgb(var(--color-primary))]"
              />
            </label>

            {/* معاينة */}
            <div className="rounded-2xl bg-primary/4 p-3">
              <p className="flex items-center gap-1.5 text-[12px] font-bold text-primary/70"><Eye size={13} /> معاينة</p>
              <div className="mt-1.5 rounded-2xl bg-secondary px-3 py-2 text-[13px] leading-relaxed text-white">
                <p className="whitespace-pre-wrap break-words">{editing.text || '—'}</p>
                {editing.link ? <p className="num mt-1 break-all text-[12px] text-white/80" dir="ltr">{editing.link}</p> : null}
              </div>
            </div>

            {/* إرسال تجريبي */}
            <div className="rounded-2xl border border-primary/10 p-3">
              <p className="text-[12px] font-bold text-primary/70">إرسال تجريبي حقيقي</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-primary/55">
                يُرسل من رقم واتساب الأعمال إلى الرقم الذي تكتبه. يحتاج الربط مكتملًا ونافذة 24 ساعة مفتوحة معه.
              </p>
              <div className="mt-2 flex gap-2">
                <Input
                  dir="ltr" inputMode="tel" value={testTo}
                  onChange={(e) => setTestTo(e.target.value)}
                  placeholder="201012345678"
                  className="!py-2 text-[14px]"
                />
                <Btn size="sm" variant="secondary" onClick={testSend} loading={busy === 'test'}>
                  <Send size={14} /> إرسال
                </Btn>
              </div>
              {testResult ? (
                <p className={`mt-2 flex items-start gap-1.5 rounded-xl px-2.5 py-2 text-[12px] leading-relaxed ${
                  testResult.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                }`}>
                  {testResult.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertCircle size={13} className="mt-0.5 shrink-0" />}
                  <span>
                    {testResult.ok ? 'تم الإرسال بنجاح.' : testResult.message}
                    {!testResult.ok && testResult.code ? <span className="num block opacity-70">({testResult.code})</span> : null}
                  </span>
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
