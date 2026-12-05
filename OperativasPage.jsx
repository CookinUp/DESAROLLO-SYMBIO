// v1787606934
import { useEffect, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Plus, ChevronLeft, ChevronRight, Settings, Download, RefreshCw, X, Save, CheckCircle, Clock, Circle, AlertTriangle, ChefHat, Droplets, Snowflake, Wind, Calendar, User, Printer, Package, Trash2 } from 'lucide-react'
import SemielaboradosTab from './SemielaboradosTab'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'

const _BUILD_TS = '1787606977'; const TIPO_CONFIG = {
  mise_en_place: { label: 'Mise en Place', color: 'bg-blue-500', light: 'bg-blue-50 border-blue-200', text: 'text-blue-700' },
  produccion:    { label: 'Producción',    color: 'bg-green-500', light: 'bg-green-50 border-green-200', text: 'text-green-700' },
  limpieza:      { label: 'Limpieza',      color: 'bg-purple-500', light: 'bg-purple-50 border-purple-200', text: 'text-purple-700' },
  appcc:         { label: 'APPCC',         color: 'bg-red-500', light: 'bg-red-50 border-red-200', text: 'text-red-700' },
}
const ESTADOS = ['pendiente','en_proceso','completado']
const ESTADO_CONFIG = {
  pendiente:   { label: 'Pendiente',   icon: Circle,       color: 'text-red-500',    bg: 'bg-red-50' },
  en_proceso:  { label: 'En proceso',  icon: Clock,        color: 'text-amber-500',  bg: 'bg-amber-50' },
  completado:  { label: 'Completado',  icon: CheckCircle,  color: 'text-green-600',  bg: 'bg-green-50' },
}

function TareaCard({ tarea, onEstadoChange, onEdit, isAdmin, onEtiqueta }) {
  const tipo = TIPO_CONFIG[tarea.tipo] || TIPO_CONFIG.mise_en_place
  const estado = ESTADO_CONFIG[tarea.estado] || ESTADO_CONFIG.pendiente
  const EstadoIcon = estado.icon

  return (
    <div className={`bg-white rounded-xl border-2 ${tarea.es_critico ? 'border-red-400' : 'border-gray-100'} shadow-sm p-3 ${isAdmin ? 'cursor-pointer hover:shadow-md' : 'cursor-default'} transition-shadow`}
      onClick={() => isAdmin && onEdit(tarea)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full text-white ${tipo.color}`}>{tipo.label}</span>
        {tarea.es_critico && <AlertTriangle size={14} className="text-red-500 flex-shrink-0" />}
      </div>
      {/* Nombre */}
      <p className={`font-semibold text-sm leading-tight mb-1 ${tarea.estado === 'completado' ? 'line-through text-gray-400' : ''}`}>{tarea.nombre}</p>
      {tarea.descripcion && <p className="text-xs text-gray-500 mb-2 line-clamp-2">{tarea.descripcion}</p>}
      {/* Tags producción */}
      {tarea.tipo === 'produccion' && (
        <div className="flex flex-wrap gap-1 mb-2">
          {tarea.cantidad > 0 && <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{parseFloat(tarea.cantidad).toFixed(2)} {tarea.unidad}</span>}
          {tarea.elaborar ? <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded">🍳 Elaborar</span> : null}
          {tarea.abatido ? <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded flex items-center gap-0.5"><Droplets size={9}/>Abatir</span> : null}
          {tarea.envasado_vacio ? <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded flex items-center gap-0.5"><Wind size={9}/>Vacío</span> : null}
          {tarea.frio_positivo ? <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded">🌡️ Frío+</span> : null}
          {tarea.congelado ? <span className="text-xs bg-cyan-100 text-cyan-700 px-1.5 py-0.5 rounded flex items-center gap-0.5"><Snowflake size={9}/>Congelado</span> : null}
          {tarea.caducidad && <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded">Cad: {new Date(tarea.caducidad).toLocaleDateString('es-ES')}</span>}
        </div>
      )}
      {/* APPCC temperatura */}
      {tarea.tipo === 'appcc' && tarea.temperatura_objetivo && (
        <div className="text-xs text-gray-500 mb-2">T° objetivo: {tarea.temperatura_objetivo}</div>
      )}
      {/* Footer */}
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-50">
        <div className="flex items-center gap-1 text-xs text-gray-400">
          {tarea.responsable_nombre && <><User size={10}/><span className="truncate max-w-20">{tarea.responsable_nombre}</span></>}
        </div>
        {/* Botones de estado rápido */}
        <div className="flex gap-1 items-center" onClick={e => e.stopPropagation()}>
          {/* Botón etiqueta - para todas las elaboraciones */}
          {['mise_en_place','produccion'].includes(tarea.tipo) && onEtiqueta && (
            tarea.estado === 'completado' ? (
              <button onClick={() => onEtiqueta(tarea)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium transition-colors ${tarea.etiqueta_impresa ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-orange-100 text-orange-700 hover:bg-orange-200 animate-pulse'}`}
                title={tarea.etiqueta_impresa ? `Etiqueta impresa (${tarea.etiqueta_cantidad || 1} uds) — Reimprimir` : '⚠️ Sin etiqueta — Imprimir'}>
                🏷️ {tarea.etiqueta_impresa ? 'Reimprimir' : 'Etiquetar'}
              </button>
            ) : (
              <button onClick={() => onEtiqueta(tarea)}
                className="p-1 rounded-lg transition-colors text-gray-300 hover:text-gray-500"
                title="Imprimir etiqueta">
                🏷️
              </button>
            )
          )}
          {ESTADOS.map(s => {
            const cfg = ESTADO_CONFIG[s]
            const Icon = cfg.icon
            return (
              <button key={s} onClick={() => onEstadoChange(tarea.id, s)}
                className={`p-1 rounded-lg transition-colors ${tarea.estado === s ? cfg.bg + ' ' + cfg.color : 'text-gray-300 hover:text-gray-500'}`}
                title={cfg.label}>
                <Icon size={14} />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function OperativasPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin'
  const isChef = user?.role === 'chef'
  const canEdit = isAdmin || isChef
  const userRestId = user?.restaurantId || null

  const [operativas, setOperativas] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [meta, setMeta] = useState({ restaurants: [], cartas: [], limpiezas: [], users: [] })
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0])
  const [filterRest, setFilterRest] = useState(userRestId || '')

  // Operativa activa (Kanban)
  const [activeOp, setActiveOp] = useState(null)
  const [activeKanbanTab, setActiveKanbanTab] = useState('kanban')
  const [tareas, setTareas] = useState([])
  const [opUsers, setOpUsers] = useState([])
  const [loadingOp, setLoadingOp] = useState(false)

  // Modales
  const [showCreate, setShowCreate] = useState(false)
  const [showTareaModal, setShowTareaModal] = useState(null) // tarea o 'new'
  const [showCargar, setShowCargar] = useState(false)
  const [showLimpiezas, setShowLimpiezas] = useState(false)
  const [limpiezasList, setLimpiezasList] = useState([])
  const [newLimpieza, setNewLimpieza] = useState({ nombre: '', zona: '', descripcion: '', frecuencia: 'diaria', turno: 'ambos' })
  const [editLimpieza, setEditLimpieza] = useState(null)
  const [savingLimp, setSavingLimp] = useState(false)
  const [saving, setSaving] = useState(false)

  // Form nueva operativa
  const [newOp, setNewOp] = useState({ restaurantId: userRestId || '', cartaId: '', fecha: new Date().toISOString().split('T')[0], turno: 'dia_completo', chefTurnoId: user?.id || '', chefTurnoNombre: `${user?.firstName||user?.first_name||''} ${user?.lastName||user?.last_name||''}`.trim() })

  // Form nueva tarea
  const [newTarea, setNewTarea] = useState({ tipo: 'mise_en_place', nombre: '', descripcion: '', conservacion: '', cantidad: '', unidad: '', turno: 'ambos', responsableId: '', responsableNombre: '', caducidad: '', envasadoVacio: false, abatido: false, congelado: false, temperaturaObjetivo: '', esCritico: false, notas: '' })
  const [nombreSuggestions, setNombreSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [allRecetasNombres, setAllRecetasNombres] = useState([])

  // Form cargar desde carta
  const [cargarOpts, setCargarOpts] = useState({ cartaId: '', turno: 'ambos', incluirMise: false, incluirProduccion: true, incluirAppcc: false, incluirLimpiezas: true })
  const [miseDisponibles, setMiseDisponibles] = useState([])
  const [catalogoLimpiezas, setCatalogoLimpiezas] = useState([])
  const [etiquetaModal, setEtiquetaModal] = useState(null) // { tarea, cantidad, caducidad }
  const [colaModal, setColaModal] = useState(false)
  const [posicionInicio, setPosicionInicio] = useState(1)
  const [cola, setCola] = useState([])

  const colaKey = activeOp ? `etiqueta_cola_${activeOp.restaurant_id}` : null
  const getCola = () => { try { return JSON.parse(localStorage.getItem(colaKey) || '[]') } catch { return [] } }
  const refreshCola = () => { if (colaKey) setCola(getCola()) }
  const addToCola = (tarea, cantidad, caducidad) => {
    const c = getCola()
    const idx = c.findIndex(e => e.tareaId === tarea.id)
    if (idx >= 0) { c[idx].cantidad += cantidad; if (caducidad) c[idx].caducidad = caducidad }
    else c.push({ tareaId: tarea.id, nombre: tarea.nombre, cantidad, caducidad: caducidad || '', conservacion: tarea.conservacion || '', restaurante: tarea.restaurant_name || '' })
    localStorage.setItem(colaKey, JSON.stringify(c)); refreshCola()
  }
  const removeFromCola = (tareaId) => { const c = getCola().filter(e => e.tareaId !== tareaId); localStorage.setItem(colaKey, JSON.stringify(c)); refreshCola() }
  const clearCola = () => { localStorage.removeItem(colaKey); setCola([]) }
  const totalColaEtiquetas = cola.reduce((s, e) => s + (e.cantidad || 1), 0)
  const [miseSeleccionadas, setMiseSeleccionadas] = useState(new Set())
  const [filterPartida, setFilterPartida] = useState('')
  const [partidasMise, setPartidasMise] = useState([])
  const [loadingMise, setLoadingMise] = useState(false)
  const [produccionesDisponibles, setProduccionesDisponibles] = useState([])
  const [produccionesSeleccionadas, setProduccionesSeleccionadas] = useState(new Set())
  const [filterPartidaProd, setFilterPartidaProd] = useState('')
  const [partidasProd, setPartidasProd] = useState([])
  const [loadingProd, setLoadingProd] = useState(false)

  const loadMeta = useCallback(async (restId) => {
    try {
      const r = await api.get('/operativas/meta', { params: { restaurant_id: restId || '' } })
      setMeta(r.data)
      setLimpiezasList(r.data.limpiezas || [])
    } catch {}
  }, [])

  const loadLimpiezas = async () => {
    try { const r = await api.get('/operativas/limpiezas'); setLimpiezasList(r.data.limpiezas || []) } catch {}
  }

  const saveLimpieza = async () => {
    if (!newLimpieza.nombre) { toast.error('El nombre es requerido'); return }
    setSavingLimp(true)
    try {
      if (editLimpieza) {
        await api.put(`/operativas/limpiezas/${editLimpieza.id}`, newLimpieza)
        toast.success('Limpieza actualizada')
      } else {
        await api.post('/operativas/limpiezas', newLimpieza)
        toast.success('Limpieza creada')
      }
      setNewLimpieza({ nombre: '', zona: '', descripcion: '', frecuencia: 'diaria', turno: 'ambos' })
      setEditLimpieza(null)
      loadLimpiezas()
    } catch { toast.error('Error guardando limpieza') }
    finally { setSavingLimp(false) }
  }

  const deleteLimpieza = async (id) => {
    if (!confirm('¿Eliminar esta limpieza del catálogo?')) return
    try { await api.delete(`/operativas/limpiezas/${id}`); loadLimpiezas(); toast.success('Eliminada') } catch { toast.error('Error') }
  }

  const openEditLimpieza = (l) => {
    setEditLimpieza(l)
    setNewLimpieza({ nombre: l.nombre, zona: l.zona||'', descripcion: l.descripcion||'', frecuencia: l.frecuencia||'diaria', turno: l.turno||'ambos' })
  }

  const loadOperativas = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/operativas', { params: { fecha: filterDate, restaurant_id: filterRest, page, limit: 20 } })
      setOperativas(r.data.operativas || [])
      setTotal(r.data.total || 0)
    } catch { toast.error('Error cargando operativas') }
    finally { setLoading(false) }
  }, [filterDate, filterRest, page])

  useEffect(() => { loadMeta(filterRest) }, [filterRest])
  useEffect(() => { loadOperativas() }, [loadOperativas])

  const changeOperativaEstado = async (e, op, estado) => {
    e.stopPropagation()
    try {
      await api.put(`/operativas/${op.id}`, { estado })
      toast.success(`Operativa marcada como ${estado === 'activa' ? 'activa' : estado === 'cerrada' ? 'cerrada' : 'borrador'}`)
      loadOperativas()
    } catch (err) { toast.error(err.response?.data?.error || 'Error actualizando operativa') }
  }

  const deleteOperativa = async (e, id) => {
    e.stopPropagation()
    if (!confirm('¿Eliminar esta operativa y todas sus tareas?')) return
    try {
      await api.delete(`/operativas/${id}`)
      toast.success('Operativa eliminada')
      loadOperativas()
    } catch { toast.error('Error eliminando operativa') }
  }

      const openOp = async (op) => {
    setActiveOp(op)
    setLoadingOp(true)
    try {
      const r = await api.get(`/operativas/${op.id}`)
      setTareas(r.data.tareas || [])
      // Incluir todos los usuarios del restaurante (admin, chef, staff)
      setOpUsers(r.data.users || [])
    } catch { toast.error('Error cargando operativa') }
    finally { setLoadingOp(false) }
  }

  const createOp = async () => {
    setSaving(true)
    try {
      const r = await api.post('/operativas', newOp)
      toast.success('Operativa creada')
      setShowCreate(false)
      loadOperativas()
      // Abrir la nueva operativa
      const r2 = await api.get(`/operativas/${r.data.id}`)
      setActiveOp({ ...r2.data.operativa, id: r.data.id })
      setTareas(r2.data.tareas || [])
      setOpUsers(r2.data.users || [])
    } catch (e) { toast.error(e.response?.data?.error || 'Error creando operativa') }
    finally { setSaving(false) }
  }

  const imprimirEtiqueta = (tarea, cantidad = 1, caducidad = '', formato = 'etiqueta', posInicio = 1) => {
    const token = localStorage.getItem('accessToken')
    // Registrar impresión en BD
    api.post(`/operativas/etiqueta/${tarea.id}`, { cantidad, caducidadManual: caducidad }).catch(() => {})
    // Abrir ventana de impresión
    const url = `/api/operativas/etiqueta/${tarea.id}?token=${token}&cantidad=${cantidad}&formato=${formato || 'etiqueta'}${caducidad ? '&caducidad=' + caducidad : ''}${posInicio > 1 ? '&posicion=' + posInicio : ''}`
    window.open(url, '_blank')
    // Actualizar estado local
    setTareas(prev => prev.map(t => t.id === tarea.id ? { ...t, etiqueta_impresa: 1, etiqueta_cantidad: cantidad } : t))
    setEtiquetaModal(null)
  }

  const updateEstado = async (tareaId, estado) => {
    try {
      const tarea = tareas.find(t => t.id === tareaId)
      await api.put(`/operativas/tareas/${activeOp.id}/${tareaId}`, { estado })
      setTareas(prev => prev.map(t => t.id === tareaId ? { ...t, estado } : t))
      // Al completar producción → SUMAR al stock (entrada)
      if (estado === 'completado' && tarea?.tipo === 'produccion' && tarea?.base_recipe_id && tarea?.cantidad > 0) {
        // Determinar ubicación según conservación de la tarea
        const ubicacionAuto = tarea.congelado ? 'congelador' : tarea.frioPositivo ? 'camara' : tarea.conservacion?.toLowerCase().includes('congel') ? 'congelador' : 'camara'
        // Generar lote automático
        const prefix = (activeOp?.restaurant_name || 'SB').replace(/[^A-Za-z]/g,'').substring(0,2).toUpperCase()
        const loteAuto = `${prefix}-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${String(tarea.id).padStart(4,'0')}`
        try {
          await api.post('/semielaborados', {
            restaurantId: activeOp.restaurant_id,
            baseRecipeId: tarea.base_recipe_id,
            cantidad: tarea.cantidad,
            ubicacion: ubicacionAuto,
            fechaProduccion: new Date().toISOString().split('T')[0],
            fechaCaducidad: tarea.caducidad || null,
            lote: loteAuto,
            notas: tarea.conservacion || '',
          })
          toast.success(`✅ +${tarea.cantidad} ${tarea.unidad || ''} de "${tarea.nombre}" añadido al stock`)
        } catch {}
      }
      // Al completar elaboración → preguntar si imprimir etiqueta
      if (estado === 'completado' && tarea && ['mise_en_place', 'produccion'].includes(tarea.tipo)) {
        setTimeout(() => setEtiquetaModal({ tarea: { ...tarea, estado: 'completado' }, cantidad: 1, caducidad: tarea.caducidad || '', formato: 'etiqueta' }), 200)
      }
    } catch { toast.error('Error actualizando estado') }
  }

  const saveTarea = async () => {
    if (!newTarea.nombre) { toast.error('El nombre es requerido'); return }
    setSaving(true)
    try {
      if (showTareaModal === 'new') {
        await api.post(`/operativas/tareas/${activeOp.id}`, newTarea)
        toast.success('Tarea añadida')
      } else {
        await api.put(`/operativas/tareas/${activeOp.id}/${showTareaModal.id}`, newTarea)
        toast.success('Tarea actualizada')
      }
      const r = await api.get(`/operativas/${activeOp.id}`)
      setTareas(r.data.tareas || [])
      setShowTareaModal(null)
    } catch { toast.error('Error guardando tarea') }
    finally { setSaving(false) }
  }

  const deleteTarea = async (tareaId) => {
    if (!confirm('¿Eliminar esta tarea?')) return
    try {
      await api.delete(`/operativas/tareas/${activeOp.id}/${tareaId}`)
      setTareas(prev => prev.filter(t => t.id !== tareaId))
      setShowTareaModal(null)
      toast.success('Tarea eliminada')
    } catch { toast.error('Error eliminando tarea') }
  }

  const loadProduccionesDisponibles = async (cartaId, partidaId) => {
    if (!cartaId) return
    setLoadingProd(true)
    try {
      const r = await api.get('/semielaborados/producciones-carta', { params: { carta_id: cartaId, restaurant_id: activeOp?.restaurant_id || '', partida_id: partidaId || '' } })
      // Filtrar por partida si está seleccionada
      const all = r.data.producciones || []
      const filtered = partidaId ? all.filter(p => p.partida_name === (r.data.partidas||[]).find(pt=>pt.id==partidaId)?.name) : all
      setProduccionesDisponibles(filtered)
      setPartidasProd(r.data.partidas || [])
    } catch {}
    finally { setLoadingProd(false) }
  }

  const toggleProduccion = (id) => setProduccionesSeleccionadas(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const selectAllProd = () => setProduccionesSeleccionadas(new Set(produccionesDisponibles.map(p => p.id)))

  const loadMiseDisponibles = async (cartaId, partidaId) => {
    if (!cartaId) return
    setLoadingMise(true)
    try {
      // Solo cargar preparaciones (no subrecetas - esas van a producciones)
      const r = await api.get('/semielaborados/mise-en-place', { params: { carta_id: cartaId, partida_id: partidaId || '', tipo: 'preparacion' } })
      const mises = r.data.mises || []
      // Deduplicar por nombre (case-insensitive) - ya viene DISTINCT del backend pero por si acaso
      const seen = new Set()
      const misesUnicas = mises.filter(m => {
        const key = m.nombre?.toLowerCase().trim()
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      // Excluir los que coincidan con producciones
      const prodNombres = new Set(produccionesDisponibles.map(p => p.name?.toLowerCase().trim()))
      const misesFiltradas = misesUnicas.filter(m => !prodNombres.has(m.nombre?.toLowerCase().trim()))
      setMiseDisponibles(misesFiltradas)
      setPartidasMise(r.data.partidas || [])
    } catch {}
    finally { setLoadingMise(false) }
  }

  const toggleMise = (nombre) => setMiseSeleccionadas(prev => {
    const next = new Set(prev)
    next.has(nombre) ? next.delete(nombre) : next.add(nombre)
    return next
  })

  const selectAllMise = () => setMiseSeleccionadas(new Set(miseDisponibles.map(m => m.nombre)))

  const cargarDesdeCarta = async () => {
    const cartaIdToUse = cargarOpts.cartaId || activeOp?.carta_id
    if (!cartaIdToUse) { toast.error('Esta operativa no tiene carta asignada'); return }
    // Usar la carta de la operativa si no hay otra seleccionada
    if (!cargarOpts.cartaId && activeOp?.carta_id) {
      setCargarOpts(p => ({ ...p, cartaId: activeOp.carta_id }))
    }
    setSaving(true)
    try {
      const r = await api.post('/operativas/cargar-desde-carta', { operativaId: activeOp.id, ...cargarOpts, cartaId: cargarOpts.cartaId || activeOp?.carta_id, miseEnPlaceSeleccionada: Array.from(miseSeleccionadas), produccionesSeleccionadas: Array.from(produccionesSeleccionadas) })
      toast.success(`${r.data.inserted} tareas cargadas`)
      const r2 = await api.get(`/operativas/${activeOp.id}`)
      setTareas(r2.data.tareas || [])
      setShowCargar(false)
    } catch (e) {
      // Solo mostrar error si realmente falló la carga (no si las tareas se cargaron bien)
      if (!e?.response?.data?.inserted) {
        toast.error('Error cargando tareas')
      }
    }
    finally { setSaving(false) }
  }

  const openPdf = () => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/operativas/pdf/${activeOp.id}?token=${token}`, '_blank')
  }

  const openEditTarea = (t) => {
    setNewTarea({ tipo: t.tipo, nombre: t.nombre, descripcion: t.descripcion||'', conservacion: t.conservacion||'', cantidad: t.cantidad||'', unidad: t.unidad||'', turno: t.turno||'ambos', responsableId: t.responsable_id||'', responsableNombre: t.responsable_nombre||'', caducidad: t.caducidad||'', envasadoVacio: !!t.envasado_vacio, abatido: !!t.abatido, congelado: !!t.congelado, temperaturaObjetivo: t.temperatura_objetivo||'', esCritico: !!t.es_critico, notas: t.notas||'' })
    setShowTareaModal(t)
  }

  const openNewTarea = async () => {
    setNewTarea({ tipo: 'mise_en_place', nombre: '', descripcion: '', conservacion: '', cantidad: '', unidad: '', turno: 'ambos', responsableId: '', responsableNombre: '', caducidad: '', elaborar: false, abatido: false, envasadoVacio: false, frioPositivo: false, congelado: false, temperaturaObjetivo: '', esCritico: false, notas: '' })
    setNombreSuggestions([])
    setShowSuggestions(false)
    // Cargar mise en place Y producciones de la carta activa para el autocomplete
    if (activeOp?.carta_id) {
      try {
        // Cargar mise en place
        const miseR = await api.get('/semielaborados/mise-en-place', { params: { carta_id: activeOp.carta_id, tipo: 'preparacion' } })
        setMiseDisponibles(miseR.data.mises || [])
        setPartidasMise(miseR.data.partidas || [])
      } catch {}
      try {
        // Cargar producciones
        const prodR = await api.get('/semielaborados/producciones-carta', { params: { carta_id: activeOp.carta_id, restaurant_id: activeOp.restaurant_id } })
        setProduccionesDisponibles(prodR.data.producciones || [])
        setAllRecetasNombres((prodR.data.producciones || []).map(p => ({ nombre: p.name, cantidad: p.net_quantity, unidad: p.net_unit, baseRecipeId: p.id })))
      } catch {}
    }
    // Cargar catálogo de limpiezas
    try {
      const limpR = await api.get('/appcc-registros/equipos')
      const limpiezas = (limpR.data.equipos || []).filter(e =>
        ['superficie','utensilio','lavavajillas','freidora','horno','plancha'].includes(e.tipo)
      ).map(e => ({ nombre: e.nombre, tipo: e.tipo, descripcion: e.descripcion || '' }))
      setCatalogoLimpiezas(limpiezas)
    } catch {}
    setShowTareaModal('new')
  }

  const handleNombreChange = (val) => {
    setNewTarea(p => ({ ...p, nombre: val }))
    if (val.length >= 2) {
      let suggestions = []
      if (newTarea.tipo === 'mise_en_place') {
        // Buscar en mise en place de la carta activa
        suggestions = miseDisponibles
          .filter(m => m.nombre.toLowerCase().includes(val.toLowerCase()))
          .slice(0, 8)
          .map(m => ({ nombre: m.nombre, cantidad: '', unidad: '', tipo: 'mise_en_place', descripcion: m.observations || '', conservacion: m.conservation || '' }))
      } else if (newTarea.tipo === 'produccion') {
        // Buscar en producciones de la carta activa
        suggestions = produccionesDisponibles
          .filter(p => p.name.toLowerCase().includes(val.toLowerCase()))
          .slice(0, 8)
          .map(p => ({ nombre: p.name, cantidad: p.net_quantity || '', unidad: p.net_unit || '', tipo: 'produccion', baseRecipeId: p.id }))
      } else if (newTarea.tipo === 'limpieza') {
        // Buscar en catálogo de limpiezas
        suggestions = catalogoLimpiezas
          .filter(l => l.nombre.toLowerCase().includes(val.toLowerCase()))
          .slice(0, 8)
          .map(l => ({ nombre: l.nombre, tipo: 'limpieza', descripcion: l.descripcion || '' }))
      } else {
        // Fallback: recetas base
        suggestions = allRecetasNombres.filter(r => r.nombre.toLowerCase().includes(val.toLowerCase())).slice(0, 8)
      }
      setNombreSuggestions(suggestions)
      setShowSuggestions(suggestions.length > 0)
    } else {
      setShowSuggestions(false)
    }
  }

  const selectSuggestion = (item) => {
    setNewTarea(p => ({
      ...p,
      nombre: item.nombre,
      cantidad: item.cantidad || p.cantidad,
      unidad: item.unidad || p.unidad,
      tipo: item.tipo || p.tipo,
      descripcion: item.descripcion || p.descripcion,
      conservacion: item.conservacion || p.conservacion,
      // Guardar baseRecipeId para que al completar la tarea se sume al stock
      ...(item.baseRecipeId ? { baseRecipeId: item.baseRecipeId } : {}),
    }))
    setShowSuggestions(false)
    setNombreSuggestions([])
  }

  // Kanban columns
  const kanbanCols = ESTADOS.map(estado => ({
    estado,
    cfg: ESTADO_CONFIG[estado],
    tareas: tareas.filter(t => t.estado === estado)
  }))

  const progreso = tareas.length > 0 ? Math.round(tareas.filter(t => t.estado === 'completado').length / tareas.length * 100) : 0

  // Modal de Cola A4
  const colaPortal = colaModal ? createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setColaModal(false)} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-slide-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg flex items-center gap-2">📋 Cola A4
            <span className="bg-amber-100 text-amber-700 text-sm font-bold px-2 py-0.5 rounded-full">{totalColaEtiquetas} etiquetas</span>
          </h3>
          <button onClick={() => setColaModal(false)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
        </div>
        <div className="space-y-2 mb-4 max-h-40 overflow-y-auto">
          {cola.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-4">La cola está vacía</p>
          ) : cola.map((item, i) => (
            <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{item.nombre}</p>
                <p className="text-xs text-gray-500">{item.conservacion}{item.caducidad ? ` · Caduca: ${new Date(item.caducidad).toLocaleDateString('es-ES')}` : ''}</p>
              </div>
              <span className="bg-symbio-red text-white text-xs font-bold px-2 py-1 rounded-lg">×{item.cantidad}</span>
              <button onClick={() => removeFromCola(item.tareaId)} className="text-gray-400 hover:text-red-500 text-lg">✕</button>
            </div>
          ))}
        </div>
        <div className="bg-gray-50 rounded-xl p-3 mb-4">
          <p className="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">Vista previa hoja A4 (10 posiciones)</p>
          <div className="grid grid-cols-5 gap-1">
            {Array.from({length: 10}, (_, i) => {
              const pos = i + 1
              const enCola = pos >= posicionInicio && pos < posicionInicio + totalColaEtiquetas
              const usada = pos < posicionInicio
              return (
                <div key={i} className={`h-8 rounded border-2 flex items-center justify-center text-xs font-bold transition-colors ${usada ? 'bg-gray-200 border-gray-300 text-gray-400' : enCola ? 'bg-symbio-red border-symbio-red text-white' : 'bg-white border-gray-200 text-gray-300'}`}>
                  {usada ? '✗' : enCola ? '🏷️' : pos}
                </div>
              )
            })}
          </div>
          <div className="flex gap-3 mt-2 text-xs text-gray-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-gray-200 rounded inline-block"></span> Usada</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-symbio-red rounded inline-block"></span> Se imprimirá</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-white border border-gray-200 rounded inline-block"></span> Libre</span>
          </div>
        </div>
        <div className="mb-4">
          <label className="label">Empezar desde la posición</label>
          <div className="flex gap-1 flex-wrap">
            {Array.from({length: 10}, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPosicionInicio(p)}
                className={`w-9 h-9 rounded-lg border-2 text-sm font-bold transition-colors ${posicionInicio === p ? 'border-symbio-red bg-red-50 text-symbio-red' : 'border-gray-200 text-gray-500 hover:border-gray-400'}`}>
                {p}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-1">Útil si ya tienes etiquetas usadas en la hoja</p>
        </div>
        {totalColaEtiquetas + posicionInicio - 1 > 10 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-800">
            ⚠️ Necesitarás {Math.ceil((totalColaEtiquetas + posicionInicio - 1) / 10)} hojas A4
          </div>
        )}
        <div className="flex gap-2">
          <button onClick={() => { clearCola(); setColaModal(false) }} className="btn-secondary flex-1 text-xs">🗑️ Vaciar cola</button>
          <button onClick={() => {
            const token = localStorage.getItem('accessToken')
            const params = cola.map(item => `items[]=${item.tareaId}:${item.cantidad}:${encodeURIComponent(item.caducidad || '')}`).join('&')
            window.open(`/api/operativas/etiqueta-cola?token=${token}&${params}&posicion=${posicionInicio}`, '_blank')
            clearCola(); setColaModal(false)
          }} className="btn-primary flex-1 text-xs">
            🖨️ Imprimir cola ({totalColaEtiquetas})
          </button>
        </div>
      </div>
    </div>
  , document.body) : null

  // Modal de etiquetas como portal (encima de todo, kanban oscurecido)
  const etiquetaPortal = etiquetaModal ? createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Overlay oscuro sobre el kanban */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setEtiquetaModal(null)} />
      {/* Modal de etiquetas */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-slide-up">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg flex items-center gap-2">🏷️ Imprimir etiqueta</h3>
          <button onClick={() => setEtiquetaModal(null)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
        </div>
        <div className="bg-symbio-beige rounded-xl p-3 mb-4">
          <p className="font-semibold text-sm">{etiquetaModal.tarea.nombre}</p>
          <p className="text-xs text-gray-500 mt-1">
            {etiquetaModal.tarea.tipo === 'produccion' ? '🟢 Producción' : '🔵 Mise en Place'}
            {etiquetaModal.tarea.conservacion && ` · ${etiquetaModal.tarea.conservacion}`}
          </p>
        </div>
        <div className="space-y-3 mb-5">
          {/* Guía de caducidades */}
          {(() => {
            const nombre = (etiquetaModal.tarea.nombre || '').toLowerCase()
            const conservacion = (etiquetaModal.tarea.conservacion || '').toLowerCase()
            const esCongelado = conservacion.includes('congel') || etiquetaModal.tarea.congelado
            const esVacio = conservacion.includes('vac') || etiquetaModal.tarea.envasadoVacio
            
            // Tabla de caducidades según tipo de elaboración (RD 1021/2022 + práctica profesional)
            const guias = [
              { patron: ['caldo','fondo','fumet','consomé','bisque'], dias: esVacio?14:esCongelado?90:4, label: 'Caldos y fondos' },
              { patron: ['salsa','vinagreta','aliño','emulsión','mayonesa','aioli','alioli'], dias: esVacio?10:esCongelado?60:3, label: 'Salsas y aliños' },
              { patron: ['crema','puré','velouté','bisque'], dias: esVacio?7:esCongelado?90:3, label: 'Cremas y purés' },
              { patron: ['masa','pasta','brioche','pan','bizcocho'], dias: esVacio?7:esCongelado?60:3, label: 'Masas y panes' },
              { patron: ['carne','pollo','cerdo','ternera','cordero','pato','confit'], dias: esVacio?14:esCongelado?90:3, label: 'Carnes cocinadas' },
              { patron: ['pescado','marisco','langosta','gamba','calamar','pulpo'], dias: esVacio?7:esCongelado?60:2, label: 'Pescados y mariscos' },
              { patron: ['arroz','risotto','paella'], dias: esCongelado?30:1, label: 'Arroces' },
              { patron: ['postre','mousse','crema pastelera','helado','sorbete'], dias: esVacio?7:esCongelado?90:3, label: 'Postres y dulces' },
              { patron: ['encurtido','escabeche','marinado'], dias: esVacio?21:esCongelado?90:7, label: 'Encurtidos y escabeches' },
              { patron: ['aceite','infusión','mantequilla'], dias: esVacio?30:esCongelado?90:14, label: 'Aceites y mantequillas' },
              { patron: ['mise','preparación','corte','brunoise','juliana'], dias: esCongelado?30:2, label: 'Mise en place' },
            ]
            
            const guia = guias.find(g => g.patron.some(p => nombre.includes(p)))
            if (!guia) return (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800">
                <p className="font-semibold mb-1">📋 Caducidades orientativas (RD 1021/2022)</p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
                  <span>🧊 Refrigerado: <strong>2-4 días</strong></span>
                  <span>🫙 Al vacío: <strong>7-14 días</strong></span>
                  <span>❄️ Congelado: <strong>1-3 meses</strong></span>
                  <span>🌡️ Máx. 4°C · Min. -18°C</span>
                </div>
              </div>
            )
            
            const hoy = new Date()
            const cad = new Date(hoy)
            cad.setDate(hoy.getDate() + guia.dias)
            const cadStr = cad.toISOString().split('T')[0]
            const cadLabel = cad.toLocaleDateString('es-ES', {day:'2-digit',month:'2-digit',year:'numeric'})
            
            return (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs">
                <p className="font-semibold text-amber-800 mb-1.5">📋 {guia.label} — Caducidad sugerida</p>
                <div className="flex items-center justify-between">
                  <div className="text-amber-700">
                    <span className="font-bold text-base text-amber-900">{guia.dias} días</span>
                    <span className="ml-1">→ {cadLabel}</span>
                    <p className="text-xs opacity-70 mt-0.5">
                      {esCongelado ? '❄️ Congelado' : esVacio ? '🫙 Al vacío' : '🧊 Refrigerado'} · RD 1021/2022
                    </p>
                  </div>
                  <button
                    onClick={() => setEtiquetaModal(p => ({ ...p, caducidad: cadStr }))}
                    className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
                    Usar esta fecha
                  </button>
                </div>
              </div>
            )
          })()}
          <div>
            <label className="label">Fecha de caducidad</label>
            <input type="date" value={etiquetaModal.caducidad}
              onChange={e => setEtiquetaModal(p => ({ ...p, caducidad: e.target.value }))}
              className="input-field" />
            <p className="text-xs text-gray-400 mt-1">Déjalo vacío si se rellena a mano</p>
          </div>
          <div>
            <label className="label">Número de etiquetas</label>
            <div className="flex items-center gap-3">
              <button onClick={() => setEtiquetaModal(p => ({ ...p, cantidad: Math.max(1, p.cantidad - 1) }))}
                className="w-9 h-9 rounded-lg bg-gray-100 hover:bg-gray-200 font-bold text-lg flex items-center justify-center">−</button>
              <span className="text-2xl font-bold w-10 text-center">{etiquetaModal.cantidad}</span>
              <button onClick={() => setEtiquetaModal(p => ({ ...p, cantidad: Math.min(50, p.cantidad + 1) }))}
                className="w-9 h-9 rounded-lg bg-gray-100 hover:bg-gray-200 font-bold text-lg flex items-center justify-center">+</button>
            </div>
          </div>
          <div>
            <label className="label">Formato de impresión</label>
            <div className="flex gap-2">
              <button onClick={() => setEtiquetaModal(p => ({ ...p, formato: 'etiqueta' }))}
                className={`flex-1 py-2 px-3 rounded-lg border-2 text-sm font-medium transition-colors ${(etiquetaModal.formato || 'etiqueta') === 'etiqueta' ? 'border-symbio-red bg-red-50 text-symbio-red' : 'border-gray-200 text-gray-500'}`}>
                🏷️ Impresora etiquetas<br/><span className="text-xs font-normal">10×5 cm · 1 por página</span>
              </button>
              <button onClick={() => setEtiquetaModal(p => ({ ...p, formato: 'a4' }))}
                className={`flex-1 py-2 px-3 rounded-lg border-2 text-sm font-medium transition-colors ${(etiquetaModal.formato || 'etiqueta') === 'a4' ? 'border-symbio-red bg-red-50 text-symbio-red' : 'border-gray-200 text-gray-500'}`}>
                📄 Hoja A4<br/><span className="text-xs font-normal">10 etiquetas por hoja</span>
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEtiquetaModal(null)} className="btn-secondary flex-1">Cancelar</button>
          {(etiquetaModal.formato || 'etiqueta') === 'a4' ? (<>
            <button onClick={() => {
              addToCola(etiquetaModal.tarea, etiquetaModal.cantidad, etiquetaModal.caducidad)
              setEtiquetaModal(null)
              toast.success(`${etiquetaModal.cantidad} etiqueta${etiquetaModal.cantidad > 1 ? 's' : ''} añadida${etiquetaModal.cantidad > 1 ? 's' : ''} a la cola A4`)
            }} className="btn-secondary flex-1 text-xs">
              📋 Añadir a cola A4
            </button>
            <button onClick={() => imprimirEtiqueta(etiquetaModal.tarea, etiquetaModal.cantidad, etiquetaModal.caducidad, etiquetaModal.formato)}
              className="btn-primary flex-1 text-xs">
              🖨️ Imprimir ahora
            </button>
          </>) : (
            <button onClick={() => imprimirEtiqueta(etiquetaModal.tarea, etiquetaModal.cantidad, etiquetaModal.caducidad, etiquetaModal.formato)}
              className="btn-primary flex-1">
              🖨️ Imprimir {etiquetaModal.cantidad} etiqueta{etiquetaModal.cantidad > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>
    </div>
  , document.body) : null

  if (activeOp) return (
    <div className="h-full flex flex-col animate-fade-in">
      {/* Header operativa activa */}
      <div className="bg-symbio-black text-white rounded-xl p-4 mb-4 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => setActiveOp(null)} className="p-1.5 text-gray-400 hover:text-white rounded-lg"><ChevronLeft size={18}/></button>
          <div>
            <h2 className="font-bold text-base">{activeOp.restaurant_name} — {activeOp.carta_name || 'Sin carta'}</h2>
            <p className="text-gray-400 text-xs">{new Date(activeOp.fecha).toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})} · {activeOp.turno === 'manana' ? 'Turno Mañana' : activeOp.turno === 'tarde' ? 'Turno Tarde' : 'Día Completo'} · Chef: {activeOp.chef_turno_nombre || '—'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Barra de progreso */}
          <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-gray-600 rounded-full overflow-hidden">
              <div className="h-full bg-green-400 rounded-full transition-all" style={{width:`${progreso}%`}}/>
            </div>
            <span className="text-xs text-gray-300">{progreso}%</span>
          </div>
          {canEdit && <button onClick={() => {
              setShowCargar(true)
              if (activeOp?.carta_id) {
                setCargarOpts(p => ({ ...p, cartaId: p.cartaId || activeOp.carta_id }))
                setMiseSeleccionadas(new Set())
                setProduccionesSeleccionadas(new Set())
                setFilterPartida('')
                setFilterPartidaProd('')
                loadMiseDisponibles(activeOp.carta_id, '')
                loadProduccionesDisponibles(activeOp.carta_id, '')
              }
            }} className="btn-secondary btn-sm text-xs flex items-center gap-1"><RefreshCw size={12}/>Cargar carta</button>}
          {canEdit && <button onClick={openNewTarea} className="btn-primary btn-sm text-xs flex items-center gap-1"><Plus size={12}/>Tarea</button>}
          <button onClick={() => setActiveKanbanTab(t => t === 'kanban' ? 'stock' : 'kanban')} className="btn-secondary btn-sm text-xs flex items-center gap-1"><Package size={12}/>{activeKanbanTab === 'kanban' ? 'Stock' : 'Kanban'}</button>
          {totalColaEtiquetas > 0 && (
            <button onClick={() => { refreshCola(); setColaModal(true) }}
              className="btn-sm text-xs flex items-center gap-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg px-2 py-1">
              📋 Cola A4
              <span className="bg-white text-amber-600 font-bold text-xs rounded-full w-5 h-5 flex items-center justify-center ml-1">{totalColaEtiquetas}</span>
            </button>
          )}
          <button onClick={openPdf} className="btn-outline btn-sm text-xs flex items-center gap-1 border-white text-white hover:bg-white hover:text-black"><Printer size={12}/>PDF</button>
        </div>
      </div>

      {/* Kanban */}
      {loadingOp ? (
        <div className="flex justify-center py-12"><div className="spinner w-8 h-8"/></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 overflow-hidden">
          {kanbanCols.map(col => {
            const Icon = col.cfg.icon
            return (
              <div key={col.estado} className={`rounded-xl border-2 ${col.estado === 'pendiente' ? 'border-red-200 bg-red-50/30' : col.estado === 'en_proceso' ? 'border-amber-200 bg-amber-50/30' : 'border-green-200 bg-green-50/30'} flex flex-col overflow-hidden`}>
                <div className={`flex items-center justify-between px-3 py-2.5 ${col.estado === 'pendiente' ? 'bg-red-100' : col.estado === 'en_proceso' ? 'bg-amber-100' : 'bg-green-100'}`}>
                  <div className="flex items-center gap-2">
                    <Icon size={15} className={col.cfg.color}/>
                    <span className="font-semibold text-sm">{col.cfg.label}</span>
                  </div>
                  <span className="text-xs font-bold bg-white rounded-full px-2 py-0.5">{col.tareas.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-2 max-h-[calc(100vh-280px)]">
                  {col.tareas.length === 0 ? (
                    <div className="text-center py-6 text-gray-400 text-xs">Sin tareas</div>
                  ) : col.tareas.map(t => (
                    <TareaCard key={t.id} tarea={t} onEstadoChange={updateEstado} onEdit={openEditTarea} isAdmin={canEdit} onEtiqueta={(tarea) => setEtiquetaModal({ tarea, cantidad: 1, caducidad: '', formato: 'etiqueta' })} />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Tab Stock Semielaborados */}
      {activeKanbanTab === 'stock' && (
        <div className="bg-white rounded-xl p-4">
          <SemielaboradosTab restaurantId={activeOp?.restaurant_id} cartaId={activeOp?.carta_id} />
        </div>
      )}

      {/* Modal tarea */}
      {showTareaModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-lg my-4">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">{showTareaModal === 'new' ? 'Nueva tarea' : 'Editar tarea'}</h3>
              <button onClick={() => setShowTareaModal(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Tipo</label>
                  <select value={newTarea.tipo} onChange={e=>{
                    const t = e.target.value
                    setNewTarea(p=>({...p, tipo:t, nombre: t==='appcc' ? 'Rellenar controles APPCC' : ''}))
                    setNombreSuggestions([])
                    setShowSuggestions(false)
                  }} className="input-field text-sm">
                    {Object.entries(TIPO_CONFIG).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}
                  </select></div>
                <div><label className="label text-xs">Turno</label>
                  <select value={newTarea.turno} onChange={e=>setNewTarea(p=>({...p,turno:e.target.value}))} className="input-field text-sm">
                    <option value="manana">Mañana</option><option value="tarde">Tarde</option><option value="ambos">Ambos</option>
                  </select></div>
              </div>
              <div className="relative"><label className="label text-xs">Nombre *</label>
                <input
                  value={newTarea.nombre}
                  onChange={e => newTarea.tipo !== 'appcc' && handleNombreChange(e.target.value)}
                  onFocus={() => newTarea.nombre.length >= 2 && setShowSuggestions(nombreSuggestions.length > 0)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  className={`input-field text-sm ${newTarea.tipo === 'appcc' ? 'bg-gray-50 text-gray-500' : ''}`}
                  readOnly={newTarea.tipo === 'appcc'}
                  placeholder={
                    newTarea.tipo === "mise_en_place" ? "Buscar en mise en place..." :
                    newTarea.tipo === "produccion" ? "Buscar en producciones..." :
                    newTarea.tipo === "limpieza" ? "Buscar en catálogo de limpiezas..." :
                    newTarea.tipo === "appcc" ? "Rellenar controles APPCC" :
                    "Nombre de la tarea..."
                  }
                  autoComplete="off"
                />
                {showSuggestions && nombreSuggestions.length > 0 && (
                  <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-symbio-lg overflow-hidden max-h-48 overflow-y-auto">
                    {nombreSuggestions.map((item, i) => (
                      <button key={i} type="button" onMouseDown={() => selectSuggestion(item)}
                        className="w-full text-left px-3 py-2 hover:bg-symbio-beige text-sm border-b border-gray-50 last:border-0 flex items-center justify-between">
                        <span className="font-medium">{item.nombre}</span>
                        {item.cantidad > 0 && <span className="text-xs text-gray-400">{parseFloat(item.cantidad).toFixed(3)} {item.unidad}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div><label className="label text-xs">Descripción / Elaboración</label>
                <textarea value={newTarea.descripcion} onChange={e=>setNewTarea(p=>({...p,descripcion:e.target.value}))} rows={3} className="input-field text-sm resize-none"/></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Cantidad</label>
                  <input type="number" step="0.001" value={newTarea.cantidad} onChange={e=>setNewTarea(p=>({...p,cantidad:e.target.value}))} className="input-field text-sm"/></div>
                <div><label className="label text-xs">Unidad</label>
                  <input value={newTarea.unidad} onChange={e=>setNewTarea(p=>({...p,unidad:e.target.value}))} className="input-field text-sm" placeholder="kg, l, ud..."/></div>
              </div>
              <div><label className="label text-xs">Responsable</label>
                <select value={newTarea.responsableId} onChange={e=>{const u=opUsers.find(u=>u.id==e.target.value);setNewTarea(p=>({...p,responsableId:e.target.value,responsableNombre:u?`${u.first_name} ${u.last_name}`:p.responsableNombre}))}} className="input-field text-sm">
                  <option value="">Sin asignar</option>
                  {opUsers.map(u=><option key={u.id} value={u.id}>{u.first_name} {u.last_name} ({u.role})</option>)}
                </select></div>
              {/* Campos producción Y mise en place: caducidad + conservación */}
              {(newTarea.tipo === 'produccion' || newTarea.tipo === 'mise_en_place') && (<>
                <div><label className="label text-xs">Caducidad</label>
                  <input type="date" value={newTarea.caducidad} onChange={e=>setNewTarea(p=>({...p,caducidad:e.target.value}))} className="input-field text-sm"/>
                  <p className="text-xs text-gray-400 mt-0.5">Déjalo vacío si se rellena a mano en la etiqueta</p>
                </div>
                <div>
                  <label className="label text-xs">Proceso de conservación</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1">
                    {[
                      {k:'elaborar', l:'Elaborar', c:null},
                      {k:'abatido', l:'Abatir', c:null},
                      {k:'envasadoVacio', l:'Envasar al vacío', c:null},
                      {k:'frioPositivo', l:'Frío positivo', c:'Refrigerado 2-4°C'},
                      {k:'congelado', l:'Congelación', c:'Congelado -18°C'},
                    ].map(item => (
                      <label key={item.k} className="flex items-center gap-1.5 text-xs cursor-pointer bg-gray-50 rounded-lg p-2 hover:bg-gray-100">
                        <input type="checkbox"
                          checked={newTarea[item.k] || false}
                          onChange={e => {
                            const v = e.target.checked
                            setNewTarea(p => ({ ...p, [item.k]: v, ...(item.c && v ? {conservacion: item.c} : {}) }))
                          }}
                          className="w-3.5 h-3.5 accent-symbio-red flex-shrink-0"/>
                        <span>{item.l}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div><label className="label text-xs">Zona de conservación</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {v:'Cámara refrigeración', icon:'🧊', label:'Cámara'},
                      {v:'Congelador', icon:'❄️', label:'Congelador'},
                      {v:'Almacén seco', icon:'📦', label:'Almacén seco'},
                    ].map(z => (
                      <button key={z.v} type="button"
                        onClick={() => setNewTarea(p => ({...p, conservacion: p.conservacion === z.v ? '' : z.v}))}
                        className={`py-2 px-2 rounded-xl border-2 text-xs font-medium transition-all flex flex-col items-center gap-0.5 ${
                          newTarea.conservacion === z.v ? 'border-symbio-red bg-red-50 text-symbio-red' : 'border-gray-200 text-gray-600'
                        }`}>
                        <span className="text-base">{z.icon}</span>
                        <span>{z.label}</span>
                      </button>
                    ))}
                  </div>
                  <input value={newTarea.conservacion} onChange={e=>setNewTarea(p=>({...p,conservacion:e.target.value}))}
                    className="input-field text-sm mt-2" placeholder="O escribe la zona de conservación..."/>
                </div>
              </>)}
              {/* APPCC: solo recordatorio */}
              {newTarea.tipo === 'appcc' && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-sm text-orange-800">
                  <p className="font-semibold">⚠️ Recordatorio de controles APPCC</p>
                  <p className="text-xs mt-1 opacity-80">Se creará una tarea recordatorio para rellenar los registros de control del día (temperaturas, limpiezas, etc.)</p>
                </div>
              )}
              <div><label className="label text-xs">Notas</label>
                <textarea value={newTarea.notas} onChange={e=>setNewTarea(p=>({...p,notas:e.target.value}))} rows={2} className="input-field text-sm resize-none"/></div>
              <div className="flex gap-3 pt-2">
                {showTareaModal !== 'new' && canEdit && <button type="button" onClick={() => deleteTarea(showTareaModal.id)} className="btn-danger btn-sm">Eliminar</button>}
                <button type="button" onClick={() => setShowTareaModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="button" onClick={saveTarea} disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-4 h-4"/> : <Save size={14}/>}Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal cargar desde carta */}
      {showCargar && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-2xl max-h-screen overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">Cargar tareas desde carta</h3>
              <button onClick={() => setShowCargar(false)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-4">
              {activeOp?.carta_name
                ? <div className="bg-symbio-beige rounded-xl p-3 text-sm"><span className="text-gray-500">Carta: </span><strong>{activeOp.carta_name}</strong></div>
                : <div className="space-y-2">
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">Esta operativa no tiene carta asignada. Selecciona una carta para cargar tareas:</div>
                    <select value={cargarOpts.cartaId} onChange={e=>{setCargarOpts(p=>({...p,cartaId:e.target.value}));if(e.target.value){loadMiseDisponibles(e.target.value,'');loadProduccionesDisponibles(e.target.value,'');}}} className="input-field">
                      <option value="">-- Selecciona una carta --</option>
                      {meta.cartas.map(c=><option key={c.id} value={c.id}>{c.name} {c.season} {c.year}</option>)}
                    </select>
                  </div>
              }
              <div><label className="label">Turno</label>
                <select value={cargarOpts.turno} onChange={e=>setCargarOpts(p=>({...p,turno:e.target.value}))} className="input-field">
                  <option value="manana">Mañana</option><option value="tarde">Tarde</option><option value="ambos">Ambos</option>
                </select></div>
              <div className="space-y-2">
                <p className="label">Incluir automáticamente:</p>
                {[['incluirMise','Mise en Place (preparaciones)'],['incluirProduccion','Producción Recetas Base'],['incluirAppcc','Controles APPCC'],['incluirLimpiezas','Limpiezas del catálogo']].map(([k,l])=>(
                  <label key={k} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={cargarOpts[k]} onChange={e=>setCargarOpts(p=>({...p,[k]:e.target.checked}))} className="w-4 h-4 accent-symbio-red"/>
                    {l}
                  </label>
                ))}
              </div>
              {(cargarOpts.cartaId || activeOp?.carta_id) && (
                <div className="border border-blue-200 rounded-xl p-3 bg-blue-50">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-blue-800">Mise en Place</p>
                    <div className="flex gap-2">
                      {partidasMise.length > 0 && (
                        <select value={filterPartida} onChange={e=>{setFilterPartida(e.target.value);loadMiseDisponibles(cargarOpts.cartaId,e.target.value)}} className="text-xs border rounded px-1 py-0.5">
                          <option value="">Todas las partidas</option>
                          {partidasMise.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      )}
                      <button onClick={selectAllMise} className="text-xs text-blue-600 hover:underline">Todas</button>
                      <button onClick={() => setMiseSeleccionadas(new Set())} className="text-xs text-gray-500 hover:underline">Ninguna</button>
                    </div>
                  </div>
                  {loadingMise ? (
                    <div className="flex justify-center py-3"><div className="spinner w-5 h-5"/></div>
                  ) : miseDisponibles.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-2">Sin mise en place disponible</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1">
                      {miseDisponibles.map((m,i) => (
                        <label key={i} className="flex items-start gap-2 text-xs cursor-pointer hover:bg-blue-100 rounded p-1">
                          <input type="checkbox" checked={miseSeleccionadas.has(m.nombre)} onChange={() => toggleMise(m.nombre)} className="w-3.5 h-3.5 accent-symbio-red mt-0.5 flex-shrink-0"/>
                          <div>
                            <span className="font-medium">{m.nombre}</span>
                            {m.partida_name && <span className="text-gray-400 ml-1">· {m.partida_name}</span>}
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                  {miseSeleccionadas.size > 0 && <p className="text-xs text-blue-700 font-medium mt-2">{miseSeleccionadas.size} seleccionadas</p>}
                </div>
              )}
              {(cargarOpts.cartaId || activeOp?.carta_id) && (
                <div className="border border-green-200 rounded-xl p-3 bg-green-50">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-green-800">Producciones</p>
                    <div className="flex gap-2">
                      {partidasProd.length > 0 && (
                        <select value={filterPartidaProd} onChange={e=>{setFilterPartidaProd(e.target.value);loadProduccionesDisponibles(cargarOpts.cartaId,e.target.value)}} className="text-xs border rounded px-1 py-0.5">
                          <option value="">Todas las partidas</option>
                          {partidasProd.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      )}
                      <button onClick={selectAllProd} className="text-xs text-green-600 hover:underline">Todas</button>
                      <button onClick={() => setProduccionesSeleccionadas(new Set())} className="text-xs text-gray-500 hover:underline">Ninguna</button>
                    </div>
                  </div>
                  {loadingProd ? (
                    <div className="flex justify-center py-3"><div className="spinner w-5 h-5"/></div>
                  ) : produccionesDisponibles.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-2">Sin producciones disponibles</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1">
                      {produccionesDisponibles.map(p => (
                        <label key={p.id} className="flex items-start gap-2 text-xs cursor-pointer hover:bg-green-100 rounded p-1">
                          <input type="checkbox" checked={produccionesSeleccionadas.has(p.id)} onChange={() => toggleProduccion(p.id)} className="w-3.5 h-3.5 accent-symbio-red mt-0.5 flex-shrink-0"/>
                          <div className="flex-1 min-w-0">
                            <span className="font-medium">{p.name}</span>
                            {p.partida_name && <span className="text-gray-400 ml-1">· {p.partida_name}</span>}
                            <span className="text-gray-400 ml-1">({parseFloat(p.net_quantity||0).toFixed(3)} {p.net_unit})</span>
                            {p.stock_actual > 0 && <span className="ml-1 text-green-600">Stock: {parseFloat(p.stock_actual).toFixed(3)}</span>}
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                  {produccionesSeleccionadas.size > 0 && <p className="text-xs text-green-700 font-medium mt-2">{produccionesSeleccionadas.size} seleccionadas</p>}
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowCargar(false)} className="btn-secondary flex-1">Cancelar</button>
                <button onClick={cargarDesdeCarta} disabled={saving || (!cargarOpts.cartaId && !activeOp?.carta_id)} className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed">
                  {saving ? <div className="spinner w-4 h-4"/> : <RefreshCw size={14}/>}Cargar tareas
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {colaPortal}
      {etiquetaPortal}
    </div>
  )

  // Vista listado de operativas
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-symbio-black flex items-center gap-2"><ChefHat size={22} className="text-symbio-red"/>Operativas Diarias</h1>
          <p className="text-gray-500 text-sm mt-0.5">Gestión de tareas de cocina por turno</p>
        </div>
        {canEdit && <button onClick={() => setShowCreate(true)} className="btn-primary"><Plus size={16}/>Nueva operativa</button>}
      </div>

      {/* Filtros */}
      <div className="card flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2">
          <button onClick={() => { const d=new Date(filterDate); d.setDate(d.getDate()-1); setFilterDate(d.toISOString().split('T')[0]) }} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><ChevronLeft size={16}/></button>
          <input type="date" value={filterDate} onChange={e=>setFilterDate(e.target.value)} className="input-field text-sm w-40"/>
          <button onClick={() => { const d=new Date(filterDate); d.setDate(d.getDate()+1); setFilterDate(d.toISOString().split('T')[0]) }} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><ChevronRight size={16}/></button>
          <button onClick={() => setFilterDate(new Date().toISOString().split('T')[0])} className="text-xs text-symbio-red font-medium hover:underline">Hoy</button>
        </div>
        {!userRestId && meta.restaurants.length > 1 && (
          <select value={filterRest} onChange={e=>setFilterRest(e.target.value)} className="input-field text-sm w-48">
            <option value="">Todos los restaurantes</option>
            {meta.restaurants.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
        {isAdmin && <button onClick={() => setShowLimpiezas(true)} className="btn-secondary btn-sm flex items-center gap-1 ml-auto"><Settings size={13}/>Catálogo limpiezas</button>}
      </div>

      {/* Lista operativas */}
      {loading ? (
        <div className="flex justify-center py-12"><div className="spinner w-8 h-8"/></div>
      ) : operativas.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <ChefHat size={48} className="mx-auto mb-3 opacity-30"/>
          <p className="text-sm">Sin operativas para esta fecha.</p>
          {canEdit && <button onClick={() => setShowCreate(true)} className="btn-primary btn-sm mt-4 inline-flex"><Plus size={14}/>Crear operativa</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {operativas.map(op => {
            const pct = op.total_tareas > 0 ? Math.round(op.tareas_completadas / op.total_tareas * 100) : 0
            const turnoLabel = op.turno === 'manana' ? '🌅 Mañana' : op.turno === 'tarde' ? '🌆 Tarde' : '☀️ Día completo'
            return (
              <div key={op.id} onClick={() => openOp(op)} className="card cursor-pointer hover:shadow-symbio-lg transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-bold text-sm">{op.restaurant_name}</p>
                    <p className="text-xs text-gray-500">{op.carta_name || 'Sin carta'}</p>
                  </div>
                  <span className={`badge text-xs ${op.estado === 'cerrada' ? 'badge-green' : op.estado === 'activa' ? 'badge-blue' : 'badge-gray'}`}>
                    {op.estado === 'cerrada' ? 'Cerrada' : op.estado === 'activa' ? 'Activa' : 'Borrador'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
                  <Calendar size={12}/>{new Date(op.fecha).toLocaleDateString('es-ES')}
                  <span>·</span><span>{turnoLabel}</span>
                </div>
                {op.chef_turno_nombre && <div className="flex items-center gap-1 text-xs text-gray-500 mb-3"><User size={12}/>{op.chef_turno_nombre}</div>}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>{op.tareas_completadas}/{op.total_tareas} tareas</span>
                    <span className="font-semibold text-symbio-black">{pct}%</span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full transition-all" style={{width:`${pct}%`}}/>
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex flex-wrap justify-end gap-2 pt-2 mt-1 border-t border-gray-50">
                    {op.estado !== 'activa' && <button onClick={(e) => changeOperativaEstado(e, op, 'activa')} className="text-xs text-blue-600 hover:text-blue-800">Marcar como Activa</button>}
                    {op.estado !== 'cerrada' && <button onClick={(e) => changeOperativaEstado(e, op, 'cerrada')} className="text-xs text-green-600 hover:text-green-800">Cerrar</button>}
                    {op.estado !== 'borrador' && <button onClick={(e) => changeOperativaEstado(e, op, 'borrador')} className="text-xs text-gray-500 hover:text-gray-700">Borrador</button>}
                    <button onClick={(e) => deleteOperativa(e, op.id)} className="text-xs text-red-400 hover:text-red-600 flex items-center gap-1 transition-colors"><Trash2 size={12}/>Eliminar</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modal crear operativa */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold">Nueva operativa diaria</h3>
              <button onClick={() => setShowCreate(false)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-4">
              {!userRestId && <div><label className="label">Restaurante *</label>
                <select value={newOp.restaurantId} onChange={e=>{setNewOp(p=>({...p,restaurantId:e.target.value,cartaId:''}));loadMeta(e.target.value)}} className="input-field">
                  <option value="">Selecciona restaurante</option>
                  {meta.restaurants.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
                </select></div>}
              <div><label className="label">Carta (opcional)</label>
                <select value={newOp.cartaId} onChange={e=>setNewOp(p=>({...p,cartaId:e.target.value}))} className="input-field">
                  <option value="">Sin carta específica</option>
                  {meta.cartas.map(c=><option key={c.id} value={c.id}>{c.name} {c.season} {c.year}</option>)}
                </select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Fecha</label>
                  <input type="date" value={newOp.fecha} onChange={e=>setNewOp(p=>({...p,fecha:e.target.value}))} className="input-field"/></div>
                <div><label className="label">Turno</label>
                  <select value={newOp.turno} onChange={e=>setNewOp(p=>({...p,turno:e.target.value}))} className="input-field">
                    <option value="manana">Mañana</option><option value="tarde">Tarde</option><option value="dia_completo">Día completo</option>
                  </select></div>
              </div>
              <div><label className="label">Chef de turno</label>
                <select value={newOp.chefTurnoId} onChange={e=>{const u=meta.users.find(u=>u.id==e.target.value);setNewOp(p=>({...p,chefTurnoId:e.target.value,chefTurnoNombre:u?`${u.first_name} ${u.last_name}`:p.chefTurnoNombre}))}} className="input-field">
                  <option value="">Sin asignar</option>
                  {meta.users.map(u=><option key={u.id} value={u.id}>{u.first_name} {u.last_name} ({u.role})</option>)}
                </select></div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowCreate(false)} className="btn-secondary flex-1">Cancelar</button>
                <button onClick={createOp} disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-4 h-4"/> : <Plus size={14}/>}Crear operativa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal catálogo limpiezas */}
      {showLimpiezas && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-2xl my-4">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold flex items-center gap-2"><Settings size={16} className="text-symbio-red"/>Catálogo de Limpiezas</h3>
              <button onClick={() => { setShowLimpiezas(false); setEditLimpieza(null); setNewLimpieza({ nombre: '', zona: '', descripcion: '', frecuencia: 'diaria', turno: 'ambos' }) }} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-5 space-y-4">
              {/* Formulario nueva/editar limpieza */}
              <div className="bg-symbio-beige rounded-xl p-4 space-y-3">
                <p className="font-semibold text-sm">{editLimpieza ? 'Editar limpieza' : 'Nueva limpieza'}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label text-xs">Nombre *</label>
                    <input value={newLimpieza.nombre} onChange={e=>setNewLimpieza(p=>({...p,nombre:e.target.value}))} className="input-field text-sm" placeholder="Ej: Limpieza campana"/></div>
                  <div><label className="label text-xs">Zona</label>
                    <input value={newLimpieza.zona} onChange={e=>setNewLimpieza(p=>({...p,zona:e.target.value}))} className="input-field text-sm" placeholder="Ej: Cocina caliente"/></div>
                </div>
                <div><label className="label text-xs">Descripción</label>
                  <textarea value={newLimpieza.descripcion} onChange={e=>setNewLimpieza(p=>({...p,descripcion:e.target.value}))} rows={2} className="input-field text-sm resize-none"/></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label text-xs">Frecuencia</label>
                    <select value={newLimpieza.frecuencia} onChange={e=>setNewLimpieza(p=>({...p,frecuencia:e.target.value}))} className="input-field text-sm">
                      <option value="diaria">Diaria</option><option value="por_turno">Por turno</option>
                      <option value="semanal">Semanal</option><option value="mensual">Mensual</option>
                    </select></div>
                  <div><label className="label text-xs">Turno</label>
                    <select value={newLimpieza.turno} onChange={e=>setNewLimpieza(p=>({...p,turno:e.target.value}))} className="input-field text-sm">
                      <option value="manana">Mañana</option><option value="tarde">Tarde</option><option value="ambos">Ambos</option>
                    </select></div>
                </div>
                <div className="flex gap-2">
                  {editLimpieza && <button onClick={() => { setEditLimpieza(null); setNewLimpieza({ nombre: '', zona: '', descripcion: '', frecuencia: 'diaria', turno: 'ambos' }) }} className="btn-secondary btn-sm">Cancelar</button>}
                  <button onClick={saveLimpieza} disabled={savingLimp} className="btn-primary btn-sm flex-1">
                    {savingLimp ? <div className="spinner w-4 h-4"/> : <Save size={13}/>}
                    {editLimpieza ? 'Actualizar' : 'Añadir limpieza'}
                  </button>
                </div>
              </div>
              {/* Lista de limpiezas */}
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {limpiezasList.length === 0 ? (
                  <div className="text-center py-6 text-gray-400 text-sm">Sin limpiezas en el catálogo</div>
                ) : limpiezasList.map(l => (
                  <div key={l.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm">{l.nombre}</p>
                      <p className="text-xs text-gray-500">{l.zona ? `${l.zona} · ` : ''}{l.frecuencia} · {l.turno === 'manana' ? 'Mañana' : l.turno === 'tarde' ? 'Tarde' : 'Ambos'}</p>
                    </div>
                    <div className="flex gap-1 ml-2">
                      <button onClick={() => openEditLimpieza(l)} className="p-1.5 text-gray-400 hover:text-symbio-red rounded"><Settings size={13}/></button>
                      <button onClick={() => deleteLimpieza(l.id)} className="p-1.5 text-gray-400 hover:text-red-500 rounded"><X size={13}/></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de impresión de etiquetas */}
{etiquetaPortal}
    </div>
  )
}