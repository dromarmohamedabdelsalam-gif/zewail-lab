import React, { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Check, ShieldCheck } from 'lucide-react'

/**
 * كود QR لمتابعة الطلب — يحمل رقم الطلب فقط.
 * لا يحمل أي اسم أو هاتف أو بيانات طبية: صفحة المتابعة تطلب رقم الهاتف للتحقق.
 */
export default function OrderQr({ number, compact = false }) {
  const [copied, setCopied] = useState(false)
  const base = (import.meta.env.VITE_APP_URL || window.location.origin || '').replace(/\/$/, '')
  const link = `${base}/#/track?n=${encodeURIComponent(number || '')}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={`rounded-2xl border border-primary/10 bg-white ${compact ? 'p-2.5' : 'p-3'}`}>
      <div className="flex items-center gap-3">
        <div className="shrink-0 rounded-xl border border-primary/10 bg-white p-1.5">
          <QRCodeSVG value={link} size={compact ? 68 : 84} fgColor="#073F59" bgColor="#FFFFFF" level="M" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold text-primary">امسح الكود لمتابعة الطلب</p>
          <p className="mt-0.5 flex items-start gap-1 text-[12px] leading-relaxed text-primary/70">
            <ShieldCheck size={11} className="mt-0.5 shrink-0 text-secondary" />
            الكود يحمل رقم الطلب فقط — تظهر التفاصيل بعد إدخال رقم الهاتف المسجل.
          </p>
          <button
            onClick={copy}
            className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-primary/7 px-2 py-1 text-[12px] font-bold text-primary/70 transition hover:bg-primary/12"
          >
            {copied ? <Check size={11} className="text-secondary" /> : <Copy size={11} />}
            {copied ? 'تم نسخ الرابط' : 'نسخ رابط المتابعة'}
          </button>
        </div>
      </div>
    </div>
  )
}
