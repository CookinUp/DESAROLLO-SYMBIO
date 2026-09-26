import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, FileText, CreditCard, CheckCircle, XCircle, Building2, ChevronDown, ChevronUp, Printer } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'

const PLANES_SYMBIO = [
  { desc: 'Plan Básico (Symbio Cocineros) — mensual', precio: 20 },
  { desc: 'Plan Básico (Symbio Cocineros) — anual', precio: 216 },
  { desc: 'Plan Empresa Básico (Symbio One) — mensual', precio: 50 },
  { desc: 'Plan Empresa Básico (Symbio One) — anual', precio: 540 },
  { desc: 'Plan Empresa Premium (Symbio Enterprise) — mensual (hasta 3 rest.)', precio: 45 },
  { desc: 'Plan Empresa Premium (Symbio Enterprise) — mensual (hasta 5 rest.)', precio: 40 },
  { desc: 'Plan Empresa Premium (Symbio Enterprise) — mensual (+5 rest.)', precio: 32 },
  { desc: 'Módulo Consultoría — mensual', precio: 18 },
  { desc: 'Módulo Registros APPCC — mensual (por restaurante)', precio: 25 },
  { desc: 'Implementación / Setup', precio: 0 },
  { desc: 'Soporte técnico', precio: 0 },
  { desc: 'Formación presencial (por hora)', precio: 0 },
  { desc: 'Consultoría gastronómica (por hora)', precio: 0 },
]

function fmtMoney(v) { return parseFloat(v||0).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €' }
function fmtDate(d) { if(!d) return '—'; return new Date(d).toLocaleDateString('es-ES') }

const ESTADO_COLORS = {
  borrador:'badge-gray', enviado:'badge-blue', aceptado:'badge-green', rechazado:'badge-red',
  pendiente:'badge-yellow', pagada:'badge-green', vencida:'badge-red', cancelada:'badge-gray'
}

export default function SuperAdminBilling() {
  const [tab, setTab] = useState('presupuestos')
  const [clients, setClients] = useState([])
  const [presupuestos, setPresupuestos] = useState([])
  const [facturas, setFacturas] = useState([])
  const [totales, setTotales] = useState({})
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [detalle, setDetalle] = useState([])
  const [saving, setSaving] = useState(false)
  const [filterClient, setFilterClient] = useState('')

  useEffect(() => {
    api.get('/licenses?limit=200').then(r => {
      const lics = r.data.licenses || []
      setClients(lics.map(l => ({ id: l.client_id, name: l.company_name, email: l.email, licenseId: l.id, plan: l.plan_name })))
    }).catch(() => {})
  }, [])

  const loadPresupuestos = async () => {
    const params = filterClient ? `?client_id=${filterClient}` : ''
    const r = await api.get(`/superadmin/symbio-presupuestos${params}`)
    setPresupuestos(r.data.presupuestos || [])
  }

  const loadFacturas = async () => {
    const params = filterClient ? `?client_id=${filterClient}` : ''
    const r = await api.get(`/superadmin/symbio-facturas${params}`)
    setFacturas(r.data.facturas || [])
    setTotales(r.data.totales || {})
  }

  useEffect(() => {
    setLoading(true)
    Promise.all([loadPresupuestos(), loadFacturas()]).finally(() => setLoading(false))
  }, [filterClient])

  // ── PRESUPUESTOS ──
  const openCreatePres = () => {
    const client = clients.find(c => c.id == filterClient)
    setForm({ fecha: new Date().toISOString().split('T')[0], ivaPorcentaje: 21, estado: 'borrador', clientId: filterClient || '', licenseId: client?.licenseId || '' })
    setDetalle([])
    setModal('create-pres')
  }

  const openEditPres = async (id) => {
    const r = await api.get(`/superadmin/symbio-presupuestos/${id}`)
    const p = r.data.presupuesto
    setForm({ ...p, clientId: p.client_id, licenseId: p.license_id, ivaPorcentaje: p.iva_porcentaje, validezHasta: p.validez_hasta })
    setDetalle((r.data.detalle||[]).map(d=>({...d,precioUnitario:d.precio_unitario,ivaPorcentaje:d.iva_porcentaje})))
    setModal('edit-pres-'+id)
  }

  const savePres = async () => {
    if (!form.titulo || !form.clientId) { toast.error('Título y cliente son requeridos'); return }
    setSaving(true)
    try {
      const sub = detalle.reduce((s,d)=>s+(parseFloat(d.cantidad||1)*parseFloat(d.precioUnitario||0)),0)
      const iva = sub*(parseFloat(form.ivaPorcentaje||21)/100)
      const payload = { ...form, subtotal: sub, ivaImporte: iva, total: sub+iva, detalle }
      if (modal === 'create-pres') await api.post('/superadmin/symbio-presupuestos', payload)
      else await api.put(`/superadmin/symbio-presupuestos/${modal.replace('edit-pres-','')}`, payload)
      toast.success('Presupuesto guardado'); setModal(null); loadPresupuestos()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const delPres = async (id) => {
    if (!confirm('¿Eliminar presupuesto?')) return
    await api.delete(`/superadmin/symbio-presupuestos/${id}`); toast.success('Eliminado'); loadPresupuestos()
  }

  // ── FACTURAS ──
  const openCreateFac = () => {
    const client = clients.find(c => c.id == filterClient)
    setForm({ fecha: new Date().toISOString().split('T')[0], ivaPorcentaje: 21, estado: 'pendiente', clientId: filterClient || '', licenseId: client?.licenseId || '' })
    setDetalle([])
    setModal('create-fac')
  }

  const saveFac = async () => {
    if (!form.clientId) { toast.error('Cliente requerido'); return }
    setSaving(true)
    try {
      const sub = detalle.reduce((s,d)=>s+(parseFloat(d.cantidad||1)*parseFloat(d.precioUnitario||0)),0)
      const iva = sub*(parseFloat(form.ivaPorcentaje||21)/100)
      await api.post('/superadmin/symbio-facturas', { ...form, subtotal: sub, ivaImporte: iva, total: sub+iva, detalle,
        clienteNombre: form.clienteNombre, clienteNif: form.clienteNif, clienteDireccion: form.clienteDireccion,
        clienteEmail: form.clienteEmail, metodoPago: form.metodoPago })
      toast.success('Factura creada'); setModal(null); loadFacturas()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const updateFacEstado = async (id, estado, fechaPago) => {
    await api.put(`/superadmin/symbio-facturas/${id}`, { estado, fechaPago: fechaPago || (estado==='pagada'?new Date().toISOString().split('T')[0]:null) })
    toast.success('Factura actualizada'); loadFacturas()
  }

  const anularFac = async (f) => {
    const msg = `⚠️ ANULAR FACTURA\n\nFactura: ${f.numero}\nImporte: ${fmtMoney(f.total)}\n\nSe marcará como ANULADA. ¿Continuar?`
    if (!confirm(msg)) return
    try {
      await api.put(`/superadmin/symbio-facturas/${f.id}`, { accion: 'anular' })
      toast.success(`Factura ${f.numero} anulada`)
      loadFacturas()
    } catch { toast.error('Error al anular') }
  }

  const [modalCierre, setModalCierre] = useState(false)
  const [modalInforme, setModalInforme] = useState(false)
  const [informeFechaDesde, setInformeFechaDesde] = useState('')
  const [informeFechaHasta, setInformeFechaHasta] = useState('')
  const [informeCliente, setInformeCliente] = useState('')
  const [fechaCierre, setFechaCierre] = useState('')
  const [cerrando, setCerrando] = useState(false)

  const generarInforme = () => {
    const token = encodeURIComponent(localStorage.getItem('accessToken') || '')
    const params = new URLSearchParams()
    if (informeCliente) params.append('client_id', informeCliente)
    if (informeFechaDesde) params.append('fecha_desde', informeFechaDesde)
    if (informeFechaHasta) params.append('fecha_hasta', informeFechaHasta)
    params.append('token', token)
    window.open(`/api/superadmin/informe-clientes-pdf?${params}`, '_blank')
    setModalInforme(false)
  }

  const cerrarPeriodo = async () => {
    if (!fechaCierre) { toast.error('Selecciona una fecha'); return }
    if (!confirm(`¿Cerrar todas las facturas pagadas hasta el ${fechaCierre}?`)) return
    setCerrando(true)
    try {
      await api.put('/superadmin/symbio-facturas/cerrar-periodo', { fechaHasta: fechaCierre })
      toast.success('Período cerrado correctamente')
      setModalCierre(false); loadFacturas()
    } catch { toast.error('Error al cerrar período') }
    finally { setCerrando(false) }
  }

  const delFac = async (f) => {
    if (!['borrador','anulada',''].includes((f.estado||'').trim())) {
      toast.error('Solo se pueden eliminar facturas en borrador o anuladas. Usa "Anular" para facturas emitidas.')
      return
    }
    if (!confirm(`¿Eliminar la factura ${f.numero}?`)) return
    try { await api.delete(`/superadmin/symbio-facturas/${f.id}`); toast.success('Eliminada'); loadFacturas() }
    catch (err) { toast.error(err.response?.data?.error || 'Error eliminando') }
  }

  // ── Líneas detalle ──
  const addLinea = () => setDetalle(p=>[...p,{descripcion:'',cantidad:1,precioUnitario:0,ivaPorcentaje:21}])
  const updateLinea = (i,f,v) => setDetalle(p=>{const n=[...p];n[i]={...n[i],[f]:v};return n})
  const removeLinea = (i) => setDetalle(p=>p.filter((_,idx)=>idx!==i))
  const addPlanLinea = (plan) => setDetalle(p=>[...p,{descripcion:plan.desc,cantidad:1,precioUnitario:plan.precio,ivaPorcentaje:21}])

  const calcTotales = () => {
    const sub = detalle.reduce((s,d)=>s+(parseFloat(d.cantidad||1)*parseFloat(d.precioUnitario||0)),0)
    const iva = sub*(parseFloat(form.ivaPorcentaje||21)/100)
    return {sub,iva,total:sub+iva}
  }
  const tots = calcTotales()

  const isPresModal = modal==='create-pres'||modal?.startsWith('edit-pres-')
  const isFacModal = modal==='create-fac'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><CreditCard size={22} className="text-symbio-red" />Facturación SYMBIO</h1>
          <p className="text-gray-500 text-sm">Presupuestos y facturas para clientes de licencia</p>
        </div>
      </div>

      {/* Filtro cliente + KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-1">
          <select value={filterClient} onChange={e=>setFilterClient(e.target.value)} className="input-field text-sm">
            <option value="">Todos los clientes</option>
            {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="bg-blue-50 rounded-xl p-3 text-center"><p className="text-xs text-blue-600">Total facturado</p><p className="font-bold text-blue-800">{fmtMoney(totales.total_facturado)}</p></div>
        <div className="bg-green-50 rounded-xl p-3 text-center"><p className="text-xs text-green-600">Cobrado</p><p className="font-bold text-green-800">{fmtMoney(totales.total_cobrado)}</p></div>
        <div className="bg-red-50 rounded-xl p-3 text-center"><p className="text-xs text-red-600">Pendiente</p><p className="font-bold text-red-800">{fmtMoney(totales.total_pendiente)}</p></div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl shadow-symbio overflow-hidden">
        <div className="flex border-b">
          {[['presupuestos','Presupuestos',FileText],['facturas','Facturas',CreditCard]].map(([id,label,Icon])=>(
            <button key={id} onClick={()=>setTab(id)} className={`flex items-center gap-1.5 px-5 py-3 text-sm font-semibold border-b-2 transition-colors ${tab===id?'border-symbio-red text-symbio-red':'border-transparent text-gray-500 hover:text-gray-700'}`}>
              <Icon size={14}/>{label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {/* PRESUPUESTOS */}
          {tab==='presupuestos' && (
            <div className="space-y-3">
              <div className="flex justify-end"><button onClick={openCreatePres} className="btn-primary btn-sm"><Plus size={14}/>Nuevo presupuesto</button></div>
              {presupuestos.length===0 ? <div className="text-center py-10 text-gray-400 border-2 border-dashed rounded-xl">Sin presupuestos</div> : (
                <div className="table-container">
                  <table className="table text-sm">
                    <thead><tr><th>Nº</th><th>Título</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th><th></th></tr></thead>
                    <tbody>
                      {presupuestos.map(p=>(
                        <tr key={p.id}>
                          <td className="font-mono text-xs text-gray-400">{p.numero}</td>
                          <td className="font-medium">{p.titulo}</td>
                          <td className="text-xs text-gray-500">{p.company_name}</td>
                          <td className="text-xs">{fmtDate(p.fecha)}</td>
                          <td className="font-semibold text-symbio-red">{fmtMoney(p.total)}</td>
                          <td><span className={`badge ${ESTADO_COLORS[p.estado]}`}>{p.estado}</span></td>
                          <td><div className="flex gap-1">
                            <button onClick={()=>window.open(`/api/superadmin/symbio-presupuestos/${p.id}/pdf?token=${localStorage.getItem('accessToken')}`, '_blank')} className="text-gray-400 hover:text-symbio-red" title="PDF"><Printer size={13}/></button>
                            <button onClick={()=>openEditPres(p.id)} className="text-gray-400 hover:text-symbio-red" title="Editar"><Edit2 size={13}/></button>
                            <button onClick={()=>delPres(p.id)} className="text-gray-400 hover:text-red-500" title="Eliminar"><Trash2 size={13}/></button>
                          </div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* FACTURAS */}
          {tab==='facturas' && (
            <div className="space-y-3">
              <div className="flex justify-end gap-2">
                <button onClick={() => setModalInforme(true)} className="btn-secondary btn-sm">📊 Informe global</button>
                <button onClick={() => { setFechaCierre(new Date().toISOString().split('T')[0]); setModalCierre(true) }} className="btn-secondary btn-sm">🔒 Cerrar período</button>
                <button onClick={openCreateFac} className="btn-primary btn-sm"><Plus size={14}/>Nueva factura</button>
              </div>
              {facturas.length===0 ? <div className="text-center py-10 text-gray-400 border-2 border-dashed rounded-xl">Sin facturas</div> : (
                <div className="table-container">
                  <table className="table text-sm">
                    <thead><tr><th>Nº</th><th>Cliente</th><th>Fecha</th><th>Vence</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>
                      {facturas.map(f=>(
                        <tr key={f.id}>
                          <td className="font-mono text-xs text-gray-400">{f.numero}</td>
                          <td className="font-medium text-xs">{f.company_name}</td>
                          <td className="text-xs">{fmtDate(f.fecha)}</td>
                          <td className="text-xs">{fmtDate(f.fecha_vencimiento)}</td>
                          <td className="font-semibold text-symbio-red">{fmtMoney(f.total)}</td>
                          <td><span className={`badge ${ESTADO_COLORS[f.estado]}`}>{f.estado}</span></td>
                          <td>
                            <div className="flex gap-1 items-center">
                              <button onClick={()=>window.open(`/api/superadmin/symbio-facturas/${f.id}/pdf?token=${localStorage.getItem('accessToken')}`, '_blank')} className="text-gray-400 hover:text-symbio-red" title="PDF"><Printer size={13}/></button>
                              {f.estado==='pendiente' && <button onClick={()=>updateFacEstado(f.id,'pagada')} className="btn-outline btn-sm text-xs flex items-center gap-1"><CheckCircle size={11}/>Pagada</button>}
                              {['pendiente','pagada','vencida'].includes(f.estado||'') ? (
                                <button onClick={()=>anularFac(f)} className="text-orange-400 hover:text-orange-600" title="Anular factura"><XCircle size={13}/></button>
                              ) : (
                                <button onClick={()=>delFac(f)} className="text-gray-400 hover:text-red-500" title="Eliminar"><Trash2 size={13}/></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* MODAL PRESUPUESTO / FACTURA */}
      {(isPresModal||isFacModal) && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-3xl my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold text-lg">{isPresModal?(modal==='create-pres'?'Nuevo presupuesto':'Editar presupuesto'):'Nueva factura'}</h2>
              <button onClick={()=>setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="label text-xs">Cliente *</label>
                  <select value={form.clientId||''} onChange={e=>{const c=clients.find(x=>x.id==e.target.value);setForm(p=>({...p,clientId:e.target.value,licenseId:c?.licenseId||''}))}} className="input-field text-sm">
                    <option value="">— Seleccionar cliente —</option>
                    {clients.map(c=><option key={c.id} value={c.id}>{c.name} ({c.plan})</option>)}
                  </select>
                </div>
                {isPresModal && <div className="col-span-2"><label className="label text-xs">Título *</label><input value={form.titulo||''} onChange={e=>setForm(p=>({...p,titulo:e.target.value}))} className="input-field text-sm" placeholder="Propuesta Plan Empresa Premium..." /></div>}
                {isFacModal && <div className="col-span-2"><label className="label text-xs">Concepto</label><input value={form.concepto||''} onChange={e=>setForm(p=>({...p,concepto:e.target.value}))} className="input-field text-sm" placeholder="Suscripción mensual Plan Empresa Premium..." /></div>}
                {isFacModal && (
                  <div className="col-span-2 border-t pt-3 mt-1">
                    <p className="text-xs font-semibold text-gray-500 mb-2">Datos del cliente en la factura (opcional — se autocompletan del perfil)</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div><label className="label text-xs">Nombre / Razón social</label><input value={form.clienteNombre||''} onChange={e=>setForm(p=>({...p,clienteNombre:e.target.value}))} className="input-field text-sm" placeholder="Nombre empresa..." /></div>
                      <div><label className="label text-xs">NIF / CIF</label><input value={form.clienteNif||''} onChange={e=>setForm(p=>({...p,clienteNif:e.target.value}))} className="input-field text-sm" placeholder="B12345678" /></div>
                      <div className="col-span-2"><label className="label text-xs">Dirección</label><input value={form.clienteDireccion||''} onChange={e=>setForm(p=>({...p,clienteDireccion:e.target.value}))} className="input-field text-sm" placeholder="Calle, ciudad, CP..." /></div>
                      <div><label className="label text-xs">Email</label><input type="email" value={form.clienteEmail||''} onChange={e=>setForm(p=>({...p,clienteEmail:e.target.value}))} className="input-field text-sm" placeholder="cliente@empresa.com" /></div>
                      <div><label className="label text-xs">Método de pago</label>
                        <select value={form.metodoPago||''} onChange={e=>setForm(p=>({...p,metodoPago:e.target.value}))} className="input-field text-sm">
                          <option value="">— Seleccionar —</option>
                          <option value="transferencia">Transferencia bancaria</option>
                          <option value="domiciliacion">Domiciliación SEPA</option>
                          <option value="tarjeta">Tarjeta</option>
                          <option value="paypal">PayPal</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
                <div><label className="label text-xs">Fecha</label><input type="date" value={form.fecha||''} onChange={e=>setForm(p=>({...p,fecha:e.target.value}))} className="input-field text-sm" /></div>
                <div><label className="label text-xs">{isPresModal?'Válido hasta':'Vencimiento'}</label><input type="date" value={form.validezHasta||form.fechaVencimiento||''} onChange={e=>setForm(p=>({...p,[isPresModal?'validezHasta':'fechaVencimiento']:e.target.value}))} className="input-field text-sm" /></div>
                {isPresModal && <div><label className="label text-xs">Estado</label>
                  <select value={form.estado||'borrador'} onChange={e=>setForm(p=>({...p,estado:e.target.value}))} className="input-field text-sm">
                    {['borrador','enviado','aceptado','rechazado'].map(s=><option key={s} value={s}>{s}</option>)}
                  </select>
                </div>}
              </div>

              {isPresModal && <div><label className="label text-xs">Descripción</label><textarea value={form.descripcion||''} onChange={e=>setForm(p=>({...p,descripcion:e.target.value}))} rows={3} className="input-field text-sm resize-none" placeholder="Descripción de los servicios incluidos en el plan..." /></div>}

              {/* Líneas */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-sm">Líneas</p>
                  <div className="flex gap-2">
                    <select onChange={e=>{if(e.target.value!==''){addPlanLinea(PLANES_SYMBIO[parseInt(e.target.value)]);e.target.value=''}}} className="input-field text-xs py-1 w-48">
                      <option value="">+ Añadir plan SYMBIO</option>
                      {PLANES_SYMBIO.map((p,i)=><option key={i} value={i}>{p.desc} — {p.precio>0?p.precio+'€':'precio libre'}</option>)}
                    </select>
                    <button onClick={addLinea} className="btn-outline btn-sm text-xs"><Plus size={12}/>Línea libre</button>
                  </div>
                </div>
                {detalle.map((d,i)=>(
                  <div key={i} className="grid grid-cols-6 gap-2 mb-2 items-center">
                    <div className="col-span-3"><input value={d.descripcion||''} onChange={e=>updateLinea(i,'descripcion',e.target.value)} className="input-field text-xs py-1" placeholder="Descripción..." /></div>
                    <div><input type="number" step="0.5" value={d.cantidad||1} onChange={e=>updateLinea(i,'cantidad',e.target.value)} className="input-field text-xs py-1" placeholder="Cant." /></div>
                    <div><input type="number" step="0.01" value={d.precioUnitario||0} onChange={e=>updateLinea(i,'precioUnitario',e.target.value)} className="input-field text-xs py-1" placeholder="€" /></div>
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-semibold text-symbio-red">{(parseFloat(d.cantidad||1)*parseFloat(d.precioUnitario||0)).toFixed(2)}€</span>
                      <button onClick={()=>removeLinea(i)} className="text-red-400"><Trash2 size={12}/></button>
                    </div>
                  </div>
                ))}
                {/* Totales */}
                <div className="mt-3 bg-symbio-beige rounded-xl p-3 grid grid-cols-3 gap-3 text-center text-sm">
                  <div><p className="text-xs text-gray-500">Subtotal</p><p className="font-bold">{tots.sub.toFixed(2)} €</p></div>
                  <div><p className="text-xs text-gray-500">IVA (%)</p>
                    <input type="number" step="1" value={form.ivaPorcentaje||21} onChange={e=>setForm(p=>({...p,ivaPorcentaje:e.target.value}))} className="input-field text-xs py-1 text-center w-16 mx-auto" />
                    <p className="text-xs text-gray-400">{tots.iva.toFixed(2)} €</p>
                  </div>
                  <div><p className="text-xs text-gray-500">TOTAL</p><p className="font-bold text-symbio-red text-lg">{tots.total.toFixed(2)} €</p></div>
                </div>
              </div>
              <div><label className="label text-xs">Notas internas</label><textarea value={form.notas||''} onChange={e=>setForm(p=>({...p,notas:e.target.value}))} rows={2} className="input-field text-sm resize-none" /></div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={()=>setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={isPresModal?savePres:saveFac} disabled={saving} className="btn-primary flex-1">{saving?<div className="spinner w-5 h-5"/>:'Guardar'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal informe global */}
      {modalInforme && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">Informe global de facturación</h2>
              <button onClick={() => setModalInforme(false)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="label text-xs">Cliente (opcional)</label>
                <select value={informeCliente} onChange={e => setInformeCliente(e.target.value)} className="input-field text-sm">
                  <option value="">Todos los clientes</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label text-xs">Desde</label>
                  <input type="date" value={informeFechaDesde} onChange={e => setInformeFechaDesde(e.target.value)} className="input-field text-sm" />
                </div>
                <div>
                  <label className="label text-xs">Hasta</label>
                  <input type="date" value={informeFechaHasta} onChange={e => setInformeFechaHasta(e.target.value)} className="input-field text-sm" />
                </div>
              </div>
              <p className="text-xs text-gray-400">Deja las fechas vacías para incluir todos los períodos.</p>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModalInforme(false)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={generarInforme} className="btn-primary flex-1">Generar PDF</button>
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
                ⚠️ Marcará como <strong>cerradas</strong> todas las facturas <strong>pagadas</strong> hasta la fecha seleccionada. Irreversible.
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
