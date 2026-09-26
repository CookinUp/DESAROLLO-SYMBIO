import { useState, useEffect } from 'react'
import { Plus, CheckCircle, XCircle, Clock, FileText, Edit2, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, useRestaurants, fmtDate, fmtMoney } from './useConsultoria'

const ESTADO_COLORS = {
  pendiente: 'badge-yellow',
  pagada: 'badge-green',
  vencida: 'badge-red',
  cancelada: 'badge-gray',
  anulada: 'badge-gray',
  borrador: 'badge-gray',
  cerrada: 'badge-gray'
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
  const [modalCierre, setModalCierre] = useState(false)
  const [fechaCierre, setFechaCierre] = useState('')
  const [cerrando, setCerrando] = useState(false)
  const clients = useBusinessClients()
  const allRestaurants = useRestaurants()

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
    setForm({ fecha: new Date().toISOString().split('T')[0], ivaPorcentaje: 21, estado: 'pendiente', businessClientId: '', restaurantId: '' })
    setSelectedAlbaranes([])
    setModal('create')
  }

  // Albaranes filtrados por cliente seleccionado en el modal
  const albaranesFiltrados = form.businessClientId
    ? albaranesPendientes.filter(a => a.business_client_id == form.businessClientId)
    : albaranesPendientes

  const openEditEstado = async (f) => {
    setForm({ estado: f.estado, fechaPago: f.fecha_pago || '', notas: f.notas || '' })
    setModal(`estado-${f.id}`)
  }

  const toggleAlbaran = (id) => setSelectedAlbaranes(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])

  const calcTotal = () => {
    const subAlb = albaranesFiltrados
      .filter(a => selectedAlbaranes.includes(a.id))
      .reduce((s, a) => s + parseFloat(a.subtotal || 0), 0)
    const subLineas = (form.lineas || []).reduce((s, l) => s + parseFloat(l.cantidad || 1) * parseFloat(l.precioUnitario || 0), 0)
    const sub = subAlb + subLineas
    const iva = sub * (parseFloat(form.ivaPorcentaje || 0) / 100)
    return { subtotal: sub, ivaImporte: iva, total: sub + iva }
  }

  const save = async () => {
    setSaving(true)
    try {
      const totales = calcTotal()
      await api.post('/consultoria/facturas', { ...form, ...totales, albaranes: selectedAlbaranes, lineas: form.lineas || [] })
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

  
    

  const cerrarPeriodo = async () => {
    if (!fechaCierre) { toast.error('Selecciona una fecha de cierre'); return }
    if (!confirm(`¿Cerrar todas las facturas pagadas hasta el ${fechaCierre}? Esta acción marcará las facturas como "cerradas" y no podrán modificarse.`)) return
    setCerrando(true)
    try {
      await api.put('/consultoria/facturas/cerrar-periodo', { fechaHasta: fechaCierre })
      toast.success('Período cerrado correctamente')
      setModalCierre(false)
      load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error al cerrar período') }
    finally { setCerrando(false) }
  }

  const anularFactura = async (f) => {
    const confirmMsg = `⚠️ ANULACIÓN DE FACTURA\n\n` +
      `Factura: ${f.numero}\n` +
      `Importe: ${f.total} €\n\n` +
      `Al anular esta factura:\n` +
      `• Se marcará como ANULADA\n` +
      `• Se generará automáticamente una factura rectificativa (RECT-) con importe negativo\n` +
      `• Los albaranes asociados quedarán disponibles para facturar de nuevo\n\n` +
      `Esta acción no se puede deshacer. ¿Continuar?`
    if (!confirm(confirmMsg)) return
    try {
      // Anular la original y crear rectificativa automáticamente
      const r = await api.post('/consultoria/facturas', {
        facturaOriginalId: f.id,
        businessClientId: f.business_client_id,
        restaurantId: f.restaurant_id,
        fecha: new Date().toISOString().split('T')[0],
        descripcion: `Factura rectificativa de ${f.numero}`,
        subtotal: Math.abs(parseFloat(f.subtotal || 0)),
        ivaPorcentaje: f.iva_porcentaje,
        ivaImporte: Math.abs(parseFloat(f.iva_importe || 0)),
        total: Math.abs(parseFloat(f.total || 0)),
        estado: 'pagada',
        notas: `Rectificativa emitida por anulación de factura ${f.numero}`,
      })
      toast.success(`Factura ${f.numero} anulada. Rectificativa ${r.data.numero} generada automáticamente.`, { duration: 5000 })
      load()
    } catch { toast.error('Error al anular la factura') }
  }

  const delFactura = async (f) => {
    const id = f?.id || f
    if (!['borrador', 'anulada'].includes(f?.estado)) {
      toast.error('Solo se pueden eliminar facturas en borrador o anuladas.')
      return
    }
    if (!confirm('¿Eliminar esta factura?')) return
    try { await api.delete(`/consultoria/facturas/${id}`); toast.success('Factura eliminada'); load() }
    catch (err) { toast.error(err.response?.data?.error || 'Error eliminando') }
  }

  const printPdf = (id) => {
    const token = encodeURIComponent(localStorage.getItem('accessToken') || '')
    window.open(`/api/consultoria/factura-pdf/${id}?token=${token}`, '_blank')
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
        <div className="flex gap-2">
          <button onClick={() => { setFechaCierre(new Date().toISOString().split('T')[0]); setModalCierre(true) }} className="btn-secondary btn-sm flex items-center gap-1" title="Cerrar período contable">
            🔒 Cerrar período
          </button>
          <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nueva factura</button>
        </div>
      </div>

      {facturas.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin facturas todavía</div>
      ) : (
        <div className="space-y-3">
          {facturas.map(f => (
            <div key={f.id} className="card border border-gray-100">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-mono text-xs text-gray-400">{f.numero}</span>
                    <span className={`badge ${ESTADO_COLORS[f.estado]}`}>{f.estado}</span>
                  </div>
                  <p className="font-semibold text-sm">{fmtDate(f.fecha)}{f.fecha_vencimiento ? ` · Vence: ${fmtDate(f.fecha_vencimiento)}` : ''}</p>
                  <p className="text-xs text-gray-500">{f.business_client_name || '—'}</p>
                  <p className="font-bold text-symbio-red mt-1">{fmtMoney(f.total)}</p>
                </div>
                <div className="flex gap-1 flex-shrink-0 ml-2">
                  <button onClick={() => printPdf(f.id)} className="text-gray-400 hover:text-blue-500" title="Ver PDF">
                    <FileText size={13} />
                  </button>
                  <button onClick={() => openEditEstado(f)} className="text-gray-400 hover:text-symbio-red" title="Actualizar estado">
                    <Edit2 size={13} />
                  </button>
                  {(['anulada','borrador','cancelada',''].includes((f.estado||'').trim().toLowerCase())) ? (
                    <button onClick={() => delFactura(f)} className="text-gray-400 hover:text-red-500" title="Eliminar">
                      <Trash2 size={13} />
                    </button>
                  ) : (
                    <button onClick={() => anularFactura(f)} className="text-orange-400 hover:text-orange-600" title="Anular factura">
                      <XCircle size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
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
                  <label className="label text-xs">Cliente</label>
                  <select value={form.businessClientId || ''} onChange={e => setForm(p => ({ ...p, businessClientId: e.target.value, restaurantId: '' }))} className="input-field text-sm">
                    <option value="">— Sin cliente —</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label text-xs">Establecimiento</label>
                  <select value={form.restaurantId || ''} onChange={e => setForm(p => ({ ...p, restaurantId: e.target.value }))} className="input-field text-sm">
                    <option value="">— Sin establecimiento —</option>
                    {(form.businessClientId ? allRestaurants.filter(r => r.business_client_id == form.businessClientId) : allRestaurants).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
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
                    <option value="borrador">Borrador</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="pagada">Pagada</option>
                    <option value="vencida">Vencida</option>
                    <option value="anulada">Anulada</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label text-xs">Descripción</label>
                  <textarea value={form.descripcion || ''} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} rows={2} className="input-field text-sm resize-none" placeholder="Concepto de la factura..." />
                </div>
              </div>

              {/* Albaranes pendientes */}
              <div>
                <p className="font-semibold text-sm mb-2">Albaranes pendientes de facturar</p>
                {!form.businessClientId ? (
                  <p className="text-xs text-gray-400 italic">Selecciona un cliente para ver sus albaranes pendientes</p>
                ) : albaranesFiltrados.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No hay albaranes pendientes para este cliente</p>
                ) : (
                  <div className="space-y-1 max-h-48 overflow-y-auto border rounded-xl p-2">
                    {albaranesFiltrados.map(a => (
                      <label key={a.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                        <input type="checkbox" checked={selectedAlbaranes.includes(a.id)} onChange={() => toggleAlbaran(a.id)} className="w-4 h-4 accent-symbio-red" />
                        <div className="flex-1 text-sm">
                          <span className="font-mono text-xs text-gray-400 mr-2">{a.numero}</span>
                          {a.descripcion && <span className="text-gray-600 text-xs">· {a.descripcion}</span>}
                        </div>
                        <span className="font-semibold text-symbio-red text-sm">{fmtMoney(a.subtotal)}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Líneas de servicios directas (si no hay albaranes o quiere añadir más) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-sm">Líneas adicionales</p>
                  <button type="button" onClick={() => setForm(p => ({ ...p, lineas: [...(p.lineas||[]), { descripcion: '', cantidad: 1, precioUnitario: 0 }] }))} className="btn-outline btn-sm text-xs"><Plus size={12} />Añadir línea</button>
                </div>
                {(form.lineas||[]).length > 0 && (
                  <div className="space-y-2">
                    {(form.lineas||[]).map((l, i) => {
                      const sub = parseFloat(l.cantidad||1) * parseFloat(l.precioUnitario||0)
                      return (
                        <div key={i} className="bg-gray-50 rounded-xl p-2 grid grid-cols-4 gap-2 items-center">
                          <div className="col-span-2">
                            <input value={l.descripcion||''} onChange={e => setForm(p => { const ls=[...(p.lineas||[])]; ls[i]={...ls[i],descripcion:e.target.value}; return {...p,lineas:ls} })} className="input-field text-xs py-1" placeholder="Descripción..." />
                          </div>
                          <div>
                            <input type="number" step="0.01" value={l.precioUnitario||0} onChange={e => setForm(p => { const ls=[...(p.lineas||[])]; ls[i]={...ls[i],precioUnitario:e.target.value}; return {...p,lineas:ls} })} className="input-field text-xs py-1" placeholder="Precio" />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-symbio-red">{sub.toFixed(2)} €</span>
                            <button type="button" onClick={() => setForm(p => ({ ...p, lineas: (p.lineas||[]).filter((_,idx)=>idx!==i) }))} className="text-red-400 hover:text-red-600 ml-1"><Trash2 size={12} /></button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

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
                  <option value="borrador">Borrador</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="pagada">Pagada</option>
                  <option value="vencida">Vencida</option>
                  <option value="anulada">Anulada</option>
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

      {/* Modal cierre de período */}
      {modalCierre && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">🔒 Cerrar período contable</h2>
              <button onClick={() => setModalCierre(false)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                ⚠️ Esta acción marcará como <strong>cerradas</strong> todas las facturas <strong>pagadas</strong> hasta la fecha seleccionada. Las facturas cerradas no podrán modificarse ni anularse.
              </div>
              <div>
                <label className="label text-xs">Cerrar facturas pagadas hasta:</label>
                <input type="date" value={fechaCierre} onChange={e => setFechaCierre(e.target.value)} className="input-field text-sm" />
              </div>
              <p className="text-xs text-gray-500">Útil para cierres trimestrales (IVA modelo 303) y anuales.</p>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModalCierre(false)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={cerrarPeriodo} disabled={cerrando} className="btn-primary flex-1">
                {cerrando ? <div className="spinner w-5 h-5" /> : '🔒 Cerrar período'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}