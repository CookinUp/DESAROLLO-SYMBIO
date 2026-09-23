import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, FileText, CheckCircle, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, useRestaurants, useServicios, fmtDate, fmtMoney } from './useConsultoria'

const ESTADO_COLORS = {
  borrador: 'badge-gray', enviado: 'badge-blue', aceptado: 'badge-green',
  rechazado: 'badge-red', cancelado: 'badge-red', facturado: 'badge-gray'
}

export default function PresupuestosTab() {
  const [presupuestos, setPresupuestos] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [detalle, setDetalle] = useState([])
  const [saving, setSaving] = useState(false)
  const [filterBc, setFilterBc] = useState('')
  const [filterEstado, setFilterEstado] = useState('')
  const [activeSection, setActiveSection] = useState('basico')
  const clients = useBusinessClients()
  const restaurants = useRestaurants()
  const servicios = useServicios()

  const load = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterBc) params.append('business_client_id', filterBc)
      if (filterEstado) params.append('estado', filterEstado)
      const r = await api.get(`/consultoria/presupuestos${params.toString() ? '?' + params : ''}`)
      setPresupuestos(r.data.presupuestos || [])
    } catch { toast.error('Error cargando presupuestos') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterBc, filterEstado])

  const openCreate = () => {
    setForm({ fecha: new Date().toISOString().split('T')[0], estado: 'borrador', ivaPorcentaje: 21, entregado: false, aceptado: false })
    setDetalle([])
    setActiveSection('basico')
    setModal('create')
  }

  const openEdit = async (id) => {
    try {
      const r = await api.get(`/consultoria/presupuestos/${id}`)
      const p = r.data.presupuesto
      setForm({
        ...p,
        businessClientId: p.business_client_id,
        restaurantId: p.restaurant_id,
        diasTrabajo: p.dias_trabajo,
        validezHasta: p.validez_hasta,
        descripcionBreve: p.descripcion_breve,
        memoriaOperaciones: p.memoria_operaciones,
        resumenEjecutivo: p.resumen_ejecutivo,
        alcanceServicio: p.alcance_servicio,
        contenidoPropuesta: p.contenido_propuesta,
        condicionesPago: p.condiciones_pago,
        condicionesCalendario: p.condiciones_calendario,
        condicionesModificaciones: p.condiciones_modificaciones,
        condicionesValidez: p.condiciones_validez,
        condicionesGarantia: p.condiciones_garantia,
        ivaPorcentaje: p.iva_porcentaje,
      })
      setDetalle((r.data.detalle || []).map(d => ({
        ...d,
        servicioId: d.servicio_id || '',
        precioUnitario: d.precio_unitario,
        ivaPorcentaje: d.iva_porcentaje,
        categoria: d.categoria || '',
      })))
      setActiveSection('basico')
      setModal(id)
    } catch { toast.error('Error cargando presupuesto') }
  }

  const calcTotales = () => {
    const sub = detalle.reduce((s, d) => s + (parseFloat(d.cantidad || 1) * parseFloat(d.precioUnitario || 0)), 0)
    const ivaPct = parseFloat(form.ivaPorcentaje || 21)
    const iva = sub * ivaPct / 100
    return { subtotal: sub, ivaImporte: iva, total: sub + iva }
  }

  const save = async () => {
    if (!form.titulo) { toast.error('El título es requerido'); return }
    setSaving(true)
    try {
      const totales = calcTotales()
      const payload = { ...form, ...totales, detalle }
      if (modal === 'create') await api.post('/consultoria/presupuestos', payload)
      else await api.put(`/consultoria/presupuestos/${modal}`, payload)
      toast.success(modal === 'create' ? 'Presupuesto creado' : 'Presupuesto actualizado')
      setModal(null); load()
    } catch { toast.error('Error guardando presupuesto') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este presupuesto?')) return
    try { await api.delete(`/consultoria/presupuestos/${id}`); toast.success('Eliminado'); load() }
    catch { toast.error('Error eliminando') }
  }

  const printPdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/consultoria/presupuesto-pdf/${id}?token=${token}`, '_blank')
  }

  const addLinea = () => setDetalle(p => [...p, { servicioId: '', descripcion: '', categoria: '', cantidad: 1, precioUnitario: 0, ivaPorcentaje: 21 }])
  const updateLinea = (i, f, v) => setDetalle(p => {
    const n = [...p]; n[i] = { ...n[i], [f]: v }
    if (f === 'servicioId' && v) {
      const s = servicios.find(x => x.id == v)
      if (s) { n[i].descripcion = s.nombre; n[i].precioUnitario = s.precio_defecto }
    }
    return n
  })
  const removeLinea = (i) => setDetalle(p => p.filter((_, idx) => idx !== i))

  const totales = calcTotales()

  const SECTIONS = [
    { id: 'basico', label: 'Datos básicos' },
    { id: 'contenido', label: 'Contenido' },
    { id: 'economico', label: 'Económico' },
    { id: 'condiciones', label: 'Condiciones' },
  ]

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      {/* Filtros + botón */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          <select value={filterBc} onChange={e => setFilterBc(e.target.value)} className="input-field text-sm w-48">
            <option value="">Todos los clientes</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={filterEstado} onChange={e => setFilterEstado(e.target.value)} className="input-field text-sm w-36">
            <option value="">Todos los estados</option>
            {['borrador', 'enviado', 'aceptado', 'rechazado', 'cancelado'].map(s => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo presupuesto</button>
      </div>

      {/* Tabla */}
      {presupuestos.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin presupuestos todavía</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead>
              <tr>
                <th>Nº</th>
                <th>Título</th>
                <th>Cliente</th>
                <th>Fecha</th>
                <th>Total</th>
                <th>Estado</th>
                <th className="text-center">Entregado</th>
                <th className="text-center">Aceptado</th>
                <th className="text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {presupuestos.map(p => (
                <tr key={p.id}>
                  <td className="font-mono text-xs text-gray-500">{p.numero}</td>
                  <td className="font-medium max-w-xs truncate">{p.titulo}</td>
                  <td className="text-xs text-gray-500">{p.client_name || '—'}</td>
                  <td className="text-xs">{fmtDate(p.fecha)}</td>
                  <td className="font-semibold text-symbio-red">{fmtMoney(p.total)}</td>
                  <td><span className={`badge ${ESTADO_COLORS[p.estado]}`}>{p.estado}</span></td>
                  <td className="text-center">{p.entregado ? <CheckCircle size={14} className="text-green-600 mx-auto" /> : <XCircle size={14} className="text-gray-300 mx-auto" />}</td>
                  <td className="text-center">{p.aceptado ? <CheckCircle size={14} className="text-green-600 mx-auto" /> : <XCircle size={14} className="text-gray-300 mx-auto" />}</td>
                  <td>
                    <div className="flex gap-1 justify-center">
                      <button onClick={() => printPdf(p.id)} className="text-gray-400 hover:text-blue-500" title="PDF"><FileText size={13} /></button>
                      <button onClick={() => openEdit(p.id)} className="text-gray-400 hover:text-symbio-red" title="Editar"><Edit2 size={13} /></button>
                      <button onClick={() => del(p.id)} className="text-gray-400 hover:text-red-500" title="Eliminar"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-6xl my-2 sm:my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="text-lg font-bold">{modal === 'create' ? 'Nuevo presupuesto' : `Editar: ${form.numero}`}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>

            {/* Navegación por secciones */}
            <div className="flex border-b overflow-x-auto">
              {SECTIONS.map(s => (
                <button key={s.id} onClick={() => setActiveSection(s.id)}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${activeSection === s.id ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                  {s.label}
                </button>
              ))}
            </div>

            <div className="p-3 sm:p-5 space-y-3 sm:space-y-4 max-h-[75vh] overflow-y-auto">

              {/* SECCIÓN: Datos básicos */}
              {activeSection === 'basico' && (
                <div className="space-y-3">
                  <div><label className="label">Título *</label>
                    <input value={form.titulo || ''} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} className="input-field" placeholder="Presupuesto asesoría..." />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className="label">Cliente</label>
                      <select value={form.businessClientId || ''} onChange={e => setForm(p => ({ ...p, businessClientId: e.target.value }))} className="input-field">
                        <option value="">— Sin cliente —</option>
                        {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div><label className="label">Restaurante</label>
                      <select value={form.restaurantId || ''} onChange={e => setForm(p => ({ ...p, restaurantId: e.target.value }))} className="input-field">
                        <option value="">— Sin restaurante —</option>
                        {restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </div>
                    <div><label className="label">Fecha</label>
                      <input type="date" value={form.fecha || ''} onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} className="input-field" />
                    </div>
                    <div><label className="label">Válido hasta</label>
                      <input type="date" value={form.validezHasta || ''} onChange={e => setForm(p => ({ ...p, validezHasta: e.target.value }))} className="input-field" />
                    </div>
                    <div><label className="label">Días de trabajo</label>
                      <input type="number" value={form.diasTrabajo || ''} onChange={e => setForm(p => ({ ...p, diasTrabajo: e.target.value }))} className="input-field" />
                    </div>
                    <div><label className="label">Estado</label>
                      <select value={form.estado || 'borrador'} onChange={e => setForm(p => ({ ...p, estado: e.target.value }))} className="input-field">
                        {['borrador', 'enviado', 'aceptado', 'rechazado', 'cancelado'].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!form.entregado} onChange={e => setForm(p => ({ ...p, entregado: e.target.checked }))} className="w-4 h-4 accent-symbio-red" /><span className="text-sm">Entregado</span></label>
                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!form.aceptado} onChange={e => setForm(p => ({ ...p, aceptado: e.target.checked }))} className="w-4 h-4 accent-symbio-red" /><span className="text-sm">Aceptado</span></label>
                  </div>
                  <div><label className="label">Descripción breve</label>
                    <textarea value={form.descripcionBreve || ''} onChange={e => setForm(p => ({ ...p, descripcionBreve: e.target.value }))} rows={2} className="input-field resize-y" />
                  </div>
                </div>
              )}

              {/* SECCIÓN: Contenido */}
              {activeSection === 'contenido' && (
                <div className="space-y-3">
                  <div><label className="label">Resumen ejecutivo</label>
                    <textarea value={form.resumenEjecutivo || ''} onChange={e => setForm(p => ({ ...p, resumenEjecutivo: e.target.value }))} rows={4} className="input-field resize-y" placeholder="Resumen de la propuesta..." />
                  </div>
                  <div><label className="label">Alcance del servicio</label>
                    <textarea value={form.alcanceServicio || ''} onChange={e => setForm(p => ({ ...p, alcanceServicio: e.target.value }))} rows={4} className="input-field resize-y" placeholder="• Punto 1&#10;• Punto 2&#10;• Punto 3" />
                    <p className="text-xs text-gray-400 mt-1">Usa • o - al inicio de cada línea para crear una lista en el PDF</p>
                  </div>
                  <div><label className="label">Propuesta detallada / Memoria de operaciones</label>
                    <textarea value={form.contenidoPropuesta || form.memoriaOperaciones || ''} onChange={e => setForm(p => ({ ...p, contenidoPropuesta: e.target.value, memoriaOperaciones: e.target.value }))} rows={8} className="input-field resize-y" placeholder="Descripción detallada de la propuesta..." />
                  </div>
                </div>
              )}

              {/* SECCIÓN: Económico */}
              {activeSection === 'economico' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-semibold text-sm">Líneas de servicios</p>
                    <button onClick={addLinea} className="btn-outline btn-sm text-xs"><Plus size={12} />Añadir línea</button>
                  </div>
                  {detalle.length === 0 && (
                    <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin líneas — pulsa "+ Añadir línea"</div>
                  )}
                  {detalle.length > 0 && (
                    <div className="space-y-2">
                      {detalle.map((d, i) => {
                        const sub = parseFloat(d.cantidad || 1) * parseFloat(d.precioUnitario || 0)
                        return (
                          <div key={i} className="bg-gray-50 rounded-xl p-3 space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div><label className="label text-xs">Servicio</label>
                                <select value={d.servicioId || ''} onChange={e => updateLinea(i, 'servicioId', e.target.value)} className="input-field text-xs py-1">
                                  <option value="">— Seleccionar —</option>
                                  {servicios.map(s => <option key={s.id} value={s.id}>{s.nombre} ({s.precio_defecto} €/{s.unidad})</option>)}
                                </select>
                              </div>
                              <div><label className="label text-xs">Descripción</label>
                                <input value={d.descripcion || ''} onChange={e => updateLinea(i, 'descripcion', e.target.value)} className="input-field text-xs py-1" placeholder="Descripción..." />
                              </div>
                              <div><label className="label text-xs">Categoría (agrupa en PDF)</label>
                                <input value={d.categoria || ''} onChange={e => updateLinea(i, 'categoria', e.target.value)} className="input-field text-xs py-1" placeholder="Ej: Formación, APPCC..." />
                              </div>
                            </div>
                            <div className="grid grid-cols-4 gap-2 items-end">
                              <div><label className="label text-xs">Cantidad</label>
                                <input type="number" step="0.5" min="0" value={d.cantidad ?? 1} onChange={e => updateLinea(i, 'cantidad', e.target.value)} className="input-field text-xs py-1" />
                              </div>
                              <div><label className="label text-xs">Precio/ud (€)</label>
                                <input type="number" step="0.01" min="0" value={d.precioUnitario ?? 0} onChange={e => updateLinea(i, 'precioUnitario', e.target.value)} className="input-field text-xs py-1" />
                              </div>
                              <div><label className="label text-xs">IVA (%)</label>
                                <input type="number" step="1" min="0" value={d.ivaPorcentaje ?? 21} onChange={e => updateLinea(i, 'ivaPorcentaje', e.target.value)} className="input-field text-xs py-1" />
                              </div>
                              <div className="flex items-center justify-between">
                                <div className="bg-white rounded-lg px-3 py-1 text-center border border-gray-200">
                                  <p className="text-xs text-gray-400">Subtotal</p>
                                  <p className="font-semibold text-sm text-symbio-red">{sub.toFixed(2)} €</p>
                                </div>
                                <button onClick={() => removeLinea(i)} className="text-red-400 hover:text-red-600 ml-2"><Trash2 size={14} /></button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <div className="mt-3 bg-symbio-beige rounded-xl p-3 grid grid-cols-3 gap-3 text-center text-sm">
                    <div><p className="text-xs text-gray-500">Subtotal</p><p className="font-bold">{totales.subtotal.toFixed(2)} €</p></div>
                    <div>
                      <p className="text-xs text-gray-500">IVA (%)</p>
                      <input type="number" step="1" value={form.ivaPorcentaje || 21} onChange={e => setForm(p => ({ ...p, ivaPorcentaje: e.target.value }))} className="input-field text-xs py-1 text-center w-20 mx-auto" />
                      <p className="text-xs text-gray-400">{totales.ivaImporte.toFixed(2)} €</p>
                    </div>
                    <div><p className="text-xs text-gray-500">TOTAL</p><p className="font-bold text-symbio-red text-lg">{totales.total.toFixed(2)} €</p></div>
                  </div>
                </div>
              )}

              {/* SECCIÓN: Condiciones */}
              {activeSection === 'condiciones' && (
                <div className="space-y-3">
                  <div><label className="label">Condiciones de pago</label>
                    <textarea value={form.condicionesPago || ''} onChange={e => setForm(p => ({ ...p, condicionesPago: e.target.value }))} rows={2} className="input-field resize-y" placeholder="Ej: 50% al inicio, 50% a la entrega..." />
                  </div>
                  <div><label className="label">Calendario de ejecución</label>
                    <textarea value={form.condicionesCalendario || ''} onChange={e => setForm(p => ({ ...p, condicionesCalendario: e.target.value }))} rows={2} className="input-field resize-y" placeholder="Ej: 4 semanas desde la aceptación..." />
                  </div>
                  <div><label className="label">Revisiones y modificaciones</label>
                    <textarea value={form.condicionesModificaciones || ''} onChange={e => setForm(p => ({ ...p, condicionesModificaciones: e.target.value }))} rows={2} className="input-field resize-y" placeholder="Ej: Incluye hasta 2 rondas de revisión..." />
                  </div>
                  <div><label className="label">Validez del presupuesto</label>
                    <textarea value={form.condicionesValidez || ''} onChange={e => setForm(p => ({ ...p, condicionesValidez: e.target.value }))} rows={2} className="input-field resize-y" placeholder="Ej: 30 días desde la fecha de emisión..." />
                  </div>
                  <div><label className="label">Garantía y seguimiento</label>
                    <textarea value={form.condicionesGarantia || ''} onChange={e => setForm(p => ({ ...p, condicionesGarantia: e.target.value }))} rows={2} className="input-field resize-y" placeholder="Ej: 3 meses de soporte post-entrega..." />
                  </div>
                  <div><label className="label">Condiciones generales adicionales</label>
                    <textarea value={form.condiciones || ''} onChange={e => setForm(p => ({ ...p, condiciones: e.target.value }))} rows={3} className="input-field resize-y" placeholder="Otras condiciones..." />
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">
                {saving ? <div className="spinner w-5 h-5" /> : modal === 'create' ? 'Crear presupuesto' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}