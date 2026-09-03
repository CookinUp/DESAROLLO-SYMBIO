import { useState, useEffect } from 'react'
import { FileText, Download, Search, Filter } from 'lucide-react'
import api from '../../utils/api'

const STATUS_LABELS = { active:'Activa', demo:'Demo', grace_period:'Gracia', suspended:'Suspendida', pending_verification:'Pendiente', cancelled:'Cancelada', expired:'Expirada' }
const STATUS_COLORS = { active:'badge-green', demo:'badge-yellow', grace_period:'badge-orange', suspended:'badge-red', pending_verification:'badge-blue', cancelled:'badge-gray', expired:'badge-gray' }

function fmtDate(d) { if(!d) return '—'; return new Date(d).toLocaleDateString('es-ES') }
function fmtMoney(v) { return parseFloat(v||0).toLocaleString('es-ES',{minimumFractionDigits:2})+' €' }

export default function SuperAdminInformeClientes() {
  const [licenses, setLicenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPlan, setFilterPlan] = useState('')

  useEffect(() => {
    api.get('/licenses?limit=500').then(r => setLicenses(r.data.licenses || [])).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const filtered = licenses.filter(l => {
    const matchSearch = !search || l.company_name?.toLowerCase().includes(search.toLowerCase()) || l.email?.toLowerCase().includes(search.toLowerCase())
    const matchStatus = !filterStatus || l.status === filterStatus
    const matchPlan = !filterPlan || l.plan_code === filterPlan
    return matchSearch && matchStatus && matchPlan
  })

  const exportPdf = () => {
    const token = localStorage.getItem('accessToken')
    const params = new URLSearchParams({ token, search, status: filterStatus, plan: filterPlan })
    window.open(`/api/superadmin/informe-clientes-pdf?${params}`, '_blank')
  }

  const stats = {
    total: filtered.length,
    activas: filtered.filter(l=>l.status==='active').length,
    demo: filtered.filter(l=>l.status==='demo').length,
    ingresos: filtered.filter(l=>l.status==='active'&&Number(l.coste_cero)!==1&&parseFloat(l.price_monthly||0)>0&&parseFloat(l.price_monthly||0)>0).reduce((s,l)=>s+parseFloat(l.price_monthly||0),0),
    coste0: filtered.filter(l=>l.status==='active'&&(Number(l.coste_cero)===1||parseFloat(l.price_monthly||0)===0)).length,
  }

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><FileText size={22} className="text-symbio-red" />Informe de Clientes</h1>
          <p className="text-gray-500 text-sm">{filtered.length} clientes · Exportable a PDF</p>
        </div>
        <button onClick={exportPdf} className="btn-primary flex items-center gap-2"><Download size={16} />Exportar PDF</button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-gray-50 rounded-xl p-3 text-center"><p className="text-xs text-gray-500">Total clientes</p><p className="font-bold text-xl">{stats.total}</p></div>
        <div className="bg-green-50 rounded-xl p-3 text-center"><p className="text-xs text-green-600">Activos</p><p className="font-bold text-xl text-green-700">{stats.activas}</p></div>
        <div className="bg-yellow-50 rounded-xl p-3 text-center"><p className="text-xs text-yellow-600">Demo</p><p className="font-bold text-xl text-yellow-700">{stats.demo}</p></div>
        <div className="bg-blue-50 rounded-xl p-3 text-center"><p className="text-xs text-blue-600">Ingresos/mes</p><p className="font-bold text-lg text-blue-700">{fmtMoney(stats.ingresos)}</p><p className="text-xs text-gray-400">excl. coste 0</p></div>
        <div className="bg-purple-50 rounded-xl p-3 text-center"><p className="text-xs text-purple-600">Coste 0 activos</p><p className="font-bold text-xl text-purple-700">{stats.coste0}</p><p className="text-xs text-gray-400">no facturan</p></div>
      </div>

      {/* Filtros */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar cliente o email..." className="input-field pl-8 text-sm" />
        </div>
        <select value={filterStatus} onChange={e=>setFilterStatus(e.target.value)} className="input-field text-sm w-40">
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filterPlan} onChange={e=>setFilterPlan(e.target.value)} className="input-field text-sm w-44">
          <option value="">Todos los planes</option>
          <option value="demo">Demo</option>
          <option value="basic">Symbio Cocineros</option>
          <option value="empresa_basic">Symbio One</option>
          <option value="empresa_premium">Symbio Enterprise</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="table-container">
        <table className="table text-sm">
          <thead>
            <tr>
              <th>Empresa</th>
              <th>Email</th>
              <th>Plan</th>
              <th>Estado</th>
              <th>Restaurantes</th>
              <th>Usuarios</th>
              <th>Inicio</th>
              <th>Vence</th>
              <th>Precio/mes</th>
              <th>Consultoría</th>
              <th className='text-center'>APPCC</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(l => (
              <tr key={l.id}>
                <td className="font-medium">{l.company_name}</td>
                <td className="text-xs text-gray-500">{l.email}</td>
                <td className="text-xs">{l.plan_name}</td>
                <td><span className={`badge ${STATUS_COLORS[l.status]||'badge-gray'}`}>{STATUS_LABELS[l.status]||l.status}</span></td>
                <td className="text-center">{l.restaurant_count||0}</td>
                <td className="text-center">{l.user_count||0}</td>
                <td className="text-xs">{fmtDate(l.created_at)}</td>
                <td className="text-xs">{l.status==='demo'?fmtDate(l.demo_ends_at):l.current_period_end?fmtDate(l.current_period_end):'∞'}</td>
                <td className="text-right font-semibold">{(Number(l.coste_cero)===1||parseFloat(l.price_monthly||0)===0)?<span className="text-gray-400 text-xs">Coste 0</span>:l.billing_cycle==='yearly'&&parseFloat(l.price_yearly||0)>0?fmtMoney(l.price_yearly)+'/año':parseFloat(l.price_monthly||0)>0?fmtMoney(l.price_monthly)+'/mes':'—'}</td>
                <td className="text-center">{l.mod_consultoria?<span className="badge badge-green">✓</span>:'—'}</td>
                <td className="text-center">{Number(l.mod_appcc_registros||0)?<span className="badge badge-green text-xs">✓ APPCC</span>:'—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && <div className="text-center py-10 text-gray-400">Sin resultados</div>}
    </div>
  )
}
