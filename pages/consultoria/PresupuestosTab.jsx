import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, Eye, FileText, CheckCircle, XCircle, Send } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, useRestaurants, useServicios, fmtDate, fmtMoney } from './useConsultoria'

const ESTADO_COLORS = {
  borrador: 'badge-gray', enviado: 'badge-blue', aceptado: 'badge-green',
  rechazado: 'badge-red', cancelado: 'badge-red'
}

export default function PresupuestosTab() {
  const [presupuestos, setPresupuestos] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | {id}
  const [form, setForm] = useState({})
  const [detalle, setDetalle] = useState([])
  const [saving, setSaving] = useState(false)
  const clients = useBusinessClients()
  const restaurants = useRestaurants()
  const servicios = useServicios()

  const load = async () => {
    setLoading(true)
    try { const r = await api.get('/consultoria/presupuestos'); setPresupuestos(r.data.presupuestos || []) }
    catch { toast.error('Error cargando presupuestos') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setForm({ fecha: new Date().toISOString().split('T')[0], estado: 'borrador', ivaPorcentaje: 0, entregado: false, aceptado: false })
    setDetalle([])
    setModal('create')
  }

  const openEdit = async (id) => {
    try {
      const r = await api.get(`/consultoria/presupuestos/${id}`)
      const p = r.data.presupuesto
      setForm({ ...p, businessClientId: p.business_client_id, restaurantId: p.restaurant_id, diasTrabajo: p.dias_trabajo, validezHasta: p.validez_hasta, descripcionBreve: p.descripcion_breve, memoriaOperaciones: p.memoria_operaciones, resumenEjecutivo: p.resumen_ejecutivo, ivaPorcentaje: p.iva_porcentaje })
      setDetalle((r.data.detalle || []).map(d => ({ ...d, servicioId: d.servicio_id, precioUnitario: d.precio_unitario, ivaPorcentaje: d.iva_porcentaje })))
      setModal(id)
    } catch { toast.error('Error cargando presupuesto') }
  }

  const calcTotales = () => {
    const sub = detalle.reduce((s, d) => s + (parseFloat(d.cantidad || 1) * parseFloat(d.precioUnitario || 0)), 0)
    const ivaPct = parseFloat(form.ivaPorcentaje || 0)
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

  const addLinea = () => setDetalle(p => [...p, { servicioId: '', descripcion: '', cantidad: 1, precioUnitario: 0, ivaPorcentaje: 0 }])
  const updateLinea = (i, f, v) => setDetalle(p => { const n=[...p]; n[i]={...n[i],[f]:v}; if(n[i].servicioId&&f==='servicioId'){const s=servicios.find(x=>x.id==v);if(s){n[i].descripcion=s.nombre;n[i].precioUnitario=s.precio_defecto;}} return n })
  const removeLinea = (i) => setDetalle(p => p.filter((_,idx)=>idx!==i))

  const totales = calcTotales()

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo presupuesto</button>
      </div>

      {presupuestos.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin presupuestos todavía</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead><tr><th>Nº</th><th>Título</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Entregado</th><th>Aceptado</th><th></th></tr></thead>
            <tbody>
              {presupuestos.map(p => (
                <tr key={p.id}>
                  <td className="font-mono text-xs text-gray-500">{p.numero}</td>
                  <td className="font-medium">{p.titulo}</td>
                  <td className="text-gray-500 text-xs">{p.business_client_name || '—'}</td>
                  <td className="text-xs">{fmtDate(p.fecha)}</td>
                  <td className="font-semibold text-symbio-red">{fmtMoney(p.total)}</td>
                  <td><span className={`badge ${ESTADO_COLORS[p.estado]}`}>{p.estado}</span></td>
                  <td className="text-center">{p.entregado ? <CheckCircle size={14} className="text-green-600 mx-auto" /> : <XCircle size={14} className="text-gray-300 mx-auto" />}</td>
                  <td className="text-center">{p.aceptado ? <CheckCircle size={14} className="text-green-600 mx-auto" /> : <XCircle size={14} className="text-gray-300 mx-auto" />}</td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => window.open(`/api/consultoria/presupuesto-pdf/${p.id}?token=${localStorage.getItem('accessToken')}`, '_blank')} className="text-gray-400 hover:text-blue-500" title="Exportar PDF"><FileText size={13} /></button>
                      <button onClick={() => openEdit(p.id)} className="text-gray-400 hover:text-symbio-red"><Edit2 size={13} /></button>
                      <button onClick={() => del(p.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>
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
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-4xl my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-lg font-bold">{modal === 'create' ? 'Nuevo presupuesto' : `Editar: ${form.numero}`}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Datos básicos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2"><label className="label">Título *</label><input value={form.titulo||''} onChange={e=>setForm(p=>({...p,titulo:e.target.value}))} className="input-field" placeholder="Presupuesto asesoría..." /></div>
                <div><label className="label">Cliente</label>
                  <select value={form.businessClientId||''} onChange={e=>setForm(p=>({...p,businessClientId:e.target.value}))} className="input-field">
                    <option value="">— Sin cliente —</option>
                    {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label className="label">Restaurante</label>
                  <select value={form.restaurantId||''} onChange={e=>setForm(p=>({...p,restaurantId:e.target.value}))} className="input-field">
                    <option value="">— Sin restaurante —</option>
                    {restaurants.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div><label className="label">Fecha</label><input type="date" value={form.fecha||''} onChange={e=>setForm(p=>({...p,fecha:e.target.value}))} className="input-field" /></div>
                <div><label className="label">Válido hasta</label><input type="date" value={form.validezHasta||''} onChange={e=>setForm(p=>({...p,validezHasta:e.target.value}))} className="input-field" /></div>
                <div><label className="label">Días de trabajo</label><input type="number" value={form.diasTrabajo||0} onChange={e=>setForm(p=>({...p,diasTrabajo:e.target.value}))} className="input-field" /></div>
                <div><label className="label">Estado</label>
                  <select value={form.estado||'borrador'} onChange={e=>setForm(p=>({...p,estado:e.target.value}))} className="input-field">
                    {['borrador','enviado','aceptado','rechazado','cancelado'].map(s=><option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="flex items-center gap-4 mt-2">
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!form.entregado} onChange={e=>setForm(p=>({...p,entregado:e.target.checked}))} className="w-4 h-4 accent-symbio-red" /><span className="text-sm">Entregado</span></label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!form.aceptado} onChange={e=>setForm(p=>({...p,aceptado:e.target.checked}))} className="w-4 h-4 accent-symbio-red" /><span className="text-sm">Aceptado</span></label>
                </div>
              </div>

              <div><label className="label">Descripción breve</label><textarea value={form.descripcionBreve||''} onChange={e=>setForm(p=>({...p,descripcionBreve:e.target.value}))} rows={2} className="input-field resize-none" /></div>
              <div><label className="label">Resumen ejecutivo</label><textarea value={form.resumenEjecutivo||''} onChange={e=>setForm(p=>({...p,resumenEjecutivo:e.target.value}))} rows={3} className="input-field resize-none" /></div>
              <div><label className="label">Memoria de operaciones</label><textarea value={form.memoriaOperaciones||''} onChange={e=>setForm(p=>({...p,memoriaOperaciones:e.target.value}))} rows={6} className="input-field resize-none" placeholder="Descripción detallada de las operaciones..." /></div>
              <div><label className="label">Condiciones del servicio</label><textarea value={form.condiciones||''} onChange={e=>setForm(p=>({...p,condiciones:e.target.value}))} rows={4} className="input-field resize-none" placeholder="Condiciones de pago, alcance, etc..." /></div>

              {/* Líneas de detalle */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-sm">Líneas de servicios</p>
                  <button onClick={addLinea} className="btn-outline btn-sm text-xs"><Plus size={12} />Añadir línea</button>
                </div>
                {detalle.length > 0 && (
                  <div className="table-container">
                    <table className="table text-xs">
                      <thead><tr><th>Servicio / Descripción</th><th style={{width:70}}>Cant.</th><th style={{width:100}}>Precio/ud</th><th style={{width:60}}>IVA%</th><th style={{width:100}}>Total</th><th style={{width:30}}></th></tr></thead>
                      <tbody>
                        {detalle.map((d,i) => {
                          const sub = (parseFloat(d.cantidad||1)*parseFloat(d.precioUnitario||0))
                          const tot = sub*(1+(parseFloat(d.ivaPorcentaje||0)/100))
                          return (
                            <tr key={i}>
                              <td>
                                <select value={d.servicioId||''} onChange={e=>updateLinea(i,'servicioId',e.target.value)} className="input-field text-xs py-1 mb-1">
                                  <option value="">— Seleccionar servicio —</option>
                                  {servicios.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
                                </select>
                                <input value={d.descripcion||''} onChange={e=>updateLinea(i,'descripcion',e.target.value)} className="input-field text-xs py-1" placeholder="Descripción..." />
                              </td>
                              <td><input type="number" step="0.5" value={d.cantidad||1} onChange={e=>updateLinea(i,'cantidad',e.target.value)} className="input-field text-xs py-1" /></td>
                              <td><input type="number" step="0.01" value={d.precioUnitario||0} onChange={e=>updateLinea(i,'precioUnitario',e.target.value)} className="input-field text-xs py-1" /></td>
                              <td><input type="number" step="1" value={d.ivaPorcentaje||0} onChange={e=>updateLinea(i,'ivaPorcentaje',e.target.value)} className="input-field text-xs py-1" /></td>
                              <td className="font-semibold text-right">{tot.toFixed(2)} €</td>
                              <td><button onClick={()=>removeLinea(i)} className="text-red-400 hover:text-red-600"><Trash2 size={12} /></button></td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {/* Totales */}
                <div className="mt-3 bg-symbio-beige rounded-xl p-3 grid grid-cols-3 gap-3 text-center text-sm">
                  <div><p className="text-xs text-gray-500">Subtotal</p><p className="font-bold">{totales.subtotal.toFixed(2)} €</p></div>
                  <div>
                    <p className="text-xs text-gray-500">IVA (%)</p>
                    <input type="number" step="1" value={form.ivaPorcentaje||0} onChange={e=>setForm(p=>({...p,ivaPorcentaje:e.target.value}))} className="input-field text-xs py-1 text-center w-20 mx-auto" />
                    <p className="text-xs text-gray-400">{totales.ivaImporte.toFixed(2)} €</p>
                  </div>
                  <div><p className="text-xs text-gray-500">TOTAL</p><p className="font-bold text-symbio-red text-lg">{totales.total.toFixed(2)} €</p></div>
                </div>
              </div>

              <div><label className="label">Notas internas</label><textarea value={form.notas||''} onChange={e=>setForm(p=>({...p,notas:e.target.value}))} rows={2} className="input-field resize-none" /></div>
            </div>
            <div className="flex gap-3 p-6 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar presupuesto'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
