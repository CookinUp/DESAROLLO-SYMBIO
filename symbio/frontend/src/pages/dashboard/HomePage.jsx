import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Truck, Package, BookOpen, FileText, BookMarked, UtensilsCrossed, Users, CreditCard, AlertCircle, Building2, UserCheck, Smartphone, User, ShieldCheck, LayoutDashboard, Calculator, ClipboardList, TrendingUp, AlertTriangle, ChefHat, BarChart3, MessageCircle, ClipboardCheck, Clock, MinusCircle, CheckCircle2, RefreshCw, Plus, Search, CalendarDays, Euro, Percent } from 'lucide-react'
import useAuthStore from '../../hooks/useAuthStore'
import api from '../../utils/api'

export default function HomePage() {
  const { user } = useAuthStore()
  const [license, setLicense] = useState(null)
  const [stats, setStats] = useState({})
  const [loadingStats, setLoadingStats] = useState(true)
  const [analytics, setAnalytics] = useState(null)
  const [unreadChat, setUnreadChat] = useState(0)
  const [filtroRestEquipo, setFiltroRestEquipo] = useState('todos')
  const [filtroRestOperativas, setFiltroRestOperativas] = useState('todos')
  const [filtroRestCartas, setFiltroRestCartas] = useState('todos')
  const [filtroRestAppcc, setFiltroRestAppcc] = useState('todos')

  const isSA = user?.role === 'superadmin'
  const isAdmin = ['admin','chef_ejecutivo','management'].includes(user?.role)

  useEffect(() => {
    if (!isSA) {
      api.get('/licenses/my-license').then(r => setLicense(r.data.license)).catch(() => {})
      if (isAdmin) {
        api.get('/dashboard/analytics').then(r => setAnalytics(r.data)).catch(() => {})
        api.get('/chat/no_leidos').then(r => setUnreadChat(r.data?.no_leidos || 0)).catch(() => {})
      }
      const pSup = user?.mod_suppliers ? api.get('/suppliers', { params: { limit: 1, type: 'own' } }) : Promise.resolve(null)
      const pProd = user?.mod_products ? api.get('/products', { params: { limit: 1, type: 'own' } }) : Promise.resolve(null)
      const pRec = user?.mod_recipes ? api.get('/base-recipes', { params: { limit: 1 } }) : Promise.resolve(null)
      const pFic = user?.mod_recipes ? api.get('/fichas', { params: { limit: 1 } }) : Promise.resolve(null)
      const pRest = api.get('/restaurants', { params: { limit: 1 } })
      const pCart = user?.mod_menus_carta ? api.get('/cartas', { params: { limit: 1 } }) : Promise.resolve(null)
      const pMenu = user?.mod_events ? api.get('/menus', { params: { limit: 1 } }) : Promise.resolve(null)
      const pCli = user?.mod_clients ? api.get('/business-clients', { params: { limit: 1 } }) : Promise.resolve(null)
      Promise.allSettled([pSup, pProd, pRec, pFic, pRest, pCart, pMenu, pCli]).then(([sup, prod, rec, fic, rest, cart, menu, cli]) => {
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
        {(stat !== null && stat !== undefined && !loadingStats) && (
          <div className="text-right">
            <p className="text-2xl font-bold text-symbio-black leading-none">{stat}</p>
            <p className="text-xs text-gray-400 mt-0.5">{statLabel}</p>
          </div>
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
          {isSA ? 'Panel SuperAdmin — CookinUp' : (user?.planName || user?.plan_name || 'Demo') + ' · ' + new Date().toLocaleDateString('es-ES')}
        </p>
      </div>

      {!isSA && license && (
        <div className={`card border-l-4 ${st.border || 'border-gray-300'} py-3`}>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <span className={`badge ${st.cls}`}>{st.label}</span>
              <div>
                <p className="font-semibold text-sm text-symbio-black">{license.plan_name}</p>
                {license.status === 'demo' && <p className="text-xs text-gray-500">{Math.max(0, Math.ceil((new Date(license.demo_ends_at) - new Date()) * 0.000011574))} días restantes de demo</p>}
                {license.status === 'grace_period' && <p className="text-xs text-orange-600">Modo solo lectura — renueva tu licencia</p>}
              </div>
            </div>
            <Link to="/dashboard/license" className="btn-outline btn-sm">Ver licencia</Link>
          </div>
        </div>
      )}

      {isSA && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck size={16} className="text-symbio-red" />
            <h2 className="font-semibold text-sm text-gray-700 uppercase tracking-wide">Panel SuperAdmin</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {saCards.map(card => <ModuleCard key={card.to} {...card} stat={null} statLabel="" />)}
          </div>
        </div>
      )}

      {isAdmin && analytics && (
        <div className="space-y-4">
          <h2 className="font-semibold text-sm text-gray-700 uppercase tracking-wide flex items-center gap-2">
            <BarChart3 size={14} className="text-symbio-red" />Analytics
          </h2>

          {(analytics.stockBajo > 0 || analytics.alertasPendientes > 0 || analytics.incidenciasAppcc > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {analytics.stockBajo > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-3">
                  <AlertTriangle size={18} className="text-red-500 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-red-700 text-sm">{analytics.stockBajo} productos</p>
                    <p className="text-xs text-red-500">bajo stock mínimo</p>
                  </div>
                </div>
              )}
              {analytics.alertasPendientes > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 flex items-center gap-3">
                  <AlertCircle size={18} className="text-orange-500 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-orange-700 text-sm">{analytics.alertasPendientes} alertas</p>
                    <p className="text-xs text-orange-500">pendientes de revisar</p>
                  </div>
                </div>
              )}
              {analytics.incidenciasAppcc > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 flex items-center gap-3">
                  <AlertTriangle size={18} className="text-yellow-600 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-yellow-700 text-sm">{analytics.incidenciasAppcc} incidencias</p>
                    <p className="text-xs text-yellow-600">APPCC sin resolver</p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl shadow-symbio p-4 text-center">
              <p className="text-2xl font-bold text-symbio-red">{analytics.stats?.restaurants ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Restaurantes</p>
            </div>
            <div className="bg-white rounded-xl shadow-symbio p-4 text-center">
              <p className="text-2xl font-bold text-symbio-red">{analytics.stats?.users ?? 0}</p>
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
          </div>

          {analytics.appccPorRestaurante && analytics.appccPorRestaurante.length > 0 && (() => {
            const restAppcc = [...new Set(analytics.appccPorRestaurante.map(r => r.restaurant_name || 'Sin restaurante'))]
            const mostrarFiltroAppcc = restAppcc.length > 1
            const appccFiltrado = filtroRestAppcc === 'todos'
              ? analytics.appccPorRestaurante
              : analytics.appccPorRestaurante.filter(r => (r.restaurant_name || 'Sin restaurante') === filtroRestAppcc)
            return (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck size={16} className="text-green-600" />
                <h3 className="font-semibold text-sm text-gray-700">APPCC por restaurante</h3>
              </div>
              {mostrarFiltroAppcc && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <button onClick={() => setFiltroRestAppcc('todos')} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors ${filtroRestAppcc === 'todos' ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>Todos</button>
                  {restAppcc.map(rest => (
                    <button key={rest} onClick={() => setFiltroRestAppcc(rest)} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors truncate max-w-[120px] ${filtroRestAppcc === rest ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>{rest}</button>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                {appccFiltrado.map(r => {
                  const esTemporadaInactiva = r.es_temporada && !r.en_temporada
                  const colorCumpl = r.cumplimiento >= 80 ? 'text-green-600' : r.cumplimiento >= 50 ? 'text-amber-600' : 'text-red-600'
                  const bgCumpl = r.cumplimiento >= 80 ? 'bg-green-50' : r.cumplimiento >= 50 ? 'bg-amber-50' : 'bg-red-50'
                  return (
                    <div key={r.restaurant_id} className={`rounded-lg p-3 ${esTemporadaInactiva ? 'bg-gray-50 opacity-60' : bgCumpl}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="font-medium text-sm text-gray-800 truncate">{r.restaurant_name}</span>
                          {esTemporadaInactiva && <span className="text-xs bg-gray-200 text-gray-500 px-1.5 py-0.5 rounded-full flex-shrink-0">Fuera temporada</span>}
                          {r.es_temporada && r.en_temporada && <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full flex-shrink-0">Temporada</span>}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          {r.incidencias > 0 && (
                            <span className="flex items-center gap-1 text-xs font-semibold text-red-600">
                              <AlertTriangle size={12} />
                              {r.incidencias}
                            </span>
                          )}
                          <span className={`text-sm font-bold ${colorCumpl}`}>{r.cumplimiento}%</span>
                          {r.dias_sin_reg > 0 && !esTemporadaInactiva && (
                            <span className="text-xs text-orange-500">{r.dias_sin_reg}d sin reg.</span>
                          )}
                          {r.cierre_cerrado && <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">Cerrado</span>}
                        </div>
                      </div>
                      {!esTemporadaInactiva && r.tiene_registros && (
                        <div className="mt-1.5 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${r.cumplimiento >= 80 ? 'bg-green-500' : r.cumplimiento >= 50 ? 'bg-amber-500' : 'bg-red-500'}`} style={{width: `${r.cumplimiento}%`}} />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
            )
          })()}

          {analytics.operativasStats && (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList size={16} className="text-indigo-600" />
                <h3 className="font-semibold text-sm text-gray-700">Operativas — este mes</h3>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-center flex-1">
                  <p className="text-2xl font-bold text-symbio-black">{analytics.operativasStats.total ?? 0}</p>
                  <p className="text-xs text-gray-400">Total</p>
                </div>
                <div className="text-center flex-1">
                  <p className={`text-2xl font-bold ${analytics.operativasStats.completadas > 0 ? 'text-green-600' : 'text-gray-400'}`}>{analytics.operativasStats.completadas ?? 0}</p>
                  <p className="text-xs text-gray-400">Cerradas</p>
                </div>
                <div className="text-center flex-1">
                  <p className={`text-2xl font-bold ${(analytics.operativasStats.total - analytics.operativasStats.completadas) > 0 ? 'text-amber-600' : 'text-gray-400'}`}>{(analytics.operativasStats.total ?? 0) - (analytics.operativasStats.completadas ?? 0)}</p>
                  <p className="text-xs text-gray-400">Pendientes</p>
                </div>
                {analytics.operativasStats.total > 0 && (
                  <div className="text-center flex-1">
                    <p className={`text-2xl font-bold ${Math.round(analytics.operativasStats.completadas/analytics.operativasStats.total*100) >= 80 ? 'text-green-600' : 'text-amber-600'}`}>
                      {Math.round((analytics.operativasStats.completadas ?? 0) / (analytics.operativasStats.total ?? 1) * 100)}%
                    </p>
                    <p className="text-xs text-gray-400">Completado</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {analytics.operativasHoy && analytics.operativasHoy.length > 0 && (() => {
            // Restaurantes únicos con operativas hoy
            const restOps = [...new Set(analytics.operativasHoy.map(op => op.restaurant_name || 'Sin restaurante'))]
            const mostrarFiltroOps = restOps.length > 1
            // Agrupar por restaurante con filtro
            const opsFiltradas = filtroRestOperativas === 'todos'
              ? analytics.operativasHoy
              : analytics.operativasHoy.filter(op => (op.restaurant_name || 'Sin restaurante') === filtroRestOperativas)
            const opsAgrupadas = opsFiltradas.reduce((acc, op) => {
              const key = op.restaurant_name || 'Sin restaurante'
              if (!acc[key]) acc[key] = { total: 0, cerradas: 0 }
              acc[key].total++
              if (op.estado === 'cerrada') acc[key].cerradas++
              return acc
            }, {})
            return (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList size={16} className="text-indigo-600" />
                <h3 className="font-semibold text-sm text-gray-700">Operativas hoy</h3>
              </div>
              {mostrarFiltroOps && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <button onClick={() => setFiltroRestOperativas('todos')} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors ${filtroRestOperativas === 'todos' ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>Todos</button>
                  {restOps.map(rest => (
                    <button key={rest} onClick={() => setFiltroRestOperativas(rest)} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors truncate max-w-[120px] ${filtroRestOperativas === rest ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>{rest}</button>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                {Object.entries(opsAgrupadas).map(([rest, data]) => (
                  <div key={rest} className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 truncate flex-1">{rest}</span>
                    <div className="flex items-center gap-2 ml-2">
                      <span className={`text-xs font-semibold ${data.cerradas === data.total ? 'text-green-600' : data.cerradas > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                        {data.cerradas}/{data.total}
                      </span>
                      {data.cerradas === data.total
                        ? <CheckCircle2 size={14} className="text-green-500" />
                        : data.cerradas > 0
                          ? <Clock size={14} className="text-amber-500" />
                          : <MinusCircle size={14} className="text-gray-300" />
                      }
                    </div>
                  </div>
                ))}
              </div>
            </div>
            )
          })()}

          {analytics.rolesStats && analytics.rolesStats.length > 0 && (() => {
            // Obtener restaurantes únicos con usuarios
            const restEquipo = analytics.rolesPorRestaurante
              ? [...new Set(analytics.rolesPorRestaurante.map(r => r.restaurant_name || 'Sin restaurante'))]
              : []
            const mostrarFiltroEquipo = restEquipo.length > 1
            // Filtrar roles por restaurante seleccionado
            const rolesFiltrados = filtroRestEquipo === 'todos'
              ? analytics.rolesStats
              : (() => {
                  const usersRest = (analytics.rolesPorRestaurante || []).filter(r => (r.restaurant_name || 'Sin restaurante') === filtroRestEquipo)
                  const roleCounts = {}
                  usersRest.forEach(r => { roleCounts[r.role] = (roleCounts[r.role] || 0) + parseInt(r.cnt) })
                  return Object.entries(roleCounts).map(([role, cnt]) => ({ role, cnt }))
                })()
            const totalEquipo = rolesFiltrados.reduce((s, r) => s + parseInt(r.cnt), 0)
            return (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <div className="flex items-center gap-2 mb-3">
                <Users size={16} className="text-purple-600" />
                <h3 className="font-semibold text-sm text-gray-700">Equipo activo</h3>
                <span className="ml-auto text-xs text-gray-400">{totalEquipo} usuarios</span>
              </div>
              {mostrarFiltroEquipo && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <button onClick={() => setFiltroRestEquipo('todos')} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors ${filtroRestEquipo === 'todos' ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>Todos</button>
                  {restEquipo.map(rest => (
                    <button key={rest} onClick={() => setFiltroRestEquipo(rest)} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors truncate max-w-[120px] ${filtroRestEquipo === rest ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>{rest}</button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {rolesFiltrados.map(r => {
                  const roleLabels = { admin: 'Admin', chef_ejecutivo: 'Chef Ejec.', management: 'Management', chef: 'Chef', staff: 'Staff' }
                  const roleColors = { admin: 'bg-red-100 text-red-700', chef_ejecutivo: 'bg-orange-100 text-orange-700', management: 'bg-blue-100 text-blue-700', chef: 'bg-green-100 text-green-700', staff: 'bg-gray-100 text-gray-600' }
                  return (
                    <span key={r.role} className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${roleColors[r.role] || 'bg-gray-100 text-gray-600'}`}>
                      {roleLabels[r.role] || r.role} <span className="font-bold">{r.cnt}</span>
                    </span>
                  )
                })}
              </div>
            </div>
            )
          })()}

          {analytics.cartasActivas && analytics.cartasActivas.length > 0 && (() => {
            const restCartas = [...new Set(analytics.cartasActivas.map(c => c.restaurant_name || 'Sin restaurante'))]
            const mostrarFiltroCartas = restCartas.length >= 1
            const cartasFiltradas = filtroRestCartas === 'todos'
              ? analytics.cartasActivas
              : analytics.cartasActivas.filter(c => (c.restaurant_name || 'Sin restaurante') === filtroRestCartas)
            return (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <div className="flex items-center gap-2 mb-3">
                <BookMarked size={16} className="text-amber-600" />
                <h3 className="font-semibold text-sm text-gray-700">Cartas en vigor</h3>
                <span className="ml-auto text-xs text-gray-400">{cartasFiltradas.length} carta{cartasFiltradas.length !== 1 ? 's' : ''}</span>
              </div>
              {mostrarFiltroCartas && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <button onClick={() => setFiltroRestCartas('todos')} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors ${filtroRestCartas === 'todos' ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>Todos</button>
                  {restCartas.map(rest => (
                    <button key={rest} onClick={() => setFiltroRestCartas(rest)} className={`text-xs px-2.5 py-1 rounded-full font-medium transition-colors truncate max-w-[120px] ${filtroRestCartas === rest ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-symbio-red'}`}>{rest}</button>
                  ))}
                </div>
              )}
              <div className="space-y-3">
                {cartasFiltradas.map(carta => {
                  const metrica = analytics.cartasConMetricas?.find(m => m.id === carta.id)
                  const ultimaRevision = analytics.timelineRevisiones?.find(r => r.carta_id === carta.id)
                  const cambiosComp = analytics.timelineComposicion?.find(c => c.carta_id === carta.id)
                  const staffRev = analytics.timelineStaff?.find(s => s.carta_id === carta.id)
                  return (
                    <div key={carta.id} className="border border-gray-100 rounded-xl p-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-symbio-black truncate">{carta.name}</p>
                          {carta.restaurant_name && <p className="text-xs text-gray-400">{carta.restaurant_name}</p>}
                        </div>
                        <span className={`text-xs rounded-full px-2 py-0.5 flex-shrink-0 ${carta.es_temporada ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
                          {carta.es_temporada ? 'Temporada' : 'Permanente'}
                        </span>
                      </div>
                      {metrica && (
                        <div className="grid grid-cols-3 gap-2 mb-2">
                          <div className="text-center bg-gray-50 rounded-lg p-1.5">
                            <p className="text-xs text-gray-400">FC medio</p>
                            <p className={`text-sm font-bold ${parseFloat(metrica.avg_fc) > 28 ? 'text-red-600' : parseFloat(metrica.avg_fc) > 25 ? 'text-amber-600' : 'text-green-600'}`}>
                              {parseFloat(metrica.avg_fc).toFixed(1)}%
                            </p>
                          </div>
                          <div className="text-center bg-gray-50 rounded-lg p-1.5">
                            <p className="text-xs text-gray-400">PVP medio</p>
                            <p className="text-sm font-bold text-symbio-black">{parseFloat(metrica.avg_pvp).toFixed(2)}€</p>
                          </div>
                          <div className="text-center bg-gray-50 rounded-lg p-1.5">
                            <p className="text-xs text-gray-400">Fichas</p>
                            <p className="text-sm font-bold text-symbio-black">{metrica.total_fichas}</p>
                          </div>
                        </div>
                      )}
                      {ultimaRevision && (
                        <div className="flex items-center gap-2 text-xs text-gray-500 mb-1.5">
                          <TrendingUp size={12} className="text-blue-500 flex-shrink-0" />
                          <span>BCG: {new Date(ultimaRevision.fecha_revision).toLocaleDateString('es-ES')}</span>
                          {ultimaRevision.estrellas > 0 && <span className="text-yellow-600">⭐{ultimaRevision.estrellas}</span>}
                          {ultimaRevision.perros > 0 && <span className="text-red-500">🐕{ultimaRevision.perros}</span>}
                        </div>
                      )}
                      {cambiosComp && (
                        <div className="flex items-center gap-2 text-xs text-gray-500 mb-1.5">
                          <RefreshCw size={12} className="text-purple-500 flex-shrink-0" />
                          <span>{cambiosComp.cambios} cambio{cambiosComp.cambios !== 1 ? 's' : ''} en composición</span>
                        </div>
                      )}
                      {staffRev && (
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <Users size={12} className="text-orange-500 flex-shrink-0" />
                          <span>Staff: {staffRev.recomendacion === 'aumentar' ? '⬆️ Aumentar' : staffRev.recomendacion === 'reducir' ? '⬇️ Reducir' : '✅ Óptimo'}</span>
                        </div>
                      )}
                      {!metrica && !ultimaRevision && !cambiosComp && !staffRev && (
                        <p className="text-xs text-gray-400 italic">Sin análisis recientes</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
            )
          })()}

          {analytics.menuEventosStats && analytics.menuEventosStats.total_activos > 0 && user?.mod_events && (() => {
            const mes = analytics.menuEventosStats
            const fcColor = mes.fc_medio > 30 ? 'text-red-600' : mes.fc_medio > 25 ? 'text-amber-600' : 'text-green-600'
            const estadoPresupuestoLabel = { borrador: 'Borrador', enviado: 'Enviado', aceptado: 'Aceptado', rechazado: 'Rechazado' }
            const estadoPresupuestoCls = { borrador: 'bg-gray-100 text-gray-600', enviado: 'bg-blue-100 text-blue-700', aceptado: 'bg-green-100 text-green-700', rechazado: 'bg-red-100 text-red-600' }
            return (
            <div className="bg-white rounded-xl shadow-symbio p-4">
              <div className="flex items-center gap-2 mb-3">
                <UtensilsCrossed size={16} className="text-orange-500" />
                <h3 className="font-semibold text-sm text-gray-700">Menús de Eventos activos</h3>
                <span className="ml-auto text-xs text-gray-400">{mes.total_activos} menú{mes.total_activos !== 1 ? 's' : ''}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                <div className="bg-orange-50 rounded-xl p-3 text-center">
                  <p className="text-xs text-gray-400 mb-0.5">PVP total</p>
                  <p className="text-lg font-bold text-symbio-black">{mes.pvp_total.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}€</p>
                </div>
                <div className="bg-orange-50 rounded-xl p-3 text-center">
                  <p className="text-xs text-gray-400 mb-0.5">PVP/pax medio</p>
                  <p className="text-lg font-bold text-symbio-black">{mes.pvp_pax_medio.toFixed(2)}€</p>
                </div>
                <div className="bg-orange-50 rounded-xl p-3 text-center">
                  <p className="text-xs text-gray-400 mb-0.5">Coste/pax medio</p>
                  <p className="text-lg font-bold text-symbio-black">{mes.coste_pax_medio.toFixed(2)}€</p>
                </div>
                <div className={`rounded-xl p-3 text-center ${mes.fc_medio > 30 ? 'bg-red-50' : mes.fc_medio > 25 ? 'bg-amber-50' : 'bg-green-50'}`}>
                  <p className="text-xs text-gray-400 mb-0.5">%FC medio</p>
                  <p className={`text-lg font-bold ${fcColor}`}>{mes.fc_medio > 0 ? mes.fc_medio.toFixed(1) + '%' : '—'}</p>
                </div>
              </div>
              <div className="space-y-2">
                {mes.menus.map(m => {
                  const fcM = m.fc > 30 ? 'text-red-600' : m.fc > 25 ? 'text-amber-600' : 'text-green-600'
                  const fechaEvento = m.fecha_evento ? new Date(m.fecha_evento).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
                  return (
                    <Link key={m.id} to={`/dashboard/menus?id=${m.id}`} className="block border border-gray-100 hover:border-orange-200 rounded-xl p-3 transition-colors group">
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-symbio-black truncate group-hover:text-orange-600 transition-colors">{m.nombre_evento || 'Sin nombre'}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {m.restaurant_name && <span className="text-xs text-gray-400 truncate">{m.restaurant_name}</span>}
                            <span className="flex items-center gap-1 text-xs text-gray-400 flex-shrink-0">
                              <CalendarDays size={11} />{fechaEvento}
                            </span>
                            <span className="text-xs text-gray-400 flex-shrink-0">{m.n_personas} pax</span>
                          </div>
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${estadoPresupuestoCls[m.estado_presupuesto] || 'bg-gray-100 text-gray-600'}`}>
                          {estadoPresupuestoLabel[m.estado_presupuesto] || m.estado_presupuesto}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="flex items-center gap-1 text-gray-600"><Euro size={11} /><span className="font-semibold">{m.pvp_total.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}€</span> total</span>
                        <span className="text-gray-400">·</span>
                        <span className="text-gray-600">{m.pvp_pax.toFixed(2)}€/pax</span>
                        <span className="text-gray-400">·</span>
                        <span className="text-gray-600">{m.coste_pax.toFixed(2)}€ coste</span>
                        {m.fc > 0 && <>
                          <span className="text-gray-400">·</span>
                          <span className={`font-semibold ${fcM}`}>{m.fc.toFixed(1)}% FC</span>
                        </>}
                      </div>
                    </Link>
                  )
                })}
              </div>
              <Link to="/dashboard/menus" className="mt-3 flex items-center justify-center gap-1.5 text-xs text-orange-600 hover:text-orange-700 font-medium transition-colors">
                Ver todos los menús →
              </Link>
            </div>
            )
          })()}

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
          <a href="/guia-rapida.html" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-white bg-opacity-10 hover:bg-opacity-20 rounded-xl p-4 transition-colors group">
            <span className="text-2xl">📱</span>
            <div>
              <p className="font-semibold text-sm group-hover:text-symbio-red transition-colors">Guía rápida</p>
              <p className="text-xs text-gray-400">Primeros pasos y funciones clave</p>
            </div>
          </a>
          <a href="/manual.html" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 bg-white bg-opacity-10 hover:bg-opacity-20 rounded-xl p-4 transition-colors group">
            <span className="text-2xl">📖</span>
            <div>
              <p className="font-semibold text-sm group-hover:text-symbio-red transition-colors">Manual completo</p>
              <p className="text-xs text-gray-400">Todos los módulos explicados</p>
            </div>
          </a>
          <a href="mailto:soporte@cookinup.es" className="flex items-center gap-3 bg-white bg-opacity-10 hover:bg-opacity-20 rounded-xl p-4 transition-colors group">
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
