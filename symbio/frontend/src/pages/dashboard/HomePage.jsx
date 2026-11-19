import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Truck, Package, BookOpen, FileText, BookMarked, UtensilsCrossed, Users, CreditCard, AlertCircle, Building2, UserCheck, Smartphone, User, ShieldCheck, LayoutDashboard, Calculator, ClipboardList, TrendingUp, AlertTriangle, ChefHat, BarChart3, MessageCircle, ClipboardCheck, Clock, MinusCircle, CheckCircle2 } from 'lucide-react'
import useAuthStore from '../../hooks/useAuthStore'
import api from '../../utils/api'

export default function HomePage() {
  const { user } = useAuthStore()
  const [license, setLicense] = useState(null)
  const [stats, setStats] = useState({})
  const [loadingStats, setLoadingStats] = useState(true)
  const [analytics, setAnalytics] = useState(null)
  const [unreadChat, setUnreadChat] = useState(0)
  const [selectedCarta, setSelectedCarta] = useState('')
  const isSA = user?.role === 'superadmin'
  const isAdmin = ['admin','chef_ejecutivo','management'].includes(user?.role)

  useEffect(() => {
    if (!isSA) {
      api.get('/licenses/my-license').then(r => setLicense(r.data.license)).catch(() => {})
      if (['admin','chef_ejecutivo','management'].includes(user?.role)) {
        api.get('/dashboard/analytics').then(r => setAnalytics(r.data)).catch(() => {})
        api.get('/chat/no_leidos').then(r => setUnreadChat(r.data?.no_leidos || 0)).catch(() => {})
      }
      Promise.allSettled([
        user?.mod_suppliers ? api.get('/suppliers', { params: { limit: 1, type: 'own' } }) : Promise.resolve(null),
        user?.mod_products ? api.get('/products', { params: { limit: 1, type: 'own' } }) : Promise.resolve(null),
        user?.mod_recipes ? api.get('/base-recipes', { params: { limit: 1 } }) : Promise.resolve(null),
        user?.mod_recipes ? api.get('/fichas', { params: { limit: 1 } }) : Promise.resolve(null),
        api.get('/restaurants', { params: { limit: 1 } }),
        user?.mod_menus_carta ? api.get('/cartas', { params: { limit: 1 } }) : Promise.resolve(null),
        user?.mod_events ? api.get('/menus', { params: { limit: 1 } }) : Promise.resolve(null),
        user?.mod_clients ? api.get('/business-clients', { params: { limit: 1 } }) : Promise.resolve(null),
      ]).then(([sup, prod, rec, fic, rest, cart, menu, cli]) => {
        setStats({
          suppliers: sup?.value?.data?.total ?? 0,
          products: prod?.value?.data?.total ?? 0,
          recipes: rec?.value?.data?.total ?? 0,
          fichas: fic?.value?.data?.total ?? 0,
          restaurants: rest?.value?.data?.total ?? 0,
          cartas: cart?.value?.data?.total ?? 0,
          menus: menu?.value?.data?.total ?? 0,
          clients: cli?.value?.data?.total ?? 0,
        })
        setLoadingStats(false)
      })
    } else {
      setLoadingStats(false)
    }
  }, [])

  const statusMap = {
    demo: { label: 'Demo', cls: 'badge-yellow', border: 'border-yellow-400' },
    active: { label: 'Activa', cls: 'badge-green', border: 'border-green-400' },
    grace_period: { label: 'Periodo de gracia', cls: 'badge-orange', border: 'border-orange-400' },
    suspended: { label: 'Suspendida', cls: 'badge-red', border: 'border-red-400' },
    pending_verification: { label: 'Pendiente', cls: 'badge-gray', border: 'border-gray-400' },
  }
  const st = statusMap[license?.status] || {}

  const moduleCards = [
    ...(user?.mod_suppliers ? [{ to: '/dashboard/suppliers', icon: Truck, label: 'Proveedores', desc: 'Gestiona tus proveedores', color: 'bg-green-500', stat: stats.suppliers, statLabel: 'proveedores' }] : []),
    ...(user?.mod_products ? [{ to: '/dashboard/products', icon: Package, label: 'Productos', desc: 'Catálogo de ingredientes', color: 'bg-orange-500', stat: stats.products, statLabel: 'productos' }] : []),
    ...(user?.mod_recipes ? [{ to: '/dashboard/base-recipes', icon: BookOpen, label: 'Recetas Base', desc: 'Escandallos y subrecetas', color: 'bg-symbio-red', stat: stats.recipes, statLabel: 'recetas' }] : []),
    ...(user?.mod_recipes ? [{ to: '/dashboard/fichas-tecnicas', icon: FileText, label: 'Fichas Técnicas', desc: 'Platos con escandallo completo', color: 'bg-red-700', stat: stats.fichas, statLabel: 'fichas' }] : []),
    ...(user?.mod_recipes ? [{ to: '/dashboard/calculadora', icon: Calculator, label: 'Calculadora', desc: 'Escala recetas base', color: 'bg-teal-600', stat: null, statLabel: '' }] : []),
    ...(user?.mod_menus_carta ? [{ to: '/dashboard/cartas', icon: BookMarked, label: 'Cartas', desc: 'Configurador de cartas', color: 'bg-amber-600', stat: stats.cartas, statLabel: 'cartas' }] : []),
    ...(user?.mod_events ? [{ to: '/dashboard/menus', icon: UtensilsCrossed, label: 'Menús Eventos', desc: 'Menús para eventos y reuniones', color: 'bg-orange-500', stat: stats.menus, statLabel: 'menús' }] : []),
    ...(user?.mod_operations ? [{ to: '/dashboard/operativas', icon: ClipboardList, label: 'Operativas', desc: 'Tareas diarias de cocina', color: 'bg-indigo-600', stat: null, statLabel: '' }] : []),
    ...(user?.mod_clients ? [{ to: '/dashboard/restaurants', icon: Building2, label: 'Restaurantes', desc: 'Tus establecimientos', color: 'bg-blue-500', stat: stats.restaurants, statLabel: 'restaurantes' }] : []),
    ...(user?.mod_clients ? [{ to: '/dashboard/clients', icon: UserCheck, label: 'Clientes', desc: 'Clientes de asesoría', color: 'bg-indigo-500', stat: stats.clients, statLabel: 'clientes' }] : []),
    ...(user?.mod_appcc_registros ? [{ to: '/dashboard/appcc-registros', icon: ClipboardCheck, label: 'APPCC', desc: 'Registros de control sanitario', color: 'bg-green-700', stat: analytics?.appccDiasSin > 0 ? analytics.appccDiasSin : null, statLabel: 'días sin reg.' }] : []),
    { to: '/dashboard/chat', icon: MessageCircle, label: 'Chat', desc: 'Mensajes del equipo', color: 'bg-purple-600', stat: unreadChat > 0 ? unreadChat : null, statLabel: 'sin leer' },
  ]

  const settingsCards = [
    { to: '/dashboard/users', icon: Users, label: 'Usuarios', desc: 'Gestión de equipo', color: 'bg-purple-500' },
    { to: '/dashboard/devices', icon: Smartphone, label: 'Dispositivos', desc: 'Dispositivos conectados', color: 'bg-gray-500' },
    { to: '/dashboard/license', icon: CreditCard, label: 'Mi Licencia', desc: 'Plan y facturación', color: 'bg-blue-600' },
    { to: '/dashboard/profile', icon: User, label: 'Mi Perfil', desc: 'Datos personales', color: 'bg-teal-500' },
  ]

  const saCards = [
    { to: '/superadmin', icon: LayoutDashboard, label: 'Dashboard', desc: 'Panel principal', color: 'bg-symbio-red' },
    { to: '/superadmin/licenses', icon: CreditCard, label: 'Licencias', desc: 'Gestión de licencias', color: 'bg-blue-500' },
    { to: '/superadmin/users', icon: Users, label: 'Usuarios', desc: 'Todos los usuarios', color: 'bg-purple-500' },
  ]

  const ModuleCard = ({ to, icon: Icon, label, desc, color, stat, statLabel }) => (
    <Link to={to} className="bg-white rounded-xl shadow-symbio hover:shadow-symbio-lg transition-all duration-200 p-4 group flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center group-hover:scale-110 transition-transform flex-shrink-0`}>
          <Icon size={20} className="text-white" />
        </div>
        {stat !== null && stat !== undefined && !loadingStats && (
          <div className="text-right">
            <p className="text-2xl font-bold text-symbio-black leading-none">{stat}</p>
            <p className="text-xs text-gray-400 mt-0.5">{statLabel}</p>
          </div>
        )}
        {loadingStats && stat !== null && stat !== undefined && (
          <div className="w-6 h-6 spinner" />
        )}
      </div>
      <div>
        <p className="font-semibold text-symbio-black text-sm">{label}</p>
        <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
      </div>
    </Link>
  )

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-symbio-black">Bienvenido, {user?.firstName || user?.first_name} 👋</h1>
        <p className="text-gray-500 mt-1 text-sm">
          {isSA ? 'Panel SuperAdmin — CookinUp' : `${user?.planName || user?.plan_name || 'Demo'} · ${new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`}
        </p>
      </div>

      {!isSA && license && (
        <div className={`card border-l-4 ${st.border || 'border-gray-300'} py-3`}>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <AlertCircle size={18} className="text-gray-400 flex-shrink-0" />
              <div>
                <p className="font-semibold text-symbio-black text-sm">{license.plan_name} <span className={`${st.cls} ml-1`}>{st.label}</span></p>
                {license.status === 'demo' && <p className="text-xs text-gray-500">{Math.max(0, Math.ceil((new Date(license.demo_ends_at) - new Date()) / 86400000))} días restantes de demo</p>}
                {license.status === 'grace_period' && <p className="text-xs text-orange-600">Modo solo lectura — renueva tu licencia</p>}
              </div>
            </div>
            <Link to="/dashboard/license" className="btn-outline btn-sm">Ver licencia</Link>
          </div>
        </div>
      )}

      {isSA && (
        <div>
          <div className="flex items-center gap-2 mb-3"><ShieldCheck size={16} className="text-symbio-red" /><h2 className="font-semibold text-sm text-gray-700 uppercase tracking-wide">Panel SuperAdmin</h2></div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {saCards.map(card => <ModuleCard key={card.to} {...card} stat={null} statLabel="" />)}
          </div>
        </div>
      )}

      {/* Dashboard Analytics - solo para admin */}
      {isAdmin && analytics && (
        <div className="space-y-4">
          <h2 className="font-semibold text-sm text-gray-700 uppercase tracking-wide flex items-center gap-2"><BarChart3 size={14} className="text-symbio-red" />Analytics</h2>
          
          {/* Alertas activas */}
          {(analytics.stockBajo > 0 || analytics.alertasPendientes > 0 || analytics.incidenciasAppcc > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {analytics.stockBajo > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-3">
                  <AlertTriangle size={18} className="text-red-500 flex-shrink-0" />
                  <div><p className="font-semibold text-red-700 text-sm">{analytics.stockBajo} productos</p><p className="text-xs text-red-500">bajo stock mínimo</p></div>
                </div>
              )}
              {analytics.alertasPendientes > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 flex items-center gap-3">
                  <AlertCircle size={18} className="text-orange-500 flex-shrink-0" />
                  <div><p className="font-semibold text-orange-700 text-sm">{analytics.alertasPendientes} alertas</p><p className="text-xs text-orange-500">pendientes de revisar</p></div>
                </div>
              )}
              {analytics.incidenciasAppcc > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 flex items-center gap-3">
                  <AlertTriangle size={18} className="text-yellow-600 flex-shrink-0" />
                  <div><p className="font-semibold text-yellow-700 text-sm">{analytics.incidenciasAppcc} incidencias</p><p className="text-xs text-yellow-600">APPCC sin resolver</p></div>
                </div>
              )}
            </div>
          )}

          {/* KPIs principales */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl shadow-symbio p-4 text-center">
              <p className="text-2xl font-bold text-symbio-red">{analytics.stats.restaurants}</p>
              <p className="text-xs text-gray-500 mt-1">Restaurantes</p>
            </div>
            <div className="bg-white rounded-xl shadow-symbio p-4 text-center">
              <p className="text-2xl font-bold text-symbio-red">{analytics.stats.users}</p>
              <p className="text-xs text-gray-500 mt-1">Usuarios activos</p>
            </div>
            <div className={`rounded-xl shadow-symbio p-4 text-center ${analytics.incidenciasAppcc > 0 ? 'bg-red-50' : 'bg-white'}`}>
              <p className={`text-2xl font-bold ${analytics.incidenciasAppcc > 0 ? 'text-red-600' : 'text-green-600'}`}>{analytics.incidenciasAppcc}</p>
              <p className="text-xs text-gray-500 mt-1">Incidencias APPCC</p>
            </div>
            <div className={`rounded-xl shadow-symbio p-4 text-center ${analytics.appccDiasSin > 0 ? 'bg-orange-50' : 'bg-white'}`}>
              <p className={`text-2xl font-bold ${analytics.appccDiasSin > 0 ? 'text-orange-600' : 'text-green-600'}`}>{analytics.appccCumplimiento ?? 0}%</p>
              <p className="text-xs text-gray-500 mt-1">Cumplimiento APPCC</p>
              {analytics.appccDiasSin > 0 && <p className="text-xs text-orange-500">{analytics.appccDiasSin} días sin registros</p>}
            </div>
            <div className={`rounded-xl shadow-symbio p-4 text-center ${analytics.stockBajo > 0 ? 'bg-orange-50' : 'bg-white'}`}>
              <p className={`text-2xl font-bold ${analytics.stockBajo > 0 ? 'text-orange-600' : 'text-green-600'}`}>{analytics.stockBajo}</p>
              <p className="text-xs text-gray-500 mt-1">Stock bajo mínimo</p>
            </div>
          </div>

          {/* Métricas económicas por carta */}
          {(analytics.cartasMetricas?.length > 0 || analytics.costStats?.total > 0) && (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <p className="font-semibold text-sm mb-2 flex items-center gap-2"><TrendingUp size={14} className="text-symbio-red" />Métricas económicas</p>
              {analytics.cartasMetricas?.length > 0 && (
                <select value={selectedCarta} onChange={e => setSelectedCarta(e.target.value)} className="input-field w-full text-xs py-1 mb-3">
                  <option value="">Todas las fichas</option>
                  {analytics.cartasMetricas.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}
              {(() => {
                const carta = selectedCarta ? analytics.cartasMetricas?.find(c => String(c.id) === String(selectedCarta)) : null
                const coste = carta ? carta.avg_coste : analytics.costStats?.avg_coste_pax
                const pvp = carta ? carta.avg_pvp : analytics.costStats?.avg_pvp
                const fc = carta ? carta.avg_fc : analytics.costStats?.avg_food_cost
                const total = carta ? carta.total_fichas : analytics.costStats?.total
                return (
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-xl font-bold text-green-600">{parseFloat(coste||0).toFixed(2)} €</p>
                      <p className="text-xs text-gray-500">Coste medio/pax</p>
                    </div>
                    <div>
                      <p className="text-xl font-bold text-symbio-red">{parseFloat(pvp||0).toFixed(2)} €</p>
                      <p className="text-xs text-gray-500">PVP medio</p>
                    </div>
                    <div>
                      <p className="text-xl font-bold text-blue-600">{parseFloat(fc||0).toFixed(1)}%</p>
                      <p className="text-xs text-gray-500">Food cost medio</p>
                    </div>
                  </div>
                )
              })()}
              {selectedCarta && <p className="text-xs text-gray-400 mt-2 text-center">{analytics.cartasMetricas?.find(c=>String(c.id)===String(selectedCarta))?.total_fichas} fichas en esta carta</p>}
            </div>
          )}

          {/* Top fichas más costosas */}
          {(analytics.topFichas?.length > 0 || analytics.cartasMetricas?.length > 0) && (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <p className="font-semibold text-sm mb-2 flex items-center gap-2"><ChefHat size={14} className="text-symbio-red" />Top 5 fichas por coste/pax</p>
              {analytics.cartasMetricas?.length > 0 && (
                <select value={selectedCarta} onChange={e => setSelectedCarta(e.target.value)} className="input-field w-full text-xs py-1 mb-3">
                  <option value="">Todas las cartas</option>
                  {analytics.cartasMetricas.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}
              <div className="space-y-2">
                {(() => {
                  const fichas = selectedCarta
                    ? (analytics.topFichas || []).filter(f => f.carta_id && String(f.carta_id) === String(selectedCarta))
                    : (analytics.topFichas || [])
                  if (fichas.length === 0) return <p className="text-xs text-gray-400 italic text-center py-2">Sin fichas con coste calculado en esta carta</p>
                  return fichas.slice(0,5).map((f, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="truncate flex-1 text-gray-700">{f.name}</span>
                      <div className="flex items-center gap-3 flex-shrink-0 ml-2">
                        <span className="text-green-600 font-semibold">{parseFloat(f.cost_per_portion||0).toFixed(2)} €/pax</span>
                        <span className="text-symbio-red font-semibold">{parseFloat(f.pvp||0).toFixed(2)} € PVP</span>
                      </div>
                    </div>
                  ))
                })()}
              </div>
            </div>
          )}

          {/* Actividad reciente de usuarios */}
          {analytics.stats.users > 0 && (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <p className="font-semibold text-sm mb-3 flex items-center gap-2"><Users size={14} className="text-symbio-red" />Equipo activo</p>
              <div className="grid grid-cols-3 gap-3 text-center mb-3">
                <div className="bg-symbio-beige rounded-lg p-3">
                  <p className="text-xl font-bold text-symbio-black">{analytics.stats.users}</p>
                  <p className="text-xs text-gray-500">Usuarios totales</p>
                </div>
                <div className="bg-symbio-beige rounded-lg p-3">
                  <p className="text-xl font-bold text-symbio-black">{analytics.stats.restaurants}</p>
                  <p className="text-xs text-gray-500">Restaurantes</p>
                </div>
                <div className="bg-symbio-beige rounded-lg p-3">
                  <p className="text-xl font-bold text-green-600">{analytics.incidenciasAppcc === 0 ? '✅' : analytics.incidenciasAppcc}</p>
                  <p className="text-xs text-gray-500">{analytics.incidenciasAppcc === 0 ? 'APPCC al día' : 'Incidencias APPCC'}</p>
                </div>
              </div>
              {analytics.rolesStats?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {analytics.rolesStats.map(r => {
                    const roleLabels = { admin: 'Admin', chef_ejecutivo: 'Chef Ejecutivo', management: 'Management', chef: 'Chef', staff: 'Staff' }
                    const roleColors = { admin: 'bg-red-100 text-red-700', chef_ejecutivo: 'bg-orange-100 text-orange-700', management: 'bg-blue-100 text-blue-700', chef: 'bg-green-100 text-green-700', staff: 'bg-gray-100 text-gray-600' }
                    return (
                      <span key={r.role} className={`text-xs px-2 py-1 rounded-full font-medium ${roleColors[r.role] || 'bg-gray-100 text-gray-600'}`}>
                        {roleLabels[r.role] || r.role}: {r.cnt}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Operativas: banner hoy + progreso mensual */}
          {(analytics.operativasStats || (analytics.operativasHoy || []).length > 0) && (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="font-semibold text-sm flex items-center gap-2">
                  <ClipboardList size={14} className="text-symbio-red" />Operativas
                </p>
                <Link to="/dashboard/operativas" className="text-xs text-symbio-red hover:underline">Ver todas →</Link>
              </div>

              {/* Banner hoy: agrupa por restaurant_name directamente */}
              {(analytics.operativasHoy || []).length > 0 && (() => {
                const grupos = {}
                ;(analytics.operativasHoy || []).forEach(o => {
                  const key = o.restaurant_id || o.restaurant_name
                  if (!grupos[key]) grupos[key] = { name: o.restaurant_name || 'Sin nombre', ops: [] }
                  grupos[key].ops.push(o)
                })
                return (
                  <div className="space-y-1.5 mb-3">
                    <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Hoy — {new Date().toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                    {Object.values(grupos).map((g, i) => {
                      const hasCerrada = g.ops.some(o => o.estado === 'cerrada')
                      const hasActiva = g.ops.some(o => o.estado === 'activa')
                      const turnos = g.ops.map(o => o.turno).filter(Boolean).join(', ')
                      let bgCls, icon, label
                      if (hasCerrada && !hasActiva) {
                        bgCls = 'bg-green-50 border-green-200 text-green-700'
                        icon = <CheckCircle2 size={13} className="flex-shrink-0" />
                        label = 'Cerrada'
                      } else if (hasActiva) {
                        bgCls = 'bg-blue-50 border-blue-200 text-blue-700'
                        icon = <Clock size={13} className="flex-shrink-0" />
                        label = 'Activa'
                      } else {
                        bgCls = 'bg-amber-50 border-amber-200 text-amber-700'
                        icon = <MinusCircle size={13} className="flex-shrink-0" />
                        label = 'Borrador'
                      }
                      return (
                        <div key={i} className={`flex items-center justify-between rounded-lg border px-3 py-1.5 ${bgCls}`}>
                          <div className="flex items-center gap-2 min-w-0">
                            {icon}
                            <span className="font-medium text-xs truncate">{g.name}</span>
                            {turnos && <span className="text-xs opacity-60 hidden sm:inline">· {turnos}</span>}
                          </div>
                          <span className="text-xs font-semibold flex-shrink-0 ml-2">{label}</span>
                        </div>
                      )
                    })}
                  </div>
                )
              })()}

              {/* Progreso mensual */}
              {analytics.operativasStats && (
                <div>
                  <p className="text-xs text-gray-400 uppercase tracking-wide mb-1.5">Este mes</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 bg-gray-100 rounded-full h-2.5">
                      <div className="bg-symbio-red h-2.5 rounded-full transition-all" style={{width: `${analytics.operativasStats.total > 0 ? Math.round((analytics.operativasStats.completadas/analytics.operativasStats.total)*100) : 0}%`}} />
                    </div>
                    <span className="text-sm font-semibold text-gray-700 flex-shrink-0">
                      {analytics.operativasStats.completadas||0}/{analytics.operativasStats.total||0}
                      <span className="text-xs text-gray-400 ml-1">completadas</span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!isSA && moduleCards.length > 0 && (
        <div>
          <h2 className="font-semibold text-sm text-gray-700 uppercase tracking-wide mb-3">Módulos</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {moduleCards.map(card => <ModuleCard key={card.to} {...card} />)}
          </div>
        </div>
      )}

      {!isSA && (
        <div>
          <h2 className="font-semibold text-sm text-gray-700 uppercase tracking-wide mb-3">Configuración</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {settingsCards.map(card => <ModuleCard key={card.to} {...card} stat={null} statLabel="" />)}
          </div>
        </div>
      )}

      {/* Sección de ayuda */}
      <div className="bg-symbio-black rounded-xl p-5 text-white">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-symbio-red flex items-center justify-center flex-shrink-0">
            <span className="text-xl">📚</span>
          </div>
          <div>
            <h2 className="font-bold text-base">Centro de ayuda</h2>
            <p className="text-xs text-gray-400">Guías y documentación de SYMBIO</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a href="/guia-rapida.html" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-3 bg-white/10 hover:bg-white/20 rounded-xl p-4 transition-colors group">
            <span className="text-2xl">📱</span>
            <div>
              <p className="font-semibold text-sm group-hover:text-symbio-red transition-colors">Guía rápida</p>
              <p className="text-xs text-gray-400">Primeros pasos y funciones clave</p>
            </div>
          </a>
          <a href="/manual.html" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-3 bg-white/10 hover:bg-white/20 rounded-xl p-4 transition-colors group">
            <span className="text-2xl">📖</span>
            <div>
              <p className="font-semibold text-sm group-hover:text-symbio-red transition-colors">Manual completo</p>
              <p className="text-xs text-gray-400">Todos los módulos explicados</p>
            </div>
          </a>
          <a href="mailto:soporte@cookinup.es"
            className="flex items-center gap-3 bg-white/10 hover:bg-white/20 rounded-xl p-4 transition-colors group">
            <span className="text-2xl">✉️</span>
            <div>
              <p className="font-semibold text-sm group-hover:text-symbio-red transition-colors">Soporte técnico</p>
              <p className="text-xs text-gray-400">soporte@cookinup.es</p>
            </div>
          </a>
        </div>
      </div>
    </div>
  )
}