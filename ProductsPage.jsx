import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Edit2, Trash2, X, Package, ChevronLeft, ChevronRight, Leaf, Download, FileSpreadsheet, FileText, Upload, Copy, Globe, CheckSquare } from 'lucide-react'
import { useForm, useWatch, Controller } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import ProductSearch from '../../components/shared/ProductSearch'
import useAuthStore from '../../hooks/useAuthStore'
import AllergenSelector from '../../components/shared/AllergenSelector'
import { AllergenPanel } from '../../components/shared/AllergenBadge'
import Pagination from '../../components/shared/Pagination'

async function downloadFile(url, filename) {
  const token = localStorage.getItem('accessToken')
  try { const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } }); if (!res.ok) { toast.error('Error al descargar'); return }; const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href) } catch { toast.error('Error al descargar') }
}

// Componente calculadora de mermas
function MermasTab({ setValue, control }) {
  const purchaseCost = useWatch({ control, name: 'purchaseCost' })
  const formatQuantity = useWatch({ control, name: 'formatQuantity' })

  const [pesoBruto, setPesoBruto] = useState('')
  const [perdidaLimpieza, setPerdidaLimpieza] = useState('')
  const [desperdicioAprovechable, setDesperdicioAprovechable] = useState('')
  const [aplicado, setAplicado] = useState(false)

  const pb = parseFloat(pesoBruto) || 0
  const pl = parseFloat(perdidaLimpieza) || 0
  const da = parseFloat(desperdicioAprovechable) || 0

  const pesoNeto = pb > 0 ? Math.max(0, pb - pl) : null
  const mermaReal = pb > 0 && pesoNeto !== null ? Math.max(0, pb - pesoNeto - da) : null
  const pctMerma = pb > 0 && mermaReal !== null ? (mermaReal / pb) * 100 : null
  const factorRendimiento = pb > 0 && pesoNeto !== null ? (pesoNeto + da) / pb : null

  // Precio coste/kg neto: precio_compra / (formato_cantidad × factor_rendimiento)
  const pc = parseFloat(purchaseCost) || 0
  const fq = parseFloat(formatQuantity) || 0
  let precioCosteNeto = null
  if (pc > 0 && fq > 0 && factorRendimiento !== null && factorRendimiento > 0) {
    precioCosteNeto = pc / (fq * factorRendimiento)
  }

  const aplicarAlProducto = () => {
    if (pctMerma !== null) {
      setValue('wastePercent', pctMerma.toFixed(2), { shouldDirty: true })
    }
    if (precioCosteNeto !== null) {
      setValue('realUnitCost', precioCosteNeto.toFixed(4), { shouldDirty: true })
      if (pc > 0 && fq > 0) {
        setValue('unitCost', (pc / fq).toFixed(4), { shouldDirty: true })
      }
    }
    setAplicado(true)
    setTimeout(() => setAplicado(false), 2500)
  }

  const fmt = (v, dec = 3) => v !== null ? v.toFixed(dec) : '—'
  const fmtPct = (v) => v !== null ? v.toFixed(2) + ' %' : '—'

  return (
    <div className="space-y-5">
      <div className="bg-symbio-beige rounded-xl p-4 text-sm text-gray-600">
        <p className="font-semibold text-symbio-black mb-1">Calculadora de mermas</p>
        <p className="text-xs">Introduce los pesos para calcular la merma real y el precio de coste neto. El desperdicio aprovechable (fondos, caldos, staff food) no se pierde — reduce la merma real.</p>
      </div>

      {/* Entradas */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Peso bruto (kg) *</label>
          <input
            type="number" step="0.001" min="0"
            value={pesoBruto}
            onChange={e => setPesoBruto(e.target.value)}
            placeholder="0.000"
            className="input-field"
          />
          <p className="text-xs text-gray-400 mt-1">Peso inicial antes de limpiar</p>
        </div>
        <div>
          <label className="label">Pérdida de limpieza (kg) *</label>
          <input
            type="number" step="0.001" min="0"
            value={perdidaLimpieza}
            onChange={e => setPerdidaLimpieza(e.target.value)}
            placeholder="0.000"
            className="input-field"
          />
          <p className="text-xs text-gray-400 mt-1">Huesos, pieles, recortes no usables</p>
        </div>
        <div className="col-span-2">
          <label className="label">Desperdicio aprovechable (kg)</label>
          <input
            type="number" step="0.001" min="0"
            value={desperdicioAprovechable}
            onChange={e => setDesperdicioAprovechable(e.target.value)}
            placeholder="0.000"
            className="input-field"
          />
          <p className="text-xs text-gray-400 mt-1">Fondos, caldos, staff food — reduce la merma real pero no el coste</p>
        </div>
      </div>

      {/* Resultados */}
      {pb > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="bg-gray-50 px-4 py-2 border-b">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Resultados</p>
          </div>
          <div className="grid grid-cols-2 gap-0 divide-x divide-y divide-gray-100">
            <div className="p-3">
              <p className="text-xs text-gray-500">Peso neto (kg)</p>
              <p className="font-semibold text-symbio-black">{fmt(pesoNeto)}</p>
            </div>
            <div className="p-3">
              <p className="text-xs text-gray-500">Merma real (kg)</p>
              <p className="font-semibold text-symbio-black">{fmt(mermaReal)}</p>
            </div>
            <div className="p-3">
              <p className="text-xs text-gray-500">% Merma</p>
              <p className={`font-bold text-lg ${pctMerma !== null && pctMerma > 30 ? 'text-red-600' : 'text-symbio-red'}`}>
                {fmtPct(pctMerma)}
              </p>
            </div>
            <div className="p-3">
              <p className="text-xs text-gray-500">Factor de rendimiento</p>
              <p className="font-semibold text-symbio-black">{factorRendimiento !== null ? factorRendimiento.toFixed(4) : '—'}</p>
            </div>
            {precioCosteNeto !== null ? (
              <div className="p-3 col-span-2 bg-green-50">
                <p className="text-xs text-green-700">Precio coste real/kg neto</p>
                <p className="font-bold text-xl text-green-700">{precioCosteNeto.toFixed(4)} €/kg</p>
                <p className="text-xs text-green-600 mt-0.5">Precio compra ÷ (Formato × Factor rendimiento)</p>
              </div>
            ) : (
              <div className="p-3 col-span-2 bg-amber-50">
                <p className="text-xs text-amber-700">Introduce el coste de compra y el formato en el tab Costes para calcular el precio neto</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Botón aplicar */}
      {pb > 0 && (
        <button
          type="button"
          onClick={aplicarAlProducto}
          className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${aplicado ? 'bg-green-500 text-white' : 'bg-symbio-red text-white hover:bg-symbio-red-dark'}`}
        >
          {aplicado ? '✓ Aplicado — revisa el tab Costes' : 'Aplicar merma al producto'}
        </button>
      )}
      {pb > 0 && (
        <p className="text-xs text-gray-400 text-center">
          Actualiza % Merma{precioCosteNeto !== null ? ' y Coste real/ud' : ''} en el tab Costes
        </p>
      )}
    </div>
  )
}

// Componente de costes con cálculo automático
function CostesTab({ register, setValue, getValues, control }) {
  const purchaseCost = useWatch({ control, name: 'purchaseCost' })
  const formatQuantity = useWatch({ control, name: 'formatQuantity' })
  const wastePercent = useWatch({ control, name: 'wastePercent' })

  useEffect(() => {
    const pc = parseFloat(purchaseCost) || 0
    const fq = parseFloat(formatQuantity) || 0
    const wp = parseFloat(wastePercent) || 0
    if (pc > 0 && fq > 0) {
      // Coste real/ud = Coste compra / (Formato cantidad × (1 - Merma%/100))
      const netQty = fq * (1 - wp / 100)
      if (netQty > 0) {
        const realUnitCost = pc / netQty
        setValue('realUnitCost', realUnitCost.toFixed(2))
        // Coste unitario = Coste compra / Formato cantidad (sin merma)
        setValue('unitCost', (pc / fq).toFixed(2))
      }
    }
  }, [purchaseCost, formatQuantity, wastePercent])

  return (
    <div className="space-y-4">
      <div className="bg-symbio-beige rounded-xl p-4 text-sm text-gray-600 mb-2">
        <p className="font-semibold text-symbio-black mb-1">Fórmula de cálculo:</p>
        <p>Coste real/ud = Coste compra ÷ (Formato cantidad × (1 − Merma%/100))</p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Coste compra (€) *</label>
          <input {...register('purchaseCost')} type="number" step="0.01" min="0" placeholder="0.00" className="input-field" />
          <p className="text-xs text-gray-400 mt-1">Precio del formato completo</p>
        </div>
        <div>
          <label className="label">Formato cantidad *</label>
          <input {...register('formatQuantity')} type="number" step="0.001" min="0" placeholder="0.000" className="input-field" />
          <p className="text-xs text-gray-400 mt-1">Cantidad del envase/formato</p>
        </div>
        <div>
          <label className="label">Formato unidad</label>
          <input {...register('formatUnit')} placeholder="kg, l, ud..." className="input-field" />
        </div>
        <div>
          <label className="label">Merma (%)</label>
          <input {...register('wastePercent')} type="number" step="0.01" min="0" max="100" placeholder="0" className="input-field" />
          <p className="text-xs text-gray-400 mt-1">% de pérdida en preparación</p>
        </div>
        <div>
          <label className="label">Coste unitario (€)</label>
          <input {...register('unitCost')} type="number" step="0.01" className="input-field bg-gray-50" readOnly />
          <p className="text-xs text-gray-400 mt-1">Sin merma (calculado)</p>
        </div>
        <div>
          <label className="label font-bold text-symbio-red">Coste real/ud (€) ★</label>
          <input {...register('realUnitCost')} type="number" step="0.01" className="input-field bg-green-50 border-green-300 font-semibold" readOnly />
          <p className="text-xs text-green-600 mt-1">Con merma aplicada (calculado)</p>
        </div>
        <div>
          <label className="label">Peso neto (kg)</label>
          <input {...register('netWeight')} type="number" step="0.001" className="input-field" />
        </div>
        <div>
          <label className="label">IVA (%)</label>
          <input {...register('vatRate')} type="number" step="0.1" min="0" max="100" placeholder="10" className="input-field" />
          <p className="text-xs text-gray-400 mt-1">Ej: 0, 4, 10, 21</p>
        </div>
        
      </div>
    </div>
  )
}

export default function ProductsPage() {
  const { user } = useAuthStore()
  const [products, setProducts] = useState([]); const [total, setTotal] = useState(0); const [meta, setMeta] = useState({ families: [], conservations: [], allergens: [], suppliers: [] }); const [search, setSearch] = useState(''); const [filterFamily, setFilterFamily] = useState(''); const [filterType, setFilterType] = useState('own'); const [filterSemi, setFilterSemi] = useState(''); const [page, setPage] = useState(1); const [loading, setLoading] = useState(true); const [modal, setModal] = useState(null); const [activeTab, setActiveTab] = useState('datos'); const [selectedAllergens, setSelectedAllergens] = useState([]); const [saving, setSaving] = useState(false); const [importing, setImporting] = useState(false)
  const limit = 25; const isAdmin = user?.role === 'admin'; const canManage = isAdmin || user?.role === 'chef'
  const { register, handleSubmit, reset, setValue, watch, getValues, control, formState: { errors } } = useForm({ shouldUnregister: false })

  const loadMeta = async () => { try { const [metaR, suppR] = await Promise.all([api.get('/products/families'), api.get('/suppliers', { params: { limit: 200, type: 'own' } })]); setMeta({ families: metaR.data.families || [], conservations: metaR.data.conservations || [], allergens: metaR.data.allergens || [], suppliers: suppR.data.suppliers || [] }) } catch {} }
  const load = useCallback((forcePage) => { setLoading(true); api.get('/products', { params: { search, family_id: filterFamily, page: forcePage ?? page, limit, type: filterType, is_semi: filterSemi } }).then(r => { setProducts(r.data.products || []); setTotal(r.data.total || 0) }).catch(() => {}).finally(() => setLoading(false)) }, [search, filterFamily, page, filterType, filterSemi])
  useEffect(() => { loadMeta() }, [])
  useEffect(() => { load() }, [load])

  // Abrir modal de crear si viene ?createName= desde escandallo
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const createName = params.get('createName')
    if (createName) {
      reset({ name: createName, unit: 'kg', vatRate: 10, wastePercent: 0, formatQuantity: '', purchaseCost: '', realUnitCost: '', unitCost: '' })
      setSelectedAllergens([]); setActiveTab('datos'); setModal('create')
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const openCreate = () => {
    reset({ unit: 'kg', vatRate: 10, wastePercent: 0, formatQuantity: '', purchaseCost: '', realUnitCost: '', unitCost: '' })
    setSelectedAllergens([]); setActiveTab('datos'); setModal('create')
  }

  const openEdit = async (p) => {
    setActiveTab('datos')
    setSelectedAllergens([])
    setModal(p)
    try {
      const r = await api.get(`/products/${p.id}`)
      const d = r.data.product || p
      reset({
        name: d.name || p.name || '',
        familyId: d.family_id || p.family_id || '',
        supplierId: d.supplier_id || p.supplier_id || '',
        conservationCode: d.conservation_code || p.conservation_code || '',
        unit: d.unit || p.unit || '',
        formatQuantity: d.format_quantity || p.format_quantity || '',
        formatUnit: d.format_unit || p.format_unit || '',
        purchaseCost: d.purchase_cost || p.purchase_cost || '',
        wastePercent: d.waste_percent || p.waste_percent || 0,
        vatRate: d.vat_rate ?? p.vat_rate ?? 10,
        isVegan: !!(d.is_vegan ?? p.is_vegan),
        isSemiProcessed: !!(d.is_semi_processed ?? p.is_semi_processed),
        notes: d.notes || p.notes || '',
        unitCost: d.unit_cost || p.unit_cost || '',
        realUnitCost: d.real_unit_cost || p.real_unit_cost || '',
        netWeight: d.net_weight || p.net_weight || ''
      })
      setSelectedAllergens((r.data.allergens || []).map(a => ({ allergenId: a.allergen_id, contains: !!a.contains, traces: !!a.traces, mayContain: !!a.may_contain })))
    } catch {
      reset({ name: p.name, familyId: p.family_id || '', supplierId: p.supplier_id || '', conservationCode: p.conservation_code || '', unit: p.unit || '', formatQuantity: p.format_quantity || '', formatUnit: p.format_unit || '', purchaseCost: p.purchase_cost || '', wastePercent: p.waste_percent || 0, vatRate: p.vat_rate ?? 10, isVegan: !!p.is_vegan, isSemiProcessed: !!p.is_semi_processed, notes: p.notes || '', unitCost: p.unit_cost || '', realUnitCost: p.real_unit_cost || '', netWeight: p.net_weight || '' })
    }
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      const payload = { ...data, allergens: selectedAllergens, familyId: data.familyId || null, supplierId: data.supplierId || null, isVegan: data.isVegan ? 1 : 0, isSemiProcessed: data.isSemiProcessed ? 1 : 0 }
      if (modal === 'create') { 
        await api.post('/products', payload)
        toast.success('Producto creado')
        // Buscar el producto recién creado por nombre
        setSearch(payload.name || '')
        setPage(1)
        load(1)
        setModal(null)
      } else { 
        await api.put(`/products/${modal.id}`, payload)
        toast.success('Producto actualizado')
        load(1)
        setModal(null)
        // Recálculo en cascada: recetas base → fichas técnicas
        // Solo si cambió el precio (real_unit_cost, purchase_cost, waste_percent)
        try {
          await api.post('/base-recipes/recalculate-all')
          // Recalcular fichas técnicas si existe el endpoint
          try { await api.post('/fichas/recalculate-all') } catch {}
        } catch {}
      }
    } catch (err) { console.error('Save error full:', err, err.response?.data, err.message); toast.error(err.response?.data?.error || err.message || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const [selected, setSelected] = useState(new Set())
  const [selectMode, setSelectMode] = useState(false)

  const toggleSelect = (id) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const selectAll = () => {
    const toSelect = filterType === 'own'
      ? products.filter(p => p.client_id)
      : products.filter(p => !p.client_id || p.client_id === null)
    setSelected(new Set(toSelect.map(p => p.id)))
  }

  const cloneAllGlobal = async () => {
    if (!confirm('¿Copiar TODOS los productos del catálogo global a tus productos? Esto puede tardar unos segundos.')) return
    setSaving(true)
    try {
      // Get all global product IDs in pages
      let allIds = []
      let page = 1
      const pageSize = 200
      while (true) {
        const r = await api.get('/products', { params: { type: 'global', limit: pageSize, page, is_semi: '0' } })
        const prods = r.data.products || []
        allIds = allIds.concat(prods.map(p => p.id))
        if (prods.length < pageSize) break
        page++
      }
      if (allIds.length === 0) { toast('No hay productos globales'); setSaving(false); return }
      // Clone in batches of 100
      let totalCopied = 0, totalSkipped = 0
      const batchSize = 100
      for (let i = 0; i < allIds.length; i += batchSize) {
        const batch = allIds.slice(i, i + batchSize)
        const r2 = await api.post('/products/clone-batch', { ids: batch })
        totalCopied += r2.data.copied || 0
        totalSkipped += r2.data.skipped || 0
      }
      toast.success(`${totalCopied} productos copiados${totalSkipped > 0 ? ` · ${totalSkipped} ya existían` : ''}`)
      setFilterType('own'); load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error al copiar') }
    finally { setSaving(false) }
  }

  const cloneBatch = async () => {
    if (selected.size === 0) { toast.error('Selecciona al menos un producto'); return }
    try {
      const r = await api.post('/products/clone-batch', { ids: Array.from(selected) })
      toast.success(r.data.message || `${r.data.copied} productos copiados`)
      setSelected(new Set()); setSelectMode(false); setFilterType('own'); load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const cloneProduct = async (p) => { try { const r = await api.post(`/products/clone/${p.id}`); toast.success(r.data.message || 'Producto copiado'); setFilterType('own'); load() } catch (err) { const msg = err.response?.data?.error || 'Error'; if (err.response?.status === 409) toast(msg, { icon: 'ℹ️' }); else toast.error(msg) } }
  const deleteBatch = async () => {
    if (selected.size === 0) { toast.error('Selecciona al menos un producto'); return }
    if (!confirm(`¿Eliminar ${selected.size} productos seleccionados? Esta acción no se puede deshacer.`)) return
    let deleted = 0; let errors = 0
    for (const id of selected) {
      const p = products.find(x => x.id === id)
      if (!p || !p.client_id) continue // nunca eliminar globales
      try { await api.delete(`/products/${id}`); deleted++ } catch { errors++ }
    }
    toast.success(`${deleted} productos eliminados${errors > 0 ? ` · ${errors} con errores` : ''}`)
    setSelected(new Set()); setSelectMode(false); load()
  }

  const deleteProduct = async (id) => { if (!confirm('¿Eliminar este producto?')) return; try { await api.delete(`/products/${id}`); toast.success('Producto eliminado'); load() } catch (err) { toast.error(err.response?.data?.error || 'Error') } }

  const exportData = async (format) => { const token = localStorage.getItem('accessToken'); if (format === 'pdf') { window.open(`/api/products/export?format=pdf&token=${token}`, '_blank') } else { await downloadFile(`/api/products/export?format=excel&token=${token}`, `productos_${new Date().toISOString().slice(0,10)}.csv`) } }
  const handleImport = async (e) => { const file = e.target.files[0]; if (!file) return; setImporting(true); const fd = new FormData(); fd.append('file', file); try { const r = await api.post('/products/import', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); toast.success(`${r.data.imported} productos importados`); if (r.data.errors?.length > 0) toast(`⚠️ ${r.data.errors.length} filas omitidas`, { icon: '⚠️' }); load() } catch (err) { toast.error(err.response?.data?.error || 'Error al importar') } finally { setImporting(false); e.target.value = '' } }

  const isGlobal = (p) => p.client_id === null
  const tabs = [{ id: 'datos', label: 'Datos' }, { id: 'costes', label: 'Costes' }, { id: 'mermas', label: 'Mermas' }, { id: 'alergenos', label: 'Alérgenos' }]

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold text-symbio-black">Productos</h1><p className="text-gray-500 text-sm">{total} productos</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => exportData('excel')} className="btn-secondary btn-sm"><FileSpreadsheet size={15} />Excel</button>
          <button onClick={() => exportData('pdf')} className="btn-secondary btn-sm"><FileText size={15} />PDF</button>
          {canManage && (<>
            <button onClick={() => { setSelectMode(!selectMode); setSelected(new Set()) }} className={`btn-sm flex items-center gap-1 ${selectMode ? 'btn-primary' : 'btn-outline'}`}><CheckSquare size={14}/>{selectMode ? 'Cancelar' : 'Selección múltiple'}</button>
            {selectMode && (<>
              <button onClick={selectAll} className="btn-secondary btn-sm text-xs">Todos</button>
              {selected.size > 0 && <>
                <button onClick={cloneBatch} className="btn-primary btn-sm flex items-center gap-1"><Copy size={13}/>Copiar {selected.size}</button>
                {filterType === 'own' && <button onClick={deleteBatch} className="btn-danger btn-sm flex items-center gap-1"><Trash2 size={13}/>Eliminar {selected.size}</button>}
              </>}
            </>)}
          </>)}
          {canManage && (<><button onClick={() => downloadFile('/api/products/template', 'plantilla_productos.csv')} className="btn-outline btn-sm"><Download size={15} />Plantilla</button><label className={`btn-secondary btn-sm cursor-pointer ${importing ? 'opacity-50' : ''}`}><Upload size={15} />{importing ? 'Importando...' : 'Importar CSV'}<input type="file" accept=".csv" className="hidden" onChange={handleImport} disabled={importing} /></label><button onClick={openCreate} className="btn-primary btn-sm"><Plus size={15} />Nuevo</button></>)}
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        {[['own','Mis productos'], ['global','Catálogo global']].map(([v, l]) => (<button key={v} onClick={() => { setFilterType(v); setPage(1) }} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filterType === v ? 'bg-symbio-red text-white' : 'bg-white text-gray-600 hover:bg-symbio-beige'}`}>{v === 'global' && <Globe size={13} className="inline mr-1" />}{l}</button>))}
        <div className="h-5 w-px bg-gray-200 mx-1"/>
        {[['','Todos'],['1','Semielaborados'],['0','Materias primas']].map(([v,l]) => (
          <button key={v+'s'} onClick={() => { setFilterSemi(v); setPage(1) }} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filterSemi === v ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-symbio-beige'}`}>{l}</button>
        ))}
      </div>
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar producto..." className="input-field pl-9" /></div>
        <select value={filterFamily} onChange={e => { setFilterFamily(e.target.value); setPage(1) }} className="input-field w-auto"><option value="">Todas las familias</option>{meta.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
      </div>
      {filterType === 'global' && (
        <div className="card bg-blue-50 border-0 flex items-start justify-between gap-3 py-3">
          <div className="flex items-start gap-3">
            <Globe size={18} className="text-blue-500 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-blue-700">Catálogo global (sin semielaborados). Haz clic en <strong>"Copiar"</strong> para añadir productos individuales, o usa el botón para copiar todo el catálogo.</p>
          </div>
          {isAdmin && (
            <button onClick={cloneAllGlobal} disabled={saving} className="btn-primary btn-sm flex-shrink-0 flex items-center gap-1">
              {saving ? <div className="spinner w-4 h-4" /> : <><Copy size={13} />Copiar todo</>}
            </button>
          )}
        </div>
      )}
      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div> : products.length === 0 ? (
        <div className="card text-center py-16"><Package size={48} className="mx-auto text-gray-200 mb-4" /><p className="text-gray-500 font-medium">{filterType === 'own' ? 'No tienes productos propios todavía' : 'No se encontraron productos'}</p>{filterType === 'own' && isAdmin && <div className="flex gap-3 justify-center mt-4"><button onClick={() => setFilterType('global')} className="btn-outline btn-sm"><Globe size={14} />Ver catálogo global</button><button onClick={() => downloadFile('/api/products/template', 'plantilla_productos.csv')} className="btn-outline btn-sm"><Download size={14} />Plantilla</button><button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Crear producto</button></div>}</div>
      ) : (
        <div className="table-container"><table className="table">
          <thead><tr><th>Nombre</th><th>Familia</th><th>Proveedor</th><th>Unidad</th><th>Coste real/ud</th><th>Conservación</th><th>Acciones</th></tr></thead>
          <tbody>{products.map(p => (
            <tr key={p.id} className={isGlobal(p) ? 'bg-blue-50/30' : ''}>
              <td><div className="flex items-center gap-2"><span className="font-medium">{p.name}</span>{isGlobal(p) && <span className="badge-blue text-xs flex items-center gap-1"><Globe size={9} />Global</span>}{!!p.is_vegan && <Leaf size={13} className="text-green-500" title="Vegano" />}{!!p.is_semi_processed && <span className="badge-blue text-xs">Semi</span>}{p.allergen_count > 0 && <span className="badge-orange text-xs">{p.allergen_count} alérg.</span>}</div></td>
              <td className="text-gray-500 text-xs">{p.family_name || '—'}</td>
              <td className="text-gray-500 text-xs">{p.supplier_name || '—'}</td>
              <td className="text-sm">{p.unit}</td>
              <td className="font-semibold text-sm text-green-700">{p.real_unit_cost ? `${parseFloat(p.real_unit_cost).toFixed(2)} €` : '—'}</td>
              <td className="text-xs text-gray-500">{p.conservation_name || '—'}</td>
              <td><div className="flex gap-1">{isGlobal(p) ? (isAdmin && <div className="flex items-center gap-1">
                      {selectMode && <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)} className="w-4 h-4 accent-symbio-red" onClick={e=>e.stopPropagation()} />}
                      <button onClick={() => cloneProduct(p)} className="btn-outline btn-sm"><Copy size={14} />Copiar</button>
                    </div>) : (<div className="flex items-center gap-1">
                      {selectMode && <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)} className="w-4 h-4 accent-symbio-red flex-shrink-0" onClick={e=>e.stopPropagation()} />}
                      <button onClick={() => openEdit(p)} className="btn-outline btn-sm"><Edit2 size={14} /></button>
                      {isAdmin && <button onClick={() => deleteProduct(p.id)} className="btn-danger btn-sm"><Trash2 size={14} /></button>}
                    </div>)}</div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-2xl my-4">
            <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white rounded-t-2xl z-10"><h2 className="text-lg font-bold">{modal === 'create' ? 'Nuevo producto' : `Editar: ${modal.name}`}</h2><button onClick={() => setModal(null)}><X size={20} /></button></div>
            <div className="flex border-b px-6">{tabs.map(t => (<button key={t.id} onClick={() => setActiveTab(t.id)} className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === t.id ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>{t.label}</button>))}</div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-6">
              {activeTab === 'datos' && (
                <div className="space-y-3">
                  <div>
                    <label className="label">Nombre *</label>
                    <input {...register('name', { required: 'Requerido' })} className={`input-field ${errors.name ? 'input-error' : ''}`} />
                    {errors.name && <p className="error-msg">{errors.name.message}</p>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label">Familia</label>
                      <select {...register('familyId')} className="input-field">
                        <option value="">Sin familia</option>
                        {meta.families.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Proveedor</label>
                      <ProductSearch
                        products={meta.suppliers.map(s => ({ id: s.id, name: s.name, unit: '', real_unit_cost: 0 }))}
                        value={watch('supplierId') || ''}
                        onChange={(id) => setValue('supplierId', id || null)}
                        placeholder="Buscar proveedor..."
                        initialName={modal?.supplier_name || ''}
                      />
                    </div>
                    <div>
                      <label className="label">Unidad de uso</label>
                      <input {...register('unit')} placeholder="kg, l, ud..." className="input-field" />
                    </div>
                    <div>
                      <label className="label">Conservación</label>
                      <select {...register('conservationCode')} className="input-field">
                        <option value="">Sin especificar</option>
                        {meta.conservations.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input {...register('isVegan')} type="checkbox" className="w-4 h-4 accent-green-500" />
                      <span className="text-sm">Producto vegano</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input {...register('isSemiProcessed')} type="checkbox" className="w-4 h-4 accent-blue-500" />
                      <span className="text-sm">Semielaborado</span>
                    </label>
                  </div>
                  <div>
                    <label className="label">Notas</label>
                    <textarea {...register('notes')} rows={2} className="input-field resize-none" />
                  </div>
                </div>
              )}
              {activeTab === 'costes' && (
                <CostesTab register={register} setValue={setValue} getValues={getValues} control={control} />
              )}
              {activeTab === 'mermas' && (
                <MermasTab setValue={setValue} control={control} />
              )}
              {activeTab === 'alergenos' && (
                <div className="space-y-4">
                  <AllergenSelector allergens={meta.allergens} selected={selectedAllergens} onChange={setSelectedAllergens} />
                  {selectedAllergens.length > 0 && (<div className="mt-4 p-4 bg-symbio-beige rounded-xl"><p className="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">Vista previa</p><AllergenPanel allergens={selectedAllergens.map(s => { const a = meta.allergens.find(al => al.id === s.allergenId); return a ? { allergen_id: s.allergenId, allergen_name: a.name, icon_file: a.icon_file, contains: s.contains, traces: s.traces, may_contain: s.mayContain } : null }).filter(Boolean)} /></div>)}
                </div>
              )}
              <div className="flex gap-3 pt-6 border-t mt-6"><button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button><button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
