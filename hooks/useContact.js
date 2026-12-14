import { useEffect, useState } from 'react'
import { getSettings } from '../api'
import { CONTACT, waLink, toIntlPhone } from '../constants'

/**
 * بيانات التواصل المعروضة للعميل.
 * تُقرأ من إعدادات المعمل المشتركة، وإن لم يضبطها المالك
 * تظهر البيانات الافتراضية المضمّنة في هوية التطبيق.
 * موقع المعمل (الإحداثيات) يُقرأ من نفس الإعدادات ليُحدَّث في كل الصفحات فور حفظه.
 */
export function useContact() {
  const [row, setRow] = useState(null)

  useEffect(() => {
    let alive = true
    getSettings()
      .then((r) => { if (alive) setRow(r || null) })
      .catch(() => { if (alive) setRow(null) })
    return () => { alive = false }
  }, [])

  const customPhones = String(row?.contactPhones || '')
    .split(/[,،\n|]+/)
    .map((p) => String(p || '').trim())
    .filter(Boolean)

  const phones = customPhones.length ? customPhones : CONTACT.phones
  // رقم محلي محفوظ (01…) يُحوَّل للصيغة الدولية حتى يفتح زر واتساب المحادثة فعلًا
  const whatsapp = toIntlPhone(row?.contactWhatsapp) || CONTACT.whatsapp
  const address = String(row?.contactAddress || '').trim() || CONTACT.address
  const landmark = String(row?.contactLandmark || '').trim() || CONTACT.landmark

  // الموقع الجغرافي: المحدَّد من لوحة التحكم أولًا، وإلا الموقع الافتراضي المضمّن
  const hasSavedCoords = row?.locationLat != null && row?.locationLng != null
  const savedLat = hasSavedCoords ? Number(row.locationLat) : NaN
  const savedLng = hasSavedCoords ? Number(row.locationLng) : NaN
  const hasSaved =
    Number.isFinite(savedLat) &&
    Number.isFinite(savedLng) &&
    !(savedLat === 0 && savedLng === 0)
  const coords = hasSaved ? [savedLat, savedLng] : CONTACT.coords
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${coords[0]},${coords[1]}`
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${coords[0]},${coords[1]}`

  return {
    phones,
    whatsapp,
    address,
    landmark,
    coords,
    mapUrl,
    directions,
    coverage: String(row?.coverageNote || '').trim() || CONTACT.coverage,
    wa: (message) => waLink(whatsapp, message),
    tel: (i = 0) => `tel:${phones[i] || CONTACT.phones[0]}`,
  }
}

export default useContact
