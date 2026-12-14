import React, { useEffect, useMemo, useState } from 'react'
import {
  MapPin, Search, Save, Navigation, LocateFixed, AlertCircle, CheckCircle2, RotateCcw,
} from 'lucide-react'
import MapView from '../MapView'
import { maps } from '../../lib/maps'
import { getSettings, saveSettings } from '../../api'
import { CONTACT } from '../../constants'
import { Btn, Field, Input, Spinner } from '../ui'

const round6 = (n) => Math.round(Number(n) * 1e6) / 1e6
const validLat = (n) => Number.isFinite(n) && n >= -90 && n <= 90
const validLng = (n) => Number.isFinite(n) && n >= -180 && n <= 180

/**
 * إعدادات الموقع الجغرافي للمعمل — للمالك فقط.
 * تحريك العلامة على الخريطة أو البحث عن العنوان أو كتابة الإحداثيات يدويًا،
 * ثم تحفظ الإحداثيات في إعدادات المعمل فيستخدمها كل الموقع (الخريطة + زر الاتجاهات).
 */
export default function LocationAdmin() {
  const [loading, setLoading] = useState(true)
  const [lat, setLat] = useState(String(CONTACT.coords[0]))
  const [lng, setLng] = useState(String(CONTACT.coords[1]))
  const [saved, setSaved] = useState({ lat: CONTACT.coords[0], lng: CONTACT.coords[1] })
  const [query, setQuery] = useState('')
  const [place, setPlace] = useState('')
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [zoom, setZoom] = useState(16)
  // مركز الخريطة منفصل عن نقطة العلامة: الضغط على الخريطة يحرّك العلامة فقط بلا قفز للعرض
  const [view, setView] = useState({ lat: CONTACT.coords[0], lng: CONTACT.coords[1] })

  useEffect(() => {
    let alive = true
    getSettings()
      .then((s) => {
        if (!alive) return
        const la = s?.locationLat != null && Number.isFinite(Number(s.locationLat))
          ? Number(s.locationLat)
          : CONTACT.coords[0]
        const ln = s?.locationLng != null && Number.isFinite(Number(s.locationLng))
          ? Number(s.locationLng)
          : CONTACT.coords[1]
        setLat(String(la)); setLng(String(ln))
        setSaved({ lat: la, lng: ln })
        setView({ lat: la, lng: ln })
      })
      .catch(() => { /* تبقى القيم الافتراضية */ })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const nLat = Number(lat)
  const nLng = Number(lng)
  const latBad = String(lat).trim() === '' || !validLat(nLat)
  const lngBad = String(lng).trim() === '' || !validLng(nLng)
  const dirty = round6(nLat) !== round6(saved.lat) || round6(nLng) !== round6(saved.lng)

  const center = useMemo(() => [view.lat, view.lng], [view])
  const markers = useMemo(
    () => (validLat(nLat) && validLng(nLng)
      ? [{ lat: nLat, lng: nLng, label: 'معامل زويل', popup: 'موقع معامل زويل' }]
      : []),
    [nLat, nLng],
  )

  async function describe(la, ln) {
    try {
      const res = await maps.reverseGeocode(la, ln)
      setPlace(res?.address || '')
    } catch {
      setPlace('')
    }
  }

  function pick(la, ln, { lookup = true, recenter = false } = {}) {
    const rl = round6(la)
    const rn = round6(ln)
    setLat(String(rl)); setLng(String(rn))
    if (recenter) setView({ lat: rl, lng: rn })
    setMsg(''); setErr('')
    if (lookup) describe(rl, rn)
  }

  async function search(e) {
    e?.preventDefault?.()
    const q = query.trim()
    if (!q) return
    setSearching(true); setErr(''); setMsg('')
    try {
      const found = await maps.geocode(q)
      if (!found || !validLat(found.lat) || !validLng(found.lng)) {
        setErr('لم أجد هذا العنوان — جرّب صيغة أوضح (مثال: ميدان الحصري 6 أكتوبر) أو اضغط على الخريطة لتحديد المكان بنفسك.')
      } else {
        pick(found.lat, found.lng, { lookup: false, recenter: true })
        setPlace(found.displayName || q)
        setZoom(17)
      }
    } catch {
      setErr('تعذر البحث عن العنوان الآن — يمكنك تحديد المكان بالضغط على الخريطة أو كتابة الإحداثيات يدويًا.')
    } finally {
      setSearching(false)
    }
  }

  async function useMyLocation() {
    setLocating(true); setErr(''); setMsg('')
    try {
      const pos = await maps.getCurrentLocation()
      if (!pos || !validLat(pos.lat) || !validLng(pos.lng)) {
        setErr('لم أتمكن من قراءة موقعك الحالي — تأكد من تشغيل خدمة الموقع أو حدّد المكان على الخريطة.')
      } else {
        pick(pos.lat, pos.lng, { recenter: true })
        setZoom(17)
      }
    } catch {
      setErr('الموقع الحالي غير متاح — اسمح للمتصفح باستخدام موقعك أو حدّد المكان على الخريطة.')
    } finally {
      setLocating(false)
    }
  }

  function resetToDefault() {
    pick(CONTACT.coords[0], CONTACT.coords[1], { recenter: true })
    setMsg(''); setErr('')
  }

  async function save() {
    if (latBad || lngBad) {
      setErr('الإحداثيات غير صالحة: خط العرض من -90 إلى 90، وخط الطول من -180 إلى 180.')
      return
    }
    setSaving(true); setErr(''); setMsg('')
    try {
      const next = await saveSettings({ locationLat: nLat, locationLng: nLng })
      setSaved({
        lat: next.locationLat != null ? Number(next.locationLat) : nLat,
        lng: next.locationLng != null ? Number(next.locationLng) : nLng,
      })
      setMsg('تم حفظ الموقع — أصبح هو موقع المعمل في الخريطة وزر الاتجاهات في كل صفحات الموقع.')
    } catch {
      setErr('تعذر الحفظ. تعديل الموقع متاح لمالك التطبيق فقط.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Spinner label="جارٍ تحميل الموقع الحالي…" />

  const dirLink = `https://www.google.com/maps/dir/?api=1&destination=${validLat(nLat) ? nLat : saved.lat},${validLng(nLng) ? nLng : saved.lng}`

  return (
    <div className="mx-auto max-w-4xl">
      <div className="card p-4 md:p-5">
        <p className="flex items-center gap-2 font-display text-[15px] font-bold text-primary">
          <MapPin size={17} className="text-secondary" /> إعدادات الموقع الجغرافي
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-primary/62">
          حرّك علامة الموقع بالضغط على الخريطة، أو ابحث عن العنوان، أو اكتب خط الطول والعرض يدويًا.
          بعد الحفظ يُستخدم الموقع الجديد في خريطة الصفحة الرئيسية وصفحة «تواصل معنا» وفي زر «الاتجاهات».
          التعديل متاح لمالك التطبيق فقط.
        </p>

        <form onSubmit={search} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-primary/35" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن العنوان — مثال: ميدان الحصري، 6 أكتوبر"
              className="pr-9"
              aria-label="البحث عن العنوان"
            />
          </div>
          <Btn type="submit" variant="secondary" loading={searching} disabled={searching || !query.trim()}>
            <Search size={16} /> بحث
          </Btn>
        </form>

        <div className="mt-3 overflow-hidden rounded-2xl border border-primary/12">
          <MapView
            center={center}
            zoom={zoom}
            markers={markers}
            onMapClick={({ lat: la, lng: ln }) => pick(la, ln)}
            className="h-[300px] w-full md:h-[420px]"
          />
        </div>
        <p className="mt-1.5 text-[12px] leading-relaxed text-primary/56">
          اضغط على أي مكان في الخريطة لتضع العلامة هناك، وسيظهر أقرب عنوان تقريبي أسفلها.
        </p>

        {place ? (
          <p className="mt-2 rounded-xl bg-primary/5 px-3 py-2 text-[12px] leading-relaxed text-primary/70">
            <span className="font-bold text-primary">العنوان التقريبي: </span>{place}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <Btn size="sm" variant="outline" onClick={useMyLocation} loading={locating} disabled={locating}>
            <LocateFixed size={15} /> استخدم موقعي الحالي
          </Btn>
          <Btn size="sm" variant="ghost" onClick={resetToDefault}>
            <RotateCcw size={15} /> الموقع الافتراضي
          </Btn>
          <a href={dirLink} target="_blank" rel="noreferrer" className="inline-flex">
            <Btn size="sm" variant="soft"><Navigation size={15} /> تجربة الاتجاهات</Btn>
          </a>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="خط العرض (Latitude)" error={latBad ? 'من -90 إلى 90' : ''}>
            <Input
              value={lat}
              inputMode="decimal"
              dir="ltr"
              onChange={(e) => { setLat(e.target.value); setPlace(''); setMsg(''); setErr('') }}
              placeholder="29.935300"
            />
          </Field>
          <Field label="خط الطول (Longitude)" error={lngBad ? 'من -180 إلى 180' : ''}>
            <Input
              value={lng}
              inputMode="decimal"
              dir="ltr"
              onChange={(e) => { setLng(e.target.value); setPlace(''); setMsg(''); setErr('') }}
              placeholder="30.918200"
            />
          </Field>
        </div>

        {msg ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-secondary/10 px-3 py-2 text-[12px] font-semibold leading-relaxed text-secondary">
            <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> {msg}
          </p>
        ) : null}
        {err ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold leading-relaxed text-rose-600">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {err}
          </p>
        ) : null}

        <Btn className="mt-3 w-full" onClick={save} loading={saving} disabled={saving || latBad || lngBad}>
          <Save size={16} /> حفظ الموقع الجغرافي
        </Btn>
        {dirty && !latBad && !lngBad ? (
          <p className="mt-1.5 text-center text-[12px] font-semibold text-amber-600">
            هناك تغيير لم يُحفظ بعد — اضغط «حفظ الموقع الجغرافي».
          </p>
        ) : null}
      </div>

      <div className="card mt-3 p-4 md:p-5">
        <p className="text-[13px] font-bold text-primary">الموقع المحفوظ حاليًا</p>
        <p className="num mt-1.5 text-[13px] text-primary/70" dir="ltr">
          {saved.lat} , {saved.lng}
        </p>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${saved.lat},${saved.lng}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-secondary"
        >
          <Navigation size={13} /> عرض الموقع المحفوظ على خرائط جوجل
        </a>
        <p className="mt-2 text-[12px] leading-relaxed text-primary/56">
          الموقع يظهر للعملاء في الرئيسية وصفحة التواصل وزر «الاتجاهات»، ويُحدَّث مباشرة بعد الحفظ.
        </p>
      </div>
    </div>
  )
}
