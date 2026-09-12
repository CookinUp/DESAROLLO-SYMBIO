import { useState } from 'react'
import { Search, TrendingUp, TrendingDown, FileText, Receipt, CreditCard, Eye, ClipboardList } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, fmtDate, fmtMoney } from './useConsultoria'

export default function HistorialTab() {
  const [selectedBc, setSelectedBc] = useState('')
  const [historial, setHistorial] = useState(null)
  const [loading, setLoading] = useState(false)
  const clients = useBusinessClients()

  const load = async () => {
    if (!selectedBc) { toast.error('Selecciona un cliente'); return }
    setLoading(true)
    try {
      const r = await api.get(`/consultoria/historial?business_client_id=${selectedBc}`)
      setHistorial(r.data)
    } catch { toast.error('Error cargando historial') }
    finally { setLoading(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select value={selectedBc} onChange={e=>setSelectedBc(e.target.value)} className="input-field text-sm flex-1 max-w-xs">
          <option value="">— Seleccionar cliente —</option>
          {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={load} disabled={loading} className="btn-primary btn-sm"><Search size={14} />{loading ? 'Cargando...' : 'Ver historial'}</button>
        {selectedBc && <button onClick={() => window.open(`/api/consultoria/informe-cliente-pdf?business_client_id=${selectedBc}&token=${localStorage.getItem('accessToken')}`, '_blank')} className="btn-secondary btn-sm"><FileText size={14} />Informe PDF</button>}
      </div>

      {historial && (
        <div className="space-y-4">
          {/* Cliente info */}
          <div className="card bg-symbio-black text-white">
            <h3 className="text-lg font-bold">{historial.cliente?.name}</h3>
            {historial.cliente?.email && <p className="text-white/60 text-sm">{historial.cliente.email}</p>}
          </div>

          {/* KPIs resumen */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-blue-50 rounded-xl p-3 text-center"><p className="text-xs text-blue-600">Presupuestado</p><p className="font-bold text-blue-800">{fmtMoney(historial.resumen?.total_presupuestado)}</p></div>
            <div className="bg-green-50 rounded-xl p-3 text-center"><p className="text-xs text-green-600">Cobrado</p><p className="font-bold text-green-800">{fmtMoney(historial.resumen?.total_cobrado)}</p></div>
            <div className="bg-red-50 rounded-xl p-3 text-center"><p className="text-xs text-red-600">Pendiente</p><p className="font-bold text-red-800">{fmtMoney(historial.resumen?.total_pendiente)}</p></div>
            <div className="bg-orange-50 rounded-xl p-3 text-center"><p className="text-xs text-orange-600">Gastos</p><p className="font-bold text-orange-800">{fmtMoney(historial.resumen?.total_gastos)}</p></div>
          </div>

          {/* Presupuestos */}
          {historial.presupuestos?.length > 0 && (
            <div className="card">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><FileText size={14} className="text-symbio-red" />Presupuestos ({historial.presupuestos.length})</h4>
              <div className="space-y-1">
                {historial.presupuestos.map(p => (
                  <div key={p.id} className="flex items-center justify-between text-sm py-1 border-b border-gray-50">
                    <div><span className="font-mono text-xs text-gray-400 mr-2">{p.numero}</span><span>{p.titulo}</span></div>
                    <div className="flex items-center gap-2"><span className="text-xs text-gray-400">{fmtDate(p.fecha)}</span><span className="font-semibold text-symbio-red">{fmtMoney(p.total)}</span><span className={`badge badge-${p.estado==='aceptado'?'green':p.estado==='rechazado'?'red':'gray'}`}>{p.estado}</span></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Trabajos */}
          {historial.trabajos?.length > 0 && (
            <div className="card">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><ClipboardList size={14} className="text-symbio-red" />Trabajos realizados ({historial.trabajos.length})</h4>
              <div className="space-y-1">
                {historial.trabajos.map(t => (
                  <div key={t.id} className="flex items-center justify-between text-sm py-1 border-b border-gray-50">
                    <span>{t.descripcion}</span>
                    <div className="flex items-center gap-2"><span className="text-xs text-gray-400">{fmtDate(t.fecha)}</span><span className="font-semibold">{fmtMoney(t.total)}</span>{t.cobrado && <span className="badge badge-green text-xs">Cobrado</span>}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Visitas */}
          {historial.visitas?.length > 0 && (
            <div className="card">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><Eye size={14} className="text-symbio-red" />Visitas de seguimiento ({historial.visitas.length})</h4>
              <div className="space-y-1">
                {historial.visitas.map(v => (
                  <div key={v.id} className="flex items-center justify-between text-sm py-1 border-b border-gray-50">
                    <div><span className="font-mono text-xs text-gray-400 mr-2">{v.numero}</span><span>{fmtDate(v.fecha_visita)}</span></div>
                    <div className="flex items-center gap-2"><span className="badge badge-blue text-xs">{v.tipo_visita}</span>{v.valoracion && <span className="text-yellow-500 text-xs">{'★'.repeat(v.valoracion)}</span>}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Facturas */}
          {historial.facturas?.length > 0 && (
            <div className="card">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><CreditCard size={14} className="text-symbio-red" />Facturas ({historial.facturas.length})</h4>
              <div className="space-y-1">
                {historial.facturas.map(f => (
                  <div key={f.id} className="flex items-center justify-between text-sm py-1 border-b border-gray-50">
                    <span className="font-mono text-xs text-gray-400">{f.numero}</span>
                    <div className="flex items-center gap-2"><span className="text-xs text-gray-400">{fmtDate(f.fecha)}</span><span className="font-semibold text-symbio-red">{fmtMoney(f.total)}</span><span className={`badge badge-${f.estado==='pagada'?'green':f.estado==='vencida'?'red':'yellow'}`}>{f.estado}</span></div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
