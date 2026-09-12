import { useState, useEffect } from 'react'
import { Plus, Trash2, Printer, CheckCircle, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, useRestaurants, fmtDate, fmtMoney } from './useConsultoria'

export default function AlbaranesTab() {
  const [albaranes, setAlbaranes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [lineas, setLineas] = useState([])
  const [saving, setSaving] = useState(false)
  const clients = useBusinessClients()
  const restaurants = useRestaurants()

  const load = async () => {
    setLoading(true)
    try { const r = await api.get('/consultoria/albaranes'); setAlbaranes(r.data.albaranes || []) }
    catch { toast.error('Error cargando albaranes') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setForm({ fecha: new Date().toISOString().split('T')[0], ivaPorcentaje: 0 })
    setLineas([])
    setModal('create')
  }

  const addLinea = () => setLineas(p => [...p, { descripcion: '', cantidad: 1, precioUnitario: 0 }])
  const updateLinea = (i, f, v) => setLineas(p => { const n=[...p]; n[i]={...n[i],[f]:v}; return n })
  const removeLinea = (i) => setLineas(p => p.filter((_,idx)=>idx!==i))

  const calcTotales = () => {
    const sub = lineas.reduce((s,l) => s + (parseFloat(l.cantidad||1)*parseFloat(l.precioUnitario||0)), 0)
    const iva = sub*(parseFloat(form.ivaPorcentaje||0)/100)
    return { subtotal: sub, ivaImporte: iva, total: sub+iva }
  }

  const save = async () => {
    setSaving(true)
    try {
      const totales = calcTotales()
      await api.post('/consultoria/albaranes', { ...form, ...totales, lineas })
      toast.success('Albarán creado'); setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este albarán?')) return
    try { await api.delete(`/consultoria/albaranes/${id}`); toast.success('Eliminado'); load() }
    catch { toast.error('Error eliminando') }
  }

  const totales = calcTotales()

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo albarán</button>
      </div>

      {albaranes.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin albaranes</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead><tr><th>Nº</th><th>Fecha</th><th>Cliente</th><th>Total</th><th>Facturado</th><th></th></tr></thead>
            <tbody>
              {albaranes.map(a => (
                <tr key={a.id}>
                  <td className="font-mono text-xs text-gray-500">{a.numero}</td>
                  <td className="text-xs">{fmtDate(a.fecha)}</td>
                  <td className="text-xs text-gray-500">{a.business_client_name||'—'}</td>
                  <td className="font-semibold text-symbio-red">{fmtMoney(a.total)}</td>
                  <td className="text-center">{a.facturado ? <CheckCircle size={14} className="text-green-600 mx-auto" /> : <XCircle size={14} className="text-gray-300 mx-auto" />}</td>
                  <td>
                    <div className="flex gap-1">
                      {!a.facturado && <button onClick={() => del(a.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">Nuevo albarán</h2>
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
              </div>
              <div><label className="label text-xs">Descripción</label><textarea value={form.descripcion||''} onChange={e=>setForm(p=>({...p,descripcion:e.target.value}))} rows={2} className="input-field text-sm resize-none" /></div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-sm">Líneas</p>
                  <button onClick={addLinea} className="btn-outline btn-sm text-xs"><Plus size={12} />Añadir</button>
                </div>
                {lineas.map((l,i) => (
                  <div key={i} className="grid grid-cols-5 gap-2 mb-2">
                    <div className="col-span-2"><input value={l.descripcion||''} onChange={e=>updateLinea(i,'descripcion',e.target.value)} className="input-field text-xs py-1" placeholder="Descripción..." /></div>
                    <div><input type="number" step="0.5" value={l.cantidad||1} onChange={e=>updateLinea(i,'cantidad',e.target.value)} className="input-field text-xs py-1" placeholder="Cant." /></div>
                    <div><input type="number" step="0.01" value={l.precioUnitario||0} onChange={e=>updateLinea(i,'precioUnitario',e.target.value)} className="input-field text-xs py-1" placeholder="Precio" /></div>
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-semibold">{(parseFloat(l.cantidad||1)*parseFloat(l.precioUnitario||0)).toFixed(2)}€</span>
                      <button onClick={()=>removeLinea(i)} className="text-red-400"><Trash2 size={12} /></button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-3 bg-symbio-beige rounded-xl p-3 text-center text-sm">
                <div><p className="text-xs text-gray-500">Subtotal</p><p className="font-bold">{totales.subtotal.toFixed(2)} €</p></div>
                <div><p className="text-xs text-gray-500">IVA (%)</p>
                  <input type="number" step="1" value={form.ivaPorcentaje||0} onChange={e=>setForm(p=>({...p,ivaPorcentaje:e.target.value}))} className="input-field text-xs py-1 text-center w-16 mx-auto" />
                </div>
                <div><p className="text-xs text-gray-500">TOTAL</p><p className="font-bold text-symbio-red">{totales.total.toFixed(2)} €</p></div>
              </div>
              <div><label className="label text-xs">Notas</label><textarea value={form.notas||''} onChange={e=>setForm(p=>({...p,notas:e.target.value}))} rows={2} className="input-field text-sm resize-none" /></div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Crear albarán'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
