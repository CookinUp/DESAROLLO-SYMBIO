import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Edit2, Trash2, X, FileText, ShoppingBag, ChefHat, BookOpen, ClipboardList, Printer, Save, RefreshCw } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'
import ProductSearch from '../../components/shared/ProductSearch'

const TABS = [
  { id: 'datos', label: 'Datos del Menú', icon: FileText },
  { id: 'copa', label: 'Copa Bienvenida', icon: ChefHat },
  { id: 'composicion', label: 'Composición', icon: BookOpen },
  { id: 'valoracion', label: 'Valoración', icon: ClipboardList },
  { id: 'adicionales', label: 'Datos Adicionales', icon: ClipboardList },
  { id: 'ingredientes', label: 'Listado Compras', icon: ShoppingBag },
]

function TabBtn({ id, active, onClick, icon: Icon, label }) {
  return (
    <button onClick={() => onClick(id)} className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${active ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
      <Icon size={13} />{label}
    </button>
  )
}

function fmt2(v) { return parseFloat(v || 0).toFixed(2) }

export default function MenusPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'chef'
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ shouldUnregister: false })

  const [menus, setMenus] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filterRest, setFilterRest] = useState('')
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | {id}
  const [activeTab, setActiveTab] = useState('datos')
  const [menuDetail, setMenuDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [saving, setSaving] = useState(false)
  const [meta, setMeta] = useState({ restaurants: [], business_clients: [] })

  // Copa
  const [copa, setCopa] = useState({ bebida: '', costeBebida: 0, aperitivoNombre: '', costeAperitivo: 0 })
  const [savingCopa, setSavingCopa] = useState(false)

  // Composición
  const [searchFicha, setSearchFicha] = useState('')
  const [fichasDisponibles, setFichasDisponibles] = useState([])

  // Ingredientes
  const [ingredientes, setIngredientes] = useState([])

  const limit = 20

  const loadMenus = useCallback(async (forcePage) => {
    setLoading(true)
    try {
      const r = await api.get('/menus', { params: { search, restaurant_id: filterRest||undefined, page: forcePage ?? page, limit } })
      setMenus(r.data.menus || [])
      setTotal(r.data.total || 0)
    } catch { toast.error('Error cargando menús') }
    finally { setLoading(false) }
  }, [search, filterRest, page])

  useEffect(() => { loadMenus() }, [loadMenus])

  useEffect(() => {
    api.get('/menus/meta').then(r => setMeta(r.data)).catch(() => {})
  }, [])

  const openCreate = () => {
    reset({ ivaAlimentacion: 10, ivaBebidas: 21, costeIngresoComida: 21, costeIngresoBebida: 50, descuento: 0, nPersonas: 1, esCatering: false })
    setCopa({ bebida: '', costeBebida: 0, aperitivoNombre: '', costeAperitivo: 0 })
    setMenuDetail(null)
    setActiveTab('datos')
    setModal('create')
  }

  const openEdit = async (id) => {
    setModal({ id })
    setActiveTab('datos')
    setLoadingDetail(true)
    try {
      const r = await api.get(`/menus/${id}`)
      const d = r.data.menu
      setMenuDetail(d)
      reset({
        nombreEvento: d.nombre_evento || '',
        fechaEvento: d.fecha_evento || '',
        nPersonas: d.n_personas || 1,
        restaurantId: d.restaurant_id || '',
        businessClientId: d.business_client_id || '',
        lugarEvento: d.lugar_evento || '',
        esCatering: !!d.es_catering,
        costeIngresoComida: d.coste_ingreso_comida || 21,
        costeIngresoBebida: d.coste_ingreso_bebida || 50,
        asignacionBebidas: d.asignacion_bebidas || 0,
        ivaAlimentacion: d.iva_alimentacion || 10,
        ivaBebidas: d.iva_bebidas || 21,
        descuento: d.descuento || 0,
        datosAdicionales: d.datos_adicionales || ''
      })
      if (d.copa) setCopa({ bebida: d.copa.bebida || '', costeBebida: d.copa.coste_bebida || 0, aperitivoNombre: d.copa.aperitivo_nombre || '', costeAperitivo: d.copa.coste_aperitivo || 0 })
    } catch { toast.error('Error cargando menú') }
    finally { setLoadingDetail(false) }
  }

  const loadIngredientesMenu = async () => {
    if (!modal?.id) return
    try { const r = await api.get(`/menus/ingredientes/${modal.id}`); setIngredientes(r.data.ingredientes || []) } catch {}
  }

  const onTabChange = async (tab) => {
    setActiveTab(tab)
    if (tab === 'ingredientes' && modal?.id) {
      loadIngredientesMenu()
    }
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      if (modal === 'create') {
        const r = await api.post('/menus', data)
        toast.success('Menú creado')
        setModal({ id: r.data.id })
        await openEdit(r.data.id)
      } else {
        await api.put(`/menus/${modal.id}`, data)
        toast.success('Menú actualizado')
        const r = await api.get(`/menus/${modal.id}`)
        setMenuDetail(r.data.menu)
      }
      if (modal === 'create') setSearch(data.name || '')
      setPage(1); loadMenus(1)
    } catch { toast.error('Error guardando menú') }
    finally { setSaving(false) }
  }

  const saveCopa = async () => {
    if (!modal?.id) return
    setSavingCopa(true)
    try {
      await api.post(`/menus/copa/${modal.id}`, copa)
      toast.success('Copa de bienvenida guardada')
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
    } catch { toast.error('Error guardando copa') }
    finally { setSavingCopa(false) }
  }

  const searchFichas = async (q) => {
    if (!q || q.length < 2) { setFichasDisponibles([]); return }
    try { const r = await api.get('/fichas', { params: { search: q, limit: 20 } }); setFichasDisponibles(r.data.fichas || []) } catch {}
  }

  const addFicha = async (fichaId, nPax = 1) => {
    if (!modal?.id) return
    try {
      await api.post(`/menus/composicion/${modal.id}`, { fichaId, nPax })
      toast.success('Ficha añadida')
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
      setSearchFicha(''); setFichasDisponibles([])
    } catch { toast.error('Error añadiendo ficha') }
  }

  const updateNPax = async (itemId, nPax) => {
    if (!modal?.id) return
    try {
      await api.put(`/menus/composicion/${modal.id}/${itemId}`, { nPax })
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
    } catch {}
  }

  const removeFicha = async (itemId) => {
    if (!modal?.id) return
    try {
      await api.delete(`/menus/composicion/${modal.id}/${itemId}`)
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
      toast.success('Ficha eliminada')
    } catch { toast.error('Error eliminando ficha') }
  }

  const deleteMenu = async (id) => {
    if (!confirm('¿Eliminar este menú?')) return
    try { await api.delete(`/menus/${id}`); toast.success('Menú eliminado'); loadMenus(); if (modal?.id === id) setModal(null) } catch { toast.error('Error eliminando') }
  }

  const openPdf = (mode) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/menus/pdf/${modal.id}?token=${token}&mode=${mode}`, '_blank')
  }

  const openIngPdf = () => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/menus/ingredientes-pdf/${modal.id}?token=${token}`, '_blank')
  }

  // Cálculos valoración
  const calcs = (() => {
    if (!menuDetail) return {}
    const comp = menuDetail.composicion || []
    const c = menuDetail.copa || {}
    const costeComidaCopa = parseFloat(c.coste_aperitivo || 0)
    const costeBebidaCopa = parseFloat(c.coste_bebida || 0)
    const costeComidaMenu = comp.reduce((s, x) => s + parseFloat(x.coste_pax || 0), 0)
    const totalComida = costeComidaCopa + costeComidaMenu
    const asignBebidas = parseFloat(menuDetail.asignacion_bebidas || 0)
    const totalBebida = costeBebidaCopa + asignBebidas
    const pctComida = parseFloat(menuDetail.coste_ingreso_comida || 21)
    const pctBebida = parseFloat(menuDetail.coste_ingreso_bebida || 50)
    const precioComida = pctComida > 0 ? totalComida / (pctComida / 100) : 0
    const precioBebida = pctBebida > 0 ? totalBebida / (pctBebida / 100) : 0
    const ivaComida = parseFloat(menuDetail.iva_alimentacion || 10)
    const ivaBebida = parseFloat(menuDetail.iva_bebidas || 21)
    const pvpComida = precioComida * (1 + ivaComida / 100)
    const pvpBebida = precioBebida * (1 + ivaBebida / 100)
    const totalPvp = pvpComida + pvpBebida
    const descuento = parseFloat(menuDetail.descuento || 0)
    const pvpRecomendado = totalPvp * (1 - descuento / 100)
    return { costeComidaCopa, costeBebidaCopa, costeComidaMenu, totalComida, asignBebidas, totalBebida, pctComida, pctBebida, precioComida, precioBebida, ivaComida, ivaBebida, pvpComida, pvpBebida, totalPvp, descuento, pvpRecomendado }
  })()

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-symbio-black">Menús de Eventos</h1>
          <p className="text-gray-500 text-sm mt-0.5">Configurador de menús para eventos y reuniones</p>
        </div>
        {isAdmin && <button onClick={openCreate} className="btn-primary"><Plus size={16} />Nuevo Menú</button>}
      </div>

      {/* Buscador */}
      <div className="card">
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar por nombre de evento..." className="input-field pl-9" />
          </div>
          <select value={filterRest} onChange={e => { setFilterRest(e.target.value); setPage(1) }} className="input-field w-auto min-w-[180px]">
            <option value="">Todos los restaurantes</option>
            {meta.restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>

      {/* Lista */}
      <div className="card p-0 overflow-x-auto">
        {loading ? (
          <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>
        ) : menus.length === 0 ? (
          <div className="text-center py-12 text-gray-400"><ChefHat size={40} className="mx-auto mb-3 opacity-30" /><p>Sin menús. Crea el primero.</p></div>
        ) : (
          <table className="table">
            <thead><tr><th>Evento</th><th>Fecha</th><th>Personas</th><th>Restaurante</th><th>Cliente</th><th>Catering</th><th></th></tr></thead>
            <tbody>
              {menus.map(m => (
                <tr key={m.id}>
                  <td className="font-medium">{m.nombre_evento}</td>
                  <td className="text-gray-500">{m.fecha_evento ? new Date(m.fecha_evento).toLocaleDateString('es-ES') : '—'}</td>
                  <td className="text-center">{m.n_personas || '—'}</td>
                  <td className="text-gray-500">{m.restaurant_name || '—'}</td>
                  <td className="text-gray-500">{m.client_name || '—'}</td>
                  <td className="text-center">{m.es_catering ? <span className="badge-blue">Catering</span> : '—'}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(m.id)} className="p-1.5 text-gray-400 hover:text-symbio-red rounded"><Edit2 size={14} /></button>
                      {isAdmin && <button onClick={() => deleteMenu(m.id)} className="p-1.5 text-gray-400 hover:text-red-500 rounded"><Trash2 size={14} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Paginación */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary btn-sm">Anterior</button>
          <span className="text-sm text-gray-500 self-center">{page} / {totalPages}</span>
          <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="btn-secondary btn-sm">Siguiente</button>
        </div>
      )}

      {/* Modal */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-5xl my-4 overflow-x-hidden">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h2 className="font-bold text-lg">{modal === 'create' ? 'Nuevo Menú de Evento' : menuDetail?.nombre_evento || 'Menú'}</h2>
                {modal !== 'create' && menuDetail && (
                  <p className="text-xs text-gray-500 mt-0.5">Ref: {modal.id} · {menuDetail.fecha_evento ? new Date(menuDetail.fecha_evento).toLocaleDateString('es-ES') : '—'} · {menuDetail.n_personas || 0} personas</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {modal !== 'create' && (
                  <>
                    <button onClick={() => openPdf('full')} className="btn-outline btn-sm text-xs flex items-center gap-1"><Printer size={12}/>Con costes</button>
                    <button onClick={() => openPdf('simple')} className="btn-secondary btn-sm text-xs flex items-center gap-1"><Printer size={12}/>Sin costes</button>
                    <button onClick={openIngPdf} className="btn-secondary btn-sm text-xs flex items-center gap-1"><ShoppingBag size={12}/>Lista compras PDF</button>
                  </>
                )}
                <button onClick={() => setModal(null)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"><X size={18} /></button>
              </div>
            </div>

            {loadingDetail ? (
              <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>
            ) : (
              <div>
                {/* Tabs */}
                {modal !== 'create' && (
                  <div className="flex overflow-x-auto border-b px-5 gap-1">
                    {TABS.map(t => <TabBtn key={t.id} id={t.id} active={activeTab === t.id} onClick={onTabChange} icon={t.icon} label={t.label} />)}
                  </div>
                )}

                <div className="p-5">
                  <form onSubmit={handleSubmit(onSubmit)}>
                    {/* ── DATOS ── */}
                    {(activeTab === 'datos' || modal === 'create') && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div className="sm:col-span-2 lg:col-span-3"><label className="label">Nombre del evento *</label><input {...register('nombreEvento', { required: 'Requerido' })} className={`input-field ${errors.nombreEvento ? 'input-error' : ''}`} /></div>
                          <div><label className="label">Fecha del evento</label><input {...register('fechaEvento')} type="date" className="input-field" /></div>
                          <div><label className="label">Nº de personas</label><input {...register('nPersonas')} type="number" min="1" className="input-field" /></div>
                          <div><label className="label">Lugar del evento</label><input {...register('lugarEvento')} className="input-field" /></div>
                          <div><label className="label">Restaurante</label><select {...register('restaurantId')} className="input-field"><option value="">Sin restaurante</option>{meta.restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                          <div><label className="label">Cliente</label><select {...register('businessClientId')} className="input-field"><option value="">Sin cliente</option>{meta.business_clients.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                          <div className="flex items-center gap-3 pt-6"><input {...register('esCatering')} type="checkbox" className="w-4 h-4 accent-symbio-red" /><label className="text-sm font-medium">Es catering (fuera del restaurante)</label></div>
                        </div>
                        <div className="border-t pt-4">
                          <p className="font-semibold text-sm mb-3 text-symbio-red">Parámetros económicos</p>
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                            <div><label className="label text-xs">Ratio food cost comida (%)</label><input {...register('costeIngresoComida')} type="number" step="0.1" className="input-field" /></div>
                            <div><label className="label text-xs">Ratio food cost bebida (%)</label><input {...register('costeIngresoBebida')} type="number" step="0.1" className="input-field" /></div>
                            <div><label className="label text-xs">Asignación bebidas/pax (€)</label><input {...register('asignacionBebidas')} type="number" step="0.01" className="input-field" /></div>
                            <div><label className="label text-xs">IVA alimentación (%)</label><input {...register('ivaAlimentacion')} type="number" step="0.1" className="input-field" /></div>
                            <div><label className="label text-xs">IVA bebidas (%)</label><input {...register('ivaBebidas')} type="number" step="0.1" className="input-field" /></div>
                            <div><label className="label text-xs">Descuento (%)</label><input {...register('descuento')} type="number" step="0.1" min="0" max="100" className="input-field" /></div>
                          </div>
                        </div>
                        <div className="flex gap-3 pt-4 border-t">
                          <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                          <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : <Save size={14} />}{modal === 'create' ? 'Crear Menú' : 'Guardar Datos'}</button>
                        </div>
                      </div>
                    )}
                  </form>

                  {/* ── COPA ── */}
                  {activeTab === 'copa' && modal !== 'create' && (
                    <div className="space-y-4">
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">Si no se sirve copa de bienvenida, deja los costes en 0,00 €</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div><label className="label">Bebida de bienvenida</label><input value={copa.bebida} onChange={e => setCopa(p => ({ ...p, bebida: e.target.value }))} className="input-field" placeholder="Ej: Cava Brut Nature" /></div>
                        <div><label className="label">Coste bebida (€)</label><input type="number" step="0.01" value={copa.costeBebida} onChange={e => setCopa(p => ({ ...p, costeBebida: e.target.value }))} className="input-field" /></div>
                        <div><label className="label">Aperitivo</label><input value={copa.aperitivoNombre} onChange={e => setCopa(p => ({ ...p, aperitivoNombre: e.target.value }))} className="input-field" placeholder="Nombre del aperitivo" /></div>
                        <div><label className="label">Coste aperitivo (€)</label><input type="number" step="0.01" value={copa.costeAperitivo} onChange={e => setCopa(p => ({ ...p, costeAperitivo: e.target.value }))} className="input-field" /></div>
                      </div>
                      <div className="bg-symbio-beige rounded-xl p-3 grid grid-cols-2 gap-3 text-center text-sm">
                        <div><p className="text-xs text-gray-500">Coste bebida copa</p><p className="font-bold">{fmt2(copa.costeBebida)} €</p></div>
                        <div><p className="text-xs text-gray-500">Coste aperitivo copa</p><p className="font-bold">{fmt2(copa.costeAperitivo)} €</p></div>
                      </div>
                      <div className="flex gap-3 pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cerrar</button>
                        <button type="button" onClick={saveCopa} disabled={savingCopa} className="btn-primary flex-1">{savingCopa ? <div className="spinner w-5 h-5" /> : <Save size={14} />}Guardar Copa</button>
                      </div>
                    </div>
                  )}

                  {/* ── COMPOSICIÓN ── */}
                  {activeTab === 'composicion' && modal !== 'create' && (
                    <div className="space-y-4">
                      <div>
                        <label className="label">Añadir ficha técnica</label>
                        <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={searchFicha} onChange={e => { setSearchFicha(e.target.value); searchFichas(e.target.value) }} placeholder="Buscar ficha técnica..." className="input-field pl-8 text-sm" /></div>
                        {fichasDisponibles.length > 0 && (
                          <div className="mt-1 border border-gray-200 rounded-xl overflow-hidden shadow-symbio max-h-48 overflow-y-auto">
                            {fichasDisponibles.map(f => (
                              <button key={f.id} type="button" onClick={() => addFicha(f.id, menuDetail?.n_personas || 1)}
                                className="w-full text-left px-3 py-2 hover:bg-symbio-beige text-sm border-b border-gray-50 last:border-0 flex items-center justify-between">
                                <span>{f.name}</span>
                                <span className="text-xs text-gray-400">{f.partida_name || '—'} · {fmt2(f.cost_per_portion)} €/pax</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {!menuDetail?.composicion?.length ? (
                        <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin platos. Busca y añade fichas técnicas.</div>
                      ) : (
                        <div className="table-container overflow-x-auto">
                          <table className="table text-xs" style={{minWidth:'520px'}}>
                            <thead><tr><th>Plato</th><th>Partida</th><th className="text-center">Nº Pax</th><th className="text-right">Coste/pax</th><th className="text-right">Coste total</th><th></th></tr></thead>
                            <tbody>
                              {menuDetail.composicion.map(c => (
                                <tr key={c.id}>
                                  <td className="font-medium">{c.ficha_name}</td>
                                  <td className="text-gray-500">{c.partida_name || '—'}</td>
                                  <td className="text-center">
                                    <input type="number" min="1" defaultValue={c.n_pax} onBlur={e => updateNPax(c.id, e.target.value)}
                                      className="input-field text-xs py-1 px-2 w-16 text-center" />
                                  </td>
                                  <td className="text-right text-green-700">{fmt2(c.coste_pax)} €</td>
                                  <td className="text-right font-bold text-symbio-red">{fmt2(c.coste)} €</td>
                                  <td><button type="button" onClick={() => removeFicha(c.id)} className="text-red-400 hover:text-red-600"><X size={13} /></button></td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="bg-symbio-beige font-bold">
                                <td colSpan={4} className="text-right pr-3">COSTE COMIDA/PAX</td>
                                <td className="text-right text-symbio-red">{fmt2(menuDetail.composicion.reduce((s, c) => s + parseFloat(c.coste_pax || 0), 0))} €</td>
                                <td></td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                      <div className="flex justify-end pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button></div>
                    </div>
                  )}

                  {/* ── VALORACIÓN ── */}
                  {activeTab === 'valoracion' && modal !== 'create' && menuDetail && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Comida */}
                        <div className="card bg-green-50 border border-green-200">
                          <p className="font-bold text-sm text-green-800 mb-3">Coste Comida</p>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between"><span className="text-gray-600">Copa bienvenida</span><span>{fmt2(calcs.costeComidaCopa)} €</span></div>
                            <div className="flex justify-between"><span className="text-gray-600">Menú</span><span>{fmt2(calcs.costeComidaMenu)} €</span></div>
                            <div className="flex justify-between font-bold border-t pt-1 mt-1"><span>Total comida</span><span>{fmt2(calcs.totalComida)} €</span></div>
                          </div>
                          <div className="mt-3 pt-3 border-t space-y-1 text-xs text-gray-600">
                            <div className="flex justify-between"><span>Ratio food cost: {calcs.pctComida}%</span><span>Precio: {fmt2(calcs.precioComida)} €</span></div>
                            <div className="flex justify-between"><span>IVA: {calcs.ivaComida}%</span><span className="font-bold text-green-700">PVP comida: {fmt2(calcs.pvpComida)} €</span></div>
                          </div>
                        </div>
                        {/* Bebida */}
                        <div className="card bg-blue-50 border border-blue-200">
                          <p className="font-bold text-sm text-blue-800 mb-3">Coste Bebida</p>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between"><span className="text-gray-600">Copa bienvenida</span><span>{fmt2(calcs.costeBebidaCopa)} €</span></div>
                            <div className="flex justify-between"><span className="text-gray-600">Asignación bebidas</span><span>{fmt2(calcs.asignBebidas)} €</span></div>
                            <div className="flex justify-between font-bold border-t pt-1 mt-1"><span>Total bebida</span><span>{fmt2(calcs.totalBebida)} €</span></div>
                          </div>
                          <div className="mt-3 pt-3 border-t space-y-1 text-xs text-gray-600">
                            <div className="flex justify-between"><span>Ratio: {calcs.pctBebida}%</span><span>Precio: {fmt2(calcs.precioBebida)} €</span></div>
                            <div className="flex justify-between"><span>IVA: {calcs.ivaBebida}%</span><span className="font-bold text-blue-700">PVP bebida: {fmt2(calcs.pvpBebida)} €</span></div>
                          </div>
                        </div>
                      </div>
                      {/* Totalización */}
                      <div className="bg-symbio-beige rounded-xl p-4 grid grid-cols-3 gap-4 text-center">
                        <div><p className="text-xs text-gray-500">Total PVP</p><p className="text-2xl font-bold">{fmt2(calcs.totalPvp)} €</p></div>
                        <div><p className="text-xs text-gray-500">Descuento</p><p className="text-2xl font-bold">{calcs.descuento}%</p></div>
                        <div className="bg-symbio-red rounded-xl p-3"><p className="text-xs text-red-100">PVP Recomendado</p><p className="text-2xl font-bold text-white">{fmt2(calcs.pvpRecomendado)} €</p></div>
                      </div>
                      <div className="flex justify-end pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button></div>
                    </div>
                  )}

                  {/* ── DATOS ADICIONALES ── */}
                  {activeTab === 'adicionales' && modal !== 'create' && (
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                      <div><label className="label">Datos adicionales / Notas</label><textarea {...register('datosAdicionales')} rows={8} className="input-field resize-none" placeholder="Observaciones, instrucciones especiales, alergias del cliente..." /></div>
                      <div className="flex gap-3 pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cerrar</button>
                        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : <Save size={14} />}Guardar</button>
                      </div>
                    </form>
                  )}

                  {/* ── INGREDIENTES ── */}
                  {activeTab === 'ingredientes' && modal !== 'create' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm">Listado de compras ({ingredientes.length} productos)</p>
                        <button type="button" onClick={loadIngredientesMenu} className="btn-secondary btn-sm flex items-center gap-1"><RefreshCw size={12}/>Actualizar</button>
                      </div>
                      {ingredientes.length === 0 ? (
                        <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin ingredientes. Añade fichas técnicas a la composición.</div>
                      ) : (
                        <div className="table-container overflow-x-auto">
                          <table className="table text-xs" style={{minWidth:'400px'}}>
                            <thead><tr><th>Producto</th><th className="text-center">Cantidad</th><th className="text-center">Unidad</th><th>Proveedor</th></tr></thead>
                            <tbody>
                              {ingredientes.map((ing, i) => (
                                <tr key={i}>
                                  <td className="font-medium">{ing.name}</td>
                                  <td className="text-center font-bold">{ing.total_qty}</td>
                                  <td className="text-center text-gray-500">{ing.unit}</td>
                                  <td className="text-gray-500">{ing.supplier_name || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <div className="flex justify-end pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button></div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
