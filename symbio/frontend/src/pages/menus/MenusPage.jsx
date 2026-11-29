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
  { id: 'produccion', label: 'Producción', icon: ChefHat },
  { id: 'presupuesto', label: 'Presupuesto', icon: FileText },
  { id: 'adicionales', label: 'Datos Adicionales', icon: ClipboardList },
  { id: 'ingredientes', label: 'Listado Compras', icon: ShoppingBag },
  { id: 'historial', label: 'Historial Costes', icon: ClipboardList },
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
  const isAdmin = ['admin','superadmin','chef','chef_ejecutivo','management'].includes(user?.role)
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm({ shouldUnregister: false })

  const [menus, setMenus] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filterRestaurant, setFilterRestaurant] = useState('')
  const [selectedBC, setSelectedBC] = useState('')
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | {id}
  const [activeTab, setActiveTab] = useState('datos')
  const [menuDetail, setMenuDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [saving, setSaving] = useState(false)
  const [meta, setMeta] = useState({ restaurants: [], business_clients: [] })

  // Alergias
  const [alergias, setAlergias] = useState('')

  // Copa
  const [copa, setCopa] = useState({ bebida: '', costeBebida: 0, aperitivoNombre: '', costeAperitivo: 0, aperitivoFichaId: null })
  const [searchAperitivo, setSearchAperitivo] = useState('')
  const [fichasAperitivo, setFichasAperitivo] = useState([])

  // Pases de composición
  const PASES = [
    { id: 'aperitivos', label: 'Aperitivos', icon: '🥂', compartir: false },
    { id: 'entrantes', label: 'Entrantes', icon: '🥗', compartir: true },
    { id: 'principales', label: 'Principales', icon: '🍽️', compartir: false },
    { id: 'postres', label: 'Postres', icon: '🍮', compartir: false },
  ]
  const [savingCopa, setSavingCopa] = useState(false)

  // Composición
  const [searchFicha, setSearchFicha] = useState('')
  const [fichasDisponibles, setFichasDisponibles] = useState([])

  // Ingredientes
  const [ingredientes, setIngredientes] = useState([])

  // Producción
  const [produccion, setProduccion] = useState([])
  const [tareasCompletadas, setTareasCompletadas] = useState({})

  const limit = 20

  const loadMenus = useCallback(async (forcePage) => {
    setLoading(true)
    try {
      const r = await api.get('/menus', { params: { search, page: forcePage ?? page, limit, restaurant_id: filterRestaurant || undefined } })
      setMenus(r.data.menus || [])
      setTotal(r.data.total || 0)
    } catch { toast.error('Error cargando menús') }
    finally { setLoading(false) }
  }, [search, page, filterRestaurant])

  useEffect(() => { loadMenus() }, [loadMenus])

  useEffect(() => {
    api.get('/menus/meta').then(r => setMeta(r.data)).catch(() => {})
  }, [])



  const openCreate = () => {
    reset({ ivaAlimentacion: 10, ivaBebidas: 21, costeIngresoComida: 21, costeIngresoBebida: 50, descuento: 0, nPersonas: 1, esCatering: false })
    setAlergias('')
    setSelectedBC('')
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
        businessClientId: d.business_client_id ? String(d.business_client_id) : '',
        clienteNombre: d.cliente_nombre || '',
        clienteCif: d.cliente_cif || '',
        clienteTelefono: d.cliente_telefono || '',
        clienteEmail: d.cliente_email || '',
        clienteDireccion: d.cliente_direccion || '',
        lugarEvento: d.lugar_evento || '',
        esCatering: !!d.es_catering,
        costeIngresoComida: d.coste_ingreso_comida || 21,
        costeIngresoBebida: d.coste_ingreso_bebida || 50,
        asignacionBebidas: d.asignacion_bebidas || 0,
        ivaAlimentacion: d.iva_alimentacion || 10,
        ivaBebidas: d.iva_bebidas || 21,
        descuento: d.descuento || 0,
        datosAdicionales: d.datos_adicionales || '',
        estadoEvento: d.estado_evento || 'activo',
        estadoPresupuesto: d.estado_presupuesto || 'borrador',
        pvpRecomendado: d.pvp_recomendado || 0
      })
      if (d.copa) setCopa({ bebida: d.copa.bebida || '', costeBebida: d.copa.coste_bebida || 0, aperitivoNombre: d.copa.aperitivo_nombre || '', costeAperitivo: d.copa.coste_aperitivo || 0 })
      setAlergias(d.alergias_restricciones || '')
      setSelectedBC(d.business_client_id ? String(d.business_client_id) : '')
      // Pre-fill cliente manual fields if they exist in menuDetail
      if (!d.business_client_id && d.cliente_nombre) {
        // Fields already set via reset above
      }
    } catch { toast.error('Error cargando menú') }
    finally { setLoadingDetail(false) }
  }

  const loadIngredientesMenu = async () => {
    if (!modal?.id) return
    try { const r = await api.get(`/menus/ingredientes/${modal.id}`); setIngredientes(r.data.ingredientes || []) } catch {}
  }

  const guardarSnapshot = async (nota = '') => {
    try {
      await api.put(`/menus/${modal.id}`, { guardarSnapshot: true, notaSnapshot: nota })
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
      toast.success('Snapshot de costes guardado ✓')
    } catch { toast.error('Error guardando snapshot') }
  }

  const actualizarEstadoPresupuesto = async (estado, notas = '') => {
    try {
      await api.put(`/menus/${modal.id}`, { estadoPresupuesto: estado, notasConfirmacion: notas })
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
      toast.success(`Presupuesto marcado como ${estado} ✓`)
    } catch { toast.error('Error actualizando estado') }
  }

  const loadProduccionMenu = async () => {
    if (!modal?.id) return
    try {
      const r = await api.get(`/menus/produccion/${modal.id}`)
      setProduccion(r.data.produccion || [])
      // Inicializar tareas completadas
      const init = {}
      ;(r.data.produccion || []).forEach((p, i) => { init[i] = false })
      setTareasCompletadas(init)
    } catch {}
  }

  const openPresupuestoPdf = () => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/menus/presupuesto-pdf/${modal.id}?token=${token}`, '_blank')
  }

  const onTabChange = async (tab) => {
    setActiveTab(tab)
    if (tab === 'ingredientes' && modal?.id) loadIngredientesMenu()
    if (tab === 'produccion' && modal?.id) loadProduccionMenu()
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      if (modal === 'create') {
        const r = await api.post('/menus', { ...data, alergias_restricciones: alergias })
        toast.success('Menú creado')
        setModal({ id: r.data.id })
        await openEdit(r.data.id)
      } else {
        await api.put(`/menus/${modal.id}`, { ...data, alergias_restricciones: alergias })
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
      // Recalcular PVP automáticamente
      try { await api.put(`/menus/${modal.id}`, {}) } catch {}
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
      loadMenus(1)
    } catch { toast.error('Error guardando copa') }
    finally { setSavingCopa(false) }
  }

  const searchFichas = async (q) => {
    if (!q || q.length < 2) { setFichasDisponibles([]); return }
    try { const r = await api.get('/fichas', { params: { search: q, limit: 20 } }); setFichasDisponibles(r.data.fichas || []) } catch {}
  }

  const searchFichasAperitivo = async (q) => {
    if (!q || q.length < 2) { setFichasAperitivo([]); return }
    try { const r = await api.get('/fichas', { params: { search: q, limit: 20 } }); setFichasAperitivo(r.data.fichas || []) } catch {}
  }

  const selectFichaAperitivo = (f) => {
    setCopa(p => ({ ...p, aperitivoNombre: f.name, costeAperitivo: parseFloat(f.cost_per_portion || 0), aperitivoFichaId: f.id }))
    setSearchAperitivo('')
    setFichasAperitivo([])
  }

  const addFicha = async (fichaId, nPax = 1, pase = 'principales', esCompartir = false, nPlatos = 1) => {
    if (!modal?.id) return
    try {
      await api.post(`/menus/composicion/${modal.id}`, { fichaId, nPax, pase, esCompartir, nPlatos })
      toast.success('Ficha añadida')
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
      setSearchFicha(''); setFichasDisponibles([])
      // Recalcular PVP automáticamente
      try { await api.put(`/menus/${modal.id}`, {}); const r2 = await api.get(`/menus/${modal.id}`); setMenuDetail(r2.data.menu); loadMenus(1) } catch {}
    } catch { toast.error('Error añadiendo ficha') }
  }

  const [paseActivo, setPaseActivo] = useState('aperitivos')
  const [esCompartirPase, setEsCompartirPase] = useState(false)
  const [nPlatosPase, setNPlatosPase] = useState(1)

  const updateNPax = async (itemId, nPax, nPlatos) => {
    if (!modal?.id) return
    try {
      const payload = { nPax }
      if (nPlatos !== undefined) payload.nPlatos = nPlatos
      await api.put(`/menus/composicion/${modal.id}/${itemId}`, payload)
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
    } catch {}
  }

  // Validar ratio compartir
  const validarRatioCompartir = (nPlatos, nPax, esCompartir) => {
    if (!esCompartir || !nPlatos || !nPax) return null
    const ratio = nPax / nPlatos
    if (ratio > 8) return `⚠️ Ratio alto: ${ratio.toFixed(1)} pax/plato. ¿Es correcto?`
    if (ratio < 1.5) return `⚠️ Ratio bajo: ${ratio.toFixed(1)} pax/plato. ¿Seguro que es para compartir?`
    return null
  }

  const removeFicha = async (itemId) => {
    if (!modal?.id) return
    try {
      await api.delete(`/menus/composicion/${modal.id}/${itemId}`)
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
      toast.success('Ficha eliminada')
      // Recalcular PVP automáticamente
      try { await api.put(`/menus/${modal.id}`, {}); const r2 = await api.get(`/menus/${modal.id}`); setMenuDetail(r2.data.menu); loadMenus(1) } catch {}
    } catch { toast.error('Error eliminando ficha') }
  }

  const moveItem = async (itemId, direction) => {
    if (!modal?.id) return
    try {
      await api.put(`/menus/composicion/${modal.id}/${itemId}`, { move: direction })
      const r = await api.get(`/menus/${modal.id}`)
      setMenuDetail(r.data.menu)
    } catch {}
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
    const totalComida = costeComidaMenu // Copa solo tiene bebida, aperitivos van en composición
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
          <div className="relative flex-1 min-w-48">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar por nombre de evento..." className="input-field pl-9" />
          </div>
          <select value={filterRestaurant} onChange={e => { setFilterRestaurant(e.target.value); setPage(1) }} className="input-field w-48">
            <option value="">Todos los restaurantes</option>
            {meta.restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>

      {/* Cards de menús */}
      {loading ? (
        <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>
      ) : menus.length === 0 ? (
        <div className="text-center py-12 text-gray-400"><ChefHat size={40} className="mx-auto mb-3 opacity-30" /><p>Sin menús. Crea el primero.</p></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {menus.map(m => {
            const estadoEvento = m.estado_evento || 'activo';
            const estadoEventoColor = estadoEvento === 'finalizado' ? 'bg-gray-100 text-gray-600' :
              estadoEvento === 'cancelado' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700';
            const estadoPresupColor = m.estado_presupuesto === 'aceptado' ? 'bg-green-100 text-green-700' :
              m.estado_presupuesto === 'rechazado' ? 'bg-red-100 text-red-700' :
              m.estado_presupuesto === 'enviado' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500';
            const pvp = m.pvp_recomendado ? parseFloat(m.pvp_recomendado) : 0;
            const fcRatio = m.coste_ingreso_comida ? parseFloat(m.coste_ingreso_comida) : 0;
            const coste = pvp > 0 && fcRatio > 0 ? (pvp * fcRatio / 100) : 0;
            const fc = fcRatio > 0 ? fcRatio.toFixed(1) : null;
            const total = pvp * (m.n_personas || 0);
            return (
              <div key={m.id} className="card card-hover p-4 flex flex-col gap-3">
                {/* Cabecera */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-symbio-black truncate">{m.nombre_evento}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {m.fecha_evento ? new Date(m.fecha_evento).toLocaleDateString('es-ES') : '—'}
                      {m.lugar_evento ? ` · ${m.lugar_evento}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${estadoEventoColor}`}>
                      {estadoEvento === 'finalizado' ? 'Finalizado' : estadoEvento === 'cancelado' ? 'Cancelado' : 'Activo'}
                    </span>
                    {m.estado_presupuesto && (
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${estadoPresupColor}`}>
                        {m.estado_presupuesto === 'aceptado' ? '✅ Aceptado' :
                         m.estado_presupuesto === 'rechazado' ? '❌ Rechazado' :
                         m.estado_presupuesto === 'enviado' ? '📤 Enviado' : 'Borrador'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Info principal */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <div>
                    <span className="text-gray-400 text-xs">Restaurante</span>
                    <p className="font-medium truncate">{m.restaurant_name || '—'}</p>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs">Cliente</span>
                    <p className="font-medium truncate">{m.client_name || m.cliente_nombre || '—'}</p>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs">Personas</span>
                    <p className="font-medium">{m.n_personas || '—'}</p>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs">Tipo</span>
                    <p className="font-medium">{m.es_catering ? <span className="badge-blue text-xs">Catering</span> : 'Restaurante'}</p>
                  </div>
                </div>

                {/* KPIs económicos */}
                <div className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 gap-2">
                  <div className="text-center">
                    <p className="text-xs text-gray-400">PVP/pax</p>
                    <p className="font-bold text-symbio-red text-sm">{pvp > 0 ? `${pvp.toFixed(2)} €` : '—'}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-400">Coste/pax</p>
                    <p className="font-semibold text-sm">{coste > 0 ? `${coste.toFixed(2)} €` : '—'}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-400">Food cost</p>
                    <p className={`font-semibold text-sm ${fc && parseFloat(fc) > 35 ? 'text-red-600' : 'text-green-600'}`}>
                      {fc ? `${fc}%` : '—'}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-400">Total</p>
                    <p className="font-bold text-sm">{total > 0 ? `${total.toFixed(0)} €` : '—'}</p>
                  </div>
                </div>

                {/* Acciones */}
                <div className="flex items-center justify-end gap-2 pt-1 border-t border-gray-100">
                  <button onClick={() => openEdit(m.id)} className="btn-secondary btn-sm flex items-center gap-1">
                    <Edit2 size={13} /> Editar
                  </button>
                  {isAdmin && (
                    <button onClick={() => deleteMenu(m.id)} className="btn-danger btn-sm flex items-center gap-1">
                      <Trash2 size={13} /> Eliminar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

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
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-7xl my-4 overflow-x-hidden">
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
                    <button onClick={() => openPdf('full')} className="btn-outline btn-sm text-xs flex items-center gap-1"><Printer size={12}/>Valoración Dirección</button>
                    <button onClick={() => openPdf('simple')} className="btn-secondary btn-sm text-xs flex items-center gap-1"><Printer size={12}/>Orden Cocina</button>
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
                          <div className="sm:col-span-2 lg:col-span-2"><label className="label">Nombre del evento *</label><input {...register('nombreEvento', { required: 'Requerido' })} className={`input-field ${errors.nombreEvento ? 'input-error' : ''}`} /></div>
                          <div>
                            <label className="label">Estado del presupuesto</label>
                            <select {...register('estadoPresupuesto')} className="input-field">
                              <option value="borrador">📝 Borrador</option>
                              <option value="enviado">📤 Enviado</option>
                              <option value="aceptado">✅ Aceptado</option>
                              <option value="rechazado">❌ Rechazado</option>
                            </select>
                          </div>
                          <div>
                            <label className="label">Estado del evento</label>
                            <select {...register('estadoEvento')} className="input-field">
                              <option value="">Sin estado</option>
                              <option value="activo">🟢 Activo</option>
                              <option value="finalizado">✅ Finalizado</option>
                              <option value="cancelado">❌ Cancelado</option>
                            </select>
                          </div>
                          <div><label className="label">Fecha del evento</label><input {...register('fechaEvento')} type="date" className="input-field" /></div>
                          <div><label className="label">Nº de personas</label><input {...register('nPersonas')} type="number" min="1" className="input-field" /></div>
                          <div><label className="label">Lugar del evento</label><input {...register('lugarEvento')} className="input-field" /></div>
                          <div><label className="label">Restaurante</label><select {...register('restaurantId')} className="input-field"><option value="">Sin restaurante</option>{meta.restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                          <div>
                            <label className="label">Cliente</label>
                            <select {...register('businessClientId')} onChange={e => setSelectedBC(e.target.value)} className="input-field">
                              <option value="">Sin cliente</option>
                              {meta.business_clients.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                            <p className="text-xs text-amber-600 mt-1">⚠️ Si vas a añadir datos de cliente manualmente, no selecciones ningún cliente. Deberás crear el menú primero y editar los datos después.</p>
                          </div>
                          {/* Datos del cliente si no hay business client seleccionado */}
                          {(!selectedBC || selectedBC === '' || selectedBC === '0') && (
                            <div className="sm:col-span-2 lg:col-span-3 bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
                              <p className="text-xs font-bold text-amber-800">📋 Datos del cliente (sin business client seleccionado)</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <div><label className="label text-xs">Nombre / Razón social</label><input {...register('clienteNombre')} className="input-field text-sm" placeholder="Nombre del cliente o empresa" /></div>
                                <div><label className="label text-xs">CIF / NIF</label><input {...register('clienteCif')} className="input-field text-sm" placeholder="B12345678" /></div>
                                <div><label className="label text-xs">Teléfono</label><input {...register('clienteTelefono')} className="input-field text-sm" placeholder="+34 600 000 000" /></div>
                                <div><label className="label text-xs">Email</label><input {...register('clienteEmail')} type="email" className="input-field text-sm" placeholder="cliente@email.com" /></div>
                                <div className="sm:col-span-2"><label className="label text-xs">Dirección</label><input {...register('clienteDireccion')} className="input-field text-sm" placeholder="Calle, número, ciudad..." /></div>
                              </div>
                            </div>
                          )}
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
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">Si no se sirve copa de bienvenida, deja los costes en 0,00 €. El coste del aperitivo se puede vincular a una ficha técnica para obtener el coste real.</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div><label className="label">Bebida de bienvenida</label><input value={copa.bebida} onChange={e => setCopa(p => ({ ...p, bebida: e.target.value }))} className="input-field" placeholder="Ej: Cava Brut Nature, Cóctel de bienvenida..." /></div>
                        <div><label className="label">Coste bebida (€/pax)</label><input type="number" step="0.01" value={copa.costeBebida} onChange={e => setCopa(p => ({ ...p, costeBebida: e.target.value }))} className="input-field" /></div>
                      </div>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">
                        💡 Los aperitivos se gestionan en el tab <strong>Composición</strong> dentro del pase <strong>🥂 Aperitivos</strong>, donde puedes vincularlos a fichas técnicas para obtener el coste real.
                      </div>
                      <div className="bg-symbio-beige rounded-xl p-3 text-center text-sm">
                        <p className="text-xs text-gray-500">Coste bebida bienvenida/pax</p>
                        <p className="text-xl font-bold text-symbio-red">{fmt2(copa.costeBebida)} €</p>
                      </div>
                      <div className="flex gap-3 pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cerrar</button>
                        <button type="button" onClick={saveCopa} disabled={savingCopa} className="btn-primary flex-1">{savingCopa ? <div className="spinner w-5 h-5" /> : <Save size={14} />}Guardar Copa</button>
                      </div>
                    </div>
                  )}

                  {/* COMPOSICIÓN ─── */}
                  {activeTab === 'composicion' && modal !== 'create' && (
                    <div className="space-y-4">
                      {/* Selector de pase */}
                      <div className="flex gap-2 flex-wrap">
                        {PASES.map(p => (
                          <button key={p.id} type="button" onClick={() => { setPaseActivo(p.id); setEsCompartirPase(false); setNPlatosPase(1) }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${paseActivo === p.id ? 'bg-symbio-red text-white border-symbio-red' : 'bg-white text-gray-600 border-gray-200 hover:border-symbio-red'}`}>
                            {p.icon} {p.label}
                          </button>
                        ))}
                      </div>

                      {/* Opciones del pase activo */}
                      <div className="bg-symbio-beige rounded-xl p-3 flex flex-wrap gap-3 items-end">
                        <div className="flex-1 min-w-40">
                          <label className="label text-xs">Buscar ficha técnica</label>
                          <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={searchFicha} onChange={e => { setSearchFicha(e.target.value); searchFichas(e.target.value) }} placeholder="Buscar ficha..." className="input-field pl-8 text-sm" /></div>
                        </div>
                        {PASES.find(p => p.id === paseActivo)?.compartir && (
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <input type="checkbox" id="esCompartir" checked={esCompartirPase} onChange={e => setEsCompartirPase(e.target.checked)} className="w-4 h-4 accent-symbio-red" />
                              <label htmlFor="esCompartir" className="text-xs font-medium cursor-pointer">Para compartir</label>
                            </div>
                            {esCompartirPase && nPlatosPase > 0 && menuDetail?.n_personas > 0 && (
                              <p className={`text-xs ${Math.ceil(menuDetail.n_personas / nPlatosPase) > 6 ? 'text-red-500 font-bold' : Math.ceil(menuDetail.n_personas / nPlatosPase) > 4 ? 'text-amber-500' : 'text-green-600'}`}>
                                {Math.ceil(menuDetail.n_personas / nPlatosPase)} pax/plato
                                {Math.ceil(menuDetail.n_personas / nPlatosPase) > 6 ? ' ⚠️ ratio muy alto' : Math.ceil(menuDetail.n_personas / nPlatosPase) > 4 ? ' — revisa el ratio' : ' ✓'}
                              </p>
                            )}
                          </div>
                        )}
                        <div>
                          <label className="label text-xs">Nº platos</label>
                          <input type="number" min="1" value={nPlatosPase} onChange={e => setNPlatosPase(parseInt(e.target.value)||1)} className="input-field text-sm w-20" />
                        </div>
                      </div>

                      {fichasDisponibles.length > 0 && (
                        <div className="border border-gray-200 rounded-xl overflow-hidden shadow-symbio max-h-48 overflow-y-auto">
                          {fichasDisponibles.map(f => (
                            <button key={f.id} type="button"
                              onClick={() => addFicha(f.id, menuDetail?.n_personas || 1, paseActivo, esCompartirPase, nPlatosPase)}
                              className="w-full text-left px-3 py-2 hover:bg-symbio-beige text-sm border-b border-gray-50 last:border-0 flex items-center justify-between">
                              <span>{f.name}</span>
                              <span className="text-xs text-gray-400">{f.partida_name || '—'} · {fmt2(f.cost_per_portion)} €/pax</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Composición agrupada por pases */}
                      {!menuDetail?.composicion?.length ? (
                        <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin platos. Selecciona un pase y añade fichas técnicas.</div>
                      ) : (
                        <div className="space-y-3">
                          {PASES.map(pase => {
                            const items = (menuDetail.composicion || []).filter(c => (c.pase || 'principales') === pase.id)
                            if (!items.length) return null
                            return (
                              <div key={pase.id} className="border border-gray-200 rounded-xl overflow-hidden">
                                <div className="bg-gray-50 px-3 py-2 flex items-center justify-between">
                                  <span className="text-xs font-bold text-gray-700">{pase.icon} {pase.label}</span>
                                  <span className="text-xs text-symbio-red font-bold">{fmt2(items.reduce((s,c) => s + parseFloat(c.coste_pax||0), 0))} €/pax</span>
                                </div>
                                <div className="overflow-x-auto">
                                <table className="table text-xs w-full" >
                                  <thead><tr><th>Plato</th><th className="text-center" style={{width:65}}>Nº platos</th><th className="text-center hidden sm:table-cell" style={{width:50}}>Pax</th><th className="text-center hidden sm:table-cell" style={{width:70}}>Compartir</th><th className="text-right hidden sm:table-cell" style={{width:70}}>Coste/pax</th><th className="text-right hidden sm:table-cell" style={{width:60}}>Total</th><th style={{width:30}}></th></tr></thead>
                                  <tbody>
                                    {items.map(c => (
                                      <tr key={c.id}>
                                        <td className="font-medium">
                                          <button onClick={() => { setModal(null); window.location.href = `/dashboard/fichas-tecnicas?openId=${c.ficha_id}`; }} className="text-left hover:text-symbio-red hover:underline transition-colors cursor-pointer">{c.ficha_name}</button>
                                          <div className="sm:hidden flex flex-wrap gap-1.5 mt-0.5 text-xs text-gray-500">
                                            {c.es_compartir && <span className="badge-blue text-xs">Compartir</span>}
                                            <span>Pax: <strong>{c.n_pax}</strong></span>
                                            <span className="text-green-700">{fmt2(c.coste_pax)}€/pax</span>
                                            <span className="text-symbio-red font-bold">Total: {fmt2(c.coste)}€</span>
                                          </div>
                                        </td>
                                        <td className="text-center">
                                          <input type="number" min="1" defaultValue={c.n_platos||1} onBlur={e => updateNPax(c.id, c.n_pax, parseInt(e.target.value)||1)}
                                            className="input-field text-xs py-1 px-2 w-14 text-center" />
                                        </td>
                                        <td className="text-center hidden sm:table-cell">
                                          <input type="number" min="1" defaultValue={c.n_pax} onBlur={e => updateNPax(c.id, e.target.value)}
                                            className="input-field text-xs py-1 px-2 w-16 text-center" />
                                        </td>
                                        <td className="text-center hidden sm:table-cell">{c.es_compartir ? <span className="badge-blue text-xs">Compartir</span> : '—'}</td>
                                        <td className="text-right text-green-700 hidden sm:table-cell">{fmt2(c.coste_pax)} €</td>
                                        <td className="text-right font-bold text-symbio-red hidden sm:table-cell">{fmt2(c.coste)} €</td>
                                        <td>
                                          <div className="flex gap-1 items-center">
                                            <button type="button" onClick={() => moveItem(c.id, 'up')} className="text-gray-300 hover:text-gray-600 text-xs leading-none">▲</button>
                                            <button type="button" onClick={() => moveItem(c.id, 'down')} className="text-gray-300 hover:text-gray-600 text-xs leading-none">▼</button>
                                            <button type="button" onClick={() => removeFicha(c.id)} className="text-red-400 hover:text-red-600 ml-1"><X size={13} /></button>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                                </div>
                              </div>
                            )
                          })}
                          <div className="bg-symbio-beige rounded-xl p-3 flex justify-between items-center">
                            <span className="text-sm font-bold">COSTE TOTAL COMIDA/PAX</span>
                            <span className="text-lg font-bold text-symbio-red">{fmt2(menuDetail.composicion.reduce((s, c) => s + parseFloat(c.coste_pax || 0), 0))} €</span>
                          </div>
                        </div>
                      )}
                      <div className="flex justify-between pt-4 border-t">
                        <button type="button" onClick={async () => {
                          try {
                            await api.put(`/menus/${modal.id}`, {})
                            const r = await api.get(`/menus/${modal.id}`)
                            setMenuDetail(r.data.menu)
                            loadMenus(1)
                            toast.success('Costes y PVP actualizados ✓')
                          } catch { toast.error('Error actualizando') }
                        }} className="btn-outline btn-sm flex items-center gap-1">
                          <RefreshCw size={13}/>Actualizar costes y PVP
                        </button>
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button>
                      </div>
                    </div>
                  )}

                  {/* ── /* ── VALORACIÓN ── */}
                  {activeTab === 'valoracion' && modal !== 'create' && menuDetail && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Comida */}
                        <div className="card bg-green-50 border border-green-200">
                          <p className="font-bold text-sm text-green-800 mb-3">Coste Comida</p>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between"><span className="text-gray-600">Menú (pases)</span><span>{fmt2(calcs.costeComidaMenu)} €</span></div>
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
                            <div className="flex justify-between"><span className="text-gray-600">Bebida bienvenida</span><span>{fmt2(calcs.costeBebidaCopa)} €</span></div>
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
                      <div className="bg-gray-900 rounded-xl p-4 grid grid-cols-2 gap-4 text-center">
                        <div><p className="text-xs text-gray-400">Total evento ({menuDetail.n_personas} pax)</p><p className="text-2xl font-bold text-white">{fmt2(calcs.pvpRecomendado * (menuDetail.n_personas || 1))} €</p></div>
                        <div><p className="text-xs text-gray-400">Food cost total comida</p><p className="text-2xl font-bold text-green-400">{calcs.precioComida > 0 ? fmt2(calcs.pctComida) : '—'}%</p></div>
                      </div>
                      <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-500">
                        <p className="font-semibold text-gray-700 mb-1">📌 Historial de costes</p>
                        <p>Los costes se actualizan automáticamente desde las fichas técnicas. Para fijar el coste de presupuesto, guarda los datos del menú — el sistema registrará el PVP en ese momento.</p>
                        {menuDetail?.updated_at && <p className="mt-1 text-gray-400">Último cálculo: {new Date(menuDetail.updated_at).toLocaleString('es-ES')}</p>}
                      </div>
                      <div className="flex justify-end pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button>
                      </div>
                    </div>
                  )}

                  {/* ── DATOS ADICIONALES ── */}
                  {activeTab === 'adicionales' && modal !== 'create' && (
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                      <div><label className="label">Alergias / Restricciones alimentarias del cliente</label><textarea value={alergias} onChange={e => setAlergias(e.target.value)} rows={3} className="input-field resize-none border-amber-300 focus:border-amber-500" placeholder="Ej: 2 comensales celíacos, 1 alérgico a frutos secos, 3 vegetarianos..." /></div>
                      <div><label className="label">Datos adicionales / Notas</label><textarea {...register('datosAdicionales')} rows={5} className="input-field resize-none" placeholder="Observaciones, instrucciones especiales, logística del evento..." /></div>
                      <div className="flex gap-3 pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cerrar</button>
                        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : <Save size={14} />}Guardar</button>
                      </div>
                    </form>
                  )}

                  {/* ── PRODUCCIÓN ── */}
                  {activeTab === 'produccion' && modal !== 'create' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-sm">Lista de producción</p>
                          <p className="text-xs text-gray-500">Mise en place escalado a {menuDetail?.n_personas || 0} pax · {menuDetail?.composicion?.length || 0} platos</p>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={loadProduccionMenu} className="btn-secondary btn-sm flex items-center gap-1"><RefreshCw size={12}/>Actualizar</button>
                          <button type="button" onClick={() => { const token = localStorage.getItem('accessToken'); window.open(`/api/menus/produccion-pdf/${modal.id}?token=${token}`, '_blank') }} className="btn-primary btn-sm flex items-center gap-1"><Printer size={12}/>PDF Cocina</button>
                        </div>
                      </div>
                      {/* Progreso */}
                      {produccion.length > 0 && (
                        <div className="bg-symbio-beige rounded-xl p-3">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-semibold">Progreso de producción</span>
                            <span className="text-symbio-red font-bold">{Math.round(Object.values(tareasCompletadas).filter(Boolean).length / produccion.reduce((s,p) => s + p.tareas.length, 0) * 100)}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-symbio-red h-2 rounded-full transition-all" style={{width: `${Math.round(Object.values(tareasCompletadas).filter(Boolean).length / produccion.reduce((s,p) => s + p.tareas.length, 0) * 100)}%`}}></div>
                          </div>
                        </div>
                      )}
                      {produccion.length === 0 ? (
                        <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin datos de producción. Añade fichas técnicas a la composición.</div>
                      ) : (
                        <div className="space-y-3">
                          {produccion.map((plato, pi) => {
                            const totalTareas = plato.tareas?.length || 0
                            const allDone = totalTareas > 0 && plato.tareas.every((_, ti) => tareasCompletadas[`${pi}-${ti}`])
                            return (
                              <div key={pi} className={`border rounded-xl overflow-hidden ${allDone ? 'border-green-300' : 'border-gray-200'}`}>
                                <div className={`flex items-center justify-between px-3 py-2 ${allDone ? 'bg-green-50' : 'bg-gray-50'}`}>
                                  <span className={`font-bold text-sm ${allDone ? 'text-green-700 line-through' : 'text-symbio-black'}`}>🍽️ {plato.ficha}</span>
                                  <span className="text-xs font-bold text-symbio-red bg-red-50 px-2 py-0.5 rounded-lg">{plato.raciones_label}</span>
                                </div>
                                <div className="divide-y divide-gray-100">
                                  {(plato.tareas||[]).map((tarea, ti) => {
                                    const key = `${pi}-${ti}`
                                    return (
                                      <div key={ti} className={`flex items-start gap-3 px-3 py-2 ${tareasCompletadas[key] ? 'bg-green-50' : 'bg-white'}`}>
                                        <input type="checkbox" checked={!!tareasCompletadas[key]} onChange={e => setTareasCompletadas(prev => ({...prev, [key]: e.target.checked}))}
                                          className="w-4 h-4 accent-symbio-red mt-0.5 flex-shrink-0 cursor-pointer" />
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className={`text-sm ${tareasCompletadas[key] ? 'line-through text-gray-400' : ''}`}>{tarea.nombre}</span>
                                            <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{tarea.tipo}</span>
                                          </div>
                                          {tarea.conservacion && <p className="text-xs text-blue-600 mt-0.5">❄️ {tarea.conservacion}</p>}
                                          {tarea.observaciones && <p className="text-xs text-amber-600 mt-0.5 italic">💡 {tarea.observaciones}</p>}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}

                      <div className="flex justify-end pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button>
                      </div>
                    </div>
                  )}

                  {/* ── PRESUPUESTO ── */}
                  {activeTab === 'presupuesto' && modal !== 'create' && menuDetail && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-sm">Presupuesto para el cliente</p>
                          <p className="text-xs text-gray-500">Vista previa del presupuesto a entregar</p>
                        </div>
                        <button type="button" onClick={openPresupuestoPdf} className="btn-primary btn-sm flex items-center gap-1">
                          <Printer size={13}/>Imprimir presupuesto
                        </button>
                      </div>
                      {/* Vista previa del presupuesto */}
                      <div className="border rounded-xl overflow-hidden">
                        <div className="bg-symbio-black text-white p-4">
                          <p className="font-bold text-base uppercase tracking-wide">{menuDetail.nombre_evento}</p>
                          <p className="text-xs text-gray-300 mt-1">{menuDetail.fecha_evento ? new Date(menuDetail.fecha_evento).toLocaleDateString('es-ES') : '—'} · {menuDetail.n_personas} personas · {menuDetail.lugar_evento || '—'}</p>
                        </div>
                        <div className="p-4 space-y-3">
                          {/* Cliente */}
                          {(menuDetail.client_name || menuDetail.cliente_nombre) && (
                            <div className="bg-gray-50 rounded-lg p-3">
                              <p className="text-xs font-bold text-gray-500 uppercase mb-1">Cliente</p>
                              <p className="font-semibold text-sm">{menuDetail.client_name || menuDetail.cliente_nombre}</p>
                              {menuDetail.cliente_email && <p className="text-xs text-gray-500">{menuDetail.cliente_email}</p>}
                              {menuDetail.cliente_telefono && <p className="text-xs text-gray-500">{menuDetail.cliente_telefono}</p>}
                            </div>
                          )}
                          {/* Composición por pases */}
                          {menuDetail.composicion && menuDetail.composicion.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase mb-2">Menú</p>
                              {['aperitivos','entrantes','principales','postres'].map(pase => {
                                const items = menuDetail.composicion.filter(c => (c.pase || 'principales') === pase)
                                if (!items.length) return null
                                return (
                                  <div key={pase} className="mb-2">
                                    <p className="text-xs font-bold text-symbio-red uppercase mb-1">{pase.charAt(0).toUpperCase() + pase.slice(1)}</p>
                                    {items.map((c, i) => (
                                      <div key={i} className="flex justify-between text-sm py-1 border-b border-gray-100 last:border-0">
                                        <button onClick={() => { setModal(null); window.location.href = `/dashboard/fichas-tecnicas?openId=${c.ficha_id}`; }} className="text-left hover:text-symbio-red hover:underline transition-colors cursor-pointer">{c.ficha_name}</button>
                                        {c.es_compartir ? <span className="text-xs text-gray-400">{c.n_platos} platos compartir</span> : null}
                                      </div>
                                    ))}
                                  </div>
                                )
                              })}
                            </div>
                          )}
                          {/* Copa bienvenida */}
                          {menuDetail.copa_bienvenida && (
                            <div className="bg-amber-50 rounded-lg p-3">
                              <p className="text-xs font-bold text-amber-700 uppercase mb-1">Bebida de bienvenida</p>
                              <p className="text-sm">{menuDetail.copa_bienvenida}</p>
                            </div>
                          )}
                          {/* Alergias */}
                          {menuDetail.alergias_restricciones && (
                            <div className="bg-red-50 rounded-lg p-3">
                              <p className="text-xs font-bold text-red-700 uppercase mb-1">Alergias / Restricciones</p>
                              <p className="text-sm">{menuDetail.alergias_restricciones}</p>
                            </div>
                          )}
                          {/* PVP */}
                          <div className="bg-symbio-beige rounded-xl p-4 flex justify-between items-center">
                            <div>
                              <p className="text-xs text-gray-500">Precio por persona</p>
                              <p className="text-2xl font-bold text-symbio-red">{fmt2(menuDetail.pvp_recomendado || 0)} €</p>
                              <p className="text-xs text-gray-400">IVA incluido</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-gray-500">Total evento</p>
                              <p className="text-xl font-bold">{fmt2((menuDetail.pvp_recomendado || 0) * (menuDetail.n_personas || 1))} €</p>
                            </div>
                          </div>
                          {/* Notas */}
                          {menuDetail.datos_adicionales && (
                            <div className="text-xs text-gray-500 italic border-t pt-3">{menuDetail.datos_adicionales}</div>
                          )}
                        </div>
                      </div>
                      {/* Estado del presupuesto */}
                      <div className="border rounded-xl p-4 space-y-3">
                        <p className="font-semibold text-sm">Estado del presupuesto</p>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { id: 'borrador', label: '📝 Borrador', color: 'bg-gray-100 text-gray-700' },
                            { id: 'enviado', label: '📤 Enviado', color: 'bg-blue-100 text-blue-700' },
                            { id: 'aceptado', label: '✅ Aceptado', color: 'bg-green-100 text-green-700' },
                            { id: 'rechazado', label: '❌ Rechazado', color: 'bg-red-100 text-red-700' },
                          ].map(est => (
                            <button key={est.id} type="button"
                              onClick={() => actualizarEstadoPresupuesto(est.id)}
                              className={`px-3 py-1.5 rounded-lg text-sm font-semibold border-2 transition-all ${
                                (menuDetail?.estado_presupuesto || 'borrador') === est.id
                                  ? `${est.color} border-current`
                                  : 'bg-white text-gray-400 border-gray-200 hover:border-gray-400'
                              }`}>
                              {est.label}
                            </button>
                          ))}
                        </div>
                        {menuDetail?.fecha_confirmacion && (
                          <p className="text-xs text-gray-500">
                            {menuDetail.estado_presupuesto === 'aceptado' ? '✅ Aceptado' : '❌ Rechazado'} el {new Date(menuDetail.fecha_confirmacion).toLocaleDateString('es-ES')}
                          </p>
                        )}
                        {menuDetail?.notas_confirmacion && (
                          <p className="text-xs text-gray-600 italic bg-gray-50 rounded p-2">{menuDetail.notas_confirmacion}</p>
                        )}
                        <div className="flex gap-2">
                          <input type="text" placeholder="Notas de confirmación (opcional)..." id="notasConfirmacion"
                            className="input-field flex-1 text-sm" />
                          <button type="button" onClick={() => {
                            const notas = document.getElementById('notasConfirmacion')?.value || ''
                            actualizarEstadoPresupuesto(menuDetail?.estado_presupuesto || 'borrador', notas)
                          }} className="btn-outline btn-sm">Guardar notas</button>
                        </div>
                      </div>
                      <div className="flex justify-end pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button>
                      </div>
                    </div>
                  )}

                  {/* ── HISTORIAL COSTES ── */}
                  {activeTab === 'historial' && modal !== 'create' && menuDetail && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-sm">Historial de costes</p>
                          <p className="text-xs text-gray-500">Snapshots guardados de PVP y costes · Máximo 10 versiones</p>
                        </div>
                        <button type="button" onClick={() => {
                          const nota = prompt('Nota para este snapshot (opcional):') || ''
                          guardarSnapshot(nota)
                        }} className="btn-primary btn-sm flex items-center gap-1">
                          <Save size={13}/>Guardar snapshot actual
                        </button>
                      </div>
                      {/* Costes actuales */}
                      <div className="bg-symbio-beige rounded-xl p-3 flex justify-between items-center">
                        <div>
                          <p className="text-xs text-gray-500">PVP actual</p>
                          <p className="text-xl font-bold text-symbio-red">{fmt2(menuDetail.pvp_recomendado || 0)} €/pax</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-500">Total evento</p>
                          <p className="text-lg font-bold">{fmt2((menuDetail.pvp_recomendado || 0) * (menuDetail.n_personas || 1))} €</p>
                        </div>
                      </div>
                      {/* Lista de snapshots */}
                      {(() => {
                        let hist = []
                        try { hist = JSON.parse(menuDetail.historial_costes || '[]') } catch {}
                        if (!hist.length) return (
                          <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">
                            Sin snapshots guardados. Pulsa "Guardar snapshot actual" para fijar los costes de este momento.
                          </div>
                        )
                        return (
                          <div className="space-y-2">
                            {hist.map((snap, i) => (
                              <div key={i} className={`border rounded-xl p-3 ${i === 0 ? 'border-symbio-red bg-red-50' : 'border-gray-200 bg-white'}`}>
                                <div className="flex justify-between items-start">
                                  <div>
                                    <p className="text-xs text-gray-500">{new Date(snap.fecha).toLocaleString('es-ES')}</p>
                                    {snap.nota && <p className="text-xs text-gray-600 italic mt-0.5">"{snap.nota}"</p>}
                                    {snap.usuario && <p className="text-xs text-gray-400 mt-0.5">por {snap.usuario}</p>}
                                  </div>
                                  <div className="text-right">
                                    <p className="font-bold text-symbio-red">{fmt2(snap.pvp_recomendado)} €/pax</p>
                                    <p className="text-xs text-gray-500">{snap.n_personas} pax · Total: {fmt2(snap.pvp_recomendado * snap.n_personas)} €</p>
                                  </div>
                                </div>
                                {i === 0 && <span className="text-xs bg-symbio-red text-white px-2 py-0.5 rounded-full mt-1 inline-block">Último guardado</span>}
                              </div>
                            ))}
                          </div>
                        )
                      })()}
                      <div className="flex justify-end pt-4 border-t">
                        <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button>
                      </div>
                    </div>
                  )}

                  {/* ── INGREDIENTES ── */}
                  {activeTab === 'ingredientes' && modal !== 'create' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm">Listado de compras ({ingredientes.length} productos)</p>
                        <div className="flex gap-2">
                          <button type="button" onClick={loadIngredientesMenu} className="btn-secondary btn-sm flex items-center gap-1"><RefreshCw size={12}/>Actualizar</button>
                          <button type="button" onClick={openIngPdf} className="btn-secondary btn-sm flex items-center gap-1"><ShoppingBag size={12}/>PDF Compras</button>
                        </div>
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
                                  <td className="text-gray-500">{ing.supplier_name || '-'}</td>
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