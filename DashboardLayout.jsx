import { useState, useEffect } from 'react'
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { Truck, Package, BookOpen, FileText, Calculator, Scan, BookMarked, Users, Smartphone, CreditCard, User, LogOut, Menu, LayoutDashboard, ShieldCheck, Building2, UserCheck, X, UtensilsCrossed, ClipboardList, Briefcase, ClipboardCheck, Settings, ShoppingCart, Wrench, MessageCircle, HelpCircle, BookMarked as BookMarkedIcon, TrendingDown, BarChart2, FileSignature } from 'lucide-react'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'
import AutoLogout from './AutoLogout'
import useLangStore from '../../hooks/useTranslation'
import NotificacionesBell from './NotificacionesBell'
import toast from 'react-hot-toast'

function LangSelector() {
  const { lang, setLang } = useLangStore()
  return (
    <div className="flex items-center gap-1 px-4 py-2">
      <span className="text-xs text-gray-400 mr-1">Idioma:</span>
      <button
        onClick={() => setLang('es')}
        className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${lang === 'es' ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
      >
        🇪🇸 ES
      </button>
      <button
        onClick={() => setLang('en')}
        className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${lang === 'en' ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
      >
        🇬🇧 EN
      </button>
    </div>
  )
}

function SidebarGroup({ label, icon: Icon, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="mb-0.5">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-gray-500 uppercase tracking-wider hover:bg-symbio-beige transition-colors">
        <Icon size={13} className="flex-shrink-0" />
        <span className="flex-1 text-left">{label}</span>
        <svg className={`w-3 h-3 transition-transform flex-shrink-0 ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && <div className="ml-2 mt-0.5 space-y-0.5">{children}</div>}
    </div>
  )
}

function SidebarItem({ item, onClose }) {
  if (item.dimmed) return (
    <div className="sidebar-link opacity-30 cursor-not-allowed select-none text-sm" title="Módulo no disponible para tu rol">
      <item.icon size={16} /><span className="truncate">{item.label}</span><span className="ml-auto text-xs">🔒</span>
    </div>
  )
  if (item.disabled) return (
    <div className="sidebar-link opacity-50 cursor-not-allowed select-none text-sm">
      <item.icon size={16} /><span className="truncate">{item.label}</span>
    </div>
  )
  if (item.locked) return (
    <a href="mailto:admin@cookinup.es" className="sidebar-link opacity-70 text-sm group" title={item.lockMsg || 'Módulo no contratado'}>
      <item.icon size={16} />
      <span className="truncate">{item.label}</span>
      <span className="ml-auto text-xs">🔒</span>
      <span className="hidden group-hover:block absolute left-full ml-2 bg-symbio-black text-white text-xs rounded px-2 py-1 whitespace-nowrap z-50">{item.lockMsg}</span>
    </a>
  )
  return (
    <NavLink to={item.to} end={item.end}
      className={({ isActive }) => `sidebar-link text-sm ${isActive ? 'active' : ''}`}
      onClick={onClose}>
      <item.icon size={16} /><span className="truncate flex-1">{item.label}</span>
      {item.badge && <span className="ml-auto bg-symbio-red text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold flex-shrink-0">{item.badge > 9 ? '9+' : item.badge}</span>}
    </NavLink>
  )
}

function SidebarContent({ user, isSA, navItems, groups, onClose, onLogout, chatNoLeidos = 0 }) {
  const { t } = useLangStore()
  const location = useLocation()
  const statusBadge = () => {
    if (isSA) return null
    const s = user?.license_status || user?.licenseStatus
    if (!s) return null
    const map = { demo: 'badge-yellow', active: 'badge-green', grace_period: 'badge-orange', suspended: 'badge-red', pending_verification: 'badge-gray' }
    const labels = { demo: 'Demo', active: 'Activa', grace_period: 'Gracia', suspended: 'Suspendida', pending_verification: 'Pendiente' }
    return <span className={`${map[s] || 'badge-gray'} text-xs`}>{labels[s] || s}</span>
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <div>
            <img src="/logo-symbio.png" alt="SYMBIO" className="h-8 object-contain" onError={e => e.target.style.display='none'} />
            {isSA && (
              <div className="mt-1 flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-symbio-red" />
                <span className="text-xs font-bold text-symbio-red uppercase tracking-wider">SuperAdmin</span>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {!isSA && <NotificacionesBell restaurantId={user?.restaurantId || null} />}
          {!isSA && chatNoLeidos > 0 && (
            <a href="/dashboard/chat" className="relative p-1.5 rounded-lg bg-symbio-red text-white animate-pulse-slow" title={`${chatNoLeidos} mensaje${chatNoLeidos > 1 ? 's' : ''} nuevo${chatNoLeidos > 1 ? 's' : ''} en el chat`}>
              <MessageCircle size={18} />
              <span className="absolute -top-1 -right-1 bg-white text-symbio-red text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold border border-symbio-red">
                {chatNoLeidos > 9 ? '9+' : chatNoLeidos}
              </span>
            </a>
          )}
          <a href="/guia-rapida.html" target="_blank" rel="noopener noreferrer"
            className="p-1.5 rounded-lg hover:bg-symbio-beige text-gray-400 hover:text-symbio-red transition-colors"
            title="Ayuda y manuales">
            <HelpCircle size={18} />
          </a>
          <button onClick={onClose} className="lg:hidden p-1.5 rounded-lg hover:bg-symbio-beige text-gray-500">
            <X size={18} />
          </button>
        </div>
      </div>
      <nav className="flex-1 p-2 overflow-y-auto">
        {isSA && (
          <div className="mb-2 rounded-xl border border-[#c8a882] bg-[#f5f0eb] p-1">
            <SidebarItem item={{ to: '/superadmin/contratos', icon: FileSignature, label: 'Contratos' }} onClose={onClose} />
          </div>
        )}
        {groups ? groups.map((group, gi) => {
          if (group.type === 'single') return <SidebarItem key={gi} item={group.item} onClose={onClose} />
          const isGroupActive = group.items.some(item => item.to !== '/dashboard' && location.pathname.startsWith(item.to))
          return (
            <SidebarGroup key={gi} label={group.label} icon={group.icon} defaultOpen={isGroupActive || group.defaultOpen}>
              {group.items.map((item, ii) => <SidebarItem key={ii} item={item} onClose={onClose} />)}
            </SidebarGroup>
          )
        }) : navItems.map((item, i) => <SidebarItem key={i} item={item} onClose={onClose} />)}
      </nav>
      <div className="p-3 border-t border-gray-100">
        <div className="flex items-center gap-3 mb-2 px-2">
          
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-symbio-black truncate">
              {user?.firstName || user?.first_name} {user?.lastName || user?.last_name}
            </p>
            <div className="flex items-center gap-1 mt-0.5">{statusBadge()}</div>
          </div>
        </div>
        {/* Selector de idioma */}
        <LangSelector />
        {/* Ayuda */}
        <div className="flex gap-1 mb-1">
          <a href="/guia-rapida.html" target="_blank" rel="noopener noreferrer"
            className="flex-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-gray-500 hover:bg-symbio-beige hover:text-symbio-black transition-colors">
            <HelpCircle size={14} /><span>Guía rápida</span>
          </a>
          <a href="/manual.html" target="_blank" rel="noopener noreferrer"
            className="flex-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-gray-500 hover:bg-symbio-beige hover:text-symbio-black transition-colors">
            <BookOpen size={14} /><span>Manual</span>
          </a>
        </div>
        <button onClick={onLogout} className="sidebar-link w-full text-red-500 hover:bg-red-50 hover:text-red-600 text-sm">
          <LogOut size={16} /><span>{t('logout')}</span>
        </button>
      </div>
    </div>
  )
}

export default function DashboardLayout() {
  const { user, logout } = useAuthStore()
  const [chatNoLeidos, setChatNoLeidos] = useState(0)
  
  // Polling de no leídos del chat (pausado cuando la pestaña está oculta)
  useEffect(() => {
    if (!['empresa_basic','empresa_premium'].includes(user?.plan_code)) return
    const checkChat = async () => {
      if (document.hidden) return // No consultar si la pestaña está oculta
      try {
        const restId = user?.restaurantId || ''
        const r = await api.get(`/chat?action=no_leidos&restaurant_id=${restId}`)
        setChatNoLeidos(r.data.no_leidos || 0)
      } catch (e) {}
    }
    checkChat()
    const interval = setInterval(checkChat, 15000)
    // Al volver a la pestaña, actualizar inmediatamente
    const onVisible = () => { if (!document.hidden) checkChat() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user])
  const { t } = useLangStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const isSA = user?.role === 'superadmin'

  const handleLogout = async () => {
    await logout()
    navigate('/login')
    toast.success('Sesión cerrada')
  }

  const superAdminNav = [
    { to: '/superadmin', icon: LayoutDashboard, label: t('dashboard'), end: true },
    { to: '/superadmin/licenses', icon: CreditCard, label: 'Licencias' },
    { to: '/superadmin/users', icon: Users, label: 'Usuarios' },
    { to: '/superadmin/billing', icon: Briefcase, label: 'Facturación SYMBIO' },
    { to: '/superadmin/empresa', icon: Building2, label: 'Perfil Empresa' },
    { to: '/superadmin/informe-clientes', icon: FileText, label: 'Informe Clientes' },
    { to: '/superadmin/gastos', icon: TrendingDown, label: 'Gastos' },
    { to: '/superadmin/balance', icon: BarChart2, label: 'Balance' },
  ]

  const isStaff = user?.role === 'staff'
  const adminNav = []

  const adminGroups = [
    { type: 'single', item: { to: '/dashboard', icon: LayoutDashboard, label: t('dashboard'), end: true } },
    ...(user?.mod_recipes ? [{
      label: 'Recetario', icon: BookOpen, defaultOpen: true,
      items: [
        { to: '/dashboard/base-recipes', icon: BookOpen, label: t('baseRecipes') },
        { to: '/dashboard/fichas-tecnicas', icon: FileText, label: t('fichas') },
        { to: '/dashboard/calculadora', icon: Calculator, label: t('calculadora') },
      ]
    }] : []),
    ...(user?.mod_menus_carta || user?.mod_events ? [{
      label: 'Cartas & Menús', icon: BookMarked,
      items: [
        ...(user?.mod_menus_carta ? [{ to: isStaff ? '#' : '/dashboard/cartas', icon: BookMarked, label: t('cartas'), dimmed: isStaff }] : []),
        ...(user?.mod_events ? [{ to: isStaff ? '#' : '/dashboard/menus', icon: UtensilsCrossed, label: 'Menús Eventos', dimmed: isStaff }] : []),
      ]
    }] : []),
    ...(user?.mod_suppliers || user?.mod_products ? [{
      label: 'Ingredientes', icon: ShoppingCart,
      items: [
        ...(user?.mod_suppliers ? [{ to: isStaff ? '#' : '/dashboard/suppliers', icon: Truck, label: t('suppliers'), dimmed: isStaff }] : []),
        ...(user?.mod_products ? [{ to: isStaff ? '#' : '/dashboard/products', icon: Package, label: t('products'), dimmed: isStaff }] : []),
        ...(['empresa_basic','empresa_premium'].includes(user?.plan_code) ? [{ to: '/dashboard/albaran', icon: Scan, label: 'Lector Albaranes 🔒', disabled: true }] : []),
      ]
    }] : []),
    ...(user?.mod_operations ? [{
      label: 'Operaciones', icon: Wrench,
      items: [
        { to: '/dashboard/operativas', icon: ClipboardList, label: 'Operativas' },
        { to: '/dashboard/semielaborados', icon: Package, label: 'Inventario Stock' },
      ]
    }] : []),
    ...(user?.mod_appcc_registros ? [{ type: 'single', item: { to: '/dashboard/appcc-registros', icon: ClipboardCheck, label: 'Registros APPCC' } }] : []),
    // CHAT - disponible para Symbio One y Enterprise (no cocineros)
    ...(['empresa_basic','empresa_premium'].includes(user?.plan_code) ? [{
      label: 'Comunicación', icon: MessageCircle,
      items: [
        { to: '/dashboard/chat', icon: MessageCircle, label: 'Chat del equipo', badge: chatNoLeidos > 0 ? chatNoLeidos : null },
      ]
    }] : []),
    ...(user?.mod_clients ? [{
      label: 'Administración', icon: Building2,
      items: [
        { to: isStaff ? '#' : '/dashboard/restaurants', icon: Building2, label: t('restaurants'), dimmed: isStaff },
        { to: isStaff ? '#' : '/dashboard/clients', icon: UserCheck, label: t('clients'), dimmed: isStaff },
        ...(!isStaff ? [{ to: '/dashboard/users', icon: Users, label: t('users') }] : []),
      ]
    }] : []),
    ...(!isStaff ? [{
      label: 'Consultoría', icon: Briefcase,
      items: [
        ...(user?.mod_consultoria ? [
          { to: '/dashboard/consultoria', icon: Briefcase, label: 'Consultoría' }
        ] : [
          { to: '/dashboard/consultoria', icon: Briefcase, label: 'Consultoría', locked: true, lockMsg: '18€/mes · Contacta admin@cookinup.es' }
        ])
      ]
    }] : []),
    {
      label: 'Configuración', icon: Settings,
      items: [
        { to: '/dashboard/profile', icon: User, label: t('profile') },
        ...(!isStaff ? [{ to: '/dashboard/license', icon: CreditCard, label: t('myLicense') }] : []),
        { to: '/dashboard/devices', icon: Smartphone, label: t('devices') },
      ]
    },
  ]

  const navItems = isSA ? superAdminNav : adminNav

  const bottomNavItems = navItems.slice(0, 4)

  const sidebarProps = {
    user,
    isSA,
    navItems: isSA ? superAdminNav : adminNav,
    groups: isSA ? null : adminGroups,
    onClose: () => setSidebarOpen(false),
    onLogout: handleLogout,
    chatNoLeidos,
  }

  return (
    <div className="flex h-screen bg-symbio-beige overflow-hidden">
      {/* Sidebar desktop */}
      <aside className="hidden lg:flex flex-col w-60 xl:w-64 bg-white shadow-symbio flex-shrink-0">
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Overlay móvil */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar móvil drawer */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-symbio-lg transform transition-transform duration-300 lg:hidden ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Contenido principal */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header móvil */}
        <header className="bg-white shadow-sm px-4 py-3 flex items-center justify-between lg:hidden flex-shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg hover:bg-symbio-beige">
            <Menu size={20} />
          </button>
          <img src="/logo-symbio.png" alt="SYMBIO" className="h-7 object-contain" onError={e => e.target.style.display='none'} />
          <div className="flex items-center gap-1">
            {chatNoLeidos > 0 && (
              <a href="/dashboard/chat" className="relative p-1.5 rounded-lg bg-symbio-red text-white" title={`${chatNoLeidos} mensajes nuevos`}>
                <MessageCircle size={18} />
                <span className="absolute -top-1 -right-1 bg-white text-symbio-red text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold border border-symbio-red">
                  {chatNoLeidos > 9 ? '9+' : chatNoLeidos}
                </span>
              </a>
            )}
            <a href="/guia-rapida.html" target="_blank" rel="noopener noreferrer"
              className="p-1.5 rounded-lg hover:bg-symbio-beige text-gray-400"
              title="Ayuda">
              <HelpCircle size={18} />
            </a>
            <NavLink to={isSA ? '/superadmin' : '/dashboard/profile'} className="p-1">
              <div className="w-8 h-8 rounded-full bg-symbio-red flex items-center justify-center text-white font-bold text-xs">
                {(user?.firstName || user?.first_name || 'U')[0].toUpperCase()}
              </div>
            </NavLink>
          </div>
        </header>

        {window.location.hostname === 'dev.symbio.cookinup.es' && (
          <div className="bg-orange-500 text-white text-center text-xs font-bold py-1.5 px-3">ENTORNO DEV · Los cambios no afectan a producción</div>
        )}

        {/* Contenido */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6 pb-20 sm:pb-4">
          <Outlet />
        </main>

        {/* Barra inferior móvil */}
        <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-30 flex items-center justify-around px-1 py-1">
          {bottomNavItems.map(item => {
            const isActive = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg min-w-0"
              >
                <item.icon size={20} className={isActive ? 'text-symbio-red' : 'text-gray-400'} />
                <span className={`text-xs truncate max-w-[56px] ${isActive ? 'text-symbio-red font-semibold' : 'text-gray-400'}`}>
                  {item.label}
                </span>
              </NavLink>
            )
          })}
          <button onClick={() => setSidebarOpen(true)} className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg">
            <Menu size={20} className="text-gray-400" />
            <span className="text-xs text-gray-400">Más</span>
          </button>
        </nav>
      </div>
      <AutoLogout />
    </div>
  )
}