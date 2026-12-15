import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList, CalendarDays, FlaskConical, Package, Users, LogOut, ShieldAlert,
  Settings2, Loader2, House, UserRound, ImageIcon, Stethoscope, BarChart3, SlidersHorizontal, FileText, Bell,
  Building2, MessageCircle, Inbox, Sparkles, MapPin,
} from 'lucide-react'
import { auth } from '../lib/auth'
import { team } from '../lib/team'
import { db } from '../lib/db'
import TeamLogin from '../components/TeamLogin'
import { BRAND, ROLES } from '../constants'
import { Btn, Logo, Spinner } from '../components/ui'
import OrdersAdmin from '../components/admin/OrdersAdmin'
import ClinicAdmin from '../components/admin/ClinicAdmin'
import { CollectorVisits, VisitsSchedule } from '../components/admin/VisitsAdmin'
import { TestsAdmin, PackagesAdmin } from '../components/admin/CatalogAdmin'
import CustomersAdmin from '../components/admin/CustomersAdmin'
import PatientsAdmin from '../components/admin/PatientsAdmin'
import OffersAdmin from '../components/admin/OffersAdmin'
import ConsultationsAdmin from '../components/admin/ConsultationsAdmin'
import ResultsAdmin from '../components/admin/ResultsAdmin'
import ReportsAdmin from '../components/admin/ReportsAdmin'
import SettingsAdmin from '../components/admin/SettingsAdmin'
import NotificationsAdmin from '../components/admin/NotificationsAdmin'
import WhatsAppAdmin from '../components/admin/WhatsAppAdmin'
import WhatsAppInbox from '../components/admin/WhatsAppInbox'
import WhatsAppReplies from '../components/admin/WhatsAppReplies'
import DeliveryLogAdmin from '../components/admin/DeliveryLogAdmin'
import DashboardAdmin from '../components/admin/DashboardAdmin'
import CasesAdmin from '../components/admin/CasesAdmin'
import ProvidersAdmin from '../components/admin/ProvidersAdmin'
import LocationAdmin from '../components/admin/LocationAdmin'

const LOGIN_LABELS = {
  title: 'دخول فريق معامل زويل',
  subtitle: 'هذه المساحة مخصصة لإدارة المعمل وموظفي سحب العينات.',
  username: 'اسم المستخدم',
  usernamePlaceholder: 'اسم المستخدم',
  password: 'كلمة المرور',
  passwordPlaceholder: 'كلمة المرور',
  submit: 'تسجيل الدخول',
  ownerButton: 'دخول مالك التطبيق',
  ownerHint: 'لمالك التطبيق فقط',
  ownerMismatch: 'هذا الحساب لا يملك هذا التطبيق.',
  invalidInvite: 'رابط الدعوة غير صحيح أو منتهي.',
  genericError: 'حدث خطأ، حاول مرة أخرى.',
  wrongPassword: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
  tooManyTries: 'محاولات كثيرة، حاول بعد قليل.',
  requestsClosed: 'التسجيل مغلق — يتم إنشاء الحسابات من إدارة المعمل.',
}

const TABS = [
  { key: 'dashboard', label: 'المؤشرات', icon: BarChart3, ownerOnly: true },
  { key: 'orders', label: 'الطلبات', icon: ClipboardList },
  { key: 'cases', label: 'إدارة الحالات', icon: Stethoscope, ownerOnly: true },
  { key: 'providers', label: 'الأطباء والعيادات', icon: Users, ownerOnly: true },
  { key: 'clinic', label: 'حجز المعمل', icon: Building2 },
  { key: 'schedule', label: 'المواعيد', icon: CalendarDays },
  { key: 'consults', label: 'الاستشارات', icon: Stethoscope },
  { key: 'results', label: 'نتائج المرضى', icon: FileText },
  { key: 'tests', label: 'التحاليل', icon: FlaskConical },
  { key: 'packages', label: 'الباقات', icon: Package },
  { key: 'offers', label: 'العروض الشهرية', icon: ImageIcon },
  { key: 'patients', label: 'المرضى', icon: UserRound },
  { key: 'customers', label: 'العملاء', icon: Users },
  { key: 'reports', label: 'التقارير', icon: BarChart3 },
  { key: 'notifications', label: 'الإشعارات', icon: Bell, ownerOnly: true },
  { key: 'wa_inbox', label: 'المحادثات', icon: MessageCircle },
  { key: 'wa_replies', label: 'الردود الجاهزة', icon: Sparkles },
  { key: 'whatsapp', label: 'ربط واتساب', icon: MessageCircle, ownerOnly: true },
  { key: 'deliverylog', label: 'سجل الإرسال', icon: Inbox, ownerOnly: true },
  { key: 'location', label: 'الموقع الجغرافي', icon: MapPin, ownerOnly: true },
  { key: 'settings', label: 'الإعدادات', icon: SlidersHorizontal, ownerOnly: true },
]

export default function AdminPage() {
  const [state, setState] = useState({ status: 'loading' })
  const [tab, setTab] = useState('orders')
  const [collectors, setCollectors] = useState([])

  const load = useCallback(async () => {
    if (!auth.isAuthenticated()) {
      setState({ status: 'anon' })
      return
    }
    const owner = auth.isAppOwner()
    let member = null
    let canManage = false
    try { member = await team.currentMember() } catch { member = null }
    try { canManage = await team.canManage() } catch { canManage = false }
    if (!owner && !member) {
      setState({ status: 'denied' })
      return
    }
    setState({ status: 'in', owner, member, canManage, role: member?.role || (owner ? 'owner' : null) })
    if (owner || canManage) {
      try {
        const list = await team.listMembers()
        setCollectors((list || []).filter((m) => m.role === 'collector' && m.status !== 'disabled'))
      } catch { setCollectors([]) }
    }
  }, [])

  useEffect(() => { load() }, [load])

  // عدّاد الحجوزات الجديدة: قراءة واحدة عند الفتح/تغيير التبويب (بلا استقصاء دوري)
  const [newCount, setNewCount] = useState(0)
  useEffect(() => {
    if (state.status !== 'in' || (!state.owner && !state.canManage)) return undefined
    let alive = true
    db.countShared('orders', { status: 'received' })
      .then((n) => { if (alive) setNewCount(Number(n) || 0) })
      .catch(() => { /* العدّاد تحسين إضافي */ })
    return () => { alive = false }
  }, [state.status, state.owner, state.canManage, tab])

  if (state.status === 'loading') return <Spinner label="جارٍ التحقق من الصلاحيات…" />

  if (state.status === 'anon') {
    return (
      <TeamLogin
        fullScreen
        appName="معامل زويل للتحاليل الطبية"
        brand={
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-3xl bg-white p-2.5 shadow-lg"><Logo size={72} rounded={false} /></div>
            <p className="text-[12px] font-semibold tracking-[.18em] text-primary/56">ZEWAIL LAB</p>
          </div>
        }
        bgClassName="bg-[rgb(var(--color-bg))]"
        labels={LOGIN_LABELS}
        onSignedIn={() => { setState({ status: 'loading' }); load() }}
      />
    )
  }

  if (state.status === 'denied') {
    return (
      <div className="mx-auto max-w-md px-4 py-14 text-center">
        <div className="card p-6">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <ShieldAlert size={26} />
          </div>
          <h1 className="font-display text-[18px] font-bold text-primary">لا تملك صلاحية الدخول</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-primary/70">
            هذا الحساب مسجل كعميل وليس ضمن فريق المعمل. تواصل مع إدارة المعمل لإضافة حسابك إلى فريق العمل.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Btn variant="outline" onClick={() => { team.logout(); setState({ status: 'anon' }) }}>
              <LogOut size={16} /> تسجيل الخروج
            </Btn>
            <Link to="/"><Btn variant="ghost" className="w-full"><House size={16} /> العودة للرئيسية</Btn></Link>
          </div>
        </div>
      </div>
    )
  }

  const isCollectorOnly = !state.owner && !state.canManage
  const displayName = state.member?.displayName || state.member?.handle || 'مالك التطبيق'
  const roleLabel = state.owner ? 'مالك التطبيق' : (ROLES.find((r) => r.name === state.role)?.label || state.role || 'فريق المعمل')

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-primary/10 bg-white p-1.5"><Logo size={38} rounded={false} /></div>
          <div>
            <p className="font-display text-[15px] font-bold text-primary">لوحة تحكم المعمل</p>
            <p className="text-[12px] text-primary/66">{displayName} · {roleLabel}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {state.owner || state.canManage ? (
            <Btn size="sm" variant="soft" onClick={() => team.openAdmin({ roles: ROLES })}>
              <Settings2 size={14} /> إدارة الفريق
            </Btn>
          ) : null}
          <Link to="/"><Btn size="sm" variant="ghost"><House size={14} /> الرئيسية</Btn></Link>
          <Btn size="sm" variant="outline" onClick={() => { team.logout(); setState({ status: 'anon' }) }}>
            <LogOut size={14} /> خروج
          </Btn>
        </div>
      </div>

      {isCollectorOnly ? (
        <div className="mt-3">
          <div className="mb-2 flex items-center gap-2">
            <h1 className="font-display text-[17px] font-bold text-primary">زياراتي المسندة</h1>
            <span className="rounded-full bg-secondary/12 px-2 py-0.5 text-[12px] font-bold text-secondary">موظف سحب العينات</span>
          </div>
          <CollectorVisits />
        </div>
      ) : (
        <>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {TABS.filter((t) => !t.ownerOnly || state.owner).map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold transition ${
                  tab === t.key ? 'bg-primary text-white shadow-sm' : 'bg-primary/8 text-primary/60 hover:bg-primary/12'
                }`}
              >
                <t.icon size={14} /> {t.label}
                {t.key === 'orders' && newCount > 0 ? (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[12px] font-bold text-white">
                    {newCount}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <div className="mt-2">
            {tab === 'dashboard' && <DashboardAdmin />}
            {tab === 'cases' && <CasesAdmin />}
            {tab === 'providers' && <ProvidersAdmin />}
            {tab === 'orders' && <OrdersAdmin collectors={collectors} />}
            {tab === 'clinic' && <ClinicAdmin />}
            {tab === 'schedule' && <VisitsSchedule />}
            {tab === 'consults' && <ConsultationsAdmin />}
            {tab === 'results' && <ResultsAdmin />}
            {tab === 'tests' && <TestsAdmin />}
            {tab === 'packages' && <PackagesAdmin />}
            {tab === 'offers' && <OffersAdmin />}
            {tab === 'patients' && <PatientsAdmin />}
            {tab === 'customers' && <CustomersAdmin />}
            {tab === 'reports' && <ReportsAdmin />}
            {tab === 'notifications' && state.owner && <NotificationsAdmin owner={state.owner} />}
            {tab === 'wa_inbox' && <WhatsAppInbox />}
            {tab === 'wa_replies' && <WhatsAppReplies />}
            {tab === 'whatsapp' && state.owner && <WhatsAppAdmin />}
            {tab === 'deliverylog' && state.owner && <DeliveryLogAdmin />}
            {tab === 'location' && state.owner && <LocationAdmin />}
            {tab === 'settings' && state.owner && <SettingsAdmin />}
          </div>

          {(state.owner || state.canManage) && !collectors.length ? (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-medium leading-relaxed text-amber-700">
              لا يوجد موظفو سحب عينات بعد — أضف حسابًا من «إدارة الفريق» واختر له دور «موظف سحب العينات» ليظهر في قائمة الإسناد.
            </p>
          ) : null}
        </>
      )}
    </div>
  )
}
