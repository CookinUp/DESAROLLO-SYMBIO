import { useEffect, useState } from 'react'
import { CreditCard, Users, CheckCircle, Clock, AlertCircle, Briefcase, Building2, FileText, TrendingUp, Euro, Bell, FileSignature } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../utils/api'

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState(null)
  const [billing, setBilling] = useState(null)
  const [empresa, setEmpresa] = useState(null)
  const [demosExpirando, setDemosExpirando] = useState([])
  const [notifs, setNotifs] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    api.get('/licenses?limit=1').then(r => setStats(r.data.stats)).catch(() => {})
    api.get('/superadmin/symbio-facturas').then(r => setBilling(r.data.totales)).catch(() => {})
    api.get('/superadmin/empresa').then(r => setEmpresa(r.data.empresa)).catch(() => {})
    api.get('/superadmin/notifications?limit=10').then(r => { setNotifs(r.data.notifications||[]); setUnreadCount(r.data.total_unread||0) }).catch(() => {})
    // Cargar todas las licencias próximas a expirar (demos y activas)
    Promise.all([
      api.get('/licenses?status=demo&limit=100').catch(() => ({ data: { licenses: [] } })),
      api.get('/licenses?status=active&limit=200').catch(() => ({ data: { licenses: [] } })),
      api.get('/licenses?status=grace_period&limit=100').catch(() => ({ data: { licenses: [] } })),
    ]).then(([demoR, activeR, graceR]) => {
      const now = new Date()
      const allLics = [
        ...(demoR.data.licenses || []),
        ...(activeR.data.licenses || []),
        ...(graceR.data.licenses || []),
      ]
      const expirando = allLics.filter(l => {
        // Para demos: usar demo_ends_at
        if (l.status === 'demo') {
          if (!l.demo_ends_at) return false
          const daysLeft = Math.ceil((new Date(l.demo_ends_at) - now) / 86400000)
          return daysLeft <= 3
        }
        // Para activas: usar current_period_end (si existe)
        if (l.status === 'active' && l.current_period_end) {
          const daysLeft = Math.ceil((new Date(l.current_period_end) - now) / 86400000)
          return daysLeft <= 7
        }
        // Grace period: siempre mostrar
        if (l.status === 'grace_period') return true
        return false
      }).sort((a, b) => {
        const dateA = a.status === 'demo' ? a.demo_ends_at : a.current_period_end
        const dateB = b.status === 'demo' ? b.demo_ends_at : b.current_period_end
        return new Date(dateA || 0) - new Date(dateB || 0)
      })
      setDemosExpirando(expirando)
    })
  }, [])

  const fmt = (v) => parseFloat(v||0).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €'

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-symbio-black">Panel SuperAdmin</h1>
          <p className="text-gray-500 mt-1">SYMBIO by CookinUp — Gestión de licencias y facturación</p>
        </div>
        {empresa && (
          <div className="text-right text-xs text-gray-400">
            <p className="font-semibold text-gray-600">{empresa.company_name}</p>
            {empresa.tax_id && <p>{empresa.tax_id}</p>}
            {empresa.email && <p>{empresa.email}</p>}
          </div>
        )}
      </div>

      {/* Panel de notificaciones */}
      {notifs.length > 0 && (
        <div className="card border border-blue-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Bell size={15} className="text-symbio-red" />
              Notificaciones
              {unreadCount > 0 && <span className="badge badge-red text-xs">{unreadCount} nuevas</span>}
            </h3>
            <div className="flex gap-3">
              {unreadCount > 0 && (
                <button onClick={() => api.post('/superadmin/notifications', { action: 'mark_read' }).then(() => { setUnreadCount(0); setNotifs(n => n.map(x => ({...x, read: 1}))) })} className="text-xs text-gray-400 hover:text-symbio-red">
                  Marcar leídas
                </button>
              )}
              <button onClick={() => {
                const leidas = notifs.filter(n => n.read).map(n => n.id)
                if (leidas.length === 0) return
                Promise.all(leidas.map(id => api.post('/superadmin/notifications', { action: 'mark_read', id }))).then(() => {
                  setNotifs(prev => prev.filter(n => !n.read))
                })
              }} className="text-xs text-gray-400 hover:text-red-500">
                Limpiar leídas
              </button>
            </div>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {notifs.map(n => (
              <div key={n.id} className={`flex items-start gap-3 p-2 rounded-lg text-sm ${!n.read ? 'bg-blue-50 border border-blue-100' : 'bg-gray-50'}`}>
                <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${!n.read ? 'bg-blue-500' : 'bg-gray-300'}`} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-xs">{n.title}</p>
                  <p className="text-xs text-gray-500 truncate">{n.message}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{new Date(n.created_at).toLocaleString('es-ES')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Alertas demos próximas a expirar */}
      {demosExpirando.length > 0 && (
        <div className="space-y-2">
          {demosExpirando.map(l => {
            const endDate = l.status === 'demo' ? l.demo_ends_at : l.current_period_end
            const daysLeft = endDate ? Math.ceil((new Date(endDate) - new Date()) / 86400000) : -999
            const expired = daysLeft <= 0
            const isGrace = l.status === 'grace_period'
            const bgClass = expired || isGrace ? 'bg-red-50 border border-red-200 text-red-700' : daysLeft <= 3 ? 'bg-orange-50 border border-orange-200 text-orange-700' : 'bg-yellow-50 border border-yellow-200 text-yellow-700'
            const statusLabel = l.status === 'demo' ? 'Demo' : l.status === 'grace_period' ? 'Periodo de gracia' : 'Licencia activa'
            let msg = ''
            if (isGrace) msg = ` — En PERIODO DE GRACIA (acceso limitado)`
            else if (expired) msg = ` — ${statusLabel} EXPIRADA el ${endDate ? new Date(endDate).toLocaleDateString('es-ES') : '—'}`
            else msg = ` — ${statusLabel} expira en ${daysLeft} día${daysLeft === 1 ? '' : 's'} (${endDate ? new Date(endDate).toLocaleDateString('es-ES') : '—'})`
            return (
              <div key={l.id} className={`rounded-xl p-3 flex items-center justify-between gap-3 text-sm ${bgClass}`}>
                <div className="flex items-center gap-2">
                  <AlertCircle size={16} />
                  <span><strong>{l.company_name}</strong>{msg}</span>
                </div>
                <Link to={`/superadmin/licenses?search=${encodeURIComponent(l.company_name)}`} className="text-xs underline whitespace-nowrap">Ver licencia</Link>
              </div>
            )
          })}
        </div>
      )}

      {/* KPIs Licencias */}
      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Licencias</p>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: 'Total', value: stats?.total || 0, icon: CreditCard, color: 'bg-symbio-black', to: '/superadmin/licenses' },
            { label: 'Activas', value: stats?.active || 0, icon: CheckCircle, color: 'bg-green-500', to: '/superadmin/licenses?status=active' },
            { label: 'Demo', value: stats?.demo || 0, icon: Clock, color: 'bg-yellow-500', to: '/superadmin/licenses?status=demo' },
            { label: 'Suspendidas', value: stats?.suspended || 0, icon: AlertCircle, color: 'bg-red-500', to: '/superadmin/licenses?status=suspended' },
            { label: 'Pendientes', value: stats?.pending_verification || 0, icon: Clock, color: 'bg-blue-500', to: '/superadmin/licenses?status=pending_verification' },
          ].map(c => (
            <Link key={c.label} to={c.to} className="card-hover">
              <div className={`w-9 h-9 rounded-xl ${c.color} flex items-center justify-center mb-2`}><c.icon size={16} className="text-white" /></div>
              <p className="text-2xl font-bold">{c.value}</p>
              <p className="text-xs text-gray-500">{c.label}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* KPIs Facturación */}
      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Facturación SYMBIO</p>
        <div className="grid grid-cols-3 gap-3">
          <div className="card bg-blue-50 border-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500 flex items-center justify-center mb-2"><Euro size={16} className="text-white" /></div>
            <p className="text-xl font-bold text-blue-800">{fmt(billing?.total_facturado)}</p>
            <p className="text-xs text-blue-600">Total facturado</p>
          </div>
          <div className="card bg-green-50 border-0">
            <div className="w-9 h-9 rounded-xl bg-green-500 flex items-center justify-center mb-2"><CheckCircle size={16} className="text-white" /></div>
            <p className="text-xl font-bold text-green-800">{fmt(billing?.total_cobrado)}</p>
            <p className="text-xs text-green-600">Cobrado</p>
          </div>
          <div className="card bg-red-50 border-0">
            <div className="w-9 h-9 rounded-xl bg-red-500 flex items-center justify-center mb-2"><AlertCircle size={16} className="text-white" /></div>
            <p className="text-xl font-bold text-red-800">{fmt(billing?.total_pendiente)}</p>
            <p className="text-xs text-red-600">Pendiente de cobro</p>
          </div>
        </div>
      </div>

      {/* Accesos rápidos */}
      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Accesos rápidos</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { to: '/superadmin/licenses', icon: CreditCard, color: 'bg-symbio-red', title: 'Licencias', desc: 'Activar, cambiar plan, suspender' },
            { to: '/superadmin/contratos', icon: FileSignature, color: 'bg-[#c8a882]', title: 'Contratos', desc: 'Crear, firmar, consultar y descargar contratos' },
            { to: '/superadmin/users', icon: Users, color: 'bg-symbio-black', title: 'Usuarios', desc: 'Ver todos · Crear · Coste 0' },
            { to: '/superadmin/billing', icon: Briefcase, color: 'bg-blue-600', title: 'Facturación SYMBIO', desc: 'Presupuestos y facturas de licencias' },
            { to: '/superadmin/empresa', icon: Building2, color: 'bg-purple-600', title: 'Perfil Empresa', desc: 'Datos fiscales para facturas y PDFs' },
            { to: '/superadmin/informe-clientes', icon: FileText, color: 'bg-green-600', title: 'Informe de Clientes', desc: 'Exportar listado completo a PDF' },
          ].map(c => (
            <Link key={c.to} to={c.to} className="card-hover flex items-center gap-4">
              <div className={`w-11 h-11 rounded-xl ${c.color} flex items-center justify-center flex-shrink-0`}><c.icon size={20} className="text-white" /></div>
              <div><p className="font-bold text-sm">{c.title}</p><p className="text-xs text-gray-500">{c.desc}</p></div>
            </Link>
          ))}
        </div>
      </div>

      {/* Planes */}
      <div className="card bg-symbio-beige border-0">
        <p className="text-sm font-semibold text-gray-700 mb-3">Planes SYMBIO</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          {[
            ['demo', 'Demo', 'Gratis', '5 días · 1 restaurante'],
            ['basic', 'Symbio Cocineros', '20€/mes', '1 restaurante · 1 usuario'],
            ['empresa_basic', 'Symbio One', '50€/mes', '1 restaurante · 6 usuarios'],
            ['empresa_premium', 'Symbio Enterprise', 'Escalonado', 'Restaurantes ilimitados'],
          ].map(([code, name, price, desc]) => (
            <div key={code} className="bg-white rounded-xl p-3">
              <p className="font-bold text-symbio-black text-xs">{name}</p>
              <p className="text-symbio-red font-semibold text-xs">{price}</p>
              <p className="text-gray-400 text-xs mt-1">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
