import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Edit2, Trash2, X, ChevronLeft, ChevronRight, FileText, Copy, Leaf, Star, Camera, BookOpen, ClipboardList, AlertTriangle, Utensils, Download } from 'lucide-react'
import { useForm, Controller } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import APPCCTab from '../../components/shared/APPCCTab'
import useAuthStore from '../../hooks/useAuthStore'
import { AllergenPanel } from '../../components/shared/AllergenBadge'
import ProductSearch from '../../components/shared/ProductSearch'
import Pagination from '../../components/shared/Pagination'
import ObtenerRecetaMenu from '../../components/shared/ObtenerRecetaMenu'

const NON_FOOD_FAMILIES = [44, 45, 46, 47]

const SEASONS = ['TODO EL AÑO','PRIMAVERA','VERANO','OTOÑO','INVIERNO','VERANO-OTOÑO','OTOÑO-INVIERNO']
const COMPLEXITY = [1,2,3,4,5]

// Tabla de descripción por nivel
const COMPLEXITY_DESC = {
  1: 'Muy sencilla — elaboración directa, sin subrecetas, pocos ingredientes',
  2: 'Sencilla-Media — 1-2 subrecetas simples, técnicas básicas',
  3: 'Media — 2-4 subrecetas, técnicas intermedias, mise en place moderada',
  4: 'Alta — 4-6 subrecetas, técnicas avanzadas, mise en place compleja',
  5: 'Muy alta — +6 subrecetas, alta cocina, técnicas de vanguardia',
}

// Calcular complejidad sugerida basada en datos de la ficha
function calcularComplejidadSugerida({ nIngredientes, nSubrecetas, nMise, nAppcc }) {
  // Puntuación ponderada
  let score = 0
  score += Math.min(nSubrecetas * 0.5, 2)       // subrecetas: máx 2 pts
  score += Math.min(nMise * 0.3, 1.5)            // mise en place: máx 1.5 pts
  score += Math.min(nAppcc * 0.2, 1)             // APPCC: máx 1 pt
  score += Math.min(nIngredientes * 0.1, 0.5)    // ingredientes: máx 0.5 pts
  // Normalizar a escala 1-5
  const nivel = Math.min(5, Math.max(1, Math.round(score + 1)))
  return nivel
}

function ComplexityDots({ value = 1 }) {
  return (
    <div className="flex gap-1 mt-1">
      {COMPLEXITY.map(n => (
        <div key={n} className={`w-3 h-3 rounded-full ${n <= value ? 'bg-symbio-red' : 'bg-gray-200'}`} />
      ))}
    </div>
  )
}

function TabBtn({ id, active, onClick, icon: Icon, label }) {
  return (
    <button onClick={() => onClick(id)}
      className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${active ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
      <Icon size={13} />{label}
    </button>
  )
}

export default function FichasTecnicasPage() {
  const { user } = useAuthStore()
  const [fichas, setFichas] = useState([])
  const [total, setTotal] = useState(0)
  const [meta, setMeta] = useState({ partidas: [], allergens: [], restaurants: [], base_recipes: [], products: [] })
  const [search, setSearch] = useState('')
  const [filterPartida, setFilterPartida] = useState('')
  const [filterRestaurant, setFilterRestaurant] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [activeTab, setActiveTab] = useState('ficha')
  const [saving, setSaving] = useState(false)
  const limit = 25
  const isAdmin = user?.role === 'admin'
  const isChef = user?.role === 'chef'
  const isStaff = user?.role === 'staff'
  const canEdit = isAdmin || isChef  // admin y chef pueden crear/editar
  const isReadOnly = isStaff         // staff solo lectura

  // Escandallo state
  const [ingredients, setIngredients] = useState([])
  const [baseRecipes, setBaseRecipes] = useState([])
  const [miseEnPlace, setMiseEnPlace] = useState([])
  const [appcc, setAppcc] = useState([])
  const [calcResult, setCalcResult] = useState(null)
  const [fichaAllergens, setFichaAllergens] = useState([])
  const [photoFile, setPhotoFile] = useState(null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  const { register, handleSubmit, reset, watch, setValue, control, formState: { errors } } = useForm({ shouldUnregister: false })
  const watchRatio = watch('ratioCostIncome', 0)
  const watchPortions = watch('portions', 1)
  const watchVat = watch('vatRate', 10)
  const watchNonFood = watch('nonFoodCost', 0)
  const watchComplexity = watch('complexityPoints', 1)

  // Complejidad sugerida calculada en tiempo real
  const complejidadSugerida = calcularComplejidadSugerida({
    nIngredientes: ingredients.length,
    nSubrecetas: baseRecipes.length,
    nMise: miseEnPlace.length,
    nAppcc: appcc.length,
  })

  const loadMeta = async () => {
    try {
      const r = await api.get('/fichas/meta')
      setMeta(r.data)
    } catch {}
  }

  const [searchParams, setSearchParams] = useSearchParams()

  const handleCreateProduct = (name) => {
    window.location.href = `/dashboard/products?createName=${encodeURIComponent(name)}`
  }

  // Abrir ficha directamente si viene desde receta base via query param ?openId=X
  useEffect(() => {
    const openId = searchParams.get('openId')
    if (!openId) return
    api.get(`/fichas/${openId}`).then(r => {
      const ficha = r.data?.ficha || r.data?.recipe
      if (ficha) openEdit(ficha)
    }).catch(() => {})
    setSearchParams({})
  }, [searchParams])

  const load = useCallback((forcePage) => {
    setLoading(true)
    api.get('/fichas', { params: { search, partida_id: filterPartida, restaurant_id: filterRestaurant, page: forcePage ?? page, limit } })
      .then(r => { setFichas(r.data.fichas || []); setTotal(r.data.total || 0) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [search, filterPartida, filterRestaurant, page])

  useEffect(() => { loadMeta() }, [])
  useEffect(() => { load() }, [load])

  const openCreate = () => {
    reset({ portions: 1, ratioCostIncome: 25, vatRate: 10, nonFoodCost: 0, complexityPoints: 1, season: 'TODO EL AÑO', isVegan: false, noOfficialAllergens: false })
    setIngredients([]); setBaseRecipes([]); setMiseEnPlace([]); setAppcc([]); setCalcResult(null)
    setActiveTab('ficha'); setModal('create')
  }

  const openEdit = async (f) => {
    setActiveTab('ficha')
    setIngredients([]); setBaseRecipes([]); setMiseEnPlace([]); setAppcc([]); setCalcResult(null); setFichaAllergens([])
    setModal(f)
    try {
      const r = await api.get(`/fichas/${f.id}`)
      const d = r.data.ficha
      reset({
        name: d.name || '', nameEn: d.name_en || '', season: d.season || 'TODO EL AÑO',
        year: d.year || '', portions: d.portions || 1, restaurantId: d.restaurant_id || '',
        partidaId: d.partida_id || '', composition: d.composition || '',
        elaboration: d.elaboration || '', vajilla: d.vajilla || '',
        tempService: d.temp_service || '', ratioCostIncome: d.ratio_cost_income || 25,
        nonFoodCost: d.non_food_cost || 0, complexityPoints: d.complexity_points || 1,
        vatRate: d.vat_rate ?? 10, isVegan: !!d.is_vegan,
        fechaCreacion: d.fecha_creacion || new Date().toISOString().slice(0,10),
        noOfficialAllergens: !!d.no_official_allergens, notes: d.notes || ''
      })
      setIngredients((d.ingredients || []).map(i => {
        // Usar precio actual del producto/subreceta en lugar del guardado en BD
        let currentUnitCost = parseFloat(i.unit_cost || i.current_unit_cost || 0)
        if (i.sub_recipe_id) {
          // Subreceta: buscar net_cost_per_unit actualizado
          const subR = (d.base_recipes || []).find(br => br.base_recipe_id === i.sub_recipe_id)
          if (subR?.net_cost_per_unit) currentUnitCost = parseFloat(subR.net_cost_per_unit)
        } else if (i.product_id) {
          // Producto: buscar real_unit_cost actualizado
          const prod = (meta.products || []).find(pr => pr.id === parseInt(i.product_id))
          if (prod?.real_unit_cost) currentUnitCost = parseFloat(prod.real_unit_cost)
        }
        const type = i.sub_recipe_id ? 'subrecipe' : (() => {
          const p = (meta.products||[]).find(pr=>pr.id===parseInt(i.product_id))
          return p && NON_FOOD_FAMILIES.includes(parseInt(p.family_legacy_id)) ? 'nonfood' : 'product'
        })()
        return {
          id: i.id, productId: i.product_id || '', subRecipeId: i.sub_recipe_id || '',
          ingredientName: i.ingredient_name || '', ingredientUnit: i.ingredient_unit || '',
          quantity: i.quantity, unit: i.unit || '', unitCost: currentUnitCost,
          lineCost: i.line_cost || 0, wastePercent: i.waste_percent || 0, type
        }
      }))
      setBaseRecipes((d.base_recipes || []).map(b => ({ id: b.id, baseRecipeId: b.base_recipe_id, recipeName: b.recipe_name, netUnit: b.net_unit, netCostPerUnit: b.net_cost_per_unit })))
      setMiseEnPlace((d.mise_en_place || []).map(m => ({ id: m.id, tipo: m.tipo || 'preparacion', elaboration: m.elaboration, conservation: m.conservation || '', observations: m.observations || '' })))
      setAppcc((d.appcc || []).map(a => ({ id: a.id, elaborationName: a.elaboration_name || '', step: a.step || '', temperature: a.temperature || '', tableColor: a.table_color || '', isCritical: !!a.is_critical, timeSpec: a.time_spec || '', correctiveMeasures: a.corrective_measures || '' })))
      setCalcResult({ totalCost: d.total_cost, costPerPortion: d.cost_per_portion, pvp: d.pvp, pvpWithVat: d.pvp_with_vat, grossMargin: d.gross_margin })
      setFichaAllergens(d.allergens || [])
    } catch {
      reset({
        name: f.name || '', nameEn: f.name_en || '', season: f.season || 'TODO EL AÑO',
        year: f.year || '', portions: f.portions || 1, restaurantId: f.restaurant_id || '',
        partidaId: f.partida_id || '', ratioCostIncome: f.ratio_cost_income || 25,
        nonFoodCost: f.non_food_cost || 0, complexityPoints: f.complexity_points || 1,
        vatRate: f.vat_rate ?? 10, isVegan: !!f.is_vegan, noOfficialAllergens: !!f.no_official_allergens,
        fechaCreacion: f.fecha_creacion || new Date().toISOString().slice(0,10)
      })
    }
  }

  // Calcular PVP en tiempo real
  const calcPvp = () => {
    // Calcular lineCost en tiempo real desde unitCost y quantity (no usar lineCost guardado)
    const totalIng = ingredients.reduce((s, i) => {
      const qty = parseFloat(i.quantity) || 0
      const waste = parseFloat(i.wastePercent) || 0
      const uc = parseFloat(i.unitCost) || 0
      const gross = waste > 0 ? qty / (1 - waste / 100) : qty
      return s + (gross * uc)
    }, 0)
    // Extra manual non-food cost from field
    const extraNF = parseFloat(watchNonFood) || 0
    const total = totalIng + extraNF
    const portions = Math.max(1, parseInt(watchPortions) || 1)
    const cpp = total / portions
    const ratio = parseFloat(watchRatio) || 0
    const pvp = ratio > 0 ? cpp / (ratio / 100) : 0
    const vat = parseFloat(watchVat) || 10
    const pvpVat = pvp * (1 + vat / 100)
    // NF breakdown for display
    const nfCost = ingredients.filter(i => i.type === 'nonfood').reduce((s, i) => {
      const qty = parseFloat(i.quantity) || 0
      const waste = parseFloat(i.wastePercent) || 0
      const uc = parseFloat(i.unitCost) || 0
      const gross = waste > 0 ? qty / (1 - waste / 100) : qty
      return s + (gross * uc)
    }, 0) + extraNF
    return { total: total.toFixed(2), cpp: cpp.toFixed(2), pvp: pvp.toFixed(2), pvpVat: pvpVat.toFixed(2), grossMargin: (pvp - cpp).toFixed(2), nfCost: nfCost.toFixed(2) }
  }

  const addIngredient = (type = 'product') => {
    setIngredients(prev => [...prev, { _new: true, type, productId: '', subRecipeId: '', ingredientName: '', quantity: '', unit: '', unitCost: 0, lineCost: 0, wastePercent: 0 }])
  }

  const updateIngredient = (idx, field, value) => {
    setIngredients(prev => {
      const updated = [...prev]
      updated[idx] = { ...updated[idx], [field]: value }
      // Limpiar selección al cambiar tipo
      if (field === 'type') {
        updated[idx] = { ...updated[idx], productId: '', subRecipeId: '', ingredientName: '', unitCost: 0, lineCost: 0 }
        return updated
      }
      // Auto-fill al seleccionar producto
      if (field === 'productId' && value) {
        const prod = (meta.products || []).find(p => p.id == value)
        if (prod) { updated[idx].ingredientName = prod.name; updated[idx].unit = prod.format_unit || prod.unit || ''; updated[idx].unitCost = parseFloat(prod.real_unit_cost) || 0; updated[idx].subRecipeId = '' }
      }
      // Recalcular nonFoodCost total desde ingredientes NF
      if (['productId', 'quantity', 'wastePercent'].includes(field)) {
        const nfTotal = updated.reduce((s, ing) => {
          const prod = (meta.products || []).find(p => p.id == ing.productId)
          if (prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id))) {
            const q = parseFloat(ing.quantity) || 0
            const w = parseFloat(ing.wastePercent) || 0
            const uc = parseFloat(prod.real_unit_cost) || 0
            const gross = w > 0 ? q / (1 - w / 100) : q
            return s + gross * uc
          }
          return s
        }, 0)
        if (nfTotal > 0) setValue('nonFoodCost', nfTotal.toFixed(2))
      }
      // Auto-fill al seleccionar subreceta
      if (field === 'subRecipeId' && value) {
        const br = (meta.base_recipes || []).find(b => b.id == value)
        if (br) { updated[idx].ingredientName = br.name; updated[idx].unit = br.net_unit || ''; updated[idx].unitCost = parseFloat(br.net_cost_per_unit) || 0; updated[idx].productId = '' }
      }
      // Recalcular coste línea
      const qty = parseFloat(updated[idx].quantity) || 0
      const waste = parseFloat(updated[idx].wastePercent) || 0
      const uc = parseFloat(updated[idx].unitCost) || 0
      const gross = waste > 0 ? qty / (1 - waste / 100) : qty
      updated[idx].lineCost = parseFloat((gross * uc).toFixed(4))
      return updated
    })
  }

  const removeIngredient = (idx) => setIngredients(prev => prev.filter((_, i) => i !== idx))

  const addBaseRecipe = () => setBaseRecipes(prev => [...prev, { _new: true, baseRecipeId: '', recipeName: '' }])
  const updateBaseRecipe = (idx, field, value) => {
    setBaseRecipes(prev => {
      const updated = [...prev]
      updated[idx] = { ...updated[idx], [field]: value }
      if (field === 'baseRecipeId' && value) {
        const br = (meta.base_recipes || []).find(r => r.id == value)
        if (br) { updated[idx].recipeName = br.name; updated[idx].netUnit = br.net_unit; updated[idx].netCostPerUnit = br.net_cost_per_unit }
      }
      return updated
    })
  }
  const removeBaseRecipe = (idx) => setBaseRecipes(prev => prev.filter((_, i) => i !== idx))

  const addMise = () => setMiseEnPlace(prev => [...prev, { _new: true, tipo: 'preparacion', elaboration: '', conservation: '', observations: '' }])
  const updateMise = (idx, field, value) => setMiseEnPlace(prev => { const u = [...prev]; u[idx] = { ...u[idx], [field]: value }; return u })
  const removeMise = (idx) => setMiseEnPlace(prev => prev.filter((_, i) => i !== idx))

  const addAppcc = () => setAppcc(prev => [...prev, { _new: true, elaborationName: '', step: '', temperature: '', tableColor: '', isCritical: false, timeSpec: '', correctiveMeasures: '' }])
  const updateAppcc = (idx, field, value) => setAppcc(prev => { const u = [...prev]; u[idx] = { ...u[idx], [field]: value }; return u })
  const removeAppcc = (idx) => setAppcc(prev => prev.filter((_, i) => i !== idx))

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      // Extract only primitive values from form data (avoid DOM references)
      const payload = {
        name: data.name || '',
        nameEn: data.nameEn || '',
        restaurantId: data.restaurantId || null,
        partidaId: data.partidaId || null,
        season: data.season || '',
        year: parseInt(data.year) || null,
        portions: parseInt(data.portions) || 1,
        composition: data.composition || '',
        elaboration: data.elaboration || '',
        vajilla: data.vajilla || '',
        tempService: data.tempService || '',
        ratioCostIncome: parseFloat(data.ratioCostIncome) || 0,
        nonFoodCost: parseFloat(data.nonFoodCost) || 0,
        complexityPoints: parseInt(data.complexityPoints) || parseInt(watchComplexity) || 1,
        isVegan: data.isVegan ? 1 : 0,
        noOfficialAllergens: data.noOfficialAllergens ? 1 : 0,
        notes: data.notes || '',
        vatRate: parseFloat(data.vatRate) || 10,
        fechaCreacion: data.fechaCreacion || new Date().toISOString().slice(0,10),
        ingredients: ingredients.map((i, idx) => ({
          productId: i.productId || null,
          subRecipeId: i.subRecipeId || null,
          quantity: parseFloat(i.quantity) || 0,
          unit: i.unit || '',
          wastePercent: parseFloat(i.wastePercent) || 0,
          unitCost: parseFloat(i.unitCost) || 0,
          lineCost: parseFloat(i.lineCost) || 0,
          sortOrder: idx + 1
        })),
        baseRecipes: baseRecipes.map((b, idx) => ({
          baseRecipeId: b.baseRecipeId || b.recipeId || null,
          recipeName: b.recipeName || '',
          sortOrder: idx + 1
        })),
        miseEnPlace: miseEnPlace.map((m, idx) => ({
          tipo: m.tipo || 'preparacion',
          elaboration: m.elaboration || '',
          conservation: m.conservation || '',
          observations: m.observations || '',
          sortOrder: idx + 1
        })),
        appcc: appcc.map((a, idx) => ({
          elaborationName: a.elaborationName || '',
          step: a.step || '',
          temperature: a.temperature || '',
          tableColor: a.tableColor || '',
          isCritical: a.isCritical ? 1 : 0,
          timeSpec: a.timeSpec || '',
          correctiveMeasures: a.correctiveMeasures || '',
          sortOrder: idx + 1
        }))
      }
      if (modal === 'create') {
        const r = await api.post('/fichas', payload)
        toast.success('Ficha técnica creada')
        // Guardar ingredientes en el nuevo ID
        if (ingredients.length > 0 || baseRecipes.length > 0) {
          await api.put(`/fichas/${r.data.id}`, payload)
        }
      } else {
        await api.put(`/fichas/${modal.id}`, payload)
        toast.success('Ficha actualizada')
      }
      if (modal === 'create') { setSearch(data.name || ''); setPage(1) }
      load(1)
      if (modal === 'create') {
        setModal(null)
      } else {
        toast.success('Ficha guardada ✓')
      }
    } catch (err) { 
      const errMsg = err.response?.data?.error || err.message || 'Error al guardar'
      console.error('Save error:', err.response?.data || err)
      toast.error(errMsg) 
    }
    finally { setSaving(false) }
  }

  const deleteFicha = async (id) => {
    if (!confirm('¿Eliminar esta ficha técnica?')) return
    try { await api.delete(`/fichas/${id}`); toast.success('Ficha eliminada'); load() }
    catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const duplicateFicha = async (id) => {
    try { const r = await api.post(`/fichas/duplicate/${id}`); toast.success('Ficha duplicada'); load() }
    catch (err) { toast.error(err.response?.data?.error || 'Error al duplicar') }
  }

  const uploadPhoto = async (fichaId, file) => {
    const fileToUpload = file || photoFile
    if (!fileToUpload || !fichaId) return
    setUploadingPhoto(true)
    try {
      const fd = new FormData()
      fd.append('photo', fileToUpload)
      const r = await api.post(`/fichas/upload-photo/${fichaId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Foto subida correctamente')
      setPhotoFile(null)
      // Actualizar modal con nueva URL
      setModal(prev => prev && prev.id ? { ...prev, photo_url: r.data.photoUrl } : prev)
      load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error al subir foto') }
    finally { setUploadingPhoto(false) }
  }

  const openPdf = (id, mode = 'full', fontSize = 'medium') => {
    const token = localStorage.getItem('accessToken')
    const ts = Date.now()
    const url = `/api/fichas/pdf/${id}?token=${encodeURIComponent(token)}&mode=${mode}&fontSize=${fontSize}&t=${ts}`
    const a = document.createElement('a')
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const pvpCalc = calcPvp()
  const tabs = [
    { id: 'ficha', label: 'Ficha', icon: FileText },
    { id: 'foto', label: 'Foto', icon: Camera },
    { id: 'escandallo', label: 'Escandallo', icon: ClipboardList },
    { id: 'alergenos', label: 'Alérgenos', icon: AlertTriangle },
    { id: 'subrecetas', label: 'Subrecetas', icon: BookOpen },
    { id: 'mise', label: 'Mise en Place', icon: Utensils },
    { id: 'appcc', label: 'APPCC', icon: AlertTriangle },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-symbio-black">Fichas Técnicas</h1>
          <p className="text-gray-500 text-sm">{total} fichas</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={15} />Nueva Ficha</button>}
        </div>
      </div>

      {/* Filtros */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar ficha..." className="input-field pl-9" />
        </div>
        <select value={filterPartida} onChange={e => { setFilterPartida(e.target.value); setPage(1) }} className="input-field w-auto">
          <option value="">Todas las partidas</option>
          {meta.partidas.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {meta.restaurants.length > 0 && (
          <select value={filterRestaurant} onChange={e => { setFilterRestaurant(e.target.value); setPage(1) }} className="input-field w-auto">
            <option value="">Todos los restaurantes</option>
            {meta.restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
      </div>

      {/* Tarjetas */}
      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div>
        : fichas.length === 0 ? (
          <div className="card text-center py-16">
            <FileText size={48} className="mx-auto text-gray-200 mb-4" />
            <p className="text-gray-500 font-medium">No se encontraron fichas técnicas</p>
            {canEdit && <button onClick={openCreate} className="btn-primary btn-sm mt-4 mx-auto"><Plus size={14} />Nueva Ficha</button>}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {fichas.map(f => (
              <div key={f.id} className="bg-white rounded-xl shadow-symbio overflow-hidden hover:shadow-symbio-lg transition-shadow">
                <div className="relative h-36 bg-symbio-beige-dark overflow-hidden cursor-pointer" onClick={() => openEdit(f)}>
                  {f.photo_url && <img src={f.photo_url} alt={f.name} className="w-full h-full object-cover" />}
                  {!f.photo_url && <div className="absolute inset-0 flex items-center justify-center text-gray-300"><Camera size={32} /></div>}
                  <div className="absolute top-2 left-2 flex gap-1 flex-wrap">
                    {!!f.is_vegan && <span className="bg-green-500 text-white text-xs px-1.5 py-0.5 rounded-full">🌱</span>}
                    {f.partida_name && <span className="bg-black/60 text-white text-xs px-1.5 py-0.5 rounded-full truncate max-w-[100px]">{f.partida_name}</span>}
                  </div>
                  <div className="absolute bottom-2 right-2"><ComplexityDots value={f.complexity_points} /></div>
                </div>
                <div className="p-3">
                  <h3 className="font-semibold text-sm text-symbio-black leading-tight mb-0.5 truncate" title={f.name}>{f.name}</h3>
                  {f.name_en && <p className="text-xs text-gray-400 italic truncate mb-1">{f.name_en}</p>}
                  {f.restaurant_name && <p className="text-xs text-gray-500 mb-2 truncate">{f.restaurant_name}</p>}
                  <div className="grid grid-cols-3 gap-1 mb-3 bg-symbio-beige rounded-lg p-2">
                    <div className="text-center">
                      <p className="text-xs text-gray-400">Coste</p>
                      <p className="text-xs font-bold text-green-700">{f.cost_per_portion > 0 ? `${parseFloat(f.cost_per_portion).toFixed(2)}€` : '—'}</p>
                    </div>
                    <div className="text-center border-x border-gray-200">
                      <p className="text-xs text-gray-400">PVP</p>
                      <p className="text-xs font-bold text-symbio-red">{f.pvp > 0 ? `${parseFloat(f.pvp).toFixed(2)}€` : '—'}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-gray-400">Ratio</p>
                      <p className="text-xs font-bold text-gray-700">{f.ratio_cost_income > 0 ? `${f.ratio_cost_income}%` : '—'}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(f)} className="btn-primary btn-sm flex-1 text-xs"><Edit2 size={12} />Editar</button>
                    <ObtenerRecetaMenu onExport={(mode, fontSize) => openPdf(f.id, mode, fontSize)} />
                    {canEdit && <>
                      <button onClick={() => duplicateFicha(f.id)} className="btn-outline btn-sm" title="Duplicar"><Copy size={12} /></button>
                      <button onClick={() => deleteFicha(f.id)} className="btn-danger btn-sm"><Trash2 size={12} /></button>
                    </>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      {/* Modal editar/crear ficha técnica */}
      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto">
          <div className="bg-white w-full max-w-7xl min-h-screen lg:min-h-0 lg:rounded-2xl lg:my-2 lg:shadow-symbio-lg lg:mx-4">
            <div className="p-3 sm:p-4 lg:p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold truncate">{modal === 'create' ? 'Nueva Ficha Técnica' : `Editar: '${modal.name}'`}</h2>
                  {modal !== 'create' && (
                    <div className="flex flex-wrap gap-3 text-sm mt-1">
                      <span className="text-green-700 font-semibold">Coste/p: {pvpCalc.cpp} €</span>
                      <span className="text-symbio-red font-semibold">PVP: {pvpCalc.pvp} €</span>
                      <span className="text-symbio-red font-semibold">+IVA: {pvpCalc.pvpVat} €</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
                  {modal !== 'create' && (
                    <>
                      <ObtenerRecetaMenu onExport={(mode, fontSize) => openPdf(modal.id, mode, fontSize)} />
                    </>
                  )}
                  <button type="button" onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 ml-1"><X size={20} /></button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-0 mb-3 border-b overflow-x-auto">
                {tabs.map(t => (
                  <button key={t.id} type="button" onClick={() => setActiveTab(t.id)}
                    className={`px-2 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${activeTab === t.id ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                    {t.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit(onSubmit)}>
                <fieldset disabled={isReadOnly}>

              {/* TAB: FICHA */}
              {activeTab === 'ficha' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="label">Nombre *</label>
                      <input {...register('name', { required: true })} className={`input-field ${errors.name ? 'input-error' : ''}`} placeholder="Nombre del plato" />
                    </div>
                    <div>
                      <label className="label">Nombre en inglés</label>
                      <input {...register('nameEn')} className="input-field" placeholder="English name" />
                    </div>
                    <div>
                      <label className="label">Partida</label>
                      <select {...register('partidaId')} className="input-field">
                        <option value="">Sin partida</option>
                        {meta.partidas.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Restaurante</label>
                      <select {...register('restaurantId')} className="input-field">
                        <option value="">Sin restaurante</option>
                        {(meta.restaurants || []).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Fecha de creación</label>
                      <input type="date" {...register('fechaCreacion')} className="input-field" />
                    </div>
                    <div>
                      <label className="label">Temporada</label>
                      <input {...register('season')} className="input-field" placeholder="Todo el año, Verano..." />
                    </div>
                    <div>
                      <label className="label">Año</label>
                      <input type="number" {...register('year')} className="input-field" placeholder="2025" />
                    </div>
                    <div>
                      <label className="label">Nº personas</label>
                      <input type="number" {...register('portions')} className="input-field" placeholder="10" />
                    </div>
                    <div>
                      <label className="label">Vajilla / Presentación</label>
                      <input {...register('vajilla')} className="input-field" placeholder="Plato hondo, bol..." />
                    </div>
                    <div>
                      <label className="label">Temperatura servicio</label>
                      <input {...register('tempService')} className="input-field" placeholder="+65ºC, 12-16ºC..." />
                    </div>
                    <div>
                      <label className="label">Dificultad</label>
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          {[1,2,3,4,5].map(n => (
                            <button key={n} type="button"
                              onClick={() => setValue('complexityPoints', n)}
                              className={`w-8 h-8 rounded-full text-sm font-bold transition-colors ${parseInt(watchComplexity) >= n ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}>
                              {n}
                            </button>
                          ))}
                        </div>
                        <span className="text-xs text-gray-500">{COMPLEXITY_DESC[parseInt(watchComplexity)] || ''}</span>
                      </div>
                      {complejidadSugerida !== parseInt(watchComplexity) && (
                        <div className="mt-1.5 bg-blue-50 rounded-lg px-3 py-1.5 text-xs text-blue-700 flex items-center gap-2">
                          💡 Sugerido nivel {complejidadSugerida} ({ingredients.length} ing., {baseRecipes.length} subrecetas, {miseEnPlace.length} mise en place, {appcc.length} APPCC)
                          <button type="button" onClick={() => setValue('complexityPoints', complejidadSugerida)} className="underline font-medium">Aplicar</button>
                        </div>
                      )}
                      <input type="hidden" {...register('complexityPoints')} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Composición (ingredientes redactados)</label>
                    <textarea {...register('composition')} rows={3} className="input-field" placeholder="Lista de ingredientes para el cliente..." />
                  </div>
                  <div>
                    <label className="label">Elaboración</label>
                    <textarea {...register('elaboration')} rows={6} className="input-field" placeholder="Pasos de elaboración..." />
                  </div>
                  <div>
                    <label className="label">Notas</label>
                    <textarea {...register('notes')} rows={2} className="input-field" placeholder="Notas adicionales..." />
                  </div>
                </div>
              )}

              {/* TAB: ESCANDALLO */}
              {activeTab === 'escandallo' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 bg-gray-50 rounded-xl p-3">
                    <div>
                      <label className="label text-xs">Ratio food cost (%)</label>
                      <input type="number" step="0.01" {...register('ratioCostIncome')} className="input-field text-sm" placeholder="25" />
                    </div>
                    <div>
                      <label className="label text-xs">IVA (%)</label>
                      <input type="number" step="0.1" {...register('vatRate')} className="input-field text-sm" placeholder="10" />
                    </div>
                    <div>
                      <label className="label text-xs">Coste non-food (€)</label>
                      <input type="number" step="0.01" {...register('nonFoodCost')} className="input-field text-sm" placeholder="0.00" />
                    </div>
                    <div>
                      <label className="label text-xs">Nº personas</label>
                      <input type="number" {...register('portions')} className="input-field text-sm" placeholder="10" />
                    </div>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {canEdit && <button type="button" onClick={addIngredient} className="btn-outline btn-sm"><Plus size={13} />+ Producto</button>}
                    {canEdit && <button type="button" onClick={() => addIngredient('subrecipe')} className="btn-primary btn-sm" style={{background:'transparent',color:'#c0392b',border:'2px solid #c0392b'}}><Plus size={13} />+ Subreceta</button>}
                    {canEdit && <button type="button" onClick={() => addIngredient('nonfood')} className="btn-secondary btn-sm"><Plus size={13} />+ NF</button>}
                  </div>
                  {ingredients.length === 0 ? (
                    <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin ingredientes directos.</div>
                  ) : (
                    <div className="space-y-2">
                      {/* Desktop table */}
                      <div className="hidden lg:block overflow-x-auto">
                        <table className="table text-sm" style={{minWidth:700}}>
                          <thead><tr><th style={{width:70}}>Tipo</th><th>Ingrediente</th><th style={{width:100}}>Cantidad</th><th style={{width:90}}>Ud.</th><th style={{width:90}}>Merma%</th><th style={{width:80}}>Bruta</th><th style={{width:85}}>€/ud</th><th style={{width:85}}>Coste</th><th style={{width:30}}></th></tr></thead>
                          <tbody>
                            {ingredients.map((ing, idx) => (
                              <tr key={idx} className={(() => { const prod = (meta.products||[]).find(p=>p.id===parseInt(ing.productId)); const isNF = prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id)); return ing.type === 'subrecipe' ? 'bg-blue-50' : (isNF || ing.type === 'nonfood') ? 'bg-orange-50' : '' })()}>
                                <td className="text-center">
                                  {(() => { const prod = (meta.products||[]).find(p=>p.id===parseInt(ing.productId)); const isNF = prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id)); const t = ing.type === 'subrecipe' ? 'sub' : (isNF || ing.type === 'nonfood' ? 'nf' : 'prod'); return t === 'sub' ? <span className="badge badge-blue text-xs">Sub</span> : t === 'nf' ? <span className="badge badge-orange text-xs">NF</span> : <span className="badge badge-gray text-xs">Prod</span> })()}
                                </td>
                                <td>{ing.type === 'subrecipe' ? <ProductSearch products={(meta.base_recipes||[]).map(r=>({id:r.id,name:r.name,unit:r.net_unit,real_unit_cost:r.net_cost_per_unit}))} value={ing.subRecipeId} onChange={id=>updateIngredient(idx,'subRecipeId',id)} placeholder="Buscar subreceta..." /> : ing.type === 'nonfood' ? <ProductSearch products={(meta.products||[]).filter(p=>NON_FOOD_FAMILIES.includes(parseInt(p.family_legacy_id)))} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="Buscar NF..." onCreateProduct={handleCreateProduct} onRemove={() => removeIngredient(idx)} /> : <ProductSearch products={meta.products||[]} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="Buscar producto..." onCreateProduct={handleCreateProduct} onRemove={() => removeIngredient(idx)} />}</td>
                                <td><input type="number" step="0.001" value={ing.quantity} onChange={e=>updateIngredient(idx,'quantity',e.target.value)} className="input-field text-sm py-1.5 text-right w-full" /></td>
                                <td><input value={ing.unit||''} onChange={e=>updateIngredient(idx,'unit',e.target.value)} className="input-field text-sm py-1.5 text-center w-full" placeholder="ud" /></td>
                                <td><input type="number" step="0.1" value={ing.wastePercent} onChange={e=>updateIngredient(idx,'wastePercent',e.target.value)} className="input-field text-sm py-1.5 text-right w-full" /></td>
                                <td className="text-right text-gray-500 text-sm">{((parseFloat(ing.wastePercent)||0)>0?(parseFloat(ing.quantity)||0)/(1-(parseFloat(ing.wastePercent)||0)/100):(parseFloat(ing.quantity)||0)).toFixed(3)}</td>
                                <td className="text-right text-gray-500 text-sm">{parseFloat(ing.unitCost||0).toFixed(2)} €</td>
                                <td className="text-right font-bold text-sm">{parseFloat(ing.lineCost||0).toFixed(2)} €</td>
                                <td>{canEdit && <button type="button" onClick={()=>removeIngredient(idx)} className="text-red-400 hover:text-red-600"><X size={14} /></button>}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {/* Mobile cards */}
                      <div className="lg:hidden space-y-1.5 w-full">
                        {ingredients.map((ing, idx) => (
                          <div key={idx} className={`rounded-lg border p-2 space-y-1 w-full ${ing.type === 'subrecipe' ? 'bg-blue-50 border-blue-200' : ing.type === 'nonfood' ? 'bg-orange-50 border-orange-200' : 'bg-white border-gray-200'}`}>
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className={`badge text-xs ${ing.type === 'subrecipe' ? 'badge-blue' : ((meta.products||[]).find(p=>p.id===parseInt(ing.productId))&&NON_FOOD_FAMILIES.includes(parseInt((meta.products||[]).find(p=>p.id===parseInt(ing.productId))?.family_legacy_id)))||ing.type==='nonfood' ? 'badge-orange' : 'badge-gray'}`}>{ing.type === 'subrecipe' ? 'Subreceta' : ((meta.products||[]).find(p=>p.id===parseInt(ing.productId))&&NON_FOOD_FAMILIES.includes(parseInt((meta.products||[]).find(p=>p.id===parseInt(ing.productId))?.family_legacy_id)))||ing.type==='nonfood' ? 'Non-Food' : 'Producto'}</span>
                                {canEdit && <button type="button" onClick={()=>removeIngredient(idx)} className="text-red-400 hover:text-red-600 p-0.5"><X size={13} /></button>}
                              </div>
                              <div className="w-full" style={{fontSize:'11px'}}>
                                {ing.type === 'subrecipe' ? <ProductSearch products={(meta.base_recipes||[]).map(r=>({id:r.id,name:r.name,unit:r.net_unit,real_unit_cost:r.net_cost_per_unit}))} value={ing.subRecipeId} onChange={id=>updateIngredient(idx,'subRecipeId',id)} placeholder="Subreceta..." /> : ing.type === 'nonfood' ? <ProductSearch products={(meta.products||[]).filter(p=>NON_FOOD_FAMILIES.includes(parseInt(p.family_legacy_id)))} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="NF..." onCreateProduct={handleCreateProduct} onRemove={() => removeIngredient(idx)} /> : <ProductSearch products={meta.products||[]} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="Producto..." onCreateProduct={handleCreateProduct} onRemove={() => removeIngredient(idx)} />}
                              </div>
                            </div>
                            <div className="flex gap-1 items-end">
                              <div style={{flex:'3'}}>
                                <label className="text-xs text-gray-400 block mb-0.5">Cant.</label>
                                <input type="number" step="0.001" value={ing.quantity} onChange={e=>updateIngredient(idx,'quantity',e.target.value)} className="input-field text-xs py-1 text-right w-full" />
                              </div>
                              <div style={{flex:'2'}}>
                                <label className="text-xs text-gray-400 block mb-0.5">Ud.</label>
                                <input value={ing.unit||''} onChange={e=>updateIngredient(idx,'unit',e.target.value)} className="input-field text-xs py-1 text-center w-full" placeholder="kg" />
                              </div>
                              <div style={{flex:'2'}}>
                                <label className="text-xs text-gray-400 block mb-0.5">Merma%</label>
                                <input type="number" step="0.1" value={ing.wastePercent} onChange={e=>updateIngredient(idx,'wastePercent',e.target.value)} className="input-field text-xs py-1 text-right w-full" />
                              </div>
                            </div>
                            <div className="flex justify-between text-xs bg-gray-50 rounded px-2 py-1">
                              <span className="text-gray-400">€/ud: <strong className="text-gray-600">{parseFloat(ing.unitCost||0).toFixed(2)}€</strong></span>
                              <span className="text-gray-400">Coste: <strong className="text-symbio-black">{parseFloat(ing.lineCost||0).toFixed(2)}€</strong></span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {ingredients.length > 0 && (
                    <div className="bg-symbio-black rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm text-white">
                      <div><p className="text-xs text-gray-400">Coste Total</p><p className="font-bold">{pvpCalc.total} €</p></div>
                      <div><p className="text-xs text-gray-400">Coste/Persona</p><p className="font-bold text-green-400">{pvpCalc.cpp} €</p></div>
                      <div><p className="text-xs text-gray-400">PVP Sugerido</p><p className="font-bold text-symbio-red-light">{pvpCalc.pvp} €</p></div>
                      <div><p className="text-xs text-gray-400">PVP + IVA</p><p className="font-bold text-symbio-red-light">{pvpCalc.pvpVat} €</p></div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: ALÉRGENOS */}
              {activeTab === 'alergenos' && (
                <div className="space-y-4">
                  <div className="bg-blue-50 rounded-xl p-3 text-sm text-blue-700">
                    💡 Los alérgenos se calculan automáticamente desde los ingredientes del escandallo.
                  </div>
                  {fichaAllergens.length > 0 ? (
                    <AllergenPanel allergens={fichaAllergens.map(a => ({
                      allergen_id: a.allergen_id, allergen_name: a.allergen_name,
                      icon_file: a.icon_file, contains: a.contains, traces: a.traces, may_contain: a.may_contain
                    }))} />
                  ) : (
                    <div className="text-center py-8 text-gray-400 text-sm">Sin alérgenos detectados.</div>
                  )}
                </div>
              )}

              {/* TAB: FOTO */}
              {activeTab === 'foto' && (
                <div className="space-y-4">
                  {/* Foto actual */}
                  {modal !== 'create' && modal.photo_url ? (
                    <div className="relative">
                      <img src={modal.photo_url} alt="Foto del plato" className="w-full max-h-64 object-cover rounded-xl" />
                      <span className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded-lg">Foto actual</span>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center text-gray-400">
                      <Camera size={40} className="mx-auto mb-2 opacity-40" />
                      <p className="text-sm">Sin foto todavía</p>
                    </div>
                  )}

                  {canEdit && (
                    <div className="space-y-3">
                      <p className="font-semibold text-sm">Subir nueva foto del plato</p>
                      {/* Desde archivo */}
                      <div>
                        <label className="label text-xs">Desde archivo (JPG, PNG, WebP, máx. 5MB)</label>
                        <input type="file" accept="image/*"
                          onChange={e => { const f = e.target.files[0]; if (f) { setPhotoFile(f); uploadPhoto(modal?.id, f) } }}
                          className="input-field text-sm" />
                      </div>
                      {/* Desde cámara */}
                      <div>
                        <label className="label text-xs">Desde cámara (móvil/tablet)</label>
                        <label className="flex items-center gap-2 btn-secondary cursor-pointer w-fit">
                          <Camera size={16} />
                          <span>Abrir cámara</span>
                          <input type="file" accept="image/*" capture="environment" className="hidden"
                            onChange={e => { const f = e.target.files[0]; if (f) { setPhotoFile(f); uploadPhoto(modal?.id, f) } }} />
                        </label>
                      </div>
                      {uploadingPhoto && (
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <div className="spinner w-4 h-4" />
                          Subiendo y comprimiendo foto...
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: SUBRECETAS */}
              {activeTab === 'subrecetas' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm">Recetas Base vinculadas ({baseRecipes.length})</h3>
                    {canEdit && <button type="button" onClick={addBaseRecipe} className="btn-outline btn-sm"><Plus size={13} />Añadir</button>}
                  </div>
                  {baseRecipes.length === 0 ? (
                    <div className="text-center py-6 text-gray-400 text-sm border-2 border-dashed rounded-xl">Sin subrecetas vinculadas.</div>
                  ) : (
                    <div className="space-y-2">
                      {baseRecipes.map((br, idx) => (
                        <div key={idx} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                          <div className="flex-1">
                            <ProductSearch
                              products={(meta.base_recipes || []).map(r => ({id: r.id, name: r.name, unit: '', real_unit_cost: 0}))}
                              value={br.baseRecipeId || br.recipeId || ''}
                              onChange={(id) => updateBaseRecipe(idx, 'baseRecipeId', id)}
                              placeholder="Buscar receta base..."
                            />
                          </div>
                          {(br.baseRecipeId || br.recipeId) && (
                            <button type="button" title="Editar receta base"
                              onClick={() => window.location.href = `/dashboard/base-recipes?openId=${br.baseRecipeId || br.recipeId}`}
                              className="p-1.5 rounded-lg bg-symbio-beige hover:bg-symbio-beige-dark text-symbio-red flex-shrink-0">
                              <Edit2 size={13} />
                            </button>
                          )}
                          {canEdit && <button type="button" onClick={() => removeBaseRecipe(idx)} className="text-red-400 hover:text-red-600"><X size={14} /></button>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}



              {/* TAB: MISE EN PLACE */}
              {activeTab === 'mise' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm">Mise en Place Diaria ({miseEnPlace.length})</h3>
                    <button type="button" onClick={addMise} className="btn-outline btn-sm"><Plus size={13} />Añadir</button>
                  </div>
                  {miseEnPlace.length === 0 ? (
                    <div className="text-center py-6 text-gray-400 text-sm border-2 border-dashed rounded-xl">Sin items de mise en place.</div>
                  ) : (
                    <div className="space-y-2">
                      {/* Desktop table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="table text-xs">
                          <thead><tr><th style={{width:110}}>Tipo</th><th>Elaboración</th><th>Conservación</th><th>Observaciones</th><th style={{width:30}}></th></tr></thead>
                          <tbody>
                            {miseEnPlace.map((m, idx) => (
                              <tr key={idx}>
                                <td><select value={m.tipo||'preparacion'} onChange={e=>updateMise(idx,'tipo',e.target.value)} className="input-field text-xs py-1"><option value="preparacion">Preparación</option><option value="subreceta">Subreceta</option><option value="otro">Otro</option></select></td>
                                <td>{m.tipo==='subreceta'?<select value={m.elaboration} onChange={e=>updateMise(idx,'elaboration',e.target.value)} className="input-field text-xs py-1"><option value="">Selecciona subreceta...</option>{baseRecipes.filter(br=>br.recipeId||br.baseRecipeId).map((br,bi)=><option key={bi} value={br.recipeName||br.name}>{br.recipeName||br.name}</option>)}</select>:m.tipo==='preparacion'?<select value={m.elaboration} onChange={e=>updateMise(idx,'elaboration',e.target.value)} className="input-field text-xs py-1"><option value="">Selecciona materia prima...</option>{ingredients.filter(i=>i.type!=='subrecipe'&&i.type!=='nonfood'&&i.ingredientName).map((ing,ii)=><option key={ii} value={ing.ingredientName}>{ing.ingredientName}</option>)}</select>:<input value={m.elaboration} onChange={e=>updateMise(idx,'elaboration',e.target.value)} className="input-field text-xs py-1" placeholder="Nombre elaboración" />}</td>
                                <td><input value={m.conservation} onChange={e=>updateMise(idx,'conservation',e.target.value)} className="input-field text-xs py-1" placeholder="En recipiente hermético..." /></td>
                                <td><input value={m.observations} onChange={e=>updateMise(idx,'observations',e.target.value)} className="input-field text-xs py-1" placeholder="Observaciones..." /></td>
                                <td><button type="button" onClick={()=>removeMise(idx)} className="text-red-400 hover:text-red-600"><X size={14} /></button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {/* Mobile cards */}
                      <div className="md:hidden space-y-2">
                        {miseEnPlace.map((m, idx) => (
                          <div key={idx} className="bg-gray-50 rounded-xl border border-gray-200 p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <select value={m.tipo||'preparacion'} onChange={e=>updateMise(idx,'tipo',e.target.value)} className="input-field text-sm py-2 flex-1 mr-2">
                                <option value="preparacion">Preparación</option>
                                <option value="subreceta">Subreceta</option>
                                <option value="otro">Otro</option>
                              </select>
                              <button type="button" onClick={()=>removeMise(idx)} className="text-red-400 hover:text-red-600 flex-shrink-0"><X size={16} /></button>
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">Elaboración</label>
                              {m.tipo==='subreceta'?<select value={m.elaboration} onChange={e=>updateMise(idx,'elaboration',e.target.value)} className="input-field text-sm py-2 w-full"><option value="">Selecciona subreceta...</option>{baseRecipes.filter(br=>br.recipeId||br.baseRecipeId).map((br,bi)=><option key={bi} value={br.recipeName||br.name}>{br.recipeName||br.name}</option>)}</select>:m.tipo==='preparacion'?<select value={m.elaboration} onChange={e=>updateMise(idx,'elaboration',e.target.value)} className="input-field text-sm py-2 w-full"><option value="">Selecciona materia prima...</option>{ingredients.filter(i=>i.type!=='subrecipe'&&i.type!=='nonfood'&&i.ingredientName).map((ing,ii)=><option key={ii} value={ing.ingredientName}>{ing.ingredientName}</option>)}</select>:<input value={m.elaboration} onChange={e=>updateMise(idx,'elaboration',e.target.value)} className="input-field text-sm py-2 w-full" placeholder="Nombre elaboración" />}
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">Conservación</label>
                              <input value={m.conservation} onChange={e=>updateMise(idx,'conservation',e.target.value)} className="input-field text-sm py-2 w-full" placeholder="En recipiente hermético..." />
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">Observaciones</label>
                              <input value={m.observations} onChange={e=>updateMise(idx,'observations',e.target.value)} className="input-field text-sm py-2 w-full" placeholder="Observaciones..." />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: APPCC */}
              {activeTab === 'appcc' && modal && modal !== 'create' && modal.id && (
                <div className="overflow-y-auto" style={{maxHeight:'60vh'}}>
                  <APPCCTab
                    entityId={modal.id}
                    entityType="ficha"
                    readOnly={false}
                  />
                </div>
              )}
              {activeTab === 'appcc' && (!modal || modal === 'create') && (
                <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl">
                  <p className="text-sm">Guarda la ficha técnica primero para gestionar el APPCC</p>
                </div>
              )}

              {/* Botones */}
              <div className="flex gap-3 pt-5 border-t mt-5">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-5 h-5" /> : 'Guardar Ficha'}
                </button>
              </div>
              </fieldset>
            </form>
          </div>
        </div>
      </div>
      )}
    </div>
  )
}
