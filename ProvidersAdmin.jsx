import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Stethoscope, Building2, Search, BadgeCheck, ShieldOff, Percent, Save,
  Loader2, Check, AlertCircle, Phone, MessageCircle, RefreshCw,
} from 'lucide-react'
import { db } from '../../lib/db'
import { useLiveShared } from '../../lib/useLive'
import { Btn, Input, Spinner, Empty } from '../ui'
import { money, toIntlPhone } from '../../constants'
import {
  PROVIDERS, RATES, listRates, providerStatusOf, setProviderStatus, setRate,
} from '../../referrals'
import { notifyNewProvider } from '../../notify'

const waLink = (digits) => `https://wa.me/${toIntlPhone(digits)}`

export default function ProvidersAdmin() {
  const { data: providers, loading } = useLiveShared(PROVIDERS, { order: '-createdAt' })
  const { data: rateRows } = useLiveShared(RATES)
  const [query, setQuery] = useState('')
  const [stats, setStats] = useState({})
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [draft, setDraft] = useState({})

  const rates = useMemo(() => {
    const map = {}
    for (const r of rateRows || []) map[r.id] = r
    return map
  }, [rateRows])

  const loadStats = useCallback(async () => {
    const list = providers || []
    const out = {}
    for (const p of list) {
      const [n, total, monthRows] = await Promise.all([
        db.countShared('referrals', { providerId: p.id }).catch(() => 0),
        db.sumShared('referrals', 'netTotal', { providerId: p.id }).catch(() => 0),
        db.groupByShared('referrals', 'providerId', {
          agg: 'sum', field: 'netTotal',
          filters: { providerId: p.id, createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString() } },
          limit: 1,
        }).catch(() => []),
      ])
      out[p.id] = {
        count: Number(n) || 0,
        total: Number(total) || 0,
        month: Number(monthRows?.[0]?.value) || 0,
        monthCount: Number(monthRows?.[0]?.count) || 0,
      }
    }
    setStats(out)
  }, [providers])

  useEffect(() => {
    if ((providers || []).length) loadStats()
  }, [providers, loadStats])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (providers || []).filter((p) => {
      if (!q) return true
      return [p.name, p.doctorName, p.phone, p.city].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    })
  }, [providers, query])

  async function changeStatus(p, status) {
    setBusy(p.id)
    setMsg('')
    setErr('')
    try {
      await setProviderStatus(p.id, status)
      setMsg(status === 'approved' ? `تم اعتماد حساب ${p.name}.` : `تم إيقاف حساب ${p.name}.`)
    } catch (e) {
      setErr(e?.code === 'RULE_DENIED' ? 'التعديل مرفوض بقواعد الصلاحيات.' : 'تعذر تحديث الحساب الآن.')
    } finally {
      setBusy('')
    }
  }

  async function saveRate(p) {
    const raw = draft[p.id] ?? (rates[p.id]?.discountPercent ?? 0)
    const value = Number(raw)
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      setErr('نسبة الخصم يجب أن تكون بين 0 و 100.')
      return
    }
    setBusy(`rate-${p.id}`)
    setMsg('')
    setErr('')
    try {
      await setRate(p.id, value, '')
      setMsg(`تم اعتماد نسبة خصم ${value}% لحساب ${p.name} — تُطبَّق على الحالات الجديدة.`)
      setDraft((s) => ({ ...s, [p.id]: value }))
    } catch (e) {
      setErr(
        e?.code === 'RULE_DENIED'
          ? 'نسبة الخصم يكتبها مالك التطبيق فقط.'
          : 'تعذر حفظ نسبة الخصم الآن.',
      )
    } finally {
      setBusy('')
    }
  }

  if (loading) return <Spinner label="جارٍ تحميل حسابات الأطباء والعيادات…" />

  const pendingCount = (providers || []).filter((p) => !p.status || p.status === 'pending').length

  return (
    <div className="space-y-3">
      <div className="card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="page-title font-display text-[16px] font-semibold text-primary">الأطباء والعيادات</h2>
            <p className="mt-0.5 text-[12px] text-primary/70">
              {providers?.length || 0} حساب مسجل · {pendingCount} بانتظار الاعتماد. الاعتماد ونسبة الخصم من هنا فقط.
            </p>
          </div>
          <Btn size="sm" variant="outline" onClick={loadStats}><RefreshCw size={14} /> تحديث الأرقام</Btn>
        </div>

        <div className="relative mt-2.5">
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
          <Input className="pr-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث باسم الطبيب أو العيادة أو الهاتف" />
        </div>

        {msg ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-700">
            <Check size={14} className="mt-0.5 shrink-0" /> {msg}
          </p>
        ) : null}
        {err ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}
      </div>

      {!filtered.length ? (
        <Empty
          icon={<Stethoscope size={22} />}
          title="لا توجد حسابات بعد"
          text="عندما يسجّل طبيب أو عيادة من بوابة الأطباء والعيادات سيظهر حسابه هنا لاعتماده وتحديد نسبة الخصم."
        />
      ) : null}

      <div className="grid gap-2.5 lg:grid-cols-2">
        {filtered.map((p) => {
          const st = providerStatusOf(p.status)
          const rateVal = draft[p.id] ?? (rates[p.id]?.discountPercent ?? 0)
          const s = stats[p.id] || {}
          return (
            <article key={p.id} className="card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/7 text-primary">
                    {p.kind === 'clinic' ? <Building2 size={17} /> : <Stethoscope size={17} />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-[14px] font-bold text-primary">{p.name}</p>
                    <p className="truncate text-[12px] text-primary/66">
                      {p.kind === 'clinic' ? 'عيادة / مركز طبي' : 'طبيب'}{p.doctorName ? ` · ${p.doctorName}` : ''}
                    </p>
                    <p className="num mt-0.5 truncate text-[12px] text-primary/66">{p.phone}{p.city ? ` · ${p.city}` : ''}</p>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[12px] font-bold ${st.tone}`}>{st.label}</span>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <div className="rounded-xl bg-[#F5F8F7] px-2 py-1.5 text-center">
                  <p className="num text-[13px] font-bold text-primary">{s.count || 0}</p>
                  <p className="text-[11px] text-primary/66">كل الحالات</p>
                </div>
                <div className="rounded-xl bg-[#F5F8F7] px-2 py-1.5 text-center">
                  <p className="num text-[13px] font-bold text-primary">{s.monthCount || 0}</p>
                  <p className="text-[11px] text-primary/66">هذا الشهر</p>
                </div>
                <div className="rounded-xl bg-[#F5F8F7] px-2 py-1.5 text-center">
                  <p className="num text-[13px] font-bold text-secondary">{money(s.total || 0)}</p>
                  <p className="text-[11px] text-primary/66">إجمالي المبالغ</p>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-end gap-2">
                <label className="flex-1 min-w-[120px]">
                  <span className="mb-1 flex items-center gap-1 text-[12px] font-semibold text-primary/60"><Percent size={11} /> نسبة الخصم (%)</span>
                  <Input
                    value={rateVal}
                    onChange={(e) => setDraft((s2) => ({ ...s2, [p.id]: e.target.value }))}
                    inputMode="decimal"
                    className="!py-1.5 !text-[13px]"
                  />
                </label>
                <Btn size="sm" variant="soft" onClick={() => saveRate(p)} disabled={busy === `rate-${p.id}`}>
                  {busy === `rate-${p.id}` ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} اعتماد النسبة
                </Btn>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.status !== 'approved' ? (
                  <Btn size="sm" onClick={() => changeStatus(p, 'approved')} disabled={busy === p.id}>
                    <BadgeCheck size={14} /> اعتماد الحساب
                  </Btn>
                ) : (
                  <Btn size="sm" variant="danger" onClick={() => changeStatus(p, 'suspended')} disabled={busy === p.id}>
                    <ShieldOff size={14} /> إيقاف مؤقت
                  </Btn>
                )}
                {p.phone ? (
                  <a href={`tel:${p.phone}`}><Btn size="sm" variant="outline"><Phone size={13} /> اتصال</Btn></a>
                ) : null}
                {p.whatsapp ? (
                  <a href={waLink(p.whatsapp)} target="_blank" rel="noreferrer">
                    <Btn size="sm" variant="outline"><MessageCircle size={13} /> واتساب</Btn>
                  </a>
                ) : null}
                {!p.notifiedAt && p.status === 'approved' ? null : null}
              </div>

              {p.status === 'approved' && rates[p.id]?.discountPercent == null ? (
                <p className="mt-2 rounded-xl bg-amber-50 px-2.5 py-1.5 text-[12px] font-medium text-amber-800">
                  الحساب معتمد لكن نسبة الخصم غير محددة — لن يستفيد من الخصم في الحالات الجديدة حتى تعتمدها.
                </p>
              ) : null}
            </article>
          )
        })}
      </div>
    </div>
  )
}
