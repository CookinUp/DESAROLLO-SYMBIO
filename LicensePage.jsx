import { useEffect, useState } from 'react'
import { CreditCard, FileSignature, Download, CheckCircle, Clock } from 'lucide-react'
import api from '../../utils/api'

const money = value => value === null || value === undefined || value === '' ? '—' : `${Number(value).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
const dateEs = value => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('es-ES') : '—'

export default function LicensePage() {
  const [license, setLicense] = useState(null)
  const [daysLeft, setDaysLeft] = useState(null)
  const [contrato, setContrato] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/licenses/my-license')
      .then(r => { setLicense(r.data.license); setDaysLeft(r.data.daysLeft); setContrato(r.data.contrato || null) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex justify-center py-20"><div className="spinner w-10 h-10" /></div>
  if (!license) return <div className="card text-center py-12 text-gray-500">No se encontró información de licencia.</div>

  const statusMap = { demo: { label: 'Demo', cls: 'badge-yellow' }, active: { label: 'Activa', cls: 'badge-green' }, grace_period: { label: 'Gracia', cls: 'badge-orange' }, suspended: { label: 'Suspendida', cls: 'badge-red' }, pending_verification: { label: 'Pendiente', cls: 'badge-gray' } }
  const st = statusMap[license.status] || { label: license.status, cls: 'badge-gray' }
  const modules = [['Productos', license.mod_products], ['Proveedores', license.mod_suppliers], ['Recetas', license.mod_recipes], ['Cartas', license.mod_menus_carta], ['Eventos', license.mod_events], ['Operativas', license.mod_operations], ['Inventario', license.mod_inventory], ['Clientes', license.mod_clients], ['Presupuestos', license.mod_budgets], ['APPCC', license.mod_appcc_registros], ['Consultoría', license.mod_consultoria]]
  const iva = Number(contrato?.iva_porcentaje || 0)
  const monthlyVat = contrato?.precio_mensual == null ? null : Number(contrato.precio_mensual) * (1 + iva / 100)
  const annualVat = contrato?.precio_anual == null ? null : Number(contrato.precio_anual) * (1 + iva / 100)
  const openPdf = () => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/superadmin/contrato-pdf/${contrato.id}?token=${encodeURIComponent(token || '')}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-2xl font-bold text-symbio-black">Mi Licencia</h1>
      <div className="card">
        <div className="flex items-start justify-between flex-wrap gap-4"><div><div className="flex items-center gap-3 mb-2"><CreditCard size={24} className="text-symbio-red" /><h2 className="text-xl font-bold">{license.plan_name}</h2><span className={st.cls}>{st.label}</span></div>{daysLeft !== null && <p className="text-gray-500 text-sm">{daysLeft > 0 ? `${daysLeft} días restantes` : 'Expirada'}</p>}</div></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6"><div className="bg-symbio-beige rounded-xl p-4"><p className="text-xs text-gray-500 mb-1">Usuarios</p><p className="text-2xl font-bold">{license.current_users || 0}<span className="text-sm text-gray-400">/{license.max_users === -1 || license.max_users === null ? '∞' : license.max_users}</span></p></div><div className="bg-symbio-beige rounded-xl p-4"><p className="text-xs text-gray-500 mb-1">Restaurantes</p><p className="text-2xl font-bold">{license.current_restaurants || 0}<span className="text-sm text-gray-400">/{license.max_restaurants === -1 || license.max_restaurants === null ? '∞' : license.max_restaurants}</span></p></div><div className="bg-symbio-beige rounded-xl p-4"><p className="text-xs text-gray-500 mb-1">Dispositivos/usuario</p><p className="text-2xl font-bold">{license.max_devices === -1 || license.max_devices === null ? '∞' : license.max_devices}</p></div></div>
        <div className="mt-6"><p className="text-sm font-semibold text-gray-700 mb-3">Módulos incluidos</p><div className="flex flex-wrap gap-2">{modules.map(([name, active]) => <span key={name} className={active ? 'badge-green' : 'badge-gray'}>{name}</span>)}</div></div>
      </div>

      {contrato && (
        <div className="card border-t-4 border-symbio-red">
          <div className="flex items-start justify-between gap-4 flex-wrap mb-5"><div className="flex items-center gap-3"><FileSignature size={24} className="text-symbio-red" /><div><h2 className="text-xl font-bold">Mi Contrato</h2><p className="text-sm text-gray-500">{contrato.numero}</p></div></div><span className={contrato.firmado ? 'badge-green' : 'badge-yellow'}>{contrato.firmado ? <CheckCircle size={12} className="inline mr-1" /> : <Clock size={12} className="inline mr-1" />}{contrato.firmado ? 'Firmado' : 'Pendiente'}</span></div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Plan', contrato.plan_nombre || '—'], ['Establecimientos', contrato.max_restaurantes ?? 'Sin límite'], ['Total mensual con IVA', money(monthlyVat)], ['Total anual con IVA', money(annualVat)], ['Permanencia', `${contrato.permanencia_meses ?? 0} meses`], ['Fecha del contrato', dateEs(contrato.fecha_contrato)], ['APPCC', contrato.incluye_appcc ? 'Incluido' : 'No incluido'], ['Consultoría', contrato.incluye_consultoria ? 'Incluida' : 'No incluida']].map(([label, value]) => <div key={label} className="bg-symbio-beige rounded-xl p-3"><p className="text-xs text-gray-500 mb-1">{label}</p><p className="font-semibold text-sm">{value}</p></div>)}</div>
          {contrato.firmado && <div className="mt-5 border-t pt-4"><p className="text-sm font-semibold mb-3">Datos de firma</p><div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-sm"><div><p className="text-xs text-gray-500">Firmante</p><p>{contrato.firmado_por || '—'}</p></div><div><p className="text-xs text-gray-500">Cargo</p><p>{contrato.firmado_cargo || '—'}</p></div><div><p className="text-xs text-gray-500">DNI/NIF</p><p>{contrato.firmado_dni || '—'}</p></div><div><p className="text-xs text-gray-500">Lugar</p><p>{contrato.lugar_firma || '—'}</p></div><div><p className="text-xs text-gray-500">Fecha</p><p>{dateEs(contrato.fecha_firma)}</p></div></div></div>}
          <button onClick={openPdf} className="btn-primary mt-5 flex items-center gap-2"><Download size={16} />Descargar PDF</button>
        </div>
      )}

      <div className="card bg-symbio-beige border-0"><p className="text-sm text-gray-600">Para cambiar de plan o contratar contacta con <a href="mailto:admin@cookinup.es" className="text-symbio-red font-semibold">admin@cookinup.es</a></p></div>
    </div>
  )
}
