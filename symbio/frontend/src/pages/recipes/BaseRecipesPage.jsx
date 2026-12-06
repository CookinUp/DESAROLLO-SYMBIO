import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Edit2, Trash2, X, BookOpen, ChevronLeft, ChevronRight, Calculator, Package, FileText, ExternalLink, Upload, CheckCircle, AlertCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import APPCCTab from '../../components/shared/APPCCTab'
import useAuthStore from '../../hooks/useAuthStore'
import { AllergenPanel } from '../../components/shared/AllergenBadge'
import ProductSearch from '../../components/shared/ProductSearch'
import Pagination from '../../components/shared/Pagination'
import ObtenerRecetaMenu from '../../components/shared/ObtenerRecetaMenu'

const NON_FOOD_FAMILIES = [44, 45, 46, 47]
const fmt2 = (v) => v > 0 ? `${parseFloat(v).toFixed(2)} €` : '—'
const fmtQty = (v, u) => v > 0 ? `${parseFloat(v).toFixed(3)} ${u || ''}` : '—'

function FichasQueUsanReceta({ recipeId, fichas, setFichas, loading, setLoading }) {
  const navigate = useNavigate()
  useEffect(() => {
    if (!recipeId) return
    setLoading(true)
    api.get(`/fichas/by-base-recipe?base_recipe_id=${recipeId}`)
      .then(r => setFichas(r.data?.fichas || []))
      .catch(() => setFichas([]))
      .finally(() => setLoading(false))
  }, [recipeId])
  if (loading) return <div className="flex justify-center py-8"><div className="spinner w-8 h-8"/></div>
  if (fichas.length === 0) return (
    <div className="text-center py-10 text-gray-400">
      <ExternalLink size={32} className="mx-auto mb-2 opacity-30"/>
      <p className="text-sm">Esta receta no está incluida en ninguna ficha técnica</p>
    </div>
  )
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500 mb-3">Fichas técnicas que incluyen esta receta base:</p>
      {fichas.map(f => (
        <button key={f.id} onClick={() => navigate(`/dashboard/fichas-tecnicas?openId=${f.id}`)}
          className="w-full flex items-center justify-between bg-symbio-beige hover:bg-symbio-beige-dark border border-symbio-beige-dark rounded-xl px-4 py-3 transition-colors text-left">
          <div>
            <div className="font-semibold text-symbio-black text-sm">{f.name}</div>
            {f.family && <div className="text-xs text-gray-500 mt-0.5">📁 {f.family}</div>}
          </div>
          <ExternalLink size={14} className="text-symbio-red flex-shrink-0" />
        </button>
      ))}
    </div>
  )
}

export default function BaseRecipesPage() {
  const { user } = useAuthStore()
  const [recipes, setRecipes] = useState([])
  const [total, setTotal] = useState(0)
  const [meta, setMeta] = useState({ families: [], partidas: [], sub_recipes: [] })
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [activeTab, setActiveTab] = useState('datos')
  const [ingredients, setIngredients] = useState([])
  const [appcc, setAppcc] = useState([])
  const [appccCount, setAppccCount] = useState(0)
  const [recipeAllergens, setRecipeAllergens] = useState([])
  const [saving, setSaving] = useState(false)
  const [fichasQueUsan, setFichasQueUsan] = useState([])
  const [loadingFichas, setLoadingFichas] = useState(false)
  const [calculating, setCalculating] = useState(false)
  const [calcResult, setCalcResult] = useState(null)
  // Importador
  const [importModal, setImportModal] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importedRecipe, setImportedRecipe] = useState(null)
  const [importSaving, setImportSaving] = useState(false)
  const [allRecipes, setAllRecipes] = useState([])
  const [selectedRecipeIdx, setSelectedRecipeIdx] = useState(0)
  const limit = 25
  const isAdmin = ['admin','chef_ejecutivo','management'].includes(user?.role)
  const isChef = user?.role === 'chef'
  const isStaff = user?.role === 'staff'
  const canEdit = isAdmin || isChef
  const isReadOnly = isStaff
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({ shouldUnregister: false })
  const watchWastePercent = watch('wastePercent', 0)
  const watchYieldUnit = watch('yieldUnit', 'kg')

  const loadMeta = async () => {
    try {
      const metaR = await api.get('/base-recipes/meta')
      setMeta({ families: metaR.data.families || [], partidas: metaR.data.partidas || [], sub_recipes: metaR.data.sub_recipes || [] })
      setProducts(metaR.data.products || [])
    } catch {}
  }

  const load = useCallback((forcePage) => {
    setLoading(true)
    api.get('/base-recipes', { params: { search, page: forcePage ?? page, limit } })
      .then(r => { setRecipes(r.data.recipes || []); setTotal(r.data.total || 0) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [search, page])

  useEffect(() => { loadMeta() }, [])
  useEffect(() => { load() }, [load])

  const loadAllergens = async (id) => {
    try {
      const r = await api.get(`/base-recipes/allergens/${id}`)
      setRecipeAllergens(r.data.allergens || [])
    } catch { setRecipeAllergens([]) }
  }

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true); setImportedRecipe(null); setAllRecipes([]); setSelectedRecipeIdx(0)
    try {
      const fd = new FormData(); fd.append('file', file)
      const r = await api.post('/import/recipes-v2?action=parse', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      const data = r.data
      if (data.recipes && data.recipes.length > 1) {
        setAllRecipes(data.recipes); setImportedRecipe(data.recipes[0]); setSelectedRecipeIdx(0)
      } else if (data.recipe) {
        setImportedRecipe(data.recipe); setAllRecipes([data.recipe])
      } else {
        toast.error('No se pudo extraer la receta')
      }
    } catch { toast.error('Error al procesar el archivo') }
    finally { setImporting(false); e.target.value = '' }
  }

  const handleImportSaveBase = async () => {
    if (!importedRecipe) return
    setImportSaving(true)
    try {
      await api.post('/import/recipes-v2?action=save', { recipe: importedRecipe, type: 'base' })
      toast.success('Receta base importada correctamente')
      setImportModal(false); setImportedRecipe(null); setAllRecipes([]); load()
    } catch { toast.error('Error al guardar la receta') }
    finally { setImportSaving(false) }
  }

  const handleCreateProductImport = (name) => {
    window.location.href = `/dashboard/products?createName=${encodeURIComponent(name)}`
  }

  const openCreate = () => {
    reset({ portions: 1, wastePercent: 0, yieldUnit: 'kg', nonFoodCost: 0 })
    setIngredients([]); setAppcc([]); setRecipeAllergens([]); setCalcResult(null); setFichasQueUsan([]); setActiveTab('datos'); setModal('create')
  }

  // Abrir receta base directamente si viene ?openId=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const openId = params.get('openId')
    if (openId) {
      api.get(`/base-recipes/${openId}`).then(r => {
        const recipe = r.data?.recipe
        if (recipe) openEdit(recipe)
      }).catch(() => {})
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const handleCreateProduct = (name) => {
    window.location.href = `/dashboard/products?createName=${encodeURIComponent(name)}`
  }

  const openEdit = async (r) => {
    // Abrir modal inmediatamente con datos básicos de la card
    setActiveTab('datos'); setCalcResult(null)
    setIngredients([]); setAppcc([]); setRecipeAllergens([]); setAppccCount(0); setFichasQueUsan([])
    // Reset con datos básicos de la card para mostrar algo mientras carga
    reset({
      name: r.name || '',
      familyId: r.family_id || '',
      partidaId: r.partida_id || '',
      yieldQuantity: r.net_quantity || '',
      yieldUnit: r.net_unit || 'kg',
      portions: r.portions || 1,
      wastePercent: r.waste_percent || r.weighted_waste || 0,
      description: '', procedureText: '', nonFoodCost: 0, notes: '', ingredientsText: ''
    })
    setModal(r)
    const currentId = r.id
    try {
      const res = await api.get(`/base-recipes/${r.id}`)
      // Verificar que el usuario no abrió otra receta mientras cargaba
      const recipe = res.data.recipe || r
      // Solo aplicar reset si sigue siendo la misma receta abierta
      if (recipe && recipe.id === currentId) {
      reset({
        name: recipe.name || r.name || '',
        familyId: recipe.family_id || r.family_id || '',
        partidaId: recipe.partida_id || r.partida_id || '',
        description: recipe.description || '',
        procedureText: recipe.elaboration || recipe.procedure_text || '',
        yieldQuantity: recipe.net_quantity || r.net_quantity || '',
        yieldUnit: recipe.net_unit || r.net_unit || 'kg',
        portions: recipe.portions || r.portions || 1,
        wastePercent: recipe.waste_percent || recipe.weighted_waste || r.waste_percent || 0,
        nonFoodCost: recipe.non_food_cost || 0,
        notes: recipe.notes || '',
        ingredientsText: recipe.ingredients_text || '',
        fechaCreacion: recipe.fecha_creacion || new Date().toISOString().slice(0,10),
        isVegan: !!recipe.is_vegan,
        isVegetarian: !!recipe.is_vegetarian
      })
      } // fin if recipe.id === currentId
      // Mapear ingredientes directamente desde la API
      setIngredients((res.data.ingredients || []).map(i => {
        // Usar precio actual del producto/subreceta si está disponible en products state
        const prod = products.find(p => p.id === parseInt(i.product_id))
        const isNF = prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id))
        let unitCost = parseFloat(i.unit_price || i.unit_cost || 0)
        if (prod?.real_unit_cost) unitCost = parseFloat(prod.real_unit_cost)
        const qty = parseFloat(i.quantity || 0)
        const waste = parseFloat(i.waste_percent || 0)
        const gross = waste > 0 ? qty / (1 - waste / 100) : qty
        return {
          _type: i.sub_recipe_id ? 'subrecipe' : (isNF ? 'nonfood' : 'product'),
          productId: i.product_id || '', subRecipeId: i.sub_recipe_id || '',
          quantity: i.quantity || 0, unit: i.unit || '',
          wastePercent: i.waste_percent || 0, unitCost: unitCost,
          cost: parseFloat((gross * unitCost).toFixed(4)), ingredientName: i.ingredient_name || ''
        }
      }))
      setAppcc((res.data.appcc || []).map(a => ({
        ingredientName: a.ingredient_name || '', description: a.step || '',
        temperature: a.temperature || '', timeSpec: a.time_spec || '', isCritical: !!a.is_critical
      })))
      await loadAllergens(r.id)
      // Load APPCC count from new table
      try { const ac = await api.get(`/appcc?type=recipe&id=${r.id}`); setAppccCount((ac.data?.fases||ac.data?.data?.fases||[]).length) } catch {}
    } catch (err) {
      // En caso de error, mantener los datos básicos del reset inicial
      // No sobreescribir con campos vacíos
      console.error('Error cargando receta:', err)
    }
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      const payload = {
        name: data.name || '',
        familyId: data.familyId || null,
        partidaId: data.partidaId || null,
        description: data.description || '',
        procedureText: data.procedureText || '',
        yieldQuantity: ingredients.length > 0 ? parseFloat(totalNetQty.toFixed(3)) : (parseFloat(data.yieldQuantity) || null),
        yieldUnit: data.yieldUnit || 'kg',
        portions: parseInt(data.portions) || 1,
        wastePercent: parseFloat(data.wastePercent) || 0,
        notes: data.notes || '',
        ingredientsText: data.ingredientsText || '',
        isVegan: data.isVegan ? 1 : 0,
        isVegetarian: data.isVegetarian ? 1 : 0,
        fechaCreacion: data.fechaCreacion || new Date().toISOString().slice(0,10),
        ingredients: ingredients.filter(i => i.productId || i.subRecipeId).map((i, idx) => ({
          productId: i.productId || null,
          subRecipeId: i.subRecipeId || null,
          quantity: parseFloat(i.quantity) || 0,
          unit: i.unit || '',
          wastePercent: parseFloat(i.wastePercent) || 0,
          unitCost: parseFloat(i.unitCost) || 0,
          cost: parseFloat(i.cost) || 0,
          sortOrder: idx + 1
        })),
        appcc: appcc.map((a, idx) => ({
          ingredientName: a.ingredientName || '',
          description: a.description || '',
          temperature: a.temperature || '',
          timeSpec: a.timeSpec || '',
          isCritical: a.isCritical ? 1 : 0,
          sortOrder: idx + 1
        }))
      }
      if (modal === 'create') { 
        await api.post('/base-recipes', payload)
        toast.success('Receta creada')
        setModal(null)
      } else { 
        await api.put(`/base-recipes/${modal.id}`, payload)
        toast.success('Receta guardada ✓')
      }
      load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const deleteRecipe = async (id) => {
    if (!confirm('¿Eliminar esta receta?')) return
    try { await api.delete(`/base-recipes/${id}`); toast.success('Receta eliminada'); load() }
    catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const calculate = async () => {
    if (!modal || modal === 'create') return
    setCalculating(true)
    try {
      const r = await api.get(`/base-recipes/calculate/${modal.id}`)
      setCalcResult(r.data)
      toast.success(`Coste total: ${parseFloat(r.data.totalCost).toFixed(2)} € · Coste/ud: ${parseFloat(r.data.costPerUnit).toFixed(2)} €`)
      await loadAllergens(modal.id)
      load()
    } catch { toast.error('Error al calcular') }
    finally { setCalculating(false) }
  }

  const convertToProduct = async () => {
    if (!modal || modal === 'create') return
    if (!confirm('¿Convertir esta receta en ingrediente? Se copiarán los alérgenos automáticamente.')) return
    try {
      const r = await api.post(`/base-recipes/to-product/${modal.id}`)
      toast.success(r.data.message || 'Receta convertida a ingrediente')
      if (modal === 'create') setSearch(data.name || '')
      setPage(1); load(1); setModal(null)
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const exportPdf = (id, mode = 'full', fontSize = 'medium') => {
    const token = localStorage.getItem('accessToken')
    const ts = Date.now()
    const url = `/api/base-recipes/pdf/${id}?token=${encodeURIComponent(token)}&mode=${mode}&fontSize=${fontSize}&t=${ts}`
    const a = document.createElement('a')
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const addIngredient = () => setIngredients(prev => [...prev, { _type: 'product', productId: '', subRecipeId: '', ingredientName: '', quantity: 0, unit: 'kg', wastePercent: 0, unitCost: 0, cost: 0 }])
  const removeIngredient = (i) => setIngredients(prev => prev.filter((_, idx) => idx !== i))
  const updateIngredient = (i, field, val) => {
    setIngredients(prev => {
      const updated = prev.map((ing, idx) => idx === i ? { ...ing, [field]: val } : ing)
      if (field === '_type') {
        updated[i] = { ...updated[i], productId: '', subRecipeId: '', ingredientName: '', unitCost: 0, cost: 0, unit: val === 'subrecipe' ? 'kg' : 'ud' }
        return updated
      }
      if (['quantity', 'wastePercent', 'productId', 'subRecipeId'].includes(field)) {
        const ing = updated[i]
        const qty = parseFloat(ing.quantity) || 0
        const waste = parseFloat(ing.wastePercent) || 0
        const uc = parseFloat(ing.unitCost) || 0
        const gross = waste > 0 ? qty / (1 - waste / 100) : qty
        updated[i] = { ...updated[i], cost: parseFloat((gross * uc).toFixed(2)) }
        if (field === 'productId' && val) {
          const prod = products.find(p => p.id === parseInt(val))
          if (prod) {
            const uc2 = parseFloat(prod.real_unit_cost) || 0
            const gross2 = waste > 0 ? qty / (1 - waste / 100) : qty
            updated[i] = { ...updated[i], unitCost: uc2, unit: prod.unit || ing.unit, cost: parseFloat((gross2 * uc2).toFixed(2)), ingredientName: prod.name, subRecipeId: '' }
          }
        }
        if (field === 'subRecipeId' && val) {
          const sub = (meta.sub_recipes || []).find(r => r.id === parseInt(val))
          if (sub) {
            const uc2 = parseFloat(sub.net_cost_per_unit) || 0
            const gross2 = waste > 0 ? qty / (1 - waste / 100) : qty
            updated[i] = { ...updated[i], unitCost: uc2, unit: sub.net_unit || ing.unit, cost: parseFloat((gross2 * uc2).toFixed(2)), ingredientName: sub.name, productId: '' }
          }
        }
        // Handle nonfood same as product
        if (field === 'productId' && val && updated[i]._type === 'nonfood') {
          const prod = products.find(p => p.id === parseInt(val))
          if (prod) {
            const uc2 = parseFloat(prod.real_unit_cost) || 0
            const gross2 = waste > 0 ? qty / (1 - waste / 100) : qty
            updated[i] = { ...updated[i], unitCost: uc2, unit: prod.unit || ing.unit, cost: parseFloat((gross2 * uc2).toFixed(2)), ingredientName: prod.name, subRecipeId: '' }
          }
        }
        // Auto-calcular nonFoodCost desde ingredientes NF
        if (['productId', 'quantity', 'wastePercent'].includes(field)) {
          const nfTotal = updated.reduce((s, ing) => {
            const prod = products.find(p => p.id === parseInt(ing.productId))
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
      }
      return updated
    })
  }

  const addAppcc = () => setAppcc(prev => [...prev, { ingredientName: '', description: '', temperature: '', timeSpec: '', isCritical: false }])
  const removeAppcc = (i) => setAppcc(prev => prev.filter((_, idx) => idx !== i))
  const updateAppcc = (i, field, val) => setAppcc(prev => prev.map((a, idx) => idx === i ? { ...a, [field]: val } : a))

  // Coste total = suma de TODOS los ingredientes (food + NF)
  const totalIngCost = ingredients.reduce((s, ing) => s + (parseFloat(ing.cost) || 0), 0)
  // Non-food desglosado (solo para mostrar)
  const nonFoodCost = ingredients.reduce((s, ing) => {
    const prod = products.find(p => p.id === parseInt(ing.productId))
    if (prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id))) return s + (parseFloat(ing.cost) || 0)
    return s
  }, 0)
  // Cantidad neta = suma de cantidades food × (1 - merma individual)
  const totalIngQty = ingredients.reduce((s, ing) => {
    const prod = products.find(p => p.id === parseInt(ing.productId))
    if (prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id))) return s // NF no suma cantidad
    const qty = parseFloat(ing.quantity) || 0
    const waste = parseFloat(ing.wastePercent) || 0
    return s + qty * (1 - waste / 100)
  }, 0)
  // Aplicar merma ponderada de la receta
  const recipeWaste = parseFloat(watchWastePercent) || 0
  const totalNetQty = recipeWaste > 0 ? totalIngQty * (1 - recipeWaste / 100) : totalIngQty
  // Merma ponderada sugerida = media ponderada de mermas individuales por cantidad
  const mermaSugerida = (() => {
    const foodIngs = ingredients.filter(ing => {
      const prod = products.find(p => p.id === parseInt(ing.productId))
      return !(prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id)))
    })
    const totalQty = foodIngs.reduce((s, i) => s + (parseFloat(i.quantity) || 0), 0)
    if (totalQty === 0) return 0
    const weightedWaste = foodIngs.reduce((s, i) => {
      const qty = parseFloat(i.quantity) || 0
      const waste = parseFloat(i.wastePercent) || 0
      return s + (qty / totalQty) * waste
    }, 0)
    return Math.round(weightedWaste * 10) / 10 // Round to 1 decimal
  })()

  // Coste total (food + NF items del escandallo)
  const totalWithNonFood = totalIngCost // Solo del escandallo (food + NF items)
  // Coste/ud = coste total ÷ cantidad neta
  const costPerUdEstimado = totalNetQty > 0 ? totalWithNonFood / totalNetQty : 0

  const tabs = [
    { id: 'datos', label: 'Datos' },
    { id: 'escandallo', label: `Escandallo (${ingredients.length})` },
    { id: 'appcc', label: `APPCC (${appccCount})` },
    { id: 'alergenos', label: `Alérgenos (${recipeAllergens.length})` },
    ...(modal && modal !== 'create' ? [{ id: 'fichas', label: `Fichas Técnicas (${fichasQueUsan.length})` }] : []),
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold text-symbio-black">Recetas Base</h1><p className="text-gray-500 text-sm">{total} recetas</p></div>
        {canEdit && <div className="flex gap-2">
          <button onClick={() => { window.location.href = '/dashboard/fichas-tecnicas?openImport=1' }} className="btn-secondary"><Upload size={16} />Importar receta</button>
          <button onClick={openCreate} className="btn-primary"><Plus size={18} />Nueva receta</button>
        </div>}
      </div>
      <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar receta..." className="input-field pl-9" /></div>

      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div> : recipes.length === 0 ? (
        <div className="card text-center py-16"><BookOpen size={48} className="mx-auto text-gray-200 mb-4" /><p className="text-gray-500 font-medium">No hay recetas base todavía</p>{canEdit && <button onClick={openCreate} className="btn-primary btn-sm mt-4 inline-flex"><Plus size={14} />Crear receta</button>}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {recipes.map(r => (
            <div key={r.id} className="card hover:shadow-symbio-lg transition-shadow">
              <div className="mb-3">
                <div className="flex items-center gap-1 mb-1">
                  <p className="font-bold text-symbio-black flex-1">{r.name}</p>
                  {!!r.is_vegan && <span className="bg-green-500 text-white text-xs px-1.5 py-0.5 rounded-full" title="Vegano">🌱</span>}
                  {!!r.is_vegetarian && <span className="bg-lime-500 text-white text-xs px-1.5 py-0.5 rounded-full" title="Vegetariano">🥦</span>}
                </div>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {r.family_name && <span className="text-xs text-gray-400">📁 {r.family_name}</span>}
                  {r.partida_name && <span className="text-xs text-gray-400">🍳 {r.partida_name}</span>}
                  {(r.is_converted_to_product || r.is_product) && <span className="badge-blue text-xs">→ Ingrediente</span>}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                <div className="bg-symbio-beige rounded-lg p-2 text-center">
                  <div className="text-xs text-gray-400">Rendimiento</div>
                  <div className="text-xs font-semibold text-symbio-black">{r.net_quantity ? fmtQty(r.net_quantity, r.net_unit) : '—'}</div>
                </div>
                <div className="bg-symbio-beige rounded-lg p-2 text-center">
                  <div className="text-xs text-gray-400">Ingredientes</div>
                  <div className="text-xs font-semibold text-symbio-black">{r.ingredient_count || 0}</div>
                </div>
                <div className="bg-symbio-beige rounded-lg p-2 text-center">
                  <div className="text-xs text-gray-400">Coste/ud</div>
                  <div className="text-xs font-bold text-green-700">{r.net_cost_per_unit ? fmt2(r.net_cost_per_unit) : '—'}</div>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openEdit(r)} className="btn-outline btn-sm flex-1"><Edit2 size={13} />Editar</button>
                <ObtenerRecetaMenu onExport={(mode, fontSize) => exportPdf(r.id, mode, fontSize)} type="recipe" />
                {isAdmin && <button onClick={() => deleteRecipe(r.id)} className="btn-danger btn-sm"><Trash2 size={13} /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal editar/crear receta base */}
      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto">
          <div className="bg-white w-full max-w-6xl min-h-screen lg:min-h-0 lg:rounded-2xl lg:my-2 lg:shadow-symbio-lg lg:mx-4">
            <div className="p-3 sm:p-4 lg:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <h2 className="text-lg font-bold truncate">{modal === 'create' ? 'Nueva Receta Base' : `Editar: ${modal.name}`}</h2>
                <div className="flex items-center gap-1.5 flex-wrap flex-shrink-0">
                  {modal !== 'create' && canEdit && (
                    <>
                      <button type="button" onClick={calculate} disabled={calculating} className="btn-secondary btn-sm">
                        {calculating ? <div className="spinner w-4 h-4" /> : <><Calculator size={14} />Calcular</>}
                      </button>
                      <button type="button" onClick={convertToProduct} className="btn-outline btn-sm"><Package size={14} />→ Ingrediente</button>
                      <ObtenerRecetaMenu onExport={(mode, fontSize) => exportPdf(modal.id, mode, fontSize)} type="recipe" />
                    </>
                  )}
                  <button type="button" onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-0 mb-3 border-b overflow-x-auto scrollbar-none">
                {tabs.map(t => (
                  <button key={t.id} type="button" onClick={() => setActiveTab(t.id)}
                    className={`px-2 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${activeTab === t.id ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                    {t.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit(onSubmit)}>
                <fieldset disabled={isReadOnly}>

              {/* TAB: DATOS */}
              {activeTab === 'datos' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="label">Nombre *</label>
                      <input {...register('name', { required: true })} className={`input-field ${errors.name ? 'input-error' : ''}`} placeholder="Nombre de la receta" />
                    </div>
                    <div>
                      <label className="label">Familia</label>
                      <select {...register('familyId')} className="input-field">
                        <option value="">Sin familia</option>
                        {meta.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Partida</label>
                      <select {...register('partidaId')} className="input-field">
                        <option value="">Sin partida</option>
                        {meta.partidas.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Fecha de creación</label>
                      <input type="date" {...register('fechaCreacion')} className="input-field" />
                    </div>
                    <div>
                      <label className="label">Cantidad neta obtenida</label>
                      {ingredients.length > 0 ? (
                        <div className="input-field bg-gray-50 text-green-700 font-semibold flex items-center justify-between">
                          <span>{totalNetQty.toFixed(3)}</span>
                          <span className="text-xs text-gray-400 font-normal">{watchYieldUnit || 'kg'} (calculado)</span>
                        </div>
                      ) : (
                        <input type="number" step="0.001" {...register('yieldQuantity')} className="input-field" placeholder="0.000" />
                      )}
                    </div>
                    <div>
                      <label className="label">Unidad</label>
                      <input {...register('yieldUnit')} className="input-field" placeholder="kg, lt, ud..." />
                    </div>
                    <div>
                      <label className="label">Merma ponderada (%)</label>
                      <div className="relative">
                        <input type="number" step="0.01" {...register('wastePercent')} className="input-field pr-28" placeholder="0" />
                        {ingredients.length > 0 && Math.abs(mermaSugerida - (parseFloat(watchWastePercent) || 0)) > 0.05 && (
                          <button type="button"
                            onClick={() => setValue('wastePercent', mermaSugerida)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full hover:bg-blue-200 transition-colors whitespace-nowrap"
                            title="Aplicar merma ponderada sugerida">
                            ≈{mermaSugerida}% ↑
                          </button>
                        )}
                      </div>
                      {ingredients.length > 0 && (
                        <p className="text-xs text-blue-500 mt-1 flex items-center gap-1">
                          💡 Merma sugerida: <strong>{mermaSugerida}%</strong> (media ponderada del escandallo)
                        </p>
                      )}
                    </div>

                  </div>
                  <div>
                    <label className="label">Descripción</label>
                    <textarea {...register('description')} rows={2} className="input-field" placeholder="Descripción breve..." />
                  </div>
                  <div>
                    <label className="label">Elaboración</label>
                    <textarea {...register('procedureText')} rows={5} className="input-field" placeholder="Pasos de elaboración..." />
                  </div>
                  <div>
                    <label className="label">Ingredientes (texto libre para PDF staff)</label>
                    <textarea {...register('ingredientsText')} rows={3} className="input-field" placeholder="Lista de ingredientes redactada..." />
                  </div>
                  <div>
                    <label className="label">Notas</label>
                    <textarea {...register('notes')} rows={2} className="input-field" placeholder="Notas adicionales..." />
                    {/* Opciones dietéticas */}
                    <div className="flex flex-wrap gap-4 pt-2">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input type="checkbox" {...register('isVegan')} className="w-4 h-4 accent-green-500" />
                        <span className="text-sm font-medium text-gray-700">🌱 Vegano</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input type="checkbox" {...register('isVegetarian')} className="w-4 h-4 accent-lime-500" />
                        <span className="text-sm font-medium text-gray-700">🥦 Vegetariano</span>
                      </label>
                    </div>
                  </div>
                  {/* Resumen costes */}
                  {ingredients.length > 0 && (
                    <div className="bg-symbio-black rounded-xl p-2 sm:p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-sm text-white">
                      <div><p className="text-gray-400 text-xs">Food cost</p><p className="font-bold text-sm">{(totalIngCost - nonFoodCost).toFixed(2)} €</p></div>
                      <div><p className="text-gray-400 text-xs">Non-food</p><p className="font-bold text-sm text-orange-400">{nonFoodCost.toFixed(2)} €</p></div>
                      <div><p className="text-gray-400 text-xs">Coste total</p><p className="font-bold text-sm text-red-400">{totalWithNonFood.toFixed(2)} €</p></div>
                      <div><p className="text-gray-400 text-xs">Coste/ud</p><p className="font-bold text-sm text-green-400">{costPerUdEstimado.toFixed(2)} €</p></div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: ESCANDALLO */}
              {activeTab === 'escandallo' && (
                <div className="space-y-3">
                  <div className="flex gap-2 flex-wrap">
                    {canEdit && <button type="button" onClick={addIngredient} className="btn-outline btn-sm"><Plus size={13} />+ Producto</button>}
                    {canEdit && <button type="button" onClick={() => setIngredients(prev => [...prev, { _type: 'subrecipe', productId: '', subRecipeId: '', ingredientName: '', quantity: 0, unit: 'kg', wastePercent: 0, unitCost: 0, cost: 0 }])} className="btn-primary btn-sm" style={{background:'transparent',color:'#c0392b',border:'2px solid #c0392b'}}><Plus size={13} />+ Subreceta</button>}
                    {canEdit && <button type="button" onClick={() => setIngredients(prev => [...prev, { _type: 'nonfood', productId: '', subRecipeId: '', ingredientName: '', quantity: 0, unit: 'ud', wastePercent: 0, unitCost: 0, cost: 0 }])} className="btn-secondary btn-sm"><Plus size={13} />+ NF</button>}
                  </div>
                  {ingredients.length === 0 ? (
                    <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl"><BookOpen size={32} className="mx-auto mb-2 opacity-40" /><p className="text-sm">Sin ingredientes. Añade el primero.</p></div>
                  ) : (
                    <div className="space-y-2">
                      {/* Desktop table */}
                      <div className="hidden lg:block overflow-x-auto">
                        <table className="table text-sm" style={{minWidth:800}}>
                          <thead><tr><th style={{width:90}}>Tipo</th><th>Ingrediente</th><th style={{width:110}}>Cantidad</th><th style={{width:75}}>Ud.</th><th style={{width:80}}>Merma%</th><th style={{width:90}}>€/ud</th><th style={{width:90}}>Coste</th><th style={{width:30}}></th></tr></thead>
                          <tbody>
                            {ingredients.map((ing, idx) => (
                              <tr key={idx} className={(() => { const prod = products.find(p => p.id === parseInt(ing.productId)); const isNF = prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id)); return ing._type === 'subrecipe' ? 'bg-blue-50' : (isNF || ing._type === 'nonfood') ? 'bg-orange-50' : '' })()}>
                                <td>
                                  {(() => {
                                    const prod = products.find(p => p.id === parseInt(ing.productId))
                                    const isNF = prod && NON_FOOD_FAMILIES.includes(parseInt(prod.family_legacy_id))
                                    const tipo = ing._type === 'subrecipe' ? 'sub' : (isNF || ing._type === 'nonfood' ? 'nf' : 'prod')
                                    return tipo === 'sub' ? <span className="badge badge-blue text-xs whitespace-nowrap">Subreceta</span>
                                      : tipo === 'nf' ? <span className="badge badge-orange text-xs whitespace-nowrap">Non-Food</span>
                                      : <span className="badge badge-gray text-xs whitespace-nowrap">Producto</span>
                                  })()}
                                </td>
                                <td>
                                  {ing._type === 'subrecipe' ? (
                                    <ProductSearch products={(meta.sub_recipes||[]).map(r=>({id:r.id,name:r.name,unit:r.net_unit,real_unit_cost:r.net_cost_per_unit}))} value={ing.subRecipeId} onChange={id=>updateIngredient(idx,'subRecipeId',id)} placeholder="Buscar subreceta..." />
                                  ) : ing._type === 'nonfood' ? (
                                    <ProductSearch products={products.filter(p=>NON_FOOD_FAMILIES.includes(parseInt(p.family_legacy_id)))} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="Buscar NF..." onCreateProduct={handleCreateProduct} onRemove={() => setIngredients(prev => prev.filter((_, i) => i !== idx))} />
                                  ) : (
                                    <ProductSearch products={products} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="Buscar producto..." onCreateProduct={handleCreateProduct} onRemove={() => setIngredients(prev => prev.filter((_, i) => i !== idx))} />
                                  )}
                                </td>
                                <td><input type="number" step="0.001" value={ing.quantity} onChange={e=>updateIngredient(idx,'quantity',e.target.value)} className="input-field text-sm py-1.5 text-right w-full" /></td>
                                <td><input value={ing.unit||''} onChange={e=>updateIngredient(idx,'unit',e.target.value)} className="input-field text-sm py-1.5 text-center w-full" placeholder="ud" /></td>
                                <td><input type="number" step="0.1" value={ing.wastePercent} onChange={e=>updateIngredient(idx,'wastePercent',e.target.value)} className="input-field text-sm py-1.5 text-right w-full" /></td>
                                <td className="text-right text-gray-600 text-sm font-medium">{parseFloat(ing.unitCost||0).toFixed(2)} €</td>
                                <td className="text-right font-bold text-sm">{parseFloat(ing.cost||0).toFixed(2)} €</td>
                                <td>{canEdit && <button type="button" onClick={()=>removeIngredient(idx)} className="text-red-400 hover:text-red-600"><X size={14} /></button>}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {/* Mobile cards */}
                      <div className="lg:hidden space-y-2 w-full">
                        {ingredients.map((ing, idx) => (
                          <div key={idx} className={`rounded-lg border p-2 space-y-1.5 w-full ${ing._type === 'subrecipe' ? 'bg-blue-50 border-blue-200' : ing._type === 'nonfood' ? 'bg-orange-50 border-orange-200' : 'bg-white border-gray-200'}`}>
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className={`badge text-xs ${ing._type === 'subrecipe' ? 'badge-blue' : (products.find(p=>p.id===parseInt(ing.productId))&&NON_FOOD_FAMILIES.includes(parseInt(products.find(p=>p.id===parseInt(ing.productId))?.family_legacy_id)))||ing._type==='nonfood' ? 'badge-orange' : 'badge-gray'}`}>{ing._type === 'subrecipe' ? 'Subreceta' : (products.find(p=>p.id===parseInt(ing.productId))&&NON_FOOD_FAMILIES.includes(parseInt(products.find(p=>p.id===parseInt(ing.productId))?.family_legacy_id)))||ing._type==='nonfood' ? 'Non-Food' : 'Producto'}</span>
                                {canEdit && <button type="button" onClick={()=>removeIngredient(idx)} className="text-red-400 hover:text-red-600 p-0.5"><X size={13} /></button>}
                              </div>
                              <div className="w-full" style={{fontSize:'11px','--ps-truncate':'normal'}}>
                                {ing._type === 'subrecipe' ? <ProductSearch products={(meta.sub_recipes||[]).map(r=>({id:r.id,name:r.name,unit:r.net_unit,real_unit_cost:r.net_cost_per_unit}))} value={ing.subRecipeId} onChange={id=>updateIngredient(idx,'subRecipeId',id)} placeholder="Buscar subreceta..." /> : ing._type === 'nonfood' ? <ProductSearch products={products.filter(p=>NON_FOOD_FAMILIES.includes(parseInt(p.family_legacy_id)))} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="Buscar Non-Food..." onCreateProduct={handleCreateProduct} onRemove={() => setIngredients(prev => prev.filter((_, i) => i !== idx))} /> : <ProductSearch products={products} value={ing.productId} onChange={id=>updateIngredient(idx,'productId',id)} placeholder="Buscar producto..." onCreateProduct={handleCreateProduct} onRemove={() => setIngredients(prev => prev.filter((_, i) => i !== idx))} />}
                              </div>
                            </div>
                            <div className="flex gap-1 items-end w-full">
                              <div style={{width:'40%'}}>
                                <label className="text-xs text-gray-400 block" style={{fontSize:'10px'}}>Cant.</label>
                                <input type="number" step="0.001" value={ing.quantity} onChange={e=>updateIngredient(idx,'quantity',e.target.value)} className="input-field text-xs py-1 text-right w-full" style={{fontSize:'11px'}} />
                              </div>
                              <div style={{width:'22%'}}>
                                <label className="text-xs text-gray-400 block" style={{fontSize:'10px'}}>Ud.</label>
                                <input value={ing.unit||''} onChange={e=>updateIngredient(idx,'unit',e.target.value)} className="input-field text-xs py-1 text-center w-full" placeholder="kg" style={{fontSize:'11px'}} />
                              </div>
                              <div style={{width:'38%'}}>
                                <label className="text-xs text-gray-400 block" style={{fontSize:'10px'}}>Merma%</label>
                                <input type="number" step="0.1" value={ing.wastePercent} onChange={e=>updateIngredient(idx,'wastePercent',e.target.value)} className="input-field text-xs py-1 text-right w-full" style={{fontSize:'11px'}} />
                              </div>
                            </div>
                            <div className="flex justify-between bg-gray-50 rounded px-1.5 py-0.5 text-xs">
                              <span className="text-gray-400">€/ud: <strong className="text-gray-600">{parseFloat(ing.unitCost||0).toFixed(2)}€</strong></span>
                              <span className="text-gray-400">Coste: <strong className="text-symbio-black">{parseFloat(ing.cost||0).toFixed(2)}€</strong></span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {ingredients.length > 0 && (
                    <div className="bg-symbio-black rounded-xl p-2 sm:p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-sm text-white">
                      <div><p className="text-gray-400 text-xs">Food cost</p><p className="font-bold text-sm">{(totalIngCost - nonFoodCost).toFixed(2)} €</p></div>
                      <div><p className="text-gray-400 text-xs">Non-food</p><p className="font-bold text-sm text-orange-400">{nonFoodCost.toFixed(2)} €</p></div>
                      <div><p className="text-gray-400 text-xs">Coste total</p><p className="font-bold text-sm text-red-400">{totalWithNonFood.toFixed(2)} €</p></div>
                      <div><p className="text-gray-400 text-xs">Coste/ud</p><p className="font-bold text-sm text-green-400">{costPerUdEstimado.toFixed(2)} €</p></div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: APPCC */}
              {activeTab === 'fichas' && modal && modal !== 'create' && (
                <FichasQueUsanReceta
                  recipeId={modal.id}
                  fichas={fichasQueUsan}
                  setFichas={setFichasQueUsan}
                  loading={loadingFichas}
                  setLoading={setLoadingFichas}
                />
              )}
              {activeTab === 'appcc' && modal && modal !== 'create' && modal.id && (
                <APPCCTab
                  entityId={modal.id}
                  entityType="recipe"
                  readOnly={false}
                />
              )}
              {activeTab === 'appcc' && (!modal || modal === 'create') && (
                <div className="text-center py-8 text-gray-400">
                  <p className="text-sm">Guarda la receta primero para gestionar el APPCC</p>
                </div>
              )}

              {/* TAB: ALÉRGENOS */}
              {activeTab === 'alergenos' && (
                <div className="space-y-4">
                  <div className="bg-blue-50 rounded-xl p-3 text-sm text-blue-700">
                    💡 Los alérgenos se calculan automáticamente desde los ingredientes del escandallo. Pulsa <strong>"Calcular"</strong> para actualizarlos.
                  </div>
                  {recipeAllergens.length > 0 ? (
                    <AllergenPanel allergens={recipeAllergens.map(a => ({
                      allergen_id: a.allergen_id, allergen_name: a.allergen_name,
                      icon_file: a.icon_file, contains: a.contains, traces: a.traces, may_contain: a.may_contain
                    }))} />
                  ) : (
                    <div className="text-center py-8 text-gray-400">
                      <p className="text-sm">Sin alérgenos detectados. Añade ingredientes y pulsa "Calcular".</p>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-6 border-t mt-6">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button>
              </div>
              </fieldset>
            </form>
          </div>
        </div>
      </div>
      )}


      {importModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-5xl my-4">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2"><Upload size={18} className="text-symbio-red" />Importar Receta Base</h2>
                <p className="text-sm text-gray-500">PDF, DOCX, Excel, imagen o texto — máx 10MB</p>
              </div>
              <button onClick={() => { setImportModal(false); setImportedRecipe(null) }}><X size={20} /></button>
            </div>
            <div className="p-5 space-y-4">
              {!importedRecipe && (
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center">
                  <Upload size={32} className="mx-auto text-gray-400 mb-3" />
                  <p className="text-gray-600 font-medium mb-1">Selecciona un archivo de receta</p>
                  <p className="text-xs text-gray-400 mb-4">PDF, DOCX, XLS, XLSX, JPG, PNG, TXT</p>
                  <label className="btn-primary cursor-pointer">
                    {importing ? 'Procesando...' : 'Seleccionar archivo'}
                    <input type="file" className="hidden" accept=".pdf,.docx,.doc,.xlsx,.xls,.txt,.jpg,.jpeg,.png,.webp" onChange={handleImportFile} disabled={importing} />
                  </label>
                  {importing && <div className="mt-4 flex justify-center"><div className="spinner w-8 h-8" /></div>}
                </div>
              )}
              {importedRecipe && (
                <div className="space-y-4">
                  {allRecipes.length > 1 && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <p className="text-sm text-blue-700 font-medium mb-2">📚 {allRecipes.length} recetas detectadas — selecciona cuál importar:</p>
                      <div className="flex flex-wrap gap-2">
                        {allRecipes.map((r, i) => (
                          <button key={i} onClick={() => { setSelectedRecipeIdx(i); setImportedRecipe(allRecipes[i]) }}
                            className={`text-xs px-3 py-1 rounded-full border ${i === selectedRecipeIdx ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-blue-600 border-blue-300 hover:bg-blue-50'}`}>
                            {r.name || `Receta ${i+1}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2">
                    <CheckCircle size={16} className="text-green-600" />
                    <span className="text-sm text-green-700 font-medium">Receta extraída — revisa y ajusta antes de guardar</span>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                    <AlertCircle size={16} className="text-amber-600 mt-0.5 flex-shrink-0" />
                    <span className="text-xs text-amber-700">Algunos formatos de receta pueden no importarse al 100%. Por favor revisa la información importada y corrige los datos antes de guardar.</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="label">Nombre *</label>
                      <input value={importedRecipe.name} onChange={e => setImportedRecipe({...importedRecipe, name: e.target.value})} className="input-field" />
                    </div>
                    <div>
                      <label className="label">Porciones</label>
                      <input type="number" value={importedRecipe.portions} onChange={e => setImportedRecipe({...importedRecipe, portions: parseInt(e.target.value)||1})} className="input-field" min="1" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="label mb-0">Ingredientes ({importedRecipe.ingredients?.length || 0})</label>
                      <button onClick={() => setImportedRecipe({...importedRecipe, ingredients: [...(importedRecipe.ingredients||[]), {name:'',quantity:0,unit:'Kg.',matched:false}]})} className="btn-outline btn-sm text-xs"><Plus size={12} />Añadir</button>
                    </div>
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {(importedRecipe.ingredients||[]).map((ing, i) => (
                        <div key={i} className={`grid grid-cols-12 gap-2 items-center p-2 rounded-lg ${ing.product_id ? 'bg-green-50' : 'bg-yellow-50'}`}>
                          <div className="col-span-5">
                            <ProductSearch
                              products={products}
                              value={ing.product_id}
                              onChange={id => {
                                const ings=[...importedRecipe.ingredients];
                                const prod = products.find(p=>p.id===parseInt(id));
                                ings[i]={...ings[i], product_id: id, matched: !!id,
                                  name: prod ? prod.name : ings[i].name,
                                  unit: prod ? (prod.unit||'Kg.') : ings[i].unit,
                                  unit_cost: prod ? (prod.real_unit_cost||0) : 0
                                };
                                setImportedRecipe({...importedRecipe,ingredients:ings});
                              }}
                              placeholder={ing.name||'Buscar producto...'}
                              onCreateProduct={handleCreateProductImport}
                            />
                          </div>
                          <div className="col-span-2"><input type="number" step="0.001" value={ing.quantity} onChange={e => { const ings=[...importedRecipe.ingredients]; ings[i]={...ings[i],quantity:parseFloat(e.target.value)||0}; setImportedRecipe({...importedRecipe,ingredients:ings}) }} className="input-field text-xs py-1" /></div>
                          <div className="col-span-2"><select value={ing.unit} onChange={e => { const ings=[...importedRecipe.ingredients]; ings[i]={...ings[i],unit:e.target.value}; setImportedRecipe({...importedRecipe,ingredients:ings}) }} className="input-field text-xs py-1"><option>Kg.</option><option>L.</option><option>Unidad</option><option>Bote</option></select></div>
                          <div className="col-span-2 text-xs">{ing.product_id ? <span className="text-green-600 flex items-center gap-1"><CheckCircle size={11} />Match</span> : <span className="text-yellow-600 flex items-center gap-1"><AlertCircle size={11} />Sin match</span>}</div>
                          <div className="col-span-1"><button onClick={() => { const ings=importedRecipe.ingredients.filter((_,j)=>j!==i); setImportedRecipe({...importedRecipe,ingredients:ings}) }} className="text-red-400 hover:text-red-600"><X size={14} /></button></div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="label">Elaboración</label>
                    <textarea value={importedRecipe.elaboration||''} onChange={e => setImportedRecipe({...importedRecipe, elaboration: e.target.value})} rows={4} className="input-field resize-none text-sm" />
                  </div>
                  <div>
                    <label className="label">Ingredientes redactados <span className="text-xs text-gray-400 font-normal">(texto libre)</span></label>
                    <textarea
                      value={importedRecipe.ingredients_text !== undefined ? importedRecipe.ingredients_text : (importedRecipe.ingredients||[]).map(i => `${i.quantity > 0 ? (i.quantity*1000).toFixed(0)+' '+i.unit+' ' : ''}${i.name}`).join('\n')}
                      onChange={e => setImportedRecipe({...importedRecipe, ingredients_text: e.target.value})}
                      rows={4} className="input-field resize-none text-sm"
                      placeholder="Ej: 500 gr de harina"
                    />
                  </div>
                  <div className="flex gap-3 pt-2 border-t">
                    <button onClick={() => { setImportedRecipe(null); setAllRecipes([]) }} className="btn-outline flex-1">← Volver</button>
                    <button onClick={handleImportSaveBase} disabled={importSaving} className="btn-primary flex-1">{importSaving ? 'Guardando...' : '💾 Guardar como Receta Base'}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}