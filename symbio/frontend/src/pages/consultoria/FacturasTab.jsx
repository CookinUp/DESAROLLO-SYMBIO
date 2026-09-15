import { useState, useEffect } from 'react'
import { Plus, CheckCircle, XCircle, Clock } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, fmtDate, fmtMoney } from './useConsultoria'

const ESTADO_COLORS = { pendiente: 'badge-yellow', pagada: 'badge-green', vencida: 'badge-red', cancelada: 'badge-gray' }

export default function FacturasTab() {
  const [facturas, setFacturas] = useState([])
  const [albaranesPendientes, setAlbaranesPendientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [selectedAlbaranes, setSelectedAlbaranes] = useState([])
  const [saving, setSaving] = useState(false)
  const clients = useBusinessClients()

  const load = async () => {
    setLoading(true)
    try {
      const [fr, ar] = await Promise.all([
        api.get('/consultoria/facturas'),
        api.get('/consultoria/albaranes?facturado=0')
      ])
      setFacturas(fr.data.facturas || [])
      setAlbaranesPendientes(ar.data.albaranes || [])
    } catch { toast.error('Error cargando facturas') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setForm({ fecha: new Date().toISOString().split('T')[0], ivaPorcentaje: 21, estado: 'pendiente' })
    setSelectedAlbaranes([])
    setModal('create')
  }

  const toggleAlbaran = (id) => setSelectedAlbaranes(p => p.includes(id) ? p.filter(x=>x!==id) : [...p,id])

  const calcTotal = () => {
    const sub = albaranesPendientes.filter(a=>selectedAlbaranes.includes(a.id)).reduce((s,a)=>s+parseFloat(a.subtotal||0),0)
    const iva = sub*(parseFloat(form.ivaPorcentaje||0)/100)
    return { subtotal: sub, ivaImporte: iva, total: sub+iva }
  }

  const save = async () => {
    setSaving(true)
    try {
      const totales = calcTotal()
      await api.post('/consultoria/facturas', { ...form, ...totales, albaranes: selectedAlbaranes })
      toast.success('Factura creada'); setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const updateEstado = async (id, estado, fechaPago) => {
    try { await api.put(`/consultoria/facturas/${id}`, { estado, fechaPago }); toast.success('Factura actualizada'); load() }
    catch { toast.error('Error actualizando') }
  }

  const totales = calcTotal()

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nueva factura</button>
      </div>

      {facturas.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin facturas</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead><tr><th>Nº</th><th>Fecha</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {facturas.map(f => (
                <tr key={f.id}>
                  <td className="font-mono text-xs text-gray-500">{f.numero}</td>
                  <td className="text-xs">{fmtDate(f.fecha)}</td>
                  <td className="text-xs text-gray-500">{f.business_client_name||'—'}</td>
                  <td className="font-semibold text-symbio-red">{fmtMoney(f.total)}</td>
                  <td><span className={`badge ${ESTADO_COLORS[f.estado]}`}>{f.estado}</span></td>
                  <td>
                    {f.estado === 'pendiente' && (
                      <button onClick={() => updateEstado(f.id, 'pagada', new Date().toISOString().split('T')[0])} className="btn-outline btn-sm text-xs flex items-center gap-1">
                        <CheckCircle size={11} />Marcar pagada
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">Nueva factura</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Cliente</label>
                  <select value={form.businessClientId||''} onChange={e=>setForm(p=>({...p,businessClientId:e.target.value}))} className="input-field text-sm">
                    <option value="">— Sin cliente —</option>
                    {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label className="label text-xs">Fecha</label><input type="date" value={form.fecha||''} onChange={e=>setForm(p=>({...p,fecha:e.target.value}))} className="input-field text-sm" /></div>
                <div><label className="label text-xs">Vencimiento</label><input type="date" value={form.fechaVencimiento||''} onChange={e=>setForm(p=>({...p,fechaVencimiento:e.target.value}))} className="input-field text-sm" /></div>
                <div><label className="label text-xs">IVA (%)</label><input type="number" step="1" value={form.ivaPorcentaje||21} onChange={e=>setForm(p=>({...p,ivaPorcentaje:e.target.value}))} className="input-field text-sm" /></div>
              </div>

              {albaranesPendientes.length > 0 && (
                <div>
                  <p className="font-semibold text-sm mb-2">Albaranes pendientes de facturar</p>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {albaranesPendientes.map(a => (
                      <label key={a.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-symbio-beige cursor-pointer">
                        <input type="checkbox" checked={selectedAlbaranes.includes(a.id)} onChange={()=>toggleAlbaran(a.id)} className="w-4 h-4 accent-symbio-red" />
                        <span className="text-xs font-mono text-gray-500">{a.numero}</span>
                        <span className="text-xs flex-1">{a.business_client_name||'—'} · {fmtDate(a.fecha)}</span>
                        <span className="text-xs font-semibold text-symbio-red">{fmtMoney(a.subtotal)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 bg-symbio-beige rounded-xl p-3 text-center text-sm">
                <div><p className="text-xs text-gray-500">Subtotal</p><p className="font-bold">{totales.subtotal.toFixed(2)} €</p></div>
                <div><p className="text-xs text-gray-500">IVA</p><p className="font-bold">{totales.ivaImporte.toFixed(2)} €</p></div>
                <div><p className="text-xs text-gray-500">TOTAL</p><p className="font-bold text-symbio-red">{totales.total.toFixed(2)} €</p></div>
              </div>
              <div><label className="label text-xs">Descripción</label><textarea value={form.descripcion||''} onChange={e=>setForm(p=>({...p,descripcion:e.target.value}))} rows={2} className="input-field text-sm resize-none" /></div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Crear factura'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
