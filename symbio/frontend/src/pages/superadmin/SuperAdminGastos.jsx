import { useEffect, useState, useCallback } from 'react'
import { Plus, X, Edit2, Trash2, TrendingDown, Filter, Receipt, CheckCircle, XCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'

const CATEGORIAS = [
  { value: 'seguridad_social', label: '🏛️ Seguridad Social', color: 'bg-blue-100 text-blue-800' },
  { value: 'oficina', label: '🏢 Oficina', color: 'bg-gray-100 text-gray-800' },
  { value: 'viajes', label: '✈️ Viajes', color: 'bg-amber-100 text-amber-800' },
  { value: 'tickets', label: '🧾 Tickets / Varios', color: 'bg-orange-100 text-orange-800' },
  { value: 'impuestos', label: '📋 Impuestos', color: 'bg-red-100 text-red-800' },
  { value: 'personal', label: '👥 Personal', color: 'bg-purple-100 text-purple-800' },
  { value: 'marketing', label: '📢 Marketing', color: 'bg-pink-100 text-pink-800' },
  { value: 'otros', label: '⚙️ Otros', color: 'bg-symbio-beige text-gray-700' },
]

const METODOS_PAGO = ['transferencia', 'tarjeta', 'efectivo', 'domiciliacion', 'otro']

const getCatInfo = (val) => CATEGORIAS.find(c => c.value === val) || CATEGORIAS[CATEGORIAS.length - 1]

const fmtMoney = v => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(v || 0)
const fmtDate = d => d ? new Date(d).toLocaleDateString('es-ES') : '-'

// Primer y último día del mes actual
const hoy = new Date()
const primerDiaMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`
const ultimoDiaMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).toISOString().slice(0, 10)
const primerDiaAno = `${hoy.getFullYear()}-01-01`
const ultimoDiaAno = `${hoy.getFullYear()}-12-31`

export default function SuperAdminGastos() {
  const [gastos, setGastos] = useState([])
  const [total, setTotal] = useState(0)
  const [kpis, setKpis] = useState({})
  const [porCategoria, setPorCategoria] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [filterCat, setFilterCat] = useState('')
  const [filterInicio, setFilterInicio] = useState(primerDiaMes)
  const [filterFin, setFilterFin] = useState(ultimoDiaMes)
  const [periodoLabel, setPeriodoLabel] = useState('mes')
  const limit = 20

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm()
  const baseImponible = watch('baseImponible')
  const ivaPorcentaje = watch('ivaPorcentaje')

  // Calcular total automáticamente
  useEffect(() => {
    const base = parseFloat(baseImponible) || 0
    const iva = parseFloat(ivaPorcentaje) || 0
    setValue('total', (base + base * iva / 100).toFixed(2))
  }, [baseImponible, ivaPorcentaje, setValue])

  const load = useCallback(() => {
    setLoading(true)
    api.get('/superadmin/gastos', {
      params: { categoria: filterCat, fecha_inicio: filterInicio, fecha_fin: filterFin, page, limit }
    }).then(r => {
      setGastos(r.data.gastos || [])
      setTotal(r.data.total || 0)
      setKpis(r.data.kpis || {})
      setPorCategoria(r.data.por_categoria || [])
    }).catch(() => toast.error('Error cargando gastos'))
    .finally(() => setLoading(false))
  }, [filterCat, filterInicio, filterFin, page])

  useEffect(() => { load() }, [load])

  const setPeriodo = (tipo) => {
    setPeriodoLabel(tipo)
    if (tipo === 'mes') { setFilterInicio(primerDiaMes); setFilterFin(ultimoDiaMes) }
    if (tipo === 'ano') { setFilterInicio(primerDiaAno); setFilterFin(ultimoDiaAno) }
    if (tipo === 'todo') { setFilterInicio(''); setFilterFin('') }
    setPage(1)
  }

  const openCreate = () => {
    reset({ fecha: hoy.toISOString().slice(0, 10), categoria: 'otros', ivaPorcentaje: 21, deducible: true, metodoPago: 'transferencia' })
    setModal('create')
  }

  const openEdit = (g) => {
    reset({
      fecha: g.fecha?.slice(0, 10) || '',
      categoria: g.categoria,
      concepto: g.concepto,
      proveedor: g.proveedor || '',
      referencia: g.referencia || '',
      baseImponible: g.base_imponible,
      ivaPorcentaje: g.iva_porcentaje,
      total: g.total,
      metodoPago: g.metodo_pago,
      deducible: !!g.deducible,
      notas: g.notas || '',
    })
    setModal(g)
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/superadmin/gastos', data)
        toast.success('Gasto creado')
      } else {
        await api.put(`/superadmin/gastos/${modal.id}`, data)
        toast.success('Gasto actualizado')
      }
      setModal(null); load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const deleteGasto = async (id) => {
    if (!confirm('¿Eliminar este gasto?')) return
    try { await api.delete(`/superadmin/gastos/${id}`); toast.success('Gasto eliminado'); load() }
    catch { toast.error('Error al eliminar') }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-symbio-black flex items-center gap-2">
            <TrendingDown size={24} className="text-symbio-red" />Gastos
          </h1>
          <p className="text-gray-500 text-sm mt-1">Control de gastos de la empresa</p>
        </div>
        <button onClick={openCreate} className="btn-primary"><Plus size={16} />Nuevo gasto</button>
      </div>

      {/* Filtros período */}
      <div className="flex gap-2 flex-wrap items-center">
        {[['mes', 'Este mes'], ['ano', 'Este año'], ['todo', 'Todo']].map(([k, l]) => (
          <button key={k} onClick={() => setPeriodo(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${periodoLabel === k ? 'bg-symbio-red text-white' : 'bg-symbio-beige text-gray-600 hover:bg-symbio-beige-dark'}`}>
            {l}
          </button>
        ))}
        <div className="flex gap-2 ml-2">
          <input type="date" value={filterInicio} onChange={e => { setFilterInicio(e.target.value); setPeriodoLabel('custom'); setPage(1) }} className="input-field w-auto text-xs" />
          <input type="date" value={filterFin} onChange={e => { setFilterFin(e.target.value); setPeriodoLabel('custom'); setPage(1) }} className="input-field w-auto text-xs" />
        </div>
        <select value={filterCat} onChange={e => { setFilterCat(e.target.value); setPage(1) }} className="input-field w-auto text-xs">
          <option value="">Todas las categorías</option>
          {CATEGORIAS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total período', val: fmtMoney(kpis.total_periodo), sub: `${total} gastos` },
          { label: 'Base imponible', val: fmtMoney(kpis.total_base) },
          { label: 'IVA soportado', val: fmtMoney(kpis.total_iva) },
          { label: 'Deducible', val: fmtMoney(kpis.total_deducible) },
        ].map(k => (
          <div key={k.label} className="bg-symbio-beige border border-symbio-beige-dark rounded-xl p-4 text-center">
            <div className="text-lg font-bold text-symbio-black">{k.val}</div>
            <div className="text-xs text-gray-500 mt-1">{k.label}</div>
            {k.sub && <div className="text-xs text-gray-400">{k.sub}</div>}
          </div>
        ))}
      </div>

      {/* Por categoría */}
      {porCategoria.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {porCategoria.map(pc => {
            const cat = getCatInfo(pc.categoria)
            return (
              <div key={pc.categoria} className={`${cat.color} rounded-lg px-3 py-2 flex items-center justify-between`}>
                <span className="text-xs font-semibold">{cat.label}</span>
                <span className="text-xs font-bold">{fmtMoney(pc.total)}</span>
              </div>
            )
          })}
        </div>
      )}

      {/* Listado */}
      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div> :
        gastos.length === 0 ? (
          <div className="card text-center py-16">
            <Receipt size={48} className="mx-auto text-gray-200 mb-4" />
            <p className="text-gray-500">No hay gastos en este período</p>
            <button onClick={openCreate} className="btn-primary btn-sm mt-4 inline-flex"><Plus size={14} />Añadir gasto</button>
          </div>
        ) : (
          <div className="card overflow-hidden p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-symbio-black text-white">
                  <th className="px-4 py-3 text-left text-xs font-semibold">Fecha</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold">Categoría</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold">Concepto</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold">Proveedor</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold">Base</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold">IVA</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold">Total</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold">Deducible</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold">Pago</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {gastos.map((g, i) => {
                  const cat = getCatInfo(g.categoria)
                  return (
                    <tr key={g.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmtDate(g.fecha)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cat.color}`}>{cat.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-symbio-black text-xs">{g.concepto}</div>
                        {g.referencia && <div className="text-xs text-gray-400">Ref: {g.referencia}</div>}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">{g.proveedor || '-'}</td>
                      <td className="px-4 py-3 text-right text-xs">{fmtMoney(g.base_imponible)}</td>
                      <td className="px-4 py-3 text-right text-xs text-gray-500">{g.iva_porcentaje}%</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-symbio-black">{fmtMoney(g.total)}</td>
                      <td className="px-4 py-3 text-center">
                        {g.deducible
                          ? <CheckCircle size={14} className="mx-auto text-green-500" />
                          : <XCircle size={14} className="mx-auto text-gray-300" />}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-xs text-gray-500 capitalize">{g.metodo_pago}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => openEdit(g)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-symbio-black"><Edit2 size={13} /></button>
                          <button onClick={() => deleteGasto(g.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-symbio-red"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {total > limit && (
              <div className="flex justify-center gap-2 p-4 border-t border-gray-100">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-outline btn-sm">Anterior</button>
                <span className="text-xs text-gray-500 self-center">Pág. {page} / {Math.ceil(total / limit)}</span>
                <button disabled={page >= Math.ceil(total / limit)} onClick={() => setPage(p => p + 1)} className="btn-outline btn-sm">Siguiente</button>
              </div>
            )}
          </div>
        )
      }

      {/* Modal crear/editar */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-lg my-4">
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h2 className="font-bold text-symbio-black">{modal === 'create' ? 'Nuevo gasto' : 'Editar gasto'}</h2>
              <button onClick={() => setModal(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Fecha *</label>
                  <input type="date" {...register('fecha', { required: 'Requerido' })} className="input-field" />
                </div>
                <div>
                  <label className="label">Categoría *</label>
                  <select {...register('categoria')} className="input-field">
                    {CATEGORIAS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">Concepto *</label>
                  <input {...register('concepto', { required: 'Requerido' })} className={`input-field ${errors.concepto ? 'input-error' : ''}`} placeholder="Ej: Cuota autónomo octubre 2026" />
                  {errors.concepto && <p className="error-msg">{errors.concepto.message}</p>}
                </div>
                <div>
                  <label className="label">Proveedor</label>
                  <input {...register('proveedor')} className="input-field" placeholder="Ej: TGSS, Amazon..." />
                </div>
                <div>
                  <label className="label">Nº Factura / Referencia</label>
                  <input {...register('referencia')} className="input-field" placeholder="Ej: F-2026-001" />
                </div>
                <div>
                  <label className="label">Base imponible (€) *</label>
                  <input type="number" step="0.01" min="0" {...register('baseImponible', { required: 'Requerido' })} className="input-field" />
                </div>
                <div>
                  <label className="label">IVA (%)</label>
                  <select {...register('ivaPorcentaje')} className="input-field">
                    <option value="0">0% (exento)</option>
                    <option value="4">4% (superreducido)</option>
                    <option value="10">10% (reducido)</option>
                    <option value="21">21% (general)</option>
                  </select>
                </div>
                <div>
                  <label className="label">Total (€)</label>
                  <input type="number" step="0.01" {...register('total')} className="input-field bg-gray-50" readOnly />
                </div>
                <div>
                  <label className="label">Método de pago</label>
                  <select {...register('metodoPago')} className="input-field">
                    {METODOS_PAGO.map(m => <option key={m} value={m} className="capitalize">{m}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="flex items-center gap-3 cursor-pointer bg-symbio-beige rounded-xl p-3">
                    <input type="checkbox" {...register('deducible')} className="w-4 h-4 accent-symbio-red" />
                    <div>
                      <span className="font-semibold text-sm">Gasto deducible</span>
                      <p className="text-xs text-gray-500">Marcar si este gasto es deducible fiscalmente</p>
                    </div>
                  </label>
                </div>
                <div className="col-span-2">
                  <label className="label">Notas</label>
                  <textarea {...register('notas')} rows={2} className="input-field resize-none" placeholder="Observaciones adicionales..." />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
