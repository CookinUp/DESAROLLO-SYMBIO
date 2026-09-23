import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, CheckCircle, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, useRestaurants, useServicios, fmtDate, fmtMoney } from './useConsultoria'

export default function TrabajosTab() {
  const [trabajos, setTrabajos] = useState([])
  const [totales, setTotales] = useState({})
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [filterBc, setFilterBc] = useState('')
  const clients = useBusinessClients()
  const restaurants = useRestaurants()
  const servicios = useServicios()

  const load = async () => {
    setLoading(true)
    try {
      const params = filterBc ? `?business_client_id=${filterBc}` : ''
      const r = await api.get(`/consultoria/trabajos${params}`)
      setTrabajos(r.data.trabajos || [])
      setTotales(r.data.totales || {})
    } catch { toast.error('Error cargando trabajos') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterBc])

  const openCreate = () => {
    setForm({ fecha: new Date().toISOString().split('T')[0], cantidad: 1, precioUnitario: 0, ivaPorcentaje: 0, cobrado: false })
    setModal('create')
  }

  const openEdit = async (t) => {
    setForm({ ...t, businessClientId: t.business_client_id, restaurantId: t.restaurant_id, servicioId: t.servicio_id, precioUnitario: t.precio_unitario, ivaPorcentaje: t.iva_porcentaje, fechaCobro: t.fecha_cobro })
    setModal(t.id)
  }

  const save = async () => {
    if (!form.descripcion) { toast.error('La descripción es requerida'); return }
    setSaving(true)
    try {
      if (modal === 'create') await api.post('/consultoria/trabajos', form)
      else await api.put(`/consultoria/trabajos/${modal}`, form)
      toast.success(modal === 'create' ? 'Trabajo registrado' : 'Trabajo actualizado')
      setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este trabajo?')) return
    try { await api.delete(`/consultoria/trabajos/${id}`); toast.success('Eliminado'); load() }
    catch { toast.error('Error eliminando') }
  }

  const sub = (parseFloat(form.cantidad||1)*parseFloat(form.precioUnitario||0))
  const iva = sub*(parseFloat(form.ivaPorcentaje||0)/100)
  const total = sub+iva

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select value={filterBc} onChange={e=>setFilterBc(e.target.value)} className="input-field text-sm w-48">
          <option value="">Todos los clientes</option>
          {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo trabajo</button>
      </div>

      {/* KPIs */}
      {totales && (
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-blue-50 rounded-xl p-3 text-center"><p className="text-xs text-blue-600">Total facturado</p><p className="font-bold text-blue-800">{fmtMoney(totales.total_facturado)}</p></div>
          <div className="bg-green-50 rounded-xl p-3 text-center"><p className="text-xs text-green-600">Cobrado</p><p className="font-bold text-green-800">{fmtMoney(totales.total_cobrado)}</p></div>
          <div className="bg-red-50 rounded-xl p-3 text-center"><p className="text-xs text-red-600">Pendiente</p><p className="font-bold text-red-800">{fmtMoney(totales.total_pendiente)}</p></div>
        </div>
      )}

      {trabajos.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin trabajos registrados</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead><tr><th>Fecha</th><th>Descripción</th><th>Cliente</th><th>Cant.</th><th>Precio/ud</th><th>Total</th><th>Cobrado</th><th></th></tr></thead>
            <tbody>
              {trabajos.map(t => (
                <tr key={t.id}>
                  <td className="text-xs">{fmtDate(t.fecha)}</td>
                  <td className="font-medium">{t.descripcion}</td>
                  <td className="text-xs text-gray-500">{t.business_client_name||'—'}</td>
                  <td className="text-center">{t.cantidad}</td>
                  <td className="text-right">{fmtMoney(t.precio_unitario)}</td>
                  <td className="font-semibold text-symbio-red text-right">{fmtMoney(t.total)}</td>
                  <td className="text-center">
                    {t.cobrado ? <CheckCircle size={14} className="text-green-600 mx-auto" /> : <XCircle size={14} className="text-gray-300 mx-auto" />}
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(t)} className="text-gray-400 hover:text-symbio-red"><Edit2 size={13} /></button>
                      <button onClick={() => del(t.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">{modal === 'create' ? 'Nuevo trabajo' : 'Editar trabajo'}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
              <div><label className="label text-xs">Cliente</label>
                <select value={form.businessClientId||''} onChange={e=>setForm(p=>({...p,businessClientId:e.target.value}))} className="input-field text-sm">
                  <option value="">— Sin cliente —</option>
                  {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div><label className="label text-xs">Servicio</label>
                <select value={form.servicioId||''} onChange={e=>{const s=servicios.find(x=>x.id==e.target.value);setForm(p=>({...p,servicioId:e.target.value,descripcion:s?s.nombre:p.descripcion,precioUnitario:s?s.precio_defecto:p.precioUnitario}))}} className="input-field text-sm">
                  <option value="">— Seleccionar servicio —</option>
                  {servicios.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}
                </select>
              </div>
              <div><label className="label text-xs">Descripción *</label><input value={form.descripcion||''} onChange={e=>setForm(p=>({...p,descripcion:e.target.value}))} className="input-field text-sm" /></div>
              <div className="grid grid-cols-3 gap-2">
                <div><label className="label text-xs">Fecha</label><input type="date" value={form.fecha||''} onChange={e=>setForm(p=>({...p,fecha:e.target.value}))} className="input-field text-sm" /></div>
                <div><label className="label text-xs">Cantidad</label><input type="number" step="0.5" value={form.cantidad||1} onChange={e=>setForm(p=>({...p,cantidad:e.target.value}))} className="input-field text-sm" /></div>
                <div><label className="label text-xs">Precio/ud (€)</label><input type="number" step="0.01" value={form.precioUnitario||0} onChange={e=>setForm(p=>({...p,precioUnitario:e.target.value}))} className="input-field text-sm" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label text-xs">IVA (%)</label><input type="number" step="1" value={form.ivaPorcentaje||0} onChange={e=>setForm(p=>({...p,ivaPorcentaje:e.target.value}))} className="input-field text-sm" /></div>
                <div className="bg-symbio-beige rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Total</p><p className="font-bold text-symbio-red">{total.toFixed(2)} €</p></div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!form.cobrado} onChange={e=>setForm(p=>({...p,cobrado:e.target.checked}))} className="w-4 h-4 accent-symbio-red" /><span className="text-sm">Cobrado</span></label>
                {form.cobrado && <div className="flex-1"><label className="label text-xs">Fecha cobro</label><input type="date" value={form.fechaCobro||''} onChange={e=>setForm(p=>({...p,fechaCobro:e.target.value}))} className="input-field text-sm" /></div>}
              </div>
              <div><label className="label text-xs">Notas</label><textarea value={form.notas||''} onChange={e=>setForm(p=>({...p,notas:e.target.value}))} rows={2} className="input-field text-sm resize-none" /></div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
