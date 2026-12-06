import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Edit2, Trash2, X, ChevronLeft, ChevronRight, BookOpen, FileText, Users, ShoppingBag, BarChart2, ClipboardList, Printer, AlertTriangle, FileSpreadsheet, Shield, List } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import StaffTab from './StaffTab'
import useAuthStore from '../../hooks/useAuthStore'
import Pagination from '../../components/shared/Pagination'

const TABS = [
  { id: 'datos', label: 'Datos Carta', icon: FileText },
  { id: 'composicion', label: 'Composición', icon: BookOpen },
  { id: 'analisis', label: 'Análisis', icon: BarChart2 },
  { id: 'revision', label: 'Revisión', icon: ClipboardList },
  { id: 'staff', label: 'Staff Cocina', icon: Users },
  { id: 'ingredientes', label: 'Ingredientes', icon: ShoppingBag },
]

function TabBtn({ id, active, onClick, icon: Icon, label }) {
  return (
    <button onClick={() => onClick(id)} className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${active ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
      <Icon size={13} />{label}
    </button>
  )
}

function RevisionPlatosToggle({ platosRev, totalUdsRev, groupBySec = false, secciones = [] }) {
  const [show, setShow] = useState(false)
  const clsColorMap = {ESTRELLA:'text-green-700 bg-green-50', VACA:'text-yellow-700 bg-yellow-50', PERRO:'text-red-700 bg-red-50', PUZZLE:'text-blue-700 bg-blue-50'}
  const clsEmoji = {ESTRELLA:'⭐', VACA:'🐄', PERRO:'🐕', PUZZLE:'🧩'}
  const renderRows = (platos, udsRef, showGlobal = false) => platos.map((p,pi) => {
    const uds = parseFloat(p.uds_vendidas)||0
    const pvp = parseFloat(p.pvp_sin_iva)||0
    const fc = parseFloat(p.food_cost)||0
    const margen = pvp - fc
    const popular = udsRef > 0 ? (uds/udsRef*100) : 0
    const facLinea = uds * pvp
    const clsColor = clsColorMap[p.clasificacion] || ''
    const clsGlobalColor = clsColorMap[p.clasificacion_global] || ''
    return (
      <tr key={pi}>
        <td className="font-medium">{p.nombre_plato}</td>
        <td className="text-center">{uds}</td>
        <td className="text-right">{pvp.toFixed(2)}€</td>
        <td className="text-right">{fc.toFixed(2)}€</td>
        <td className={`text-right font-semibold ${margen>=0?'text-green-700':'text-red-600'}`}>{margen.toFixed(2)}€</td>
        <td className="text-center">{popular.toFixed(2)}%</td>
        <td className="text-right">{facLinea.toFixed(2)}€</td>
        <td><span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${clsColor}`}>{p.clasificacion||'—'}</span></td>
        {showGlobal && <td><span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${clsGlobalColor}`}>{p.clasificacion_global||'—'}</span></td>}
      </tr>
    )
  })
  const theadSec = <thead><tr><th>Plato</th><th style={{width:60}}>Uds.</th><th style={{width:70}}>PVP s/IVA</th><th style={{width:70}}>Coste/p.</th><th style={{width:70}}>Margen</th><th style={{width:65}}>Popular.</th><th style={{width:70}}>Facturac.</th><th style={{width:100}}>BCG Sección</th><th style={{width:100}}>BCG Global</th></tr></thead>
  const thead = <thead><tr><th>Plato</th><th style={{width:60}}>Uds.</th><th style={{width:70}}>PVP s/IVA</th><th style={{width:70}}>Coste/p.</th><th style={{width:70}}>Margen</th><th style={{width:65}}>Popular.</th><th style={{width:70}}>Facturac.</th><th style={{width:100}}>Clasificación</th></tr></thead>
  return (
    <div className="mb-3">
      <button type="button" onClick={() => setShow(s => !s)} className="btn-secondary btn-sm mb-2 flex items-center gap-1">
        <span>{show ? '▲' : '▼'}</span>{show ? 'Ocultar platos' : `Ver platos (${platosRev.length})`}
      </button>
      {show && (
        <div className="table-container">
          {groupBySec && secciones.length > 0 ? (() => {
            const secIds = secciones.map(s => s.id)
            const grupos = secciones.map(s => ({ nombre: s.nombre, platos: platosRev.filter(p => p.seccion_id === s.id) }))
            const sinSec = platosRev.filter(p => !p.seccion_id || !secIds.includes(p.seccion_id))
            return (
              <div className="space-y-3">
                {grupos.filter(g => g.platos.length > 0).map((g, gi) => {
                  const udsGrupo = g.platos.reduce((s,p) => s + (parseFloat(p.uds_vendidas)||0), 0)
                  return (
                    <div key={gi}>
                      <p className="text-xs font-bold text-gray-600 bg-symbio-beige px-2 py-1 rounded mb-1">📂 {g.nombre} ({g.platos.length} platos)</p>
                      <table className="table text-xs w-full">{theadSec}<tbody>{renderRows(g.platos, udsGrupo, true)}</tbody></table>
                    </div>
                  )
                })}
                {sinSec.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded mb-1">📋 Sin sección ({sinSec.length} platos)</p>
                    <table className="table text-xs w-full">{theadSec}<tbody>{renderRows(sinSec, sinSec.reduce((s,p)=>s+(parseFloat(p.uds_vendidas)||0),0), true)}</tbody></table>
                  </div>
                )}
              </div>
            )
          })() : (
            <table className="table text-xs">{thead}<tbody>{renderRows(platosRev, totalUdsRev)}</tbody></table>
          )}
        </div>
      )}
    </div>
  )
}

export default function CartasPage() {
  const { user } = useAuthStore()
  const [cartas, setCartas] = useState([])
  const [total, setTotal] = useState(0)
  const [meta, setMeta] = useState({ restaurants: [], business_clients: [], posiciones: [], seasons: [] })
  const [chefsEjecutivos, setChefsEjecutivos] = useState([])
  const [chefs, setChefs] = useState([])
  const [search, setSearch] = useState('')
  const [filterRest, setFilterRest] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [activeTab, setActiveTab] = useState('datos')
  const [saving, setSaving] = useState(false)
  const [cartaDetail, setCartaDetail] = useState(null)
  const [ingredientes, setIngredientes] = useState([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [fichasDisponibles, setFichasDisponibles] = useState([])
  const [searchFicha, setSearchFicha] = useState('')
  const [showNewRevision, setShowNewRevision] = useState(false)
  const [groupByPartida, setGroupByPartida] = useState(false)
  const [secciones, setSecciones] = useState([])
  const [showInactivas, setShowInactivas] = useState(false)
  const [editingSeccion, setEditingSeccion] = useState(null) // id de sección en edición
  const [revisionData, setRevisionData] = useState({ fechaRevision: '', fechaInicio: '', fechaFin: '', cubiertosperiodo: '', facturacionTotal: '', notas: '', platos: [] })
  const [savingRevision, setSavingRevision] = useState(false)
  const limit = 20
  const isAdmin = ['admin','chef_ejecutivo','management'].includes(user?.role)
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm({ shouldUnregister: false })

  // Tabla de ratios por complejidad (igual que StaffTab)
  const COMPLEJIDAD_RATIOS = { 1: 40, 2: 35, 3: 25, 4: 18, 5: 12 }

  const loadMeta = async () => {
    try { const r = await api.get('/cartas/meta'); setMeta(r.data) } catch {}
    try { const r = await api.get('/users?role=chef_ejecutivo&limit=100'); setChefsEjecutivos(r.data.users || []) } catch {}
    try { const r = await api.get('/users?role=chef&limit=100'); setChefs(r.data.users || []) } catch {}
  }

  const load = useCallback((forcePage) => {
    setLoading(true)
    api.get('/cartas', { params: { search, restaurant_id: filterRest||undefined, page: forcePage ?? page, limit, showInactive: showInactivas ? '1' : '0' } })
      .then(r => { setCartas(r.data.cartas || []); setTotal(r.data.total || 0) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [search, filterRest, page, showInactivas])

  useEffect(() => { loadMeta() }, [])
  useEffect(() => { load() }, [load])

  const openCreate = () => {
    reset({ season: 'TODO EL AÑO', nivelComplejidad: 1, objetivoFoodCost: 25, ratioStaffObjetivo: 35 })
    setCartaDetail(null); setIngredientes([]); setActiveTab('datos'); setModal('create')
  }

  const openEdit = async (c) => {
    setActiveTab('datos'); setCartaDetail(null); setIngredientes([])
    setModal(c); setLoadingDetail(true)
    try {
      const r = await api.get(`/cartas/${c.id}`)
      const d = r.data.carta
      setCartaDetail(d)
      const secLoaded = d.secciones || []
      setSecciones(secLoaded)
      if (secLoaded.length > 0) setGroupByPartida(true)
      // Calcular nivel de complejidad desde fichas técnicas
      const COMP_RATIOS = { 1: 40, 2: 35, 3: 25, 4: 18, 5: 12 }
      const fichasConComp = (d.fichas || []).filter(f => f.complexity_points > 0)
      const avgComp = fichasConComp.length > 0
        ? fichasConComp.reduce((s, f) => s + parseFloat(f.complexity_points || 0), 0) / fichasConComp.length
        : null
      const nivelDesdefichas = avgComp ? Math.min(5, Math.max(1, Math.round(avgComp))) : null
      // Usar nivel guardado si existe, si no usar el calculado desde fichas
      const nivelFinal = d.nivel_complejidad || nivelDesdefichas || 1
      const ratioFinal = d.ratio_staff_objetivo || COMP_RATIOS[nivelFinal] || 35
      reset({
        name: d.name || '', season: d.season || 'TODO EL AÑO', year: d.year || '',
        restaurantId: d.restaurant_id || '', businessClientId: d.business_client_id || '', chefEjecutivoId: d.chef_ejecutivo_id || '', chefId: d.chef_id || '',
        objetivoFoodCost: d.objetivo_food_cost || 25,
        precioMedioComida: d.precio_medio_comida || 0,
        precioMedioPlato: d.precio_medio_plato || 0,
        ticketMedioPax: d.ticket_medio_pax || 0,
        cubiertosPrevistosDia: d.cubiertos_previstos_dia || 0,
        ratioStaffObjetivo: ratioFinal,
        nivelComplejidad: nivelFinal,
        notes: d.notes || '',
        enVigor: d.en_vigor !== 0
      })
    } catch {} finally { setLoadingDetail(false) }
  }

  const loadIngredientes = async (cartaId) => {
    try { const r = await api.get(`/cartas/ingredientes/${cartaId}`); setIngredientes(r.data.ingredientes || []) } catch {}
  }

  const initNewRevision = () => {
    const today = new Date().toISOString().split('T')[0]
    const weekAgo = new Date(Date.now() - 7*86400000).toISOString().split('T')[0]
    // Ordenar fichas por sección (igual que en composición)
    const fichasOrdenadas = [...(cartaDetail?.fichas || [])].sort((a,b) => {
      const oa = a.seccion_order ?? 9999; const ob = b.seccion_order ?? 9999
      if (oa !== ob) return oa - ob
      return (a.seccion_name||'').localeCompare(b.seccion_name||'')
    })
    const platos = fichasOrdenadas.map(f => ({
      fichaId: f.ficha_id,
      nombrePlato: f.ficha_name,
      seccionName: f.seccion_name || (f.partida_name ? `[${f.partida_name}]` : 'Sin sección'),
      seccionId: f.seccion_id || null,
      udsVendidas: '',
      pvpSinIva: parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : (f.pvp || 0)).toFixed(2),
      foodCost: parseFloat(f.cost_per_portion || 0).toFixed(2),
      clasificacion: ''
    }))
    setRevisionData({ fechaRevision: today, fechaInicio: weekAgo, fechaFin: today, cubiertosperiodo: '', facturacionTotal: '', notas: '', platos })
    setShowNewRevision(true)
  }

  const saveRevision = async () => {
    if (!revisionData.fechaRevision) { toast.error('La fecha es obligatoria'); return }
    setSavingRevision(true)
    try {
      // Calcular días del período
      const dias = revisionData.fechaInicio && revisionData.fechaFin
        ? Math.max(1, Math.round((new Date(revisionData.fechaFin) - new Date(revisionData.fechaInicio)) / 86400000) + 1)
        : 1
      const cubiertosTotal = parseFloat(revisionData.cubiertosperiodo) || 0
      const facturacionTotal = parseFloat(revisionData.facturacionTotal) || 0
      const cubiertosdia = dias > 0 ? cubiertosTotal / dias : 0
      const facturacionDiaReal = dias > 0 ? facturacionTotal / dias : 0
      // Calcular datos de cada plato
      const totalUds = revisionData.platos.reduce((s, p) => s + (parseFloat(p.udsVendidas) || 0), 0)
      const n = revisionData.platos.length

      // Clasificación BCG — por partida si groupByPartida, global si no
      const clasificarPlatos = (platosArr, udsTotal) => {
        if (groupByPartida) {
          // Agrupar por partida y calcular BCG dentro de cada grupo
          const partidas = [...new Set(platosArr.map(p => p.seccionName || p.partidaName || 'Sin sección'))]
          const resultado = []
          for (const partida of partidas) {
            const grupo = platosArr.filter(p => (p.seccionName || p.partidaName || 'Sin sección') === partida)
            const udsGrupo = grupo.reduce((s, p) => s + (parseFloat(p.udsVendidas) || 0), 0)
            const nGrupo = grupo.length
            const umbralGrupo = nGrupo > 0 ? 0.70 * (100 / nGrupo) : 0
            const avgMargenGrupo = grupo.reduce((s, p) => s + (parseFloat(p.pvpSinIva)||0) - (parseFloat(p.foodCost)||0), 0) / nGrupo
            for (const p of grupo) {
              const uds = parseFloat(p.udsVendidas) || 0
              const pvp = parseFloat(p.pvpSinIva) || 0
              const fc = parseFloat(p.foodCost) || 0
              const margen = pvp - fc
              const facturacion = uds * pvp
              const contrib = pvp > 0 ? margen / pvp : 0
              const popularPct = udsGrupo > 0 ? (uds / udsGrupo * 100) : 0
              const altaPopularidad = popularPct >= umbralGrupo
              const altoMargen = margen >= avgMargenGrupo
              let clasificacion = p.clasificacion
              if (!clasificacion) {
                if (uds === 0) clasificacion = 'PERRO'
                else if (altaPopularidad && altoMargen) clasificacion = 'ESTRELLA'
                else if (altaPopularidad && !altoMargen) clasificacion = 'VACA'
                else if (!altaPopularidad && altoMargen) clasificacion = 'PUZZLE'
                else clasificacion = 'PERRO'
              }
              // Clasificación global (para comparar con la de sección)
              const totalUdsAll = platosArr.reduce((s,q) => s + (parseFloat(q.udsVendidas)||0), 0)
              const avgMargenAll = platosArr.reduce((s,q) => s + (parseFloat(q.pvpSinIva)||0) - (parseFloat(q.foodCost)||0), 0) / platosArr.length
              const umbralAll = platosArr.length > 0 ? 0.70 * (100 / platosArr.length) : 0
              const popularGlobal = totalUdsAll > 0 ? (uds / totalUdsAll * 100) : 0
              let clasificacionGlobal = '—'
              if (uds === 0) clasificacionGlobal = 'PERRO'
              else if (popularGlobal >= umbralAll && margen >= avgMargenAll) clasificacionGlobal = 'ESTRELLA'
              else if (popularGlobal >= umbralAll && margen < avgMargenAll) clasificacionGlobal = 'VACA'
              else if (popularGlobal < umbralAll && margen >= avgMargenAll) clasificacionGlobal = 'PUZZLE'
              else clasificacionGlobal = 'PERRO'
              resultado.push({ ...p, clasificacion, clasificacionGlobal, margenBruto: margen.toFixed(4), facturacion: facturacion.toFixed(4), margenContribucion: contrib.toFixed(4), seccionId: p.seccionId || null })
            }
          }
          return resultado
        } else {
          // BCG global (método original)
          const umbralPopularidad = n > 0 ? 0.70 * (100 / n) : 0
          const avgMargen = platosArr.reduce((s, p) => s + (parseFloat(p.pvpSinIva)||0) - (parseFloat(p.foodCost)||0), 0) / n
          return platosArr.map(p => {
            const uds = parseFloat(p.udsVendidas) || 0
            const pvp = parseFloat(p.pvpSinIva) || 0
            const fc = parseFloat(p.foodCost) || 0
            const margen = pvp - fc
            const facturacion = uds * pvp
            const contrib = pvp > 0 ? margen / pvp : 0
            const popularPct = udsTotal > 0 ? (uds / udsTotal * 100) : 0
            const altaPopularidad = popularPct >= umbralPopularidad
            const altoMargen = margen >= avgMargen
            let clasificacion = p.clasificacion
            if (!clasificacion) {
              if (uds === 0) clasificacion = 'PERRO'
              else if (altaPopularidad && altoMargen) clasificacion = 'ESTRELLA'
              else if (altaPopularidad && !altoMargen) clasificacion = 'VACA'
              else if (!altaPopularidad && altoMargen) clasificacion = 'PUZZLE'
              else clasificacion = 'PERRO'
            }
            return { ...p, clasificacion, clasificacionGlobal: clasificacion, margenBruto: margen.toFixed(4), facturacion: facturacion.toFixed(4), margenContribucion: contrib.toFixed(4), seccionId: p.seccionId || null }
          })
        }
      }

      const platos = clasificarPlatos(revisionData.platos, totalUds)
      await api.post(`/cartas/revisiones/${modal.id}`, { ...revisionData, platos, diasPeriodo: dias, cubiertosperiodo: cubiertosTotal, facturacionDiaReal, facturacionTotal })
      toast.success('Revisión guardada correctamente')
      setShowNewRevision(false)
      const r = await api.get(`/cartas/${modal.id}`)
      setCartaDetail(r.data.carta)
    } catch (err) { toast.error(err.response?.data?.error || 'Error al guardar') }
    finally { setSavingRevision(false) }
  }

  const deleteRevision = async (revId) => {
    if (!confirm('¿Eliminar esta revisión?')) return
    try {
      await api.delete(`/cartas/revisiones/${modal.id}/${revId}`)
      toast.success('Revisión eliminada')
      const r = await api.get(`/cartas/${modal.id}`)
      setCartaDetail(r.data.carta)
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const onTabChange = async (tab) => {
    setActiveTab(tab)
    if (tab === 'ingredientes' && modal !== 'create' && modal?.id) await loadIngredientes(modal.id)
  }

  // ── Gestión de secciones ──
  const addSeccion = async () => {
    if (!modal || modal === 'create') return
    try {
      const r = await api.post(`/cartas/secciones/${modal.id}`, { nombre: 'Nueva sección' })
      const updated = await api.get(`/cartas/${modal.id}`)
      setCartaDetail(updated.data.carta)
      setSecciones(updated.data.carta.secciones || [])
      setEditingSeccion(r.data.id) // abrir edición inmediatamente
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const renameSeccion = async (id, nombre) => {
    if (!nombre.trim()) return
    try {
      await api.put(`/cartas/secciones/${modal.id}/${id}`, { nombre })
      const updated = await api.get(`/cartas/${modal.id}`)
      setCartaDetail(updated.data.carta)
      setSecciones(updated.data.carta.secciones || [])
      setEditingSeccion(null)
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const deleteSeccion = async (id) => {
    if (!confirm('¿Eliminar esta sección? Las fichas quedarán sin sección asignada.')) return
    try {
      await api.delete(`/cartas/secciones/${modal.id}/${id}`)
      const updated = await api.get(`/cartas/${modal.id}`)
      setCartaDetail(updated.data.carta)
      setSecciones(updated.data.carta.secciones || [])
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const assignFichaToSeccion = async (fichaId, seccionId) => {
    try {
      await api.put(`/cartas/fichas/${modal.id}`, { fichaId, seccionId: seccionId || null })
      const updated = await api.get(`/cartas/${modal.id}`)
      setCartaDetail(updated.data.carta)
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const searchFichas = async (q) => {
    if (q.length < 2) { setFichasDisponibles([]); return }
    try { const r = await api.get('/fichas', { params: { search: q, limit: 20 } }); setFichasDisponibles(r.data.fichas || []) } catch {}
  }

  const addFicha = async (fichaId) => {
    if (!modal || modal === 'create') return
    try {
      await api.post(`/cartas/fichas/${modal.id}`, { fichaId })
      toast.success('Ficha añadida')
      const r = await api.get(`/cartas/${modal.id}`); setCartaDetail(r.data.carta)
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const removeFicha = async (fichaId) => {
    if (!confirm('¿Quitar esta ficha de la carta?')) return
    try {
      await api.delete(`/cartas/fichas/${modal.id}/${fichaId}`)
      toast.success('Ficha eliminada')
      const r = await api.get(`/cartas/${modal.id}`); setCartaDetail(r.data.carta)
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      if (modal === 'create') { await api.post('/cartas', data); toast.success('Carta creada') }
      else { await api.put(`/cartas/${modal.id}`, data); toast.success('Carta actualizada') }
      if (modal === 'create') setSearch(data.name || '')
      setPage(1); load(1); setModal(null)
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
    finally { setSaving(false) }
  }

  const deleteCarta = async (id) => {
    if (!confirm('¿Eliminar esta carta?')) return
    try { await api.delete(`/cartas/${id}`); toast.success('Carta eliminada'); load() }
    catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const toggleActivaCarta = async (c) => {
    const nuevoEstado = c.is_active === 0 ? true : false
    try {
      await api.put(`/cartas/${c.id}`, { isActive: nuevoEstado })
      toast.success(nuevoEstado ? 'Carta activada ✅' : 'Carta desactivada ⚫')
      load()
    } catch(e) { toast.error('Error al cambiar estado') }
  }

  const toggleEnVigor = async (c) => {
    const nuevoEstado = c.en_vigor === 0 ? true : false
    try {
      await api.put(`/cartas/${c.id}`, { enVigor: nuevoEstado })
      toast.success(nuevoEstado ? 'Carta marcada como En Vigor ✅' : 'Carta marcada como No en Vigor ⚫')
      load()
    } catch(e) { toast.error('Error al cambiar estado') }
  }

  const openPdf = (id, mode) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/pdf/${id}?token=${token}&mode=${mode}`, '_blank')
  }

  const openAllergensPdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/allergens-pdf/${id}?token=${token}`, '_blank')
  }

  const openIngredientesPdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/ingredientes-pdf/${id}?token=${token}`, '_blank')
  }

  const openAppccPdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/appcc-pdf/${id}?token=${token}`, '_blank')
  }
  const openSalaPdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/sala-pdf/${id}?token=${token}`, '_blank')
  }

  const openListadoPdf = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/listado-pdf/${id}?token=${token}`, '_blank')
  }

  const openExcel = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/escandallo-excel/${id}?token=${token}`, '_blank')
  }

  const openChecklist = (id) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/cartas/checklist/${id}?token=${token}`, '_blank')
  }

  const calcAnalisis = () => {
    if (!cartaDetail?.fichas?.length) return null
    const fichas = cartaDetail.fichas
    // Agrupar por sección para análisis
    const seccionesAnalisis = secciones.length > 0
      ? secciones.map(s => ({ id: s.id, nombre: s.nombre, fichas: fichas.filter(f => f.seccion_id === s.id) }))
      : null
    const fichasSinSeccion = fichas.filter(f => !f.seccion_id)
    const n = fichas.length
    const avgCost = fichas.reduce((s, f) => s + (parseFloat(f.cost_per_portion) || 0), 0) / n
    const avgPvp = fichas.reduce((s, f) => s + (parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp) || 0), 0) / n
    const avgRatio = fichas.reduce((s, f) => s + (parseFloat(f.ratio_cost_income) || 0), 0) / n
    const prices = fichas.map(f => parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp) || 0).filter(p => p > 0).sort((a, b) => a - b)
    const minPrice = prices[0] || 0; const maxPrice = prices[prices.length - 1] || 0
    const dispersion = minPrice > 0 ? maxPrice / minPrice : 0
    const interval = (maxPrice - minPrice) / 3
    const lowCut = minPrice + interval; const highCut = minPrice + interval * 2
    const low = fichas.filter(f => (parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp) || 0) <= lowCut).length
    const mid = fichas.filter(f => { const p = parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp) || 0; return p > lowCut && p <= highCut }).length
    const high = fichas.filter(f => (parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp) || 0) > highCut).length
    return { total: n, avgCost, avgPvp, avgRatio, minPrice, maxPrice, dispersion, lowCut, highCut, low, mid, high }
  }

  const analisis = calcAnalisis()

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold text-symbio-black">Cartas</h1><p className="text-gray-500 text-sm">{total} cartas</p></div>
        <div className="flex items-center gap-2 flex-wrap">
            {isAdmin && <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={15} />Nueva Carta</button>}
          </div>
      </div>
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar carta..." className="input-field pl-9" /></div>
        <select value={filterRest} onChange={e => { setFilterRest(e.target.value); setPage(1) }} className="input-field w-auto min-w-[180px]">
          <option value="">Todos los restaurantes</option>
          {meta.restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>

      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div>
        : cartas.length === 0 ? (
          <div className="card text-center py-16"><BookOpen size={48} className="mx-auto text-gray-200 mb-4" /><p className="text-gray-500">No hay cartas todavía</p>{isAdmin && <button onClick={openCreate} className="btn-primary btn-sm mt-4 mx-auto"><Plus size={14} />Nueva Carta</button>}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {cartas.map(c => (
              <div key={c.id} className="bg-white rounded-xl shadow-symbio hover:shadow-symbio-lg transition-shadow p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-semibold text-sm text-symbio-black truncate">{c.name}</h3>
                      {c.is_active === 0 && <span className="text-xs bg-gray-100 text-gray-400 rounded-full px-2 py-0.5 flex-shrink-0">Inactiva</span>}
                      {c.en_vigor === 0 && c.is_active !== 0 && <span className="text-xs bg-amber-100 text-amber-600 rounded-full px-2 py-0.5 flex-shrink-0">No en vigor</span>}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{c.season} {c.year ? `· ${c.year}` : ''}</p>
                  </div>
                  <span className="badge-blue text-xs ml-2 flex-shrink-0">{c.ficha_count} fichas</span>
                </div>
                {c.restaurant_name && <p className="text-xs text-gray-500 mb-1 truncate">{c.restaurant_name}</p>}
                {c.ultima_revision && <p className="text-xs text-green-600 mb-3">Última revisión: {new Date(c.ultima_revision).toLocaleDateString('es-ES')}</p>}
                <div className="flex gap-1 flex-wrap">
                  <button onClick={() => openEdit(c)} className="btn-primary btn-sm flex-1 text-xs"><Edit2 size={12} />Editar</button>
                  <button onClick={() => openPdf(c.id, 'full_escandallo')} className="btn-secondary btn-sm" title="PDF con escandallo"><Printer size={12} /></button>
                  <button onClick={() => openChecklist(c.id)} className="btn-outline btn-sm" title="Check List"><ClipboardList size={12} /></button>
                  <button onClick={() => openAllergensPdf(c.id)} className="btn-outline btn-sm" title="PDF Alérgenos"><AlertTriangle size={12} /></button>
                  <button onClick={() => openIngredientesPdf(c.id)} className="btn-secondary btn-sm" title="Ingredientes PDF"><ShoppingBag size={12} /></button>
                  <button onClick={() => openExcel(c.id)} className="btn-secondary btn-sm" title="Excel Escandallos"><FileSpreadsheet size={12} /></button>
                  {isAdmin && (
                    <button
                      onClick={() => toggleEnVigor(c)}
                      className={`btn-sm flex-shrink-0 ${c.en_vigor !== 0 ? 'btn-outline' : 'btn-secondary'}`}
                      title={c.en_vigor !== 0 ? 'Marcar como No en Vigor' : 'Marcar como En Vigor'}
                    >
                      {c.en_vigor !== 0 ? '🟢' : '⚫'}
                    </button>
                  )}
                  {isAdmin && <button onClick={() => deleteCarta(c.id)} className="btn-danger btn-sm"><Trash2 size={12} /></button>}
                </div>
              </div>
            ))}
          </div>
        )}

      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-1 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-7xl my-2 sm:my-4">
            <div className="p-4 sm:p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <div className="flex items-center justify-between mb-2 sm:mb-0">
                <h2 className="text-lg font-bold">{modal === 'create' ? 'Nueva Carta' : modal.name}</h2>
                <button onClick={() => setModal(null)} className="ml-2 flex-shrink-0"><X size={20} /></button>
              </div>
              {modal !== 'create' && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button onClick={() => openPdf(modal.id, 'full_escandallo')} className="btn-secondary btn-sm text-xs"><Printer size={12} />Con escandallo</button>
                  <button onClick={() => openPdf(modal.id, 'simple_escandallo')} className="btn-secondary btn-sm text-xs"><FileText size={12} />Sin escandallo</button>
                  <button onClick={() => openChecklist(modal.id)} className="btn-outline btn-sm text-xs"><ClipboardList size={12} />Check List</button>
                  <button onClick={() => openAllergensPdf(modal.id)} className="btn-outline btn-sm text-xs"><AlertTriangle size={12} />Alérgenos</button>
                  <button onClick={() => openIngredientesPdf(modal.id)} className="btn-secondary btn-sm text-xs"><ShoppingBag size={12} />Ingredientes PDF</button>
                  <button onClick={() => openAppccPdf(modal.id)} className="btn-outline btn-sm text-xs"><Shield size={12} />APPCC PDF</button>
                  <button onClick={() => openListadoPdf(modal.id)} className="btn-secondary btn-sm text-xs"><List size={12} />Listado platos</button>
                  <button onClick={() => openSalaPdf(modal.id)} className="btn-outline btn-sm text-xs"><Users size={12} />Guía Sala</button>
                  <button onClick={() => openExcel(modal.id)} className="btn-secondary btn-sm text-xs"><FileSpreadsheet size={12} />Excel</button>
                </div>
              )}
            </div>
            <div className="flex border-b px-5 overflow-x-auto">
              {TABS.map(t => <TabBtn key={t.id} id={t.id} active={activeTab === t.id} onClick={onTabChange} icon={t.icon} label={t.label} />)}
            </div>
            {loadingDetail && <div className="flex justify-center py-8"><div className="spinner w-8 h-8" /></div>}
            {!loadingDetail && (
              <form onSubmit={handleSubmit(onSubmit)} className="p-5">
                {activeTab === 'datos' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2"><label className="label">Nombre *</label><input {...register('name', { required: 'Requerido' })} className={`input-field ${errors.name ? 'input-error' : ''}`} /></div>
                      <div><label className="label">Temporada</label><select {...register('season')} className="input-field">{meta.seasons.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                      <div><label className="label">Año</label><input {...register('year')} type="number" min="2020" max="2030" className="input-field" /></div>
                      <div><label className="label">Restaurante</label><select {...register('restaurantId')} className="input-field"><option value="">Sin restaurante</option>{meta.restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                      <div><label className="label">Chef Ejecutivo</label><select {...register('chefEjecutivoId')} className="input-field"><option value="">Sin asignar</option>{chefsEjecutivos.map(u => <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>)}</select></div>
                      <div><label className="label">Chef / Jefe de cocina</label><select {...register('chefId')} className="input-field"><option value="">Sin asignar</option>{chefs.map(u => <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>)}</select></div>
                      <div><label className="label">Cliente</label><select {...register('businessClientId')} className="input-field"><option value="">Sin cliente</option>{meta.business_clients.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                    </div>
                    <div className="bg-symbio-beige rounded-xl p-4">
                      <p className="font-semibold text-sm mb-3">Objetivos económicos</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div><label className="label text-xs">Objetivo food cost (%)</label><input {...register('objetivoFoodCost')} type="number" step="0.1" className="input-field" /></div>
                        <div><label className="label text-xs">Precio medio plato (€)</label><input {...register('precioMedioPlato')} type="number" step="0.01" className="input-field" /></div>
                        <div><label className="label text-xs">Ticket medio/pax (€)</label><input {...register('ticketMedioPax')} type="number" step="0.01" className="input-field" /></div>
                        <div><label className="label text-xs">Cubiertos previstos/día</label><input {...register('cubiertosPrevistosDia')} type="number" className="input-field" /></div>
                        <div>
                          <label className="label text-xs">
                            Nivel complejidad
                            {(() => {
                              const fichasConComp = (cartaDetail?.fichas || []).filter(f => f.complexity_points > 0)
                              if (fichasConComp.length === 0) return null
                              const avg = fichasConComp.reduce((s,f) => s + parseFloat(f.complexity_points||0), 0) / fichasConComp.length
                              return <span className="ml-2 text-xs text-symbio-red font-semibold">(fichas: {avg.toFixed(1)} → nivel {Math.min(5,Math.max(1,Math.round(avg)))})</span>
                            })()}
                          </label>
                          <select {...register('nivelComplejidad')} onChange={e => {
                            const nivel = parseInt(e.target.value)
                            setValue('nivelComplejidad', nivel)
                            setValue('ratioStaffObjetivo', COMPLEJIDAD_RATIOS[nivel] || 35)
                          }} className="input-field">
                            {[
                              {v:1,l:'1 ★ — Muy sencilla'},
                              {v:2,l:'2 ★★ — Sencilla-Media'},
                              {v:3,l:'3 ★★★ — Media'},
                              {v:4,l:'4 ★★★★ — Alta'},
                              {v:5,l:'5 ★★★★★ — Muy alta'},
                            ].map(x => <option key={x.v} value={x.v}>{x.l}</option>)}
                          </select>
                          <p className="text-xs text-gray-400 mt-1">Ratio sugerido: {COMPLEJIDAD_RATIOS[watch('nivelComplejidad')] || 35} cub/persona</p>
                        </div>
                        <div>
                          <label className="label text-xs">Ratio staff objetivo (cubiertos/persona)</label>
                          <input {...register('ratioStaffObjetivo')} type="number" step="0.5" min="1" className="input-field" placeholder="35" />
                          <p className="text-xs text-gray-400 mt-1">Se actualiza automáticamente con la complejidad</p>
                        </div>
                      </div>
                    </div>
                    <div><label className="label">Notas</label><textarea {...register('notes')} rows={3} className="input-field resize-none" /></div>
                    {/* Check En vigor */}
                    <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <input
                        type="checkbox"
                        id="enVigor"
                        {...register('enVigor')}
                        className="w-4 h-4 accent-symbio-red"
                      />
                      <label htmlFor="enVigor" className="cursor-pointer">
                        <span className="text-sm font-semibold text-gray-700">Carta en vigor</span>
                        <p className="text-xs text-gray-500">Marca esta carta como actualmente en uso en el restaurante. Solo las cartas en vigor aparecen en el dashboard y en los análisis.</p>
                      </label>
                    </div>
                    {/* Panel comparativa objetivos vs real */}
                    {modal !== 'create' && cartaDetail?.revisiones?.length > 0 && (() => {
                      const lastRev = cartaDetail.revisiones[0]
                      const objFoodCost = parseFloat(cartaDetail.objetivo_food_cost || 0)
                      const objTicket = parseFloat(cartaDetail.ticket_medio_pax || 0)
                      const objCubiertos = parseInt(cartaDetail.cubiertos_previstos_dia || 0)
                      const objRatioStaff = parseFloat(cartaDetail.ratio_staff_objetivo || 35)

                      // Datos del período de la revisión
                      const diasPeriodo = parseInt(lastRev.dias_periodo || 1)
                      const cubiertosTotal = parseInt(lastRev.cubiertos_periodo || 0)
                      const facturacionTotal = parseFloat(lastRev.facturacion_total || lastRev.facturacion_dia_real || 0)

                      // Medias diarias calculadas
                      const realFactDia = diasPeriodo > 0 ? facturacionTotal / diasPeriodo : parseFloat(lastRev.facturacion_dia_real || 0)
                      const realCubiertosDia = diasPeriodo > 0 ? cubiertosTotal / diasPeriodo : cubiertosTotal

                      // Ticket medio real = facturación total / cubiertos totales del período
                      const realTicket = cubiertosTotal > 0 && facturacionTotal > 0 ? facturacionTotal / cubiertosTotal : 0

                      // Calcular food cost real desde fichas de la carta ponderado por unidades vendidas
                      const fichas = cartaDetail.fichas || []
                      const platosRev = lastRev.platos || []
                      let totalVentas = 0, totalCoste = 0, totalFacturacion = 0
                      fichas.forEach(f => {
                        const plato = platosRev.find(p => p.ficha_id === f.ficha_id)
                        const uds = plato ? (parseFloat(plato.uds_vendidas) || 0) : 0
                        const pvp = parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : (f.pvp || 0))
                        const coste = parseFloat(f.cost_per_portion || 0)
                        totalVentas += uds
                        totalCoste += uds * coste
                        totalFacturacion += uds * pvp
                      })
                      const realFoodCost = totalFacturacion > 0 ? (totalCoste / totalFacturacion) * 100 : 0
                      const avgCostReal = totalVentas > 0 ? totalCoste / totalVentas : (fichas.length > 0 ? fichas.reduce((s,f) => s + (parseFloat(f.cost_per_portion)||0), 0) / fichas.length : 0)

                      const objFactDia = objCubiertos > 0 && objTicket > 0 ? objCubiertos * objTicket : 0
                      // Ratio staff real: cubiertos/día ÷ staff total (desde estructura de staff si existe)
                      const staffTotal = cartaDetail.staffEstructura?.staff_total || 0
                      const realRatioStaff = staffTotal > 0 && realCubiertosDia > 0 ? realCubiertosDia / staffTotal : 0
                      const diff = (real, obj) => obj > 0 ? ((real/obj)-1)*100 : 0
                      const MetricCard = ({label, obj, real, unit='€', inverse=false, decimals=2}) => {
                        const d = diff(real, obj)
                        const good = inverse ? d <= 0 : d >= 0
                        return (
                          <div className="bg-white rounded-lg p-3">
                            <p className="text-gray-500 text-xs mb-1">{label}</p>
                            <p className="text-gray-400 text-xs">Obj: {obj > 0 ? `${obj.toFixed(decimals)}${unit}` : '—'}</p>
                            <p className={`font-bold text-sm ${real > 0 ? (good ? 'text-green-700' : 'text-red-600') : 'text-gray-400'}`}>
                              Real: {real > 0 ? `${real.toFixed(decimals)}${unit}` : '—'}
                            </p>
                            {real > 0 && obj > 0 && (
                              <p className={`text-xs font-medium ${good ? 'text-green-600' : 'text-red-600'}`}>
                                {good ? '▲' : '▼'} {Math.abs(d).toFixed(1)}%
                              </p>
                            )}
                          </div>
                        )
                      }
                      return (
                        <div className="bg-symbio-beige rounded-xl p-4">
                          <p className="font-semibold text-sm mb-1 flex items-center gap-2">
                            <BarChart2 size={15} className="text-symbio-red" />
                            Comparativa Objetivos vs. Real — {new Date(lastRev.fecha_revision).toLocaleDateString('es-ES')}
                          </p>
                          {diasPeriodo > 1 && (
                            <p className="text-xs text-gray-500 mb-3">
                              Período: {diasPeriodo} días · {cubiertosTotal} cubiertos totales · {facturacionTotal.toFixed(2)} € facturación total
                            </p>
                          )}
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                            <MetricCard label="Facturación/día" obj={objFactDia} real={realFactDia} />
                            <MetricCard label="Cubiertos/día" obj={objCubiertos} real={realCubiertosDia} unit="" decimals={1} />
                            <MetricCard label="Ticket medio/pax" obj={objTicket} real={realTicket} />
                            <MetricCard label="Coste medio/plato" obj={0} real={avgCostReal} />
                            <MetricCard label="Food cost real" obj={objFoodCost} real={realFoodCost} unit="%" inverse={true} decimals={1} />
                            <MetricCard label="Ratio staff (cub/pers)" obj={objRatioStaff} real={realRatioStaff} unit="" decimals={1} inverse={false} />
                          </div>
                          {realFoodCost > 0 && (
                            <div className={`mt-3 text-xs p-2 rounded-lg text-center font-medium ${realFoodCost <= objFoodCost ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              Food cost real: {realFoodCost.toFixed(1)}% {realFoodCost <= objFoodCost ? '✓ Dentro del objetivo' : `⚠ ${(realFoodCost - objFoodCost).toFixed(1)}pp por encima del objetivo`}
                            </div>
                          )}
                        </div>
                      )
                    })()}
                    <div className="flex gap-3 pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button><button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button></div>
                  </div>
                )}
                {activeTab === 'composicion' && (
                  <div className="space-y-4">
                    {modal !== 'create' ? (<>
                      {/* Buscador de fichas */}
                      <div>
                        <label className="label">Añadir ficha técnica</label>
                        <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={searchFicha} onChange={e => { setSearchFicha(e.target.value); searchFichas(e.target.value) }} placeholder="Buscar ficha técnica..." className="input-field pl-8 text-sm" /></div>
                        {fichasDisponibles.length > 0 && (
                          <div className="mt-1 border border-gray-200 rounded-xl overflow-hidden shadow-symbio max-h-48 overflow-y-auto">
                            {fichasDisponibles.map(f => (
                              <button key={f.id} type="button" onClick={() => addFicha(f.id)} className="w-full text-left px-3 py-2 hover:bg-symbio-beige text-sm border-b border-gray-50 last:border-0 flex items-center justify-between">
                                <span>{f.name}</span><span className="text-xs text-gray-400">{f.partida_name || '—'}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Gestión de secciones */}
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm">Secciones de la carta ({secciones.length})</p>
                        <button type="button" onClick={addSeccion} className="btn-outline btn-sm text-xs"><Plus size={12} />Añadir sección</button>
                      </div>

                      {secciones.length === 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">
                          💡 <strong>Sin secciones definidas.</strong> Añade secciones (Entrantes, Principales, Postres...) para organizar la carta y mejorar el análisis BCG por sección.
                        </div>
                      )}

                      {/* Fichas sin sección */}
                      {(() => {
                        const sinSeccion = (cartaDetail?.fichas || []).filter(f => !f.seccion_id)
                        const conSeccion = (cartaDetail?.fichas || []).filter(f => f.seccion_id)
                        return (
                          <div className="space-y-3">
                            {/* Secciones con sus fichas */}
                            {secciones.map(sec => {
                              const fichasSec = (cartaDetail?.fichas || []).filter(f => f.seccion_id === sec.id)
                              return (
                                <div key={sec.id} className="border border-gray-200 rounded-xl overflow-hidden">
                                  <div className="bg-symbio-beige px-3 py-2 flex items-center justify-between">
                                    {editingSeccion === sec.id ? (
                                      <input
                                        autoFocus
                                        defaultValue={sec.nombre}
                                        onBlur={e => renameSeccion(sec.id, e.target.value)}
                                        onKeyDown={e => { if(e.key==='Enter') renameSeccion(sec.id, e.target.value); if(e.key==='Escape') setEditingSeccion(null) }}
                                        className="input-field text-sm py-0.5 px-2 flex-1 mr-2"
                                      />
                                    ) : (
                                      <button type="button" onClick={() => setEditingSeccion(sec.id)} className="font-semibold text-sm text-symbio-black hover:text-symbio-red flex items-center gap-1">
                                        📂 {sec.nombre} <span className="text-gray-400 font-normal text-xs">({fichasSec.length} platos)</span>
                                      </button>
                                    )}
                                    <button type="button" onClick={() => deleteSeccion(sec.id)} className="text-red-400 hover:text-red-600 ml-2"><X size={14} /></button>
                                  </div>
                                  {fichasSec.length === 0 ? (
                                    <div className="text-center py-3 text-gray-400 text-xs">Sin fichas en esta sección</div>
                                  ) : (
                                    <div className="overflow-x-auto">
                                    <table className="table text-xs w-full" >
                                      <thead><tr><th>Plato</th><th className="hidden sm:table-cell">Partida</th><th className="hidden sm:table-cell text-right" style={{width:60}}>Coste</th><th className="hidden sm:table-cell text-right" style={{width:55}}>PVP</th>{secciones.length > 0 && <th className="hidden sm:table-cell" style={{width:90}}>Sección</th>}<th style={{width:30}}></th></tr></thead>
                                      <tbody>
                                        {fichasSec.map(f => (
                                          <tr key={f.ficha_id}>
                                            <td className="font-medium">
                                              <button type="button" onClick={() => { setModal(null); window.location.href = `/dashboard/fichas-tecnicas?openId=${f.ficha_id}` }} className="text-left hover:text-symbio-red hover:underline leading-tight">{f.ficha_name}</button>
                                              <div className="sm:hidden flex gap-2 mt-0.5 text-xs">
                                                {f.partida_name && <span className="text-gray-400">{f.partida_name}</span>}
                                                <span className="text-green-700 font-medium">{f.cost_per_portion > 0 ? `${parseFloat(f.cost_per_portion).toFixed(2)}€` : ''}</span>
                                                <span className="text-symbio-red font-bold">{(parseFloat(f.pvp_deseado) > 0 ? parseFloat(f.pvp_deseado) : parseFloat(f.pvp)) > 0 ? `${(parseFloat(f.pvp_deseado) > 0 ? parseFloat(f.pvp_deseado) : parseFloat(f.pvp)).toFixed(2)}€` : ''}</span>
                                              </div>
                                            </td>
                                            <td className="hidden sm:table-cell text-gray-400 text-xs">{f.partida_name || '—'}</td>
                                            <td className="hidden sm:table-cell text-green-700 text-right">{f.cost_per_portion > 0 ? `${parseFloat(f.cost_per_portion).toFixed(2)}€` : '—'}</td>
                                            <td className="hidden sm:table-cell text-symbio-red font-bold text-right">{(parseFloat(f.pvp_deseado) > 0 ? parseFloat(f.pvp_deseado) : parseFloat(f.pvp)) > 0 ? `${(parseFloat(f.pvp_deseado) > 0 ? parseFloat(f.pvp_deseado) : parseFloat(f.pvp)).toFixed(2)}€` : '—'}</td>
                                            <td className="hidden sm:table-cell">
                                              <select value={f.seccion_id || ''} onChange={e => assignFichaToSeccion(f.ficha_id, e.target.value ? parseInt(e.target.value) : null)} className="border border-gray-300 rounded text-xs py-0.5 px-1 bg-white" style={{fontSize:'11px',maxWidth:'110px'}}>
                                                <option value="">Sin sección</option>
                                                {secciones.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                                              </select>
                                            </td>
                                            <td><button type="button" onClick={() => removeFicha(f.ficha_id)} className="text-red-400 hover:text-red-600"><X size={14} /></button></td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                    </div>
                                  )}
                                </div>
                              )
                            })}

                            {/* Fichas sin sección asignada */}
                            {sinSeccion.length > 0 && (
                              <div className="border border-dashed border-gray-300 rounded-xl overflow-hidden">
                                <div className="bg-gray-50 px-3 py-2">
                                  <p className="text-xs text-gray-500 font-medium">📋 Sin sección ({sinSeccion.length} platos)</p>
                                </div>
                                <div className="overflow-x-auto">
                                <table className="table text-xs w-full" >
                                  <thead><tr><th>Plato</th><th className="hidden sm:table-cell">Partida</th><th className="hidden sm:table-cell text-right" style={{width:60}}>Coste</th><th className="hidden sm:table-cell text-right" style={{width:55}}>PVP</th>{secciones.length > 0 && <th className="hidden sm:table-cell" style={{width:90}}>Sección</th>}<th style={{width:30}}></th></tr></thead>
                                  <tbody>
                                    {sinSeccion.map(f => (
                                      <tr key={f.ficha_id}>
                                        <td className="font-medium">
                                          <button type="button" onClick={() => { setModal(null); window.location.href = `/dashboard/fichas-tecnicas?openId=${f.ficha_id}` }} className="text-left hover:text-symbio-red hover:underline leading-tight">{f.ficha_name}</button>
                                          <div className="sm:hidden flex gap-2 mt-0.5 text-xs">
                                            {f.partida_name && <span className="text-gray-400">{f.partida_name}</span>}
                                            <span className="text-green-700 font-medium">{f.cost_per_portion > 0 ? `${parseFloat(f.cost_per_portion).toFixed(2)}€` : ''}</span>
                                            <span className="text-symbio-red font-bold">{(parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp)) > 0 ? `${parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp).toFixed(2)}€` : ''}</span>
                                          </div>
                                        </td>
                                        <td className="hidden sm:table-cell text-gray-400 text-xs">{f.partida_name || '—'}</td>
                                        <td className="hidden sm:table-cell text-green-700 text-right">{f.cost_per_portion > 0 ? `${parseFloat(f.cost_per_portion).toFixed(2)}€` : '—'}</td>
                                        <td className="hidden sm:table-cell text-symbio-red font-bold text-right">{(parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp)) > 0 ? `${parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp).toFixed(2)}€` : '—'}</td>
                                        {secciones.length > 0 && (
                                          <td className="hidden sm:table-cell">
                                            <select value="" onChange={e => assignFichaToSeccion(f.ficha_id, e.target.value ? parseInt(e.target.value) : null)} className="border border-gray-300 rounded text-xs py-0.5 px-1 bg-white" style={{fontSize:'11px',maxWidth:'100px'}}>
                                              <option value="">Asignar...</option>
                                              {secciones.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                                            </select>
                                          </td>
                                        )}
                                        <td><button type="button" onClick={() => removeFicha(f.ficha_id)} className="text-red-400 hover:text-red-600"><X size={14} /></button></td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })()}
                    </>) : <div className="text-center py-8 text-gray-400 text-sm">Guarda la carta primero para añadir fichas técnicas.</div>}
                    <div className="flex justify-end pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button></div>
                  </div>
                )}
                {activeTab === 'analisis' && (
                  <div className="space-y-4">
                    {!analisis ? <div className="text-center py-8 text-gray-400 text-sm">Añade fichas técnicas para ver el análisis.</div> : (<>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 mb-2">📊 <strong>Análisis estático</strong> — Basado en los precios y costes actuales de la carta, sin datos de ventas. Para el food cost real ponderado por ventas, usa el tab <strong>Revisión</strong>.</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="card text-center py-3"><p className="text-xs text-gray-500">Total platos</p><p className="text-2xl font-bold">{analisis.total}</p></div>
                        <div className="card text-center py-3"><p className="text-xs text-gray-500">Coste medio</p><p className="text-2xl font-bold text-green-700">{analisis.avgCost.toFixed(2)}€</p></div>
                        <div className="card text-center py-3"><p className="text-xs text-gray-500">PVP medio</p><p className="text-2xl font-bold text-symbio-red">{analisis.avgPvp.toFixed(2)}€</p></div>
                        <div className="card text-center py-3"><p className="text-xs text-gray-500">Ratio medio</p><p className="text-2xl font-bold text-gray-700">{analisis.avgRatio.toFixed(1)}%</p></div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="card"><p className="font-semibold text-sm mb-3">Dispersión de precios</p><div className="space-y-2 text-sm"><div className="flex justify-between"><span className="text-gray-500">Precio más bajo</span><span className="font-medium">{analisis.minPrice.toFixed(2)}€</span></div><div className="flex justify-between"><span className="text-gray-500">Precio más alto</span><span className="font-medium">{analisis.maxPrice.toFixed(2)}€</span></div><div className="flex justify-between"><span className="text-gray-500">Coeficiente dispersión</span><span className={`font-bold ${analisis.dispersion > 3.5 ? 'text-red-600' : analisis.dispersion > 2.5 ? 'text-amber-500' : 'text-green-600'}`}>{analisis.dispersion.toFixed(2)}{analisis.dispersion > 3.5 ? ' ⚠️ Muy alta' : analisis.dispersion > 2.5 ? ' ⚠️ Alta' : ' ✓'}</span></div></div></div>
                        <div className="card"><p className="font-semibold text-sm mb-3">Gama de precios</p><div className="space-y-2 text-sm"><div className="flex justify-between items-center"><span className="text-gray-500">Gama baja (≤{analisis.lowCut.toFixed(2)}€)</span><span className="badge-blue">{analisis.low} platos</span></div><div className="flex justify-between items-center"><span className="text-gray-500">Gama media</span><span className="badge-green">{analisis.mid} platos</span></div><div className="flex justify-between items-center"><span className="text-gray-500">Gama alta (≥{analisis.highCut.toFixed(2)}€)</span><span className="badge-yellow">{analisis.high} platos</span></div></div></div>
                      </div>
                    {/* Análisis por secciones */}
                    {analisis && secciones.length > 0 && (
                      <div className="space-y-3">
                        <p className="font-semibold text-sm text-gray-700 border-b pb-2">📂 Análisis por sección</p>
                        {secciones.map(sec => {
                          const fichasSec = (cartaDetail?.fichas || []).filter(f => f.seccion_id === sec.id)
                          if (fichasSec.length === 0) return <div key={sec.id} className="text-xs text-gray-400 italic">📂 {sec.nombre} — sin fichas</div>
                          const pvps = fichasSec.map(f => parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp)||0).filter(p=>p>0)
                          const costs = fichasSec.map(f => parseFloat(f.cost_per_portion)||0).filter(c=>c>0)
                          const avgPvp = pvps.length ? pvps.reduce((a,b)=>a+b,0)/pvps.length : 0
                          const avgCost = costs.length ? costs.reduce((a,b)=>a+b,0)/costs.length : 0
                          const avgRatio = avgPvp > 0 ? (avgCost/avgPvp)*100 : 0
                          const minP = pvps.length ? Math.min(...pvps) : 0
                          const maxP = pvps.length ? Math.max(...pvps) : 0
                          const disp = minP > 0 ? maxP/minP : 0
                          const interval = (maxP - minP) / 3
                          const lowCut = minP + interval; const highCut = minP + interval * 2
                          const low = fichasSec.filter(f => (parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp)||0) <= lowCut).length
                          const mid = fichasSec.filter(f => { const p=parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp)||0; return p>lowCut&&p<=highCut }).length
                          const high = fichasSec.filter(f => (parseFloat(parseFloat(f.pvp_deseado) > 0 ? f.pvp_deseado : f.pvp)||0) > highCut).length
                          return (
                            <div key={sec.id} className="card border border-gray-200">
                              <p className="font-semibold text-sm mb-3">📂 {sec.nombre} <span className="text-gray-400 font-normal text-xs">({fichasSec.length} platos)</span></p>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-3">
                                <div className="bg-symbio-beige rounded-lg p-2 text-center"><p className="text-gray-500">Coste medio</p><p className="font-bold text-green-700">{avgCost.toFixed(2)}€</p></div>
                                <div className="bg-symbio-beige rounded-lg p-2 text-center"><p className="text-gray-500">PVP medio</p><p className="font-bold text-symbio-red">{avgPvp.toFixed(2)}€</p></div>
                                <div className="bg-symbio-beige rounded-lg p-2 text-center"><p className="text-gray-500">Ratio medio</p><p className="font-bold">{avgRatio.toFixed(1)}%</p></div>
                                <div className="bg-symbio-beige rounded-lg p-2 text-center"><p className="text-gray-500">Margen medio</p><p className="font-bold text-blue-700">{(avgPvp - avgCost).toFixed(2)}€</p></div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div className="bg-gray-50 rounded-lg p-3">
                                  <p className="font-semibold mb-2">Dispersión de precios</p>
                                  <div className="space-y-1">
                                    <div className="flex justify-between"><span className="text-gray-500">Precio más bajo</span><span>{minP.toFixed(2)}€</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Precio más alto</span><span>{maxP.toFixed(2)}€</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Coeficiente</span>
                                      <span className={`font-bold ${disp>3.5?'text-red-600':disp>2.5?'text-amber-500':'text-green-600'}`}>
                                        {disp.toFixed(2)}{disp>3.5?' ⚠️ Muy alta':disp>2.5?' ⚠️ Alta':' ✓'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div className="bg-gray-50 rounded-lg p-3">
                                  <p className="font-semibold mb-2">Gama de precios</p>
                                  <div className="space-y-1">
                                    <div className="flex justify-between items-center"><span className="text-gray-500">Gama baja (≤{lowCut.toFixed(2)}€)</span><span className="badge-blue">{low} platos</span></div>
                                    <div className="flex justify-between items-center"><span className="text-gray-500">Gama media</span><span className="badge-green">{mid} platos</span></div>
                                    <div className="flex justify-between items-center"><span className="text-gray-500">Gama alta (≥{highCut.toFixed(2)}€)</span><span className="badge-yellow">{high} platos</span></div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                    </>)}
                    <div className="flex justify-end pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button></div>
                  </div>
                )}
                {activeTab === 'revision' && (
                  <div className="space-y-4">
                    {/* Info ERP */}
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex items-start gap-2">
                      <span className="text-lg flex-shrink-0">🔌</span>
                      <div><p className="font-semibold mb-0.5">Próximamente: Importación desde TPV</p><p>Podrás importar datos de ventas directamente desde <strong>Ágora POS, Maitre, ICG, Revo</strong> y otros sistemas. Por ahora introduce los datos manualmente.</p></div>
                    </div>
                    {/* Info ingeniería de menú */}
                    <div className="bg-blue-50 rounded-xl p-3 text-xs text-blue-700">
                      <p className="font-semibold mb-1">Ingeniería de menú — Clasificación de platos</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                        <div className="bg-green-100 rounded p-2 text-center"><p className="font-bold text-green-700">⭐ ESTRELLA</p><p className="text-green-600 text-xs">Alta popularidad + Alto margen</p></div>
                        <div className="bg-yellow-100 rounded p-2 text-center"><p className="font-bold text-yellow-700">🐄 VACA</p><p className="text-yellow-600 text-xs">Alta popularidad + Bajo margen</p></div>
                        <div className="bg-red-100 rounded p-2 text-center"><p className="font-bold text-red-700">🐕 PERRO</p><p className="text-red-600 text-xs">Baja popularidad + Bajo margen</p></div>
                        <div className="bg-blue-100 rounded p-2 text-center"><p className="font-bold text-blue-700">🧩 PUZZLE</p><p className="text-blue-600 text-xs">Baja popularidad + Alto margen</p></div>
                      </div>
                    </div>
                    {/* Botón nueva revisión */}
                    {!showNewRevision && modal !== 'create' && (
                      <div className="flex justify-end">
                        <button type="button" onClick={initNewRevision} className="btn-primary btn-sm"><Plus size={14} />Nueva Revisión</button>
                      </div>
                    )}
                    {/* Formulario nueva revisión */}
                    {showNewRevision && (
                      <div className="card border-2 border-symbio-red space-y-4">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-sm text-symbio-red">Nueva Revisión</p>
                          <button type="button" onClick={() => setShowNewRevision(false)} className="text-gray-400 hover:text-red-500"><X size={16} /></button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          <div><label className="label text-xs">Fecha revisión *</label><input type="date" value={revisionData.fechaRevision} onChange={e => setRevisionData(p => ({...p, fechaRevision: e.target.value}))} className="input-field text-sm" /></div>
                          <div><label className="label text-xs">Fecha inicio período *</label><input type="date" value={revisionData.fechaInicio} onChange={e => setRevisionData(p => ({...p, fechaInicio: e.target.value}))} className="input-field text-sm" /></div>
                          <div><label className="label text-xs">Fecha fin período *</label><input type="date" value={revisionData.fechaFin} onChange={e => setRevisionData(p => ({...p, fechaFin: e.target.value}))} className="input-field text-sm" /></div>
                          <div><label className="label text-xs">Días del período</label><input type="text" readOnly value={revisionData.fechaInicio && revisionData.fechaFin ? Math.max(1, Math.round((new Date(revisionData.fechaFin) - new Date(revisionData.fechaInicio)) / 86400000) + 1) + ' días' : '—'} className="input-field text-sm bg-gray-50 text-gray-500 cursor-not-allowed" /></div>
                          <div><label className="label text-xs">Cubiertos totales del período</label><input type="number" value={revisionData.cubiertosperiodo} onChange={e => setRevisionData(p => ({...p, cubiertosperiodo: e.target.value}))} className="input-field text-sm" placeholder="0" /></div>
                          <div><label className="label text-xs">Facturación bruta total (€)</label><input type="number" step="0.01" value={revisionData.facturacionTotal} onChange={e => setRevisionData(p => ({...p, facturacionTotal: e.target.value}))} className="input-field text-sm" placeholder="0.00" /></div>
                        </div>

                        {/* Tabla de platos */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <p className="font-semibold text-xs text-gray-600 uppercase tracking-wide">Ventas por plato</p>
                            <label className="flex items-center gap-2 cursor-pointer text-xs text-gray-600">
                              <input type="checkbox" checked={groupByPartida} onChange={e => setGroupByPartida(e.target.checked)} className="w-3.5 h-3.5 accent-symbio-red" />
                              <span>BCG por sección <span className="text-gray-400">(recomendado si &gt;15 platos)</span></span>
                            </label>
                          </div>
                          <div className="table-container">
                            <table className="table text-xs">
                              <thead><tr><th>Plato</th><th style={{width:80}}>Uds. vendidas</th><th style={{width:80}}>PVP s/IVA (€)</th><th style={{width:80}}>Coste/pers (€)</th><th style={{width:80}}>Margen (€)</th><th style={{width:70}}>Popular. %</th><th style={{width:110}}>Clasificación (auto)</th></tr></thead>
                              <tbody>
                                {(() => {
                                  const totalUds = revisionData.platos.reduce((s,p) => s + (parseFloat(p.udsVendidas)||0), 0)
                                  // Agrupar por partida si está activado
                                  const partidas = groupByPartida ? [...new Set(revisionData.platos.map(p => p.seccionName || p.partidaName || 'Sin sección'))] : null
                                  const rows = []
                                  const renderPlatos = (platosArr, udsRef) => {
                                    const nGrupo = platosArr.length
                                    const avgMargenAuto = nGrupo > 0 ? platosArr.reduce((s,p) => s + (parseFloat(p.pvpSinIva)||0) - (parseFloat(p.foodCost)||0), 0) / nGrupo : 0
                                    const avgPopAuto = nGrupo > 0 ? 0.70 * (100 / nGrupo) : 0
                                    return platosArr.map((p, idx) => {
                                      const uds = parseFloat(p.udsVendidas)||0
                                      const pvp = parseFloat(p.pvpSinIva)||0
                                      const fc = parseFloat(p.foodCost)||0
                                      const margen = pvp - fc
                                      const popular = udsRef > 0 ? (uds/udsRef*100) : 0
                                      const altaPop = popular >= avgPopAuto
                                      const altoMargen = margen >= avgMargenAuto
                                      let clsAuto = '—'
                                      if (uds === 0) { clsAuto = '🐕 PERRO' }
                                      else {
                                        if (altaPop && altoMargen) clsAuto = '⭐ ESTRELLA'
                                        else if (altaPop && !altoMargen) clsAuto = '🐄 VACA'
                                        else if (!altaPop && altoMargen) clsAuto = '🧩 PUZZLE'
                                        else clsAuto = '🐕 PERRO'
                                      }
                                      const clsColor = {'⭐ ESTRELLA':'text-green-700 bg-green-50','🐄 VACA':'text-yellow-700 bg-yellow-50','🐕 PERRO':'text-red-700 bg-red-50','🧩 PUZZLE':'text-blue-700 bg-blue-50'}[clsAuto] || 'text-gray-500'
                                      const globalIdx = revisionData.platos.indexOf(p)
                                      return (
                                        <tr key={globalIdx}>
                                          <td className="font-medium">{p.nombrePlato}</td>
                                          <td><input type="number" min="0" value={p.udsVendidas} onChange={e => setRevisionData(prev => ({...prev, platos: prev.platos.map((pl,i) => i===globalIdx ? {...pl, udsVendidas: e.target.value} : pl)}))} className="input-field text-xs py-1 px-2 w-full" placeholder="0" /></td>
                                          <td><input type="number" step="0.01" value={p.pvpSinIva} onChange={e => setRevisionData(prev => ({...prev, platos: prev.platos.map((pl,i) => i===globalIdx ? {...pl, pvpSinIva: e.target.value} : pl)}))} className="input-field text-xs py-1 px-2 w-full" /></td>
                                          <td><input type="number" step="0.01" value={p.foodCost} onChange={e => setRevisionData(prev => ({...prev, platos: prev.platos.map((pl,i) => i===globalIdx ? {...pl, foodCost: e.target.value} : pl)}))} className="input-field text-xs py-1 px-2 w-full" /></td>
                                          <td className={`text-right font-semibold ${margen>=0?'text-green-700':'text-red-600'}`}>{margen.toFixed(2)}€</td>
                                          <td className="text-center">{popular.toFixed(1)}%</td>
                                          <td><span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${clsColor}`}>{clsAuto}</span></td>
                                        </tr>
                                      )
                                    })
                                  }
                                  if (groupByPartida && partidas) {
                                    return partidas.map(partida => {
                                      const grupo = revisionData.platos.filter(p => (p.seccionName || p.partidaName || 'Sin sección') === partida)
                                      const udsGrupo = grupo.reduce((s,p) => s + (parseFloat(p.udsVendidas)||0), 0)
                                      return [
                                        <tr key={`h-${partida}`} className="bg-symbio-beige"><td colSpan={7} className="font-bold text-xs text-symbio-black py-1.5 px-3">📂 {partida} <span className="text-gray-400 font-normal">({grupo.length} platos)</span></td></tr>,
                                        ...renderPlatos(grupo, udsGrupo)
                                      ]
                                    })
                                  }
                                  // Vista global
                                  const nTotal = revisionData.platos.length
                                  const avgPopAuto = nTotal > 0 ? 0.70 * (100 / nTotal) : 0
                                  const avgMargenAuto = nTotal > 0 ? revisionData.platos.reduce((s,p) => s + (parseFloat(p.pvpSinIva)||0) - (parseFloat(p.foodCost)||0), 0) / nTotal : 0
                                  return revisionData.platos.map((p, idx) => {
                                    const uds = parseFloat(p.udsVendidas)||0
                                    const pvp = parseFloat(p.pvpSinIva)||0
                                    const fc = parseFloat(p.foodCost)||0
                                    const margen = pvp - fc
                                    const popular = totalUds > 0 ? (uds/totalUds*100) : 0
                                    // Clasificación automática
                                    const altaPop = popular >= avgPopAuto
                                    const altoMargen = margen >= avgMargenAuto
                                    let clsAuto = '—'
                                    if (uds === 0) {
                                      clsAuto = '🐕 PERRO'
                                    } else {
                                      if (altaPop && altoMargen) clsAuto = '⭐ ESTRELLA'
                                      else if (altaPop && !altoMargen) clsAuto = '🐄 VACA'
                                      else if (!altaPop && altoMargen) clsAuto = '🧩 PUZZLE'
                                      else clsAuto = '🐕 PERRO'
                                    }
                                    const clsColor = {'⭐ ESTRELLA':'text-green-700 bg-green-50','🐄 VACA':'text-yellow-700 bg-yellow-50','🐕 PERRO':'text-red-700 bg-red-50','🧩 PUZZLE':'text-blue-700 bg-blue-50'}[clsAuto] || 'text-gray-500'
                                    return (
                                      <tr key={idx}>
                                        <td className="font-medium">{p.nombrePlato}</td>
                                        <td><input type="number" min="0" value={p.udsVendidas} onChange={e => setRevisionData(prev => { const pl=[...prev.platos]; pl[idx]={...pl[idx],udsVendidas:e.target.value}; return {...prev,platos:pl} })} className="input-field text-xs py-1" placeholder="0" /></td>
                                        <td><input type="number" step="0.01" value={p.pvpSinIva} onChange={e => setRevisionData(prev => { const pl=[...prev.platos]; pl[idx]={...pl[idx],pvpSinIva:e.target.value}; return {...prev,platos:pl} })} className="input-field text-xs py-1" /></td>
                                        <td><input type="number" step="0.01" value={p.foodCost} onChange={e => setRevisionData(prev => { const pl=[...prev.platos]; pl[idx]={...pl[idx],foodCost:e.target.value}; return {...prev,platos:pl} })} className="input-field text-xs py-1" /></td>
                                        <td className={`font-semibold ${margen >= 0 ? 'text-green-700' : 'text-red-600'}`}>{uds > 0 || pvp > 0 ? margen.toFixed(2)+'€' : '—'}</td>
                                        <td className="text-gray-600">{uds > 0 ? popular.toFixed(2)+'%' : '—'}</td>
                                        <td><span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${clsColor}`}>{clsAuto}</span></td>
                                      </tr>
                                    )
                                  })
                                })()}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Panel de KPIs calculados en tiempo real */}
                        {(() => {
                          const dias = revisionData.fechaInicio && revisionData.fechaFin ? Math.max(1, Math.round((new Date(revisionData.fechaFin) - new Date(revisionData.fechaInicio)) / 86400000) + 1) : 1
                          const cubiertosTotal = parseFloat(revisionData.cubiertosperiodo) || 0
                          const facTotal = parseFloat(revisionData.facturacionTotal) || 0
                          const platosConVentas = revisionData.platos.filter(p => parseFloat(p.udsVendidas) > 0)
                          const totalUds = revisionData.platos.reduce((s,p) => s + (parseFloat(p.udsVendidas)||0), 0)
                          const avgMargen = platosConVentas.length > 0 ? platosConVentas.reduce((s,p) => s + (parseFloat(p.pvpSinIva)||0) - (parseFloat(p.foodCost)||0), 0) / platosConVentas.length : 0
                          const avgPopular = platosConVentas.length > 0 ? 100 / revisionData.platos.length : 0
                          const facturacionFood = revisionData.platos.reduce((s,p) => s + (parseFloat(p.udsVendidas)||0)*(parseFloat(p.pvpSinIva)||0), 0)
                          const precioMedioSolicitado = cubiertosTotal > 0 ? facTotal / cubiertosTotal : 0
                          const precioMedioOfertado = totalUds > 0 ? facturacionFood / totalUds : 0
                          const ratioCalidadPrecio = precioMedioOfertado > 0 && precioMedioSolicitado > 0 ? precioMedioSolicitado / precioMedioOfertado : 0
                          const cubiertosDia = dias > 0 ? cubiertosTotal / dias : 0
                          const facDia = dias > 0 ? facTotal / dias : 0
                          const platosPorComensal = cubiertosTotal > 0 ? totalUds / cubiertosTotal : 0
                          const consumoMedioPax = cubiertosTotal > 0 ? facTotal / cubiertosTotal : 0
                          // Clasificaciones
                          const nEstrella = revisionData.platos.filter(p=>p.clasificacion==='ESTRELLA').length
                          const nVaca = revisionData.platos.filter(p=>p.clasificacion==='VACA').length
                          const nPerro = revisionData.platos.filter(p=>p.clasificacion==='PERRO').length
                          const nPuzzle = revisionData.platos.filter(p=>p.clasificacion==='PUZZLE').length
                          const totalClasif = nEstrella+nVaca+nPerro+nPuzzle
                          if (totalUds === 0 && cubiertosTotal === 0 && facTotal === 0) return null
                          return (
                            <div className="space-y-3">
                              {/* KPIs generales */}
                              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                                <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Resumen del período</p>
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                                  <div className="bg-white rounded-lg p-2 border"><p className="text-xs text-gray-500">Días</p><p className="text-lg font-bold text-gray-800">{dias}</p></div>
                                  <div className="bg-white rounded-lg p-2 border"><p className="text-xs text-gray-500">Cubiertos totales</p><p className="text-lg font-bold text-gray-800">{cubiertosTotal}</p></div>
                                  <div className="bg-white rounded-lg p-2 border"><p className="text-xs text-gray-500">Uds. vendidas</p><p className="text-lg font-bold text-gray-800">{totalUds}</p></div>
                                  <div className="bg-white rounded-lg p-2 border"><p className="text-xs text-gray-500">Popularidad media</p><p className="text-lg font-bold text-blue-700">{avgPopular.toFixed(2)}%</p></div>
                                  <div className="bg-white rounded-lg p-2 border"><p className="text-xs text-gray-500">Rentabilidad media</p><p className="text-lg font-bold text-green-700">{avgMargen.toFixed(2)}€</p></div>
                                </div>
                              </div>

                              {/* Gráfico de clasificación */}
                              {totalClasif > 0 && (
                                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Clasificación de platos</p>
                                  <div className="flex items-end gap-2 h-16">
                                    {nEstrella > 0 && <div className="flex flex-col items-center gap-1 flex-1"><span className="text-xs font-bold text-green-700">{nEstrella}</span><div className="w-full bg-green-400 rounded-t" style={{height:`${(nEstrella/totalClasif)*56+8}px`}}></div><span className="text-xs text-green-700">⭐</span></div>}
                                    {nVaca > 0 && <div className="flex flex-col items-center gap-1 flex-1"><span className="text-xs font-bold text-yellow-700">{nVaca}</span><div className="w-full bg-yellow-400 rounded-t" style={{height:`${(nVaca/totalClasif)*56+8}px`}}></div><span className="text-xs text-yellow-700">🐄</span></div>}
                                    {nPuzzle > 0 && <div className="flex flex-col items-center gap-1 flex-1"><span className="text-xs font-bold text-blue-700">{nPuzzle}</span><div className="w-full bg-blue-400 rounded-t" style={{height:`${(nPuzzle/totalClasif)*56+8}px`}}></div><span className="text-xs text-blue-700">🧩</span></div>}
                                    {nPerro > 0 && <div className="flex flex-col items-center gap-1 flex-1"><span className="text-xs font-bold text-red-700">{nPerro}</span><div className="w-full bg-red-400 rounded-t" style={{height:`${(nPerro/totalClasif)*56+8}px`}}></div><span className="text-xs text-red-700">🐕</span></div>}
                                  </div>
                                </div>
                              )}

                              {/* Estudio Calidad/Precio + Consumos Medios */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {/* Estudio Calidad/Precio */}
                                <div className="bg-white border border-gray-200 rounded-xl p-3">
                                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Estudio Relación Calidad/Precio</p>
                                  <div className="space-y-1.5 text-xs">
                                    <div className="flex justify-between"><span className="text-gray-500">Facturación total food</span><span className="font-semibold">{facturacionFood.toFixed(2)} €</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Precio medio solicitado</span><span className="font-semibold">{precioMedioSolicitado.toFixed(2)} €</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Precio medio ofertado</span><span className="font-semibold">{precioMedioOfertado.toFixed(2)} €</span></div>
                                    <div className="flex justify-between border-t pt-1.5 mt-1.5">
                                      <span className="font-bold text-gray-700">Ratio Calidad/Precio</span>
                                      <span className={`font-bold text-base px-2 py-0.5 rounded ${ratioCalidadPrecio >= 0.9 && ratioCalidadPrecio <= 1.1 ? 'bg-green-100 text-green-700' : ratioCalidadPrecio < 0.9 ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                        {ratioCalidadPrecio > 0 ? ratioCalidadPrecio.toFixed(2) : '—'}
                                      </span>
                                    </div>
                                    <p className="text-gray-400 text-xs mt-1">{ratioCalidadPrecio >= 0.9 && ratioCalidadPrecio <= 1.1 ? '✓ Relación calidad/precio correcta' : ratioCalidadPrecio < 0.9 ? '⚠ Precio solicitado bajo respecto a la oferta' : '⚠ Precio solicitado alto respecto a la oferta'}</p>
                                  </div>
                                </div>
                                {/* Datos Consumos Medios */}
                                <div className="bg-white border border-gray-200 rounded-xl p-3">
                                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Datos Consumos Medios</p>
                                  <div className="space-y-1.5 text-xs">
                                    <div className="flex justify-between"><span className="text-gray-500">Facturación media diaria</span><span className="font-semibold">{facDia.toFixed(2)} €/día</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Cubiertos/día</span><span className="font-semibold">{cubiertosDia.toFixed(1)}</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Platos/comensal</span><span className="font-semibold">{platosPorComensal.toFixed(2)}</span></div>
                                    <div className="flex justify-between border-t pt-1.5 mt-1.5">
                                      <span className="font-bold text-gray-700">Consumo medio/comensal</span>
                                      <span className="font-bold text-base text-symbio-red">{consumoMedioPax.toFixed(2)} €</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })()}

                        <div><label className="label text-xs">Notas de revisión</label><textarea value={revisionData.notas} onChange={e => setRevisionData(p => ({...p, notas: e.target.value}))} rows={2} className="input-field text-sm resize-none" placeholder="Observaciones sobre esta revisión..." /></div>
                        <div className="flex gap-3"><button type="button" onClick={() => setShowNewRevision(false)} className="btn-secondary flex-1">Cancelar</button><button type="button" onClick={saveRevision} disabled={savingRevision} className="btn-primary flex-1">{savingRevision ? <div className="spinner w-5 h-5" /> : 'Guardar Revisión'}</button></div>
                      </div>
                    )}

                    {/* Revisiones existentes */}
                    {!cartaDetail?.revisiones?.length ? (
                      <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin revisiones todavía. Crea la primera revisión con datos de ventas reales.</div>
                    ) : (
                      <div className="space-y-3">
                        {cartaDetail.revisiones.map((rev, revIdx) => {
                          const diasRev = rev.dias_periodo || 1
                          const cubTot = parseInt(rev.cubiertos_periodo || 0)
                          const facTot = parseFloat(rev.facturacion_total || rev.facturacion_dia_real * diasRev || 0)
                          const facDiaRev = diasRev > 0 ? facTot / diasRev : 0
                          const cubDiaRev = diasRev > 0 ? cubTot / diasRev : 0
                          const platosRev = rev.platos || []
                          const totalUdsRev = platosRev.reduce((s,p) => s + (parseFloat(p.uds_vendidas)||0), 0)
                          const facFoodRev = platosRev.reduce((s,p) => s + (parseFloat(p.uds_vendidas)||0)*(parseFloat(p.pvp_sin_iva)||0), 0)
                          const avgMargenRev = platosRev.length > 0 ? platosRev.reduce((s,p) => s + (parseFloat(p.pvp_sin_iva)||0)-(parseFloat(p.food_cost)||0), 0) / platosRev.length : 0
                          const avgPopRev = platosRev.length > 0 ? 100 / platosRev.length : 0
                          const nEstRev = platosRev.filter(p=>p.clasificacion==='ESTRELLA').length
                          const nVacRev = platosRev.filter(p=>p.clasificacion==='VACA').length
                          const nPerRev = platosRev.filter(p=>p.clasificacion==='PERRO').length
                          const nPuzRev = platosRev.filter(p=>p.clasificacion==='PUZZLE').length
                          const consumoMedioRev = cubTot > 0 ? facTot / cubTot : 0
                          const platosPaxRev = cubTot > 0 ? totalUdsRev / cubTot : 0
                          const precSolRev = cubTot > 0 ? facTot / cubTot : 0
                          const precOfRev = totalUdsRev > 0 ? facFoodRev / totalUdsRev : 0
                          const ratioRev = precOfRev > 0 && precSolRev > 0 ? precSolRev / precOfRev : 0
                          return (
                            <div key={rev.id} className="card border border-gray-200">
                              {/* Cabecera revisión */}
                              <div className="flex items-center justify-between mb-3">
                                <div>
                                  <p className="font-bold text-sm text-gray-800">Revisión #{revIdx+1} — {new Date(rev.fecha_revision).toLocaleDateString('es-ES')}</p>
                                  {rev.fecha_inicio && rev.fecha_fin && <p className="text-xs text-gray-500">Período: {new Date(rev.fecha_inicio).toLocaleDateString('es-ES')} → {new Date(rev.fecha_fin).toLocaleDateString('es-ES')} · {diasRev} días</p>}
                                </div>
                                <div className="flex gap-2 items-center">
                                  <button type="button" onClick={() => { const tk=localStorage.getItem('accessToken'); window.open(`/api/cartas/revisiones/${modal?.id}/${rev.id}/pdf?token=${tk}`,'_blank') }} className="btn-outline btn-sm flex items-center gap-1"><Printer size={12} />Informe</button>
                                  <button type="button" onClick={() => deleteRevision(rev.id)} className="text-red-400 hover:text-red-600 btn-sm"><Trash2 size={13} /></button>
                                </div>
                              </div>

                              {/* KPIs resumen */}
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center mb-3">
                                <div className="bg-gray-50 rounded-lg p-2"><p className="text-xs text-gray-500">Cubiertos</p><p className="font-bold text-gray-800">{cubTot}</p></div>
                                <div className="bg-gray-50 rounded-lg p-2"><p className="text-xs text-gray-500">Uds. vendidas</p><p className="font-bold text-gray-800">{totalUdsRev}</p></div>
                                <div className="bg-gray-50 rounded-lg p-2"><p className="text-xs text-gray-500">Nº platos</p><p className="font-bold text-gray-800">{platosRev.length}</p></div>
                                <div className="bg-blue-50 rounded-lg p-2"><p className="text-xs text-blue-600">Popular. media</p><p className="font-bold text-blue-700">{avgPopRev.toFixed(2)}%</p></div>
                                <div className="bg-green-50 rounded-lg p-2"><p className="text-xs text-green-600">Rentab. media</p><p className="font-bold text-green-700">{avgMargenRev.toFixed(2)}€</p></div>
                              </div>

                              {/* Tabla de platos — colapsable */}
                              {platosRev.length > 0 && (
                                <RevisionPlatosToggle platosRev={platosRev} totalUdsRev={totalUdsRev} groupBySec={secciones.length > 0} secciones={secciones} />
                              )}
                              {/* Resumen BCG por sección */}
                              {secciones.length > 0 && platosRev.length > 0 && (() => {
                                const seccionesConPlatos = secciones.map(s => ({
                                  nombre: s.nombre,
                                  platos: platosRev.filter(p => p.seccion_id === s.id)
                                })).filter(s => s.platos.length > 0)
                                const sinSec = platosRev.filter(p => !p.seccion_id || !secciones.find(s => s.id === p.seccion_id))
                                if (seccionesConPlatos.length === 0) return null
                                return (
                                  <div className="mt-3">
                                    <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">BCG por sección</p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      {[...seccionesConPlatos, ...(sinSec.length > 0 ? [{nombre: 'Sin sección', platos: sinSec}] : [])].map((sec, si) => {
                                        const udsGrupo = sec.platos.reduce((s,p) => s + (parseFloat(p.uds_vendidas)||0), 0)
                                        const avgMGrupo = sec.platos.length > 0 ? sec.platos.reduce((s,p) => s + (parseFloat(p.pvp_sin_iva)||0) - (parseFloat(p.food_cost)||0), 0) / sec.platos.length : 0
                                        const nE = sec.platos.filter(p=>p.clasificacion==='ESTRELLA').length
                                        const nV = sec.platos.filter(p=>p.clasificacion==='VACA').length
                                        const nPe = sec.platos.filter(p=>p.clasificacion==='PERRO').length
                                        const nPu = sec.platos.filter(p=>p.clasificacion==='PUZZLE').length
                                        const facSec = sec.platos.reduce((s,p) => s + (parseFloat(p.uds_vendidas)||0)*(parseFloat(p.pvp_sin_iva)||0), 0)
                                        return (
                                          <div key={si} className="bg-gray-50 rounded-xl p-3 text-xs">
                                            <p className="font-semibold text-gray-700 mb-2">📂 {sec.nombre} <span className="text-gray-400 font-normal">({sec.platos.length} platos)</span></p>
                                            <div className="grid grid-cols-2 gap-1 mb-2">
                                              <div className="flex justify-between"><span className="text-gray-500">Uds. vendidas</span><span className="font-semibold">{udsGrupo}</span></div>
                                              <div className="flex justify-between"><span className="text-gray-500">Facturación</span><span className="font-semibold">{facSec.toFixed(2)}€</span></div>
                                              <div className="flex justify-between"><span className="text-gray-500">Margen medio</span><span className="font-semibold text-green-700">{avgMGrupo.toFixed(2)}€</span></div>
                                            </div>
                                            <div className="flex gap-1 flex-wrap">
                                              {nE>0 && <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-semibold">⭐ {nE}</span>}
                                              {nV>0 && <span className="px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-700 font-semibold">🐄 {nV}</span>}
                                              {nPu>0 && <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-semibold">🧩 {nPu}</span>}
                                              {nPe>0 && <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-semibold">🐕 {nPe}</span>}
                                            </div>
                                          </div>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )
                              })()}

                              {/* Gráfico clasificación + Estudio Calidad/Precio + Consumos */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {/* Gráfico */}
                                {(nEstRev+nVacRev+nPerRev+nPuzRev) > 0 && (
                                  <div className="bg-gray-50 rounded-xl p-3">
                                    <p className="text-xs font-bold text-gray-600 mb-2">Clasificación de platos</p>
                                    <div className="flex items-end gap-1.5 h-14">
                                      {nEstRev>0 && <div className="flex flex-col items-center gap-0.5 flex-1"><span className="text-xs font-bold text-green-700">{nEstRev}</span><div className="w-full bg-green-400 rounded-t" style={{height:`${(nEstRev/(nEstRev+nVacRev+nPerRev+nPuzRev))*48+6}px`}}></div><span className="text-xs">⭐</span></div>}
                                      {nVacRev>0 && <div className="flex flex-col items-center gap-0.5 flex-1"><span className="text-xs font-bold text-yellow-700">{nVacRev}</span><div className="w-full bg-yellow-400 rounded-t" style={{height:`${(nVacRev/(nEstRev+nVacRev+nPerRev+nPuzRev))*48+6}px`}}></div><span className="text-xs">🐄</span></div>}
                                      {nPuzRev>0 && <div className="flex flex-col items-center gap-0.5 flex-1"><span className="text-xs font-bold text-blue-700">{nPuzRev}</span><div className="w-full bg-blue-400 rounded-t" style={{height:`${(nPuzRev/(nEstRev+nVacRev+nPerRev+nPuzRev))*48+6}px`}}></div><span className="text-xs">🧩</span></div>}
                                      {nPerRev>0 && <div className="flex flex-col items-center gap-0.5 flex-1"><span className="text-xs font-bold text-red-700">{nPerRev}</span><div className="w-full bg-red-400 rounded-t" style={{height:`${(nPerRev/(nEstRev+nVacRev+nPerRev+nPuzRev))*48+6}px`}}></div><span className="text-xs">🐕</span></div>}
                                    </div>
                                  </div>
                                )}
                                {/* Estudio Calidad/Precio */}
                                <div className="bg-gray-50 rounded-xl p-3">
                                  <p className="text-xs font-bold text-gray-600 mb-2">Estudio Calidad/Precio</p>
                                  <div className="space-y-1 text-xs">
                                    <div className="flex justify-between"><span className="text-gray-500">Facturación food</span><span className="font-semibold">{facFoodRev.toFixed(2)}€</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Precio medio solicitado</span><span className="font-semibold">{precSolRev.toFixed(2)}€</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Precio medio ofertado</span><span className="font-semibold">{precOfRev.toFixed(2)}€</span></div>
                                    <div className="flex justify-between border-t pt-1 mt-1">
                                      <span className="font-bold">Ratio C/P</span>
                                      <span className={`font-bold px-1.5 rounded ${ratioRev>=0.9&&ratioRev<=1.1?'bg-green-100 text-green-700':ratioRev<0.9?'bg-red-100 text-red-700':'bg-yellow-100 text-yellow-700'}`}>{ratioRev>0?ratioRev.toFixed(2):'—'}</span>
                                    </div>
                                  </div>
                                </div>
                                {/* Consumos medios */}
                                <div className="bg-gray-50 rounded-xl p-3">
                                  <p className="text-xs font-bold text-gray-600 mb-2">Consumos Medios</p>
                                  <div className="space-y-1 text-xs">
                                    <div className="flex justify-between"><span className="text-gray-500">Facturación/día</span><span className="font-semibold">{facDiaRev.toFixed(2)}€</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Cubiertos/día</span><span className="font-semibold">{cubDiaRev.toFixed(1)}</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">Platos/comensal</span><span className="font-semibold">{platosPaxRev.toFixed(2)}</span></div>
                                    <div className="flex justify-between border-t pt-1 mt-1">
                                      <span className="font-bold">Consumo medio/pax</span>
                                      <span className="font-bold text-symbio-red">{consumoMedioRev.toFixed(2)}€</span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Notas */}
                              {rev.notas && <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-800"><span className="font-semibold">Notas: </span>{rev.notas}</div>}
                            </div>
                          )
                        })}
                      </div>
                    )}
                    <div className="flex justify-end pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button></div>
                  </div>
                )}
                {activeTab === 'staff' && (
                  <StaffTab cartaId={modal?.id} lastRevision={cartaDetail?.revisiones?.[0]} cartaDetail={cartaDetail} />
                )}
                {activeTab === 'ingredientes' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between"><p className="font-semibold text-sm">Materias primas ({ingredientes.length})</p><button type="button" onClick={() => loadIngredientes(modal.id)} className="btn-secondary btn-sm text-xs">Actualizar</button></div>
                    {ingredientes.length === 0 ? (<div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin ingredientes. Añade fichas técnicas a la carta.</div>) : (
                      <div className="table-container"><table className="table text-xs"><thead><tr><th>Ingrediente</th><th>Unidad</th><th>Proveedor</th></tr></thead><tbody>{ingredientes.map((ing, i) => (<tr key={i}><td className="font-medium">{ing.name}</td><td className="text-gray-500">{ing.unit}</td><td className="text-gray-500">{ing.supplier_name}</td></tr>))}</tbody></table></div>
                    )}
                    <div className="flex justify-end pt-4 border-t"><button type="button" onClick={() => setModal(null)} className="btn-secondary">Cerrar</button></div>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}