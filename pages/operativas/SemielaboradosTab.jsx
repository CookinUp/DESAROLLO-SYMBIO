import { useEffect, useState, useCallback } from 'react'
import { Plus, X, Save, RefreshCw, AlertTriangle, CheckCircle, Clock, TrendingDown, Package, Snowflake, Thermometer, Archive, ChevronDown, ChevronUp, BarChart2, Printer, FileSpreadsheet, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'

const UBICACIONES = [
  { value: 'camara', label: 'Cámara', icon: Thermometer, color: 'text-blue-600', bg: 'bg-blue-50' },
  { value: 'congelador', label: 'Congelador', icon: Snowflake, color: 'text-cyan-600', bg: 'bg-cyan-50' },
  { value: 'almacen_seco', label: 'Almacén seco', icon: Archive, color: 'text-amber-600', bg: 'bg-amber-50' },
]

const PRIORIDAD_CONFIG = {
  critica: { label: 'Crítico', color: 'text-red-700', bg: 'bg-red-100', icon: AlertTriangle },
  alta:    { label: 'Producir', color: 'text-orange-700', bg: 'bg-orange-100', icon: TrendingDown },
  media:   { label: 'Caducidad', color: 'text-yellow-700', bg: 'bg-yellow-100', icon: Clock },
  ok:      { label: 'OK', color: 'text-green-700', bg: 'bg-green-50', icon: CheckCircle },
}

function AlertaBadge({ diasCad, stockActual, stockMin }) {
  if (diasCad !== null && diasCad <= 0) return <span className="badge bg-red-200 text-red-800 text-xs font-bold">🚨 CADUCADO</span>
  if (diasCad !== null && diasCad <= 2) return <span className="badge bg-red-100 text-red-700 text-xs">⚠️ Cad. {diasCad}d</span>
  if (diasCad !== null && diasCad <= 5) return <span className="badge bg-yellow-100 text-yellow-700 text-xs">⏰ Cad. {diasCad}d</span>
  if (diasCad !== null && diasCad <= 10) return <span className="badge bg-amber-50 text-amber-700 text-xs">📅 Cad. {diasCad}d</span>
  if (stockMin > 0 && stockActual <= stockMin) return <span className="badge bg-orange-100 text-orange-700 text-xs">📉 Stock bajo</span>
  return null
}

export default function SemielaboradosTab({ restaurantId, cartaId }) {
  const { user } = useAuthStore()
  const canEdit = user?.role === 'admin' || user?.role === 'chef'

  const [activeView, setActiveView] = useState('inventario') // inventario | agenda | cierres
  const [cierres, setCierres] = useState([])
  const [showCierre, setShowCierre] = useState(false)
  const [savingCierre, setSavingCierre] = useState(false)
  const [cierreForm, setCierreForm] = useState({ tipo: 'mensual', fechaCierre: new Date().toISOString().split('T')[0], fechaInicio: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0], notas: '' })
  const [stock, setStock] = useState([])
  const [agenda, setAgenda] = useState([])
  const [alertas, setAlertas] = useState({ caducidad: 0, stock_bajo: 0 })
  const [loading, setLoading] = useState(true)
  const [filterUbicacion, setFilterUbicacion] = useState('')
  const [filterAlerta, setFilterAlerta] = useState('')
  const [search, setSearch] = useState('')

  // Modales
  const [showEntrada, setShowEntrada] = useState(false)
  const [showConsumo, setShowConsumo] = useState(null) // stock item
  const [showAjuste, setShowAjuste] = useState(null)
  const [showMovimientos, setShowMovimientos] = useState(null)
  const [movimientos, setMovimientos] = useState([])
  const [saving, setSaving] = useState(false)

  // Form entrada
  const [entrada, setEntrada] = useState({ baseRecipeId: '', cantidad: '', ubicacion: 'camara', fechaProduccion: new Date().toISOString().split('T')[0], fechaCaducidad: '', cantidadMinima: '', lote: '', notas: '' })
  const [recetaSearch, setRecetaSearch] = useState('')
  const [recetaSuggestions, setRecetaSuggestions] = useState([])
  const [recetaSelected, setRecetaSelected] = useState(null)
  const [recetasBase, setRecetasBase] = useState([])

  // Form consumo
  const [consumoCantidad, setConsumoCantidad] = useState('')
  const [ajusteData, setAjusteData] = useState({ cantidad: '', motivo: '' })

  const loadCierres = useCallback(async () => {
    if (!restaurantId) return
    try {
      const r = await api.get('/semielaborados/cierre', { params: { restaurant_id: restaurantId } })
      setCierres(r.data.cierres || [])
    } catch {}
  }, [restaurantId])

  const generarCierre = async () => {
    setSavingCierre(true)
    try {
      const r = await api.post('/semielaborados/cierre', { ...cierreForm, restaurantId })
      toast.success(`Cierre generado — Valor total: ${parseFloat(r.data.total_valor).toFixed(2)} €`)
      setShowCierre(false)
      loadCierres()
    } catch (e) { toast.error(e.response?.data?.error || 'Error generando cierre') }
    finally { setSavingCierre(false) }
  }

  const openCierrePdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/semielaborados/cierre-pdf/${id}?token=${token}`, '_blank')
  }


  const exportFile = (type) => {
    const token = localStorage.getItem('accessToken')
    if (!restaurantId) { toast.error('No hay restaurante asignado'); return }
    if (!token) { toast.error('Sesión expirada'); return }
    const form = document.createElement('form')
    form.method = 'GET'
    form.action = `/api/semielaborados/export-${type}`
    if (type === 'pdf') form.target = '_blank'
    const addField = (n, v) => { const i = document.createElement('input'); i.type='hidden'; i.name=n; i.value=v; form.appendChild(i) }
    addField('restaurant_id', restaurantId)
    addField('token', token)
    document.body.appendChild(form)
    form.submit()
    setTimeout(() => { if (document.body.contains(form)) document.body.removeChild(form) }, 2000)
  }

  const exportExcel = () => exportFile('excel')
  const exportPdf = () => exportFile('pdf')


  const loadStock = useCallback(async () => {
    setLoading(true)
    try {
      const params = { ubicacion: filterUbicacion, search, alertas: filterAlerta }
      if (restaurantId) params.restaurant_id = restaurantId
      const r = await api.get('/semielaborados', { params })
      const newStock = r.data.stock || []
      const newAlertas = r.data.alertas || { caducidad: 0, stock_bajo: 0 }
      setStock(newStock)
      setAlertas(newAlertas)
      // Si hay items bajo mínimo pero sin alertas → generar alertas automáticamente
      if ((newAlertas.stock_bajo === 0 || newAlertas.caducidad === 0) && newStock.some(s => s.cantidad_minima > 0 && s.cantidad_disponible <= s.cantidad_minima)) {
        try {
          await api.post('/push/generar-alertas', {})
          // Recargar alertas de la campana
          window.dispatchEvent(new CustomEvent('stock-alerta'))
        } catch {}
      }
    } catch { toast.error('Error cargando inventario') }
    finally { setLoading(false) }
  }, [restaurantId, filterUbicacion, search, filterAlerta])

  const loadAgenda = useCallback(async () => {
    if (!restaurantId) return
    try {
      const r = await api.get('/semielaborados/agenda', { params: { restaurant_id: restaurantId, carta_id: cartaId || '' } })
      setAgenda(r.data.agenda || [])
    } catch {}
  }, [restaurantId, cartaId])

  const loadRecetasBase = async () => {
    try {
      // Si hay carta activa, cargar recetas de esa carta; si no, todas del cliente
      if (cartaId) {
        const r = await api.get('/semielaborados/producciones-carta', { params: { carta_id: cartaId, restaurant_id: restaurantId || '' } })
        setRecetasBase((r.data.producciones || []).map(p => ({ id: p.id, name: p.name, net_quantity: p.net_quantity, net_unit: p.net_unit })))
      } else {
        const r = await api.get('/base-recipes', { params: { limit: 200 } })
        setRecetasBase(r.data.recipes || [])
      }
    } catch {}
  }

  const handleRecetaSearch = (val) => {
    setRecetaSearch(val)
    setRecetaSelected(null)
    setEntrada(p => ({ ...p, baseRecipeId: '' }))
    if (val.length >= 2) {
      const filtered = recetasBase.filter(r => r.name.toLowerCase().includes(val.toLowerCase())).slice(0, 10)
      setRecetaSuggestions(filtered)
    } else {
      setRecetaSuggestions([])
    }
  }

  const selectReceta = (r) => {
    setRecetaSelected(r)
    setRecetaSearch(r.name)
    setRecetaSuggestions([])
    setEntrada(p => ({ ...p, baseRecipeId: r.id, cantidad: r.net_quantity || p.cantidad }))
  }

  useEffect(() => { loadStock() }, [loadStock])
  useEffect(() => { if (activeView === 'agenda') loadAgenda() }, [activeView, loadAgenda])
  useEffect(() => { if (activeView === 'cierres') loadCierres() }, [activeView, loadCierres])

  const registrarEntrada = async () => {
    if (!entrada.baseRecipeId || !entrada.cantidad) { toast.error('Receta y cantidad son requeridas'); return }
    setSaving(true)
    try {
      await api.post('/semielaborados', { ...entrada, restaurantId })
      toast.success('Producción registrada en inventario')
      // Disparar evento para actualizar alertas (puede que se haya superado el mínimo)
      window.dispatchEvent(new CustomEvent('stock-alerta'))
      setShowEntrada(false)
      setEntrada({ baseRecipeId: '', cantidad: '', ubicacion: 'camara', fechaProduccion: new Date().toISOString().split('T')[0], fechaCaducidad: '', cantidadMinima: '', lote: '', notas: '' })
      setRecetaSearch('')
      setRecetaSelected(null)
      setRecetaSuggestions([])
      loadStock()
    } catch (e) { toast.error(e.response?.data?.error || 'Error registrando producción') }
    finally { setSaving(false) }
  }

  const registrarConsumo = async () => {
    if (!consumoCantidad || parseFloat(consumoCantidad) <= 0) { toast.error('Indica la cantidad a consumir'); return }
    setSaving(true)
    try {
      const r = await api.post('/semielaborados/consumo', { stockId: showConsumo.id, cantidad: parseFloat(consumoCantidad), motivo: 'Consumo diario' })
      toast.success('Consumo registrado')
      // Si hay alerta de stock bajo → disparar evento para actualizar campana
      if (r?.data?.alerta_stock) {
        window.dispatchEvent(new CustomEvent('stock-alerta'))
        toast('⚠️ Stock bajo del mínimo', { icon: '🔔', duration: 4000 })
      } else {
        // Actualizar campana de todas formas por si se superó el mínimo
        window.dispatchEvent(new CustomEvent('stock-alerta'))
      }
      setShowConsumo(null); setConsumoCantidad('')
      loadStock()
    } catch (e) { toast.error(e.response?.data?.error || 'Error registrando consumo') }
    finally { setSaving(false) }
  }

  const registrarAjuste = async () => {
    if (!ajusteData.cantidad) { toast.error('Indica la cantidad'); return }
    setSaving(true)
    try {
      const payload = { ajuste: parseFloat(ajusteData.cantidad), motivo: ajusteData.motivo || 'Ajuste manual' }
      if (ajusteData.cantidadMinima !== undefined && ajusteData.cantidadMinima !== '') payload.cantidadMinima = parseFloat(ajusteData.cantidadMinima)
      await api.put(`/semielaborados/${showAjuste.id}`, payload)
      toast.success('Stock ajustado')
      setShowAjuste(null); setAjusteData({ cantidad: '', motivo: '' })
      loadStock()
    } catch (e) { toast.error(e.response?.data?.error || 'Error') }
    finally { setSaving(false) }
  }

  const verMovimientos = async (item) => {
    setShowMovimientos(item)
    try {
      const r = await api.get(`/semielaborados/${item.id}`)
      setMovimientos(r.data.movimientos || [])
    } catch {}
  }

  const eliminarStock = async (id) => {
    if (!confirm('¿Eliminar este registro de stock?')) return
    try { await api.delete(`/semielaborados/${id}`); toast.success('Eliminado'); loadStock() } catch { toast.error('Error') }
  }

  const fmt3 = (v) => parseFloat(v || 0).toFixed(3)

  return (
    <div className="space-y-4">
      {/* Tabs inventario / agenda */}
      <div className="flex gap-2 border-b">
        <button onClick={() => setActiveView('inventario')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${activeView === 'inventario' ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500'}`}>
          📦 Inventario
          {(alertas.caducidad > 0 || alertas.stock_bajo > 0) && <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-1.5">{alertas.caducidad + alertas.stock_bajo}</span>}
        </button>
        <button onClick={() => setActiveView('agenda')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${activeView === 'agenda' ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500'}`}>
          📋 Agenda de producción
        </button>
        <button onClick={() => setActiveView('cierres')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${activeView === 'cierres' ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500'}`}>
          📊 Cierres
        </button>
      </div>

      {/* ── INVENTARIO ── */}
      {activeView === 'inventario' && (
        <div className="space-y-3">
          {/* Alertas */}
          {(alertas.caducidad > 0 || alertas.stock_bajo > 0) && (
            <div className="grid grid-cols-2 gap-2">
              {alertas.caducidad > 0 && <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2 cursor-pointer" onClick={() => setFilterAlerta(filterAlerta === 'caducidad' ? '' : 'caducidad')}>
                <AlertTriangle size={16} className="text-red-600 flex-shrink-0"/>
                <div><p className="text-xs font-bold text-red-700">{alertas.caducidad} próximos a caducar</p><p className="text-xs text-red-500">En los próximos 5 días</p></div>
              </div>}
              {alertas.stock_bajo > 0 && <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 flex items-center gap-2 cursor-pointer" onClick={() => setFilterAlerta(filterAlerta === 'stock' ? '' : 'stock')}>
                <TrendingDown size={16} className="text-orange-600 flex-shrink-0"/>
                <div><p className="text-xs font-bold text-orange-700">{alertas.stock_bajo} con stock bajo</p><p className="text-xs text-orange-500">Por debajo del mínimo</p></div>
              </div>}
            </div>
          )}

          {/* Filtros y acciones */}
          <div className="flex flex-wrap gap-2 items-center">
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..." className="input-field text-sm w-40"/>
            <select value={filterUbicacion} onChange={e => setFilterUbicacion(e.target.value)} className="input-field text-sm w-36">
              <option value="">Todas las ubicaciones</option>
              {UBICACIONES.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
            </select>
            {filterAlerta && <button onClick={() => setFilterAlerta('')} className="text-xs text-red-600 hover:underline">✕ Quitar filtro alerta</button>}
            <button onClick={loadStock} className="btn-secondary btn-sm flex items-center gap-1"><RefreshCw size={12}/>Actualizar</button>
            <div className="flex gap-1 ml-auto">
              <button onClick={exportExcel} className="btn-secondary btn-sm flex items-center gap-1" title="Exportar Excel"><FileSpreadsheet size={13}/>Excel</button>
              <button onClick={exportPdf} className="btn-secondary btn-sm flex items-center gap-1" title="Exportar PDF"><FileText size={13}/>PDF</button>
              {canEdit && <button onClick={() => { loadRecetasBase(); setShowEntrada(true) }} className="btn-primary btn-sm flex items-center gap-1"><Plus size={13}/>Registrar producción</button>}
            </div>
          </div>

          {/* Lista de stock */}
          {loading ? <div className="flex justify-center py-8"><div className="spinner w-7 h-7"/></div> :
          stock.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <Package size={40} className="mx-auto mb-2 opacity-30"/>
              <p className="text-sm">Sin stock registrado</p>
              {canEdit && <button onClick={() => { loadRecetasBase(); setShowEntrada(true) }} className="btn-primary btn-sm mt-3 inline-flex"><Plus size={13}/>Registrar primera producción</button>}
            </div>
          ) : (
            <div className="space-y-2">
              {stock.map(item => {
                const ub = UBICACIONES.find(u => u.value === item.ubicacion) || UBICACIONES[0]
                const UbIcon = ub.icon
                const pctStock = item.cantidad_minima > 0 ? (item.cantidad_disponible / item.cantidad_minima) * 100 : 200
                return (
                  <div key={item.id} className={`bg-white rounded-xl border-2 p-3 ${item.dias_caducidad !== null && item.dias_caducidad <= 0 ? 'border-red-500 bg-red-50' : item.dias_caducidad !== null && item.dias_caducidad <= 2 ? 'border-red-300' : item.dias_caducidad !== null && item.dias_caducidad <= 5 ? 'border-yellow-300' : item.dias_caducidad !== null && item.dias_caducidad <= 10 ? 'border-amber-200' : item.cantidad_minima > 0 && item.cantidad_disponible < item.cantidad_minima ? 'border-red-400' : item.cantidad_minima > 0 && item.cantidad_disponible < item.cantidad_minima * 1.5 ? 'border-orange-300' : 'border-gray-100'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm">{item.nombre}</p>
                          <AlertaBadge diasCad={item.dias_caducidad} stockActual={item.cantidad_disponible} stockMin={item.cantidad_minima}/>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                          <span className={`flex items-center gap-1 ${ub.color}`}><UbIcon size={11}/>{ub.label}</span>
                          {item.fecha_caducidad && <span>Cad: {new Date(item.fecha_caducidad).toLocaleDateString('es-ES')}</span>}
                          {item.lote && <span>Lote: {item.lote}</span>}
                        </div>
                        <div className="mt-2">
                            <div className="flex justify-between text-xs text-gray-400 mb-0.5">
                              <span>Stock: {fmt3(item.cantidad_disponible)} {item.unidad}</span>
                              {item.cantidad_minima > 0 && <span>Mín: {fmt3(item.cantidad_minima)} {item.unidad}</span>}
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              {item.cantidad_minima > 0 ? (
                                <div className={`h-full rounded-full ${pctStock < 100 ? 'bg-red-500' : pctStock < 150 ? 'bg-orange-400' : pctStock < 200 ? 'bg-yellow-400' : 'bg-green-500'}`} style={{width:`${Math.min(100,pctStock)}%`}}/>
                              ) : (
                                <div className="h-full rounded-full bg-green-400" style={{width:'100%'}}/>
                              )}
                            </div>
                          </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xl font-bold text-symbio-black">{fmt3(item.cantidad_disponible)}</p>
                        <p className="text-xs text-gray-400">{item.unidad}</p>
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex gap-1 mt-2 pt-2 border-t border-gray-50">
                        <button onClick={() => { setShowConsumo(item); setConsumoCantidad('') }} className="btn-secondary btn-sm text-xs flex-1">Consumo</button>
                        <button onClick={() => { setShowAjuste(item); setAjusteData({ cantidad: fmt3(item.cantidad_disponible), motivo: '', cantidadMinima: fmt3(item.cantidad_minima) }) }} className="btn-outline btn-sm text-xs flex-1">Ajustar/Mín.</button>
                        <button onClick={() => verMovimientos(item)} className="btn-secondary btn-sm text-xs"><BarChart2 size={12}/></button>
                        <button onClick={() => eliminarStock(item.id)} className="btn-danger btn-sm text-xs"><X size={12}/></button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── AGENDA DE PRODUCCIÓN ── */}
      {activeView === 'agenda' && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500">Basada en el stock actual vs. mínimos configurados{cartaId ? ' para la carta activa' : ''}.</p>
          {agenda.length === 0 ? (
            <div className="text-center py-10 text-gray-400 text-sm">Sin datos de agenda. Configura stocks mínimos en el inventario.</div>
          ) : agenda.map(item => {
            const prio = PRIORIDAD_CONFIG[item.prioridad] || PRIORIDAD_CONFIG.ok
            const PrioIcon = prio.icon
            return (
              <div key={item.base_recipe_id} className={`rounded-xl border p-3 ${item.prioridad === 'critica' ? 'border-red-300 bg-red-50' : item.prioridad === 'alta' ? 'border-orange-200 bg-orange-50' : item.prioridad === 'media' ? 'border-yellow-200 bg-yellow-50' : 'border-gray-100 bg-white'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm">{item.nombre}</p>
                      <span className={`badge text-xs ${prio.bg} ${prio.color} flex items-center gap-1`}><PrioIcon size={10}/>{prio.label}</span>
                    </div>
                    <div className="flex gap-3 text-xs text-gray-500 mt-1">
                      <span>Stock: <strong>{parseFloat(item.stock_actual).toFixed(3)} {item.net_unit}</strong></span>
                      {item.stock_minimo > 0 && <span>Mín: {parseFloat(item.stock_minimo).toFixed(3)} {item.net_unit}</span>}
                      {item.dias_caducidad !== null && <span className={item.dias_caducidad <= 2 ? 'text-red-600 font-bold' : 'text-yellow-600'}>Cad: {item.dias_caducidad}d</span>}
                    </div>
                  </div>
                  {item.necesita_produccion && canEdit && (
                    <button onClick={() => {
                      // Cargar directamente la receta seleccionada sin necesidad de buscar
                      setRecetaSearch(item.nombre)
                      setRecetaSelected({ id: item.base_recipe_id, name: item.nombre, net_quantity: item.net_quantity, net_unit: item.net_unit })
                      setEntrada(p => ({ ...p, baseRecipeId: item.base_recipe_id, cantidad: item.net_quantity || '', unidad: item.net_unit || '' }))
                      setShowEntrada(true)
                    }}
                      className="btn-primary btn-sm text-xs flex-shrink-0"><Plus size={12}/>Producir</button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── CIERRES ── */}
      {activeView === 'cierres' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Resúmenes de inventario con valor económico del stock final.</p>
            {canEdit && <button onClick={() => setShowCierre(true)} className="btn-primary btn-sm flex items-center gap-1"><Plus size={13}/>Generar cierre</button>}
          </div>
          {cierres.length === 0 ? (
            <div className="text-center py-10 text-gray-400 text-sm">Sin cierres registrados</div>
          ) : (
            <div className="space-y-2">
              {cierres.map(c => {
                const tipoLabel = { mensual: '📅 Mensual', temporada: '🌊 Temporada', anual: '📆 Anual' }[c.tipo] || c.tipo
                const items = JSON.parse(c.items_json || '[]')
                return (
                  <div key={c.id} className="bg-white rounded-xl border border-gray-100 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{tipoLabel}</span>
                          <span className="badge-gray text-xs">{new Date(c.fecha_cierre).toLocaleDateString('es-ES')}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Período: {c.fecha_inicio_periodo ? new Date(c.fecha_inicio_periodo).toLocaleDateString('es-ES') : '—'} → {new Date(c.fecha_cierre).toLocaleDateString('es-ES')}
                        </p>
                        <div className="flex gap-4 mt-2 text-xs">
                          <span className="text-gray-500">{items.length} productos</span>
                          <span className="text-green-600">↑ {parseFloat(c.total_entradas_periodo).toFixed(3)}</span>
                          <span className="text-red-600">↓ {parseFloat(c.total_salidas_periodo).toFixed(3)}</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xl font-bold text-symbio-black">{parseFloat(c.total_valor).toFixed(2)} €</p>
                        <p className="text-xs text-gray-400">valor stock</p>
                        <div className="flex gap-1 mt-1">
                          <button onClick={() => openCierrePdf(c.id)} className="btn-outline btn-sm text-xs flex items-center gap-1"><Printer size={11}/>PDF</button>
                          <button onClick={async () => { if(!confirm('¿Eliminar este cierre?')) return; try { await api.delete(`/semielaborados/cierre/${c.id}`); loadCierres(); toast.success('Cierre eliminado') } catch { toast.error('Error') } }} className="btn-danger btn-sm text-xs"><X size={11}/></button>
                        </div>
                      </div>
                    </div>
                    {c.notas && <p className="text-xs text-gray-500 mt-2 italic">{c.notas}</p>}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal generar cierre */}
      {showCierre && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">Generar cierre de inventario</h3>
              <button onClick={() => setShowCierre(false)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="label">Tipo de cierre</label>
                <div className="grid grid-cols-3 gap-2">
                  {[['mensual','📅 Mensual'],['temporada','🌊 Temporada'],['anual','📆 Anual']].map(([v,l]) => (
                    <label key={v} className="cursor-pointer">
                      <input type="radio" value={v} checked={cierreForm.tipo === v} onChange={() => setCierreForm(p => ({ ...p, tipo: v }))} className="sr-only peer"/>
                      <div className="border-2 border-gray-200 peer-checked:border-symbio-red rounded-xl p-2 text-center text-sm transition-colors">{l}</div>
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Inicio del período</label>
                  <input type="date" value={cierreForm.fechaInicio} onChange={e => setCierreForm(p => ({ ...p, fechaInicio: e.target.value }))} className="input-field text-sm"/></div>
                <div><label className="label text-xs">Fecha de cierre</label>
                  <input type="date" value={cierreForm.fechaCierre} onChange={e => setCierreForm(p => ({ ...p, fechaCierre: e.target.value }))} className="input-field text-sm"/></div>
              </div>
              <div><label className="label text-xs">Notas</label>
                <textarea value={cierreForm.notas} onChange={e => setCierreForm(p => ({ ...p, notas: e.target.value }))} rows={2} className="input-field text-sm resize-none" placeholder="Ej: Cierre por fin de temporada de verano..."/></div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700">
                📊 Se calculará el valor económico de todo el stock actual usando el coste por unidad de cada receta base.
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowCierre(false)} className="btn-secondary flex-1">Cancelar</button>
                <button onClick={generarCierre} disabled={savingCierre} className="btn-primary flex-1">
                  {savingCierre ? <div className="spinner w-4 h-4"/> : null}Generar cierre
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal registrar producción */}
      {showEntrada && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md my-4">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">Registrar producción</h3>
              <button onClick={() => setShowEntrada(false)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="relative"><label className="label text-xs">Receta base *</label>
                <input
                  value={recetaSearch}
                  onChange={e => handleRecetaSearch(e.target.value)}
                  onBlur={() => setTimeout(() => setRecetaSuggestions([]), 150)}
                  placeholder="Escribe para buscar receta..."
                  className={`input-field text-sm ${recetaSelected ? 'border-green-400' : ''}`}
                  autoComplete="off"
                />
                {recetaSuggestions.length > 0 && (
                  <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-symbio-lg overflow-hidden max-h-48 overflow-y-auto">
                    {recetaSuggestions.map(r => (
                      <button key={r.id} type="button" onMouseDown={() => selectReceta(r)}
                        className="w-full text-left px-3 py-2 hover:bg-symbio-beige text-sm border-b border-gray-50 last:border-0 flex items-center justify-between">
                        <span className="font-medium">{r.name}</span>
                        {r.net_quantity > 0 && <span className="text-xs text-gray-400">{parseFloat(r.net_quantity).toFixed(3)} {r.net_unit}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {recetaSelected && <p className="text-xs text-green-600 mt-0.5">✓ {recetaSelected.name}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Cantidad producida *</label>
                  <input type="number" step="0.001" value={entrada.cantidad} onChange={e => setEntrada(p => ({ ...p, cantidad: e.target.value }))} className="input-field text-sm"/></div>
                <div><label className="label text-xs">Ubicación</label>
                  <select value={entrada.ubicacion} onChange={e => setEntrada(p => ({ ...p, ubicacion: e.target.value }))} className="input-field text-sm">
                    {UBICACIONES.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                  </select></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Fecha producción</label>
                  <input type="date" value={entrada.fechaProduccion} onChange={e => setEntrada(p => ({ ...p, fechaProduccion: e.target.value }))} className="input-field text-sm"/></div>
                <div><label className="label text-xs">Fecha caducidad</label>
                  <input type="date" value={entrada.fechaCaducidad} onChange={e => setEntrada(p => ({ ...p, fechaCaducidad: e.target.value }))} className="input-field text-sm"/></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Stock mínimo (alerta)</label>
                  <input type="number" step="0.001" value={entrada.cantidadMinima} onChange={e => setEntrada(p => ({ ...p, cantidadMinima: e.target.value }))} className="input-field text-sm" placeholder="0"/></div>
                <div><label className="label text-xs">Nº de lote</label>
                  <input value={entrada.lote} onChange={e => setEntrada(p => ({ ...p, lote: e.target.value }))} className="input-field text-sm"/></div>
              </div>
              <div><label className="label text-xs">Notas</label>
                <textarea value={entrada.notas} onChange={e => setEntrada(p => ({ ...p, notas: e.target.value }))} rows={2} className="input-field text-sm resize-none"/></div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowEntrada(false)} className="btn-secondary flex-1">Cancelar</button>
                <button onClick={registrarEntrada} disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-4 h-4"/> : <Save size={14}/>}Registrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal consumo */}
      {showConsumo && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-sm">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">Registrar consumo</h3>
              <button onClick={() => setShowConsumo(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="bg-symbio-beige rounded-xl p-3">
                <p className="font-semibold text-sm">{showConsumo.nombre}</p>
                <p className="text-xs text-gray-500 mt-1">Disponible: <strong>{fmt3(showConsumo.cantidad_disponible)} {showConsumo.unidad}</strong></p>
              </div>
              <div><label className="label text-xs">Cantidad a consumir ({showConsumo.unidad})</label>
                <input type="number" step="0.001" max={showConsumo.cantidad_disponible} value={consumoCantidad} onChange={e => setConsumoCantidad(e.target.value)} className="input-field" autoFocus/></div>
              {consumoCantidad && <p className="text-xs text-gray-500">Quedará: <strong>{Math.max(0, parseFloat(showConsumo.cantidad_disponible) - parseFloat(consumoCantidad || 0)).toFixed(3)} {showConsumo.unidad}</strong></p>}
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowConsumo(null)} className="btn-secondary flex-1">Cancelar</button>
                <button onClick={registrarConsumo} disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-4 h-4"/> : null}Registrar consumo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal ajuste */}
      {showAjuste && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-sm">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">Ajustar stock</h3>
              <button onClick={() => setShowAjuste(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm text-gray-600">Introduce la cantidad real disponible de <strong>{showAjuste.nombre}</strong></p>
              <div><label className="label text-xs">Cantidad real ({showAjuste.unidad})</label>
                <input type="number" step="0.001" value={ajusteData.cantidad} onChange={e => setAjusteData(p => ({ ...p, cantidad: e.target.value }))} className="input-field" autoFocus/></div>
              <div><label className="label text-xs">Motivo del ajuste</label>
                <input value={ajusteData.motivo} onChange={e => setAjusteData(p => ({ ...p, motivo: e.target.value }))} className="input-field text-sm" placeholder="Ej: Inventario físico, merma..."/></div>
              <div><label className="label text-xs">Stock mínimo (alerta) — {showAjuste?.unidad}</label>
                <input type="number" step="0.001" value={ajusteData.cantidadMinima ?? showAjuste?.cantidad_minima ?? ''} onChange={e => setAjusteData(p => ({ ...p, cantidadMinima: e.target.value }))} className="input-field text-sm" placeholder="0 = sin alerta"/></div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowAjuste(null)} className="btn-secondary flex-1">Cancelar</button>
                <button onClick={registrarAjuste} disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-4 h-4"/> : <Save size={14}/>}Ajustar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal movimientos */}
      {showMovimientos && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md my-4">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">Movimientos — {showMovimientos.nombre}</h3>
              <button onClick={() => setShowMovimientos(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5">
              {movimientos.length === 0 ? <p className="text-center text-gray-400 py-4 text-sm">Sin movimientos</p> : (
                <div className="space-y-2">
                  {movimientos.map(m => (
                    <div key={m.id} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg text-sm">
                      <div>
                        <span className={`font-semibold ${m.tipo === 'entrada' ? 'text-green-600' : m.tipo === 'salida' ? 'text-red-600' : 'text-gray-600'}`}>
                          {m.tipo === 'entrada' ? '▲' : m.tipo === 'salida' ? '▼' : '↔'} {m.tipo}
                        </span>
                        <p className="text-xs text-gray-500">{m.motivo}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{parseFloat(m.cantidad).toFixed(3)} {showMovimientos.unidad}</p>
                        <p className="text-xs text-gray-400">{new Date(m.created_at).toLocaleDateString('es-ES')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
