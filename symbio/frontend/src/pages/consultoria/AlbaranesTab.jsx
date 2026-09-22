import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, FileText, CheckCircle, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, useRestaurants, useServicios, fmtDate, fmtMoney } from './useConsultoria'

export default function AlbaranesTab() {
  const [albaranes, setAlbaranes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | id
  const [form, setForm] = useState({})
  const [lineas, setLineas] = useState([])
  const [saving, setSaving] = useState(false)
  const [filterBc, setFilterBc] = useState('')
  const clients = useBusinessClients()
  const restaurants = useRestaurants()
  const servicios = useServicios()

  const load = async () => {
    setLoading(true)
    try {
      const params = filterBc ? `?business_client_id=${filterBc}` : ''
      const r = await api.get(`/consultoria/albaranes${params}`)
      setAlbaranes(r.data.albaranes || [])
    } catch { toast.error('Error cargando albaranes') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterBc])

  const openCreate = () => {
    setForm({ fecha: new Date().toISOString().split('T')[0], ivaPorcentaje: 0 })
    setLineas([])
    setModal('create')
  }

  const openEdit = async (id) => {
    try {
      const r = await api.get(`/consultoria/albaranes/${id}`)
      const a = r.data.albaran
      setForm({
        ...a,
        businessClientId: a.business_client_id,
        restaurantId: a.restaurant_id,
        ivaPorcentaje: a.iva_porcentaje,
      })
      setLineas((r.data.lineas || []).map(l => ({
        ...l,
        servicioId: l.servicio_id || '',
        trabajoId: l.trabajo_id,
        precioUnitario: l.precio_unitario,
      })))
      setModal(id)
    } catch { toast.error('Error cargando albarán') }
  }

  const addLinea = () => setLineas(p => [...p, { servicioId: '', descripcion: '', cantidad: 0, precioUnitario: 0 }])

  const updateLinea = (i, f, v) => setLineas(p => {
    const n = [...p]
    n[i] = { ...n[i], [f]: v }
    // Si selecciona servicio, autocompleta descripción y precio
    if (f === 'servicioId' && v) {
      const s = servicios.find(x => x.id == v)
      if (s) {
        n[i].descripcion = s.nombre
        n[i].precioUnitario = s.precio_defecto
      }
    }
    return n
  })

  const removeLinea = (i) => setLineas(p => p.filter((_, idx) => idx !== i))

  const calcTotales = () => {
    const sub = lineas.reduce((s, l) => s + (parseFloat(l.cantidad || 0) * parseFloat(l.precioUnitario || 0)), 0)
    const iva = sub * (parseFloat(form.ivaPorcentaje || 0) / 100)
    return { subtotal: sub, ivaImporte: iva, total: sub + iva }
  }

  const save = async () => {
    setSaving(true)
    try {
      const totales = calcTotales()
      const payload = { ...form, ...totales, lineas }
      if (modal === 'create') {
        await api.post('/consultoria/albaranes', payload)
        toast.success('Albarán creado')
      } else {
        await api.put(`/consultoria/albaranes/${modal}`, payload)
        toast.success('Albarán actualizado')
      }
      setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este albarán? Solo se pueden eliminar albaranes no facturados.')) return
    try { await api.delete(`/consultoria/albaranes/${id}`); toast.success('Eliminado'); load() }
    catch { toast.error('Error eliminando (puede estar ya facturado)') }
  }

  const printPdf = (id) => {
    // PDF de albarán — pendiente de implementar
    toast('PDF de albarán próximamente', { icon: '🔜' })
  }

  const totales = calcTotales()

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select value={filterBc} onChange={e => setFilterBc(e.target.value)} className="input-field text-sm w-48">
          <option value="">Todos los clientes</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo albarán</button>
      </div>

      {albaranes.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin albaranes todavía</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead>
              <tr>
                <th>Nº</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Descripción</th>
                <th>Total</th>
                <th className="text-center">Facturado</th>
                <th className="text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {albaranes.map(a => (
                <tr key={a.id}>
                  <td className="font-mono text-xs text-gray-500">{a.numero}</td>
                  <td className="text-xs">{fmtDate(a.fecha)}</td>
                  <td className="text-xs text-gray-500">{a.business_client_name || '—'}</td>
                  <td className="text-xs text-gray-600 max-w-xs truncate">{a.descripcion || '—'}</td>
                  <td className="font-semibold text-symbio-red">{fmtMoney(a.total)}</td>
                  <td className="text-center">
                    {a.facturado
                      ? <CheckCircle size={14} className="text-green-600 mx-auto" />
                      : <XCircle size={14} className="text-gray-300 mx-auto" />}
                  </td>
                  <td>
                    <div className="flex gap-1 justify-center items-center">
                      <button onClick={() => printPdf(a.id)} className="text-gray-400 hover:text-blue-500" title="Imprimir PDF">
                        <FileText size={13} />
                      </button>
                      {!a.facturado ? (
                        <>
                          <button onClick={() => openEdit(a.id)} className="text-gray-400 hover:text-symbio-red" title="Editar">
                            <Edit2 size={13} />
                          </button>
                          <button onClick={() => del(a.id)} className="text-gray-400 hover:text-red-500" title="Eliminar">
                            <Trash2 size={13} />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-gray-300 italic ml-1">Facturado</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal crear / editar */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-3xl my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-lg font-bold">
                {modal === 'create' ? 'Nuevo albarán' : `Editar albarán ${form.numero}`}
              </h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>

            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Datos básicos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Cliente</label>
                  <select value={form.businessClientId || ''} onChange={e => setForm(p => ({ ...p, businessClientId: e.target.value }))} className="input-field">
                    <option value="">— Sin cliente —</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Restaurante</label>
                  <select value={form.restaurantId || ''} onChange={e => setForm(p => ({ ...p, restaurantId: e.target.value }))} className="input-field">
                    <option value="">— Sin restaurante —</option>
                    {restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Fecha</label>
                  <input type="date" value={form.fecha || ''} onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} className="input-field" />
                </div>
                <div>
                  <label className="label">IVA (%)</label>
                  <input type="number" step="1" min="0" value={form.ivaPorcentaje ?? 0} onChange={e => setForm(p => ({ ...p, ivaPorcentaje: e.target.value }))} className="input-field" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Descripción general</label>
                  <textarea value={form.descripcion || ''} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} rows={2} className="input-field resize-none" placeholder="Descripción del albarán..." />
                </div>
              </div>

              {/* Líneas */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-sm">Líneas</p>
                  <button onClick={addLinea} className="btn-outline btn-sm text-xs"><Plus size={12} />Añadir línea</button>
                </div>

                {lineas.length === 0 && (
                  <div className="text-center py-6 text-gray-400 border-2 border-dashed rounded-xl text-sm">
                    Sin líneas — pulsa "+ Añadir línea"
                  </div>
                )}

                {lineas.length > 0 && (
                  <div className="space-y-2">
                    {lineas.map((l, i) => {
                      const sub = parseFloat(l.cantidad || 0) * parseFloat(l.precioUnitario || 0)
                      return (
                        <div key={i} className="bg-gray-50 rounded-xl p-3 space-y-2">
                          {/* Selector de servicio */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="label text-xs">Servicio</label>
                              <select
                                value={l.servicioId || ''}
                                onChange={e => updateLinea(i, 'servicioId', e.target.value)}
                                className="input-field text-xs py-1"
                              >
                                <option value="">— Seleccionar servicio —</option>
                                {servicios.map(s => <option key={s.id} value={s.id}>{s.nombre} ({s.precio_defecto} €/{s.unidad})</option>)}
                              </select>
                            </div>
                            <div>
                              <label className="label text-xs">Descripción</label>
                              <input
                                value={l.descripcion || ''}
                                onChange={e => updateLinea(i, 'descripcion', e.target.value)}
                                className="input-field text-xs py-1"
                                placeholder="Descripción de la línea..."
                              />
                            </div>
                          </div>
                          {/* Cantidades */}
                          <div className="grid grid-cols-3 gap-2 items-end">
                            <div>
                              <label className="label text-xs">Cantidad</label>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={l.cantidad ?? 0}
                                onChange={e => updateLinea(i, 'cantidad', e.target.value)}
                                className="input-field text-xs py-1"
                              />
                            </div>
                            <div>
                              <label className="label text-xs">Precio/ud (€)</label>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={l.precioUnitario ?? 0}
                                onChange={e => updateLinea(i, 'precioUnitario', e.target.value)}
                                className="input-field text-xs py-1"
                              />
                            </div>
                            <div className="flex items-center justify-between">
                              <div className="bg-white rounded-lg px-3 py-1 text-center border border-gray-200">
                                <p className="text-xs text-gray-400">Subtotal</p>
                                <p className="font-semibold text-sm text-symbio-red">{sub.toFixed(2)} €</p>
                              </div>
                              <button onClick={() => removeLinea(i)} className="text-red-400 hover:text-red-600 ml-2">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Totales */}
                <div className="mt-3 bg-symbio-beige rounded-xl p-3 grid grid-cols-3 gap-3 text-center text-sm">
                  <div><p className="text-xs text-gray-500">Subtotal</p><p className="font-bold">{totales.subtotal.toFixed(2)} €</p></div>
                  <div>
                    <p className="text-xs text-gray-500">IVA ({form.ivaPorcentaje || 0}%)</p>
                    <p className="font-bold">{totales.ivaImporte.toFixed(2)} €</p>
                  </div>
                  <div><p className="text-xs text-gray-500">TOTAL</p><p className="font-bold text-symbio-red text-lg">{totales.total.toFixed(2)} €</p></div>
                </div>
              </div>

              <div>
                <label className="label">Notas internas</label>
                <textarea value={form.notas || ''} onChange={e => setForm(p => ({ ...p, notas: e.target.value }))} rows={2} className="input-field resize-none" />
              </div>
            </div>

            <div className="flex gap-3 p-6 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">
                {saving ? <div className="spinner w-5 h-5" /> : modal === 'create' ? 'Crear albarán' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}