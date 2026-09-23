import { useState, useEffect } from 'react'
import { Plus, CheckCircle, XCircle, Clock, FileText, Edit2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, fmtDate, fmtMoney } from './useConsultoria'

const ESTADO_COLORS = {
  pendiente: 'badge-yellow',
  pagada: 'badge-green',
  vencida: 'badge-red',
  cancelada: 'badge-gray'
}

export default function FacturasTab() {
  const [facturas, setFacturas] = useState([])
  const [albaranesPendientes, setAlbaranesPendientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | id (editar estado)
  const [form, setForm] = useState({})
  const [selectedAlbaranes, setSelectedAlbaranes] = useState([])
  const [saving, setSaving] = useState(false)
  const [filterBc, setFilterBc] = useState('')
  const clients = useBusinessClients()

  const load = async () => {
    setLoading(true)
    try {
      const params = filterBc ? `?business_client_id=${filterBc}` : ''
      const [fr, ar] = await Promise.all([
        api.get(`/consultoria/facturas${params}`),
        api.get('/consultoria/albaranes?facturado=0')
      ])
      setFacturas(fr.data.facturas || [])
      setAlbaranesPendientes(ar.data.albaranes || [])
    } catch { toast.error('Error cargando facturas') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterBc])

  const openCreate = () => {
    setForm({ fecha: new Date().toISOString().split('T')[0], ivaPorcentaje: 21, estado: 'pendiente' })
    setSelectedAlbaranes([])
    setModal('create')
  }

  const openEditEstado = async (f) => {
    setForm({ estado: f.estado, fechaPago: f.fecha_pago || '', notas: f.notas || '' })
    setModal(`estado-${f.id}`)
  }

  const toggleAlbaran = (id) => setSelectedAlbaranes(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])

  const calcTotal = () => {
    const sub = albaranesPendientes
      .filter(a => selectedAlbaranes.includes(a.id))
      .reduce((s, a) => s + parseFloat(a.subtotal || 0), 0)
    const iva = sub * (parseFloat(form.ivaPorcentaje || 0) / 100)
    return { subtotal: sub, ivaImporte: iva, total: sub + iva }
  }

  const save = async () => {
    setSaving(true)
    try {
      const totales = calcTotal()
      await api.post('/consultoria/facturas', { ...form, ...totales, albaranes: selectedAlbaranes })
      toast.success('Factura creada')
      setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const saveEstado = async (id) => {
    setSaving(true)
    try {
      await api.put(`/consultoria/facturas/${id}`, {
        estado: form.estado,
        fechaPago: form.fechaPago || null,
        notas: form.notas
      })
      toast.success('Factura actualizada')
      setModal(null); load()
    } catch { toast.error('Error actualizando') }
    finally { setSaving(false) }
  }

  const printPdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/consultoria/facturas/${id}/pdf?token=${token}`, '_blank')
  }

  const totalesCreate = calcTotal()

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select value={filterBc} onChange={e => setFilterBc(e.target.value)} className="input-field text-sm w-48">
          <option value="">Todos los clientes</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nueva factura</button>
      </div>

      {facturas.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin facturas todavía</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead>
              <tr>
                <th>Nº</th>
                <th>Fecha</th>
                <th>Vencimiento</th>
                <th>Cliente</th>
                <th>Total</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {facturas.map(f => (
                <tr key={f.id}>
                  <td className="font-mono text-xs text-gray-500">{f.numero}</td>
                  <td className="text-xs">{fmtDate(f.fecha)}</td>
                  <td className="text-xs">{fmtDate(f.fecha_vencimiento)}</td>
                  <td className="text-xs text-gray-500">{f.business_client_name || '—'}</td>
                  <td className="font-semibold text-symbio-red">{fmtMoney(f.total)}</td>
                  <td><span className={`badge ${ESTADO_COLORS[f.estado]}`}>{f.estado}</span></td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => printPdf(f.id)} className="text-gray-400 hover:text-blue-500" title="Ver PDF">
                        <FileText size={13} />
                      </button>
                      <button onClick={() => openEditEstado(f)} className="text-gray-400 hover:text-symbio-red" title="Actualizar estado">
                        <Edit2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal crear factura */}
      {modal === 'create' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold text-lg">Nueva factura</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs">Fecha</label>
                  <input type="date" value={form.fecha || ''} onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="label text-xs">Fecha vencimiento</label>
                  <input type="date" value={form.fechaVencimiento || ''} onChange={e => setForm(p => ({ ...p, fechaVencimiento: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="label text-xs">IVA (%)</label>
                  <input type="number" step="1" value={form.ivaPorcentaje || 21} onChange={e => setForm(p => ({ ...p, ivaPorcentaje: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="label text-xs">Estado</label>
                  <select value={form.estado || 'pendiente'} onChange={e => setForm(p => ({ ...p, estado: e.target.value }))} className="input-field text-sm">
                    <option value="pendiente">Pendiente</option>
                    <option value="pagada">Pagada</option>
                    <option value="vencida">Vencida</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label text-xs">Descripción</label>
                  <textarea value={form.descripcion || ''} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} rows={2} className="input-field text-sm resize-none" placeholder="Concepto de la factura..." />
                </div>
              </div>

              {/* Albaranes pendientes */}
              {albaranesPendientes.length > 0 && (
                <div>
                  <p className="font-semibold text-sm mb-2">Albaranes pendientes de facturar</p>
                  <div className="space-y-1 max-h-48 overflow-y-auto border rounded-xl p-2">
                    {albaranesPendientes.map(a => (
                      <label key={a.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                        <input type="checkbox" checked={selectedAlbaranes.includes(a.id)} onChange={() => toggleAlbaran(a.id)} className="w-4 h-4 accent-symbio-red" />
                        <div className="flex-1 text-sm">
                          <span className="font-mono text-xs text-gray-400 mr-2">{a.numero}</span>
                          <span>{a.business_client_name || '—'}</span>
                          {a.descripcion && <span className="text-gray-400 text-xs ml-2">· {a.descripcion}</span>}
                        </div>
                        <span className="font-semibold text-symbio-red text-sm">{fmtMoney(a.subtotal)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Totales */}
              <div className="bg-symbio-beige rounded-xl p-3 grid grid-cols-3 gap-3 text-center text-sm">
                <div><p className="text-xs text-gray-500">Subtotal</p><p className="font-bold">{totalesCreate.subtotal.toFixed(2)} €</p></div>
                <div><p className="text-xs text-gray-500">IVA ({form.ivaPorcentaje || 21}%)</p><p className="font-bold">{totalesCreate.ivaImporte.toFixed(2)} €</p></div>
                <div><p className="text-xs text-gray-500">TOTAL</p><p className="font-bold text-symbio-red text-lg">{totalesCreate.total.toFixed(2)} €</p></div>
              </div>

              <div>
                <label className="label text-xs">Notas</label>
                <textarea value={form.notas || ''} onChange={e => setForm(p => ({ ...p, notas: e.target.value }))} rows={2} className="input-field text-sm resize-none" />
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">
                {saving ? <div className="spinner w-5 h-5" /> : 'Crear factura'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal editar estado */}
      {modal && modal.startsWith('estado-') && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">Actualizar factura</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="label text-xs">Estado</label>
                <select value={form.estado || 'pendiente'} onChange={e => setForm(p => ({ ...p, estado: e.target.value }))} className="input-field text-sm">
                  <option value="pendiente">Pendiente</option>
                  <option value="pagada">Pagada</option>
                  <option value="vencida">Vencida</option>
                  <option value="cancelada">Cancelada</option>
                </select>
              </div>
              {form.estado === 'pagada' && (
                <div>
                  <label className="label text-xs">Fecha de pago</label>
                  <input type="date" value={form.fechaPago || ''} onChange={e => setForm(p => ({ ...p, fechaPago: e.target.value }))} className="input-field text-sm" />
                </div>
              )}
              <div>
                <label className="label text-xs">Notas</label>
                <textarea value={form.notas || ''} onChange={e => setForm(p => ({ ...p, notas: e.target.value }))} rows={2} className="input-field text-sm resize-none" />
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={() => saveEstado(modal.replace('estado-', ''))} disabled={saving} className="btn-primary flex-1">
                {saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}