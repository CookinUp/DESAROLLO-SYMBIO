import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, fmtDate, fmtMoney } from './useConsultoria'

const CATEGORIAS = [
  'Desplazamiento', 'Dietas', 'Material', 'Formación',
  'Software', 'Comunicación', 'Alojamiento', 'Otros'
]

export default function GastosTab() {
  const [gastos, setGastos] = useState([])
  const [totalGastos, setTotalGastos] = useState(0)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | id
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [filterBc, setFilterBc] = useState('')
  const clients = useBusinessClients()

  const load = async () => {
    setLoading(true)
    try {
      const params = filterBc ? `?business_client_id=${filterBc}` : ''
      const r = await api.get(`/consultoria/gastos${params}`)
      setGastos(r.data.gastos || [])
      setTotalGastos(r.data.total || 0)
    } catch { toast.error('Error cargando gastos') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterBc])

  const openCreate = () => {
    setForm({
      fecha: new Date().toISOString().split('T')[0],
      cantidad: 1,
      precioUnitario: 0,
      businessClientId: filterBc || ''
    })
    setModal('create')
  }

  const openEdit = (g) => {
    setForm({
      ...g,
      businessClientId: g.business_client_id,
      precioUnitario: g.precio_unitario,
    })
    setModal(g.id)
  }

  const calcTotal = () => parseFloat(form.cantidad || 1) * parseFloat(form.precioUnitario || 0)

  const save = async () => {
    if (!form.concepto) { toast.error('El concepto es requerido'); return }
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/consultoria/gastos', form)
        toast.success('Gasto registrado')
      } else {
        await api.put(`/consultoria/gastos/${modal}`, form)
        toast.success('Gasto actualizado')
      }
      setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este gasto?')) return
    try { await api.delete(`/consultoria/gastos/${id}`); toast.success('Eliminado'); load() }
    catch { toast.error('Error eliminando') }
  }

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select value={filterBc} onChange={e => setFilterBc(e.target.value)} className="input-field text-sm w-48">
          <option value="">Todos los clientes</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo gasto</button>
      </div>

      {/* KPI total */}
      {totalGastos > 0 && (
        <div className="bg-orange-50 rounded-xl p-3 text-center inline-block">
          <p className="text-xs text-orange-600">Total gastos{filterBc ? ' (cliente)' : ''}</p>
          <p className="font-bold text-orange-800 text-lg">{fmtMoney(totalGastos)}</p>
        </div>
      )}

      {gastos.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin gastos registrados</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th>Cliente</th>
                <th>Cant.</th>
                <th>Precio/ud</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {gastos.map(g => (
                <tr key={g.id}>
                  <td className="text-xs">{fmtDate(g.fecha)}</td>
                  <td className="font-medium">{g.concepto}</td>
                  <td className="text-xs text-gray-500">{g.business_client_name || '—'}</td>
                  <td className="text-center text-xs">{g.cantidad}</td>
                  <td className="text-right text-xs">{fmtMoney(g.precio_unitario)}</td>
                  <td className="font-semibold text-orange-600">{fmtMoney(g.total)}</td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(g)} className="text-gray-400 hover:text-symbio-red"><Edit2 size={13} /></button>
                      <button onClick={() => del(g.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>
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
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">{modal === 'create' ? 'Nuevo gasto' : 'Editar gasto'}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
              <div>
                <label className="label text-xs">Cliente</label>
                <select value={form.businessClientId || ''} onChange={e => setForm(p => ({ ...p, businessClientId: e.target.value }))} className="input-field text-sm">
                  <option value="">— Sin cliente —</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label text-xs">Concepto *</label>
                <input value={form.concepto || ''} onChange={e => setForm(p => ({ ...p, concepto: e.target.value }))} className="input-field text-sm" placeholder="Descripción del gasto..." list="categorias-list" />
                <datalist id="categorias-list">
                  {CATEGORIAS.map(c => <option key={c} value={c} />)}
                </datalist>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label text-xs">Fecha</label>
                  <input type="date" value={form.fecha || ''} onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="label text-xs">Cantidad</label>
                  <input type="number" step="0.5" min="0" value={form.cantidad || 1} onChange={e => setForm(p => ({ ...p, cantidad: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="label text-xs">Precio/ud (€)</label>
                  <input type="number" step="0.01" min="0" value={form.precioUnitario || 0} onChange={e => setForm(p => ({ ...p, precioUnitario: e.target.value }))} className="input-field text-sm" />
                </div>
              </div>
              <div className="bg-orange-50 rounded-lg p-3 text-center">
                <p className="text-xs text-orange-600">Total</p>
                <p className="font-bold text-orange-700 text-lg">{calcTotal().toFixed(2)} €</p>
              </div>
              <div>
                <label className="label text-xs">Notas</label>
                <textarea value={form.notas || ''} onChange={e => setForm(p => ({ ...p, notas: e.target.value }))} rows={2} className="input-field text-sm resize-none" />
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">
                {saving ? <div className="spinner w-5 h-5" /> : modal === 'create' ? 'Registrar gasto' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}