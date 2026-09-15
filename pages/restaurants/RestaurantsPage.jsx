import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Edit2, Trash2, X, Building2, ChevronLeft, ChevronRight, Upload, MapPin, Phone, Mail, Users, ChefHat, Maximize2, Calculator } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'
import Pagination from '../../components/shared/Pagination'

// Tipos de espacio que NO cuentan para comensales (infraestructura)
const NO_DINER_TYPES = [2, 3, 4, 5, 6, 7, 8, 9, 11] // Cocina, Almacenes, Baños, Vestuarios, Sin Definir
const CHEF_TYPES = [2] // Solo Cocina

function MetricasTab({ register, control, spaces, setValue }) {
  const m2PerDiner = useWatch({ control, name: 'm2PerDiner' })
  const m2PerChef = useWatch({ control, name: 'm2PerChef' })

  // Calcular capacidades automáticamente
  useEffect(() => {
    const ratio = parseFloat(m2PerDiner) || 0
    if (ratio > 0 && spaces.length > 0) {
      // Sumar m² de espacios que cuentan para comensales
      const dinerM2 = spaces.reduce((sum, sp) => {
        const typeId = parseInt(sp.spaceTypeId)
        // Cuenta si es Sala(1), Terraza(10) o tipo personalizado (>11)
        if (!NO_DINER_TYPES.includes(typeId)) {
          return sum + (parseFloat(sp.m2) || 0)
        }
        return sum
      }, 0)
      if (dinerM2 > 0) {
        setValue('capacityDiners', Math.floor(dinerM2 / ratio))
        setValue('totalMq', dinerM2)
      }
    }
  }, [m2PerDiner, spaces])

  useEffect(() => {
    const ratio = parseFloat(m2PerChef) || 0
    if (ratio > 0 && spaces.length > 0) {
      const chefM2 = spaces.reduce((sum, sp) => {
        if (CHEF_TYPES.includes(parseInt(sp.spaceTypeId))) {
          return sum + (parseFloat(sp.m2) || 0)
        }
        return sum
      }, 0)
      if (chefM2 > 0) {
        setValue('capacityChefs', Math.floor(chefM2 / ratio))
        setValue('cocinaMq', chefM2)
      }
    }
  }, [m2PerChef, spaces])

  // Calcular totales de espacios para mostrar
  const dinerSpaces = spaces.filter(sp => !NO_DINER_TYPES.includes(parseInt(sp.spaceTypeId)))
  const chefSpaces = spaces.filter(sp => CHEF_TYPES.includes(parseInt(sp.spaceTypeId)))
  const totalDinerM2 = dinerSpaces.reduce((s, sp) => s + (parseFloat(sp.m2) || 0), 0)
  const totalChefM2 = chefSpaces.reduce((s, sp) => s + (parseFloat(sp.m2) || 0), 0)

  return (
    <div className="space-y-5">
      {/* Info de cálculo */}
      {spaces.length > 0 && (
        <div className="bg-blue-50 rounded-xl p-4 text-sm">
          <p className="font-semibold text-blue-800 mb-2 flex items-center gap-2"><Calculator size={15} />Espacios detectados para cálculo:</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">Para comensales (Sala + Terraza + Salones)</p>
              <p className="text-lg font-bold text-blue-700">{totalDinerM2.toFixed(1)} m²</p>
              <p className="text-xs text-gray-400">{dinerSpaces.length} espacio{dinerSpaces.length !== 1 ? 's' : ''}</p>
            </div>
            <div className="bg-white rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1">Para cocineros (Cocina)</p>
              <p className="text-lg font-bold text-orange-600">{totalChefM2.toFixed(1)} m²</p>
              <p className="text-xs text-gray-400">{chefSpaces.length} espacio{chefSpaces.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        {/* Ratios - el usuario los introduce */}
        <div className="col-span-2 grid grid-cols-2 gap-4 bg-symbio-beige rounded-xl p-4">
          <div>
            <label className="label font-bold">m²/comensal (ratio) *</label>
            <input {...register('m2PerDiner')} type="number" step="0.01" min="0.5" placeholder="1.5" className="input-field" />
            <p className="text-xs text-gray-400 mt-1">Normativa: mín. 1.5 m²/persona</p>
          </div>
          <div>
            <label className="label font-bold">m²/cocinero (ratio) *</label>
            <input {...register('m2PerChef')} type="number" step="0.01" min="1" placeholder="3.4" className="input-field" />
            <p className="text-xs text-gray-400 mt-1">Recomendado: 3-4 m²/cocinero</p>
          </div>
        </div>

        {/* Resultados calculados (readonly) */}
        <div>
          <label className="label text-green-700 font-bold">Capacidad comensales ★</label>
          <input {...register('capacityDiners')} type="number" className="input-field bg-green-50 border-green-300 font-bold text-green-800" readOnly />
          <p className="text-xs text-green-600 mt-1">Calculado automáticamente</p>
        </div>
        <div>
          <label className="label text-orange-700 font-bold">Capacidad cocineros ★</label>
          <input {...register('capacityChefs')} type="number" className="input-field bg-orange-50 border-orange-300 font-bold text-orange-800" readOnly />
          <p className="text-xs text-orange-600 mt-1">Calculado automáticamente</p>
        </div>

        {/* m² totales (informativos) */}
        <div>
          <label className="label">m² Sala total</label>
          <input {...register('salaMq')} type="number" step="0.01" className="input-field" />
        </div>
        <div>
          <label className="label">m² Cocina total</label>
          <input {...register('cocinaMq')} type="number" step="0.01" className="input-field" />
        </div>
        <div>
          <label className="label">m² Terraza</label>
          <input {...register('terrazaMq')} type="number" step="0.01" className="input-field" />
        </div>
        <div>
          <label className="label">m² Otros</label>
          <input {...register('otrosMq')} type="number" step="0.01" className="input-field" />
        </div>
        <div>
          <label className="label">m² Total</label>
          <input {...register('totalMq')} type="number" step="0.01" className="input-field bg-gray-50" readOnly />
        </div>
      </div>

      {spaces.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700">
          💡 Añade espacios en la pestaña <strong>"Espacios"</strong> para calcular automáticamente las capacidades.
        </div>
      )}
    </div>
  )
}

export default function RestaurantsPage() {
  const { user } = useAuthStore()
  const [restaurants, setRestaurants] = useState([])
  const [total, setTotal] = useState(0)
  const [businessClients, setBusinessClients] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [activeTab, setActiveTab] = useState('datos')
  const [saving, setSaving] = useState(false)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [spaces, setSpaces] = useState([])
  const [spaceTypes] = useState([
    { id: 1, name: 'Sala' }, { id: 2, name: 'Cocina' }, { id: 3, name: 'Almacén Sala' },
    { id: 4, name: 'Almacén Cocina' }, { id: 5, name: 'Baño Clientes' }, { id: 6, name: 'Vestuarios' },
    { id: 7, name: 'Baños Staff' }, { id: 8, name: 'Almacén Químicos' }, { id: 9, name: 'Patio Cocina' },
    { id: 10, name: 'Terraza' }, { id: 11, name: 'Sin Definir' }
  ])
  const limit = 20
  const isAdmin = user?.role === 'admin'
  const { register, handleSubmit, reset, watch, setValue, control, formState: { errors } } = useForm()

  const load = useCallback((forcePage) => {
    setLoading(true)
    api.get('/restaurants', { params: { search, page: forcePage ?? page, limit } })
      .then(r => { setRestaurants(r.data.restaurants || []); setTotal(r.data.total || 0) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [search, page])

  const loadMeta = async () => {
    try { const r = await api.get('/business-clients', { params: { limit: 100 } }); setBusinessClients(r.data.clients || []) } catch {}
  }

  useEffect(() => { loadMeta() }, [])
  useEffect(() => { load() }, [load])

  const openCreate = () => {
    reset({ country: 'España', m2PerDiner: 1.5, m2PerChef: 3.4 })
    setLogoFile(null); setLogoPreview(null); setSpaces([]); setActiveTab('datos'); setModal('create')
  }

  const openEdit = async (r) => {
    reset({ name: r.name, companyName: r.company_name || '', businessClientId: r.business_client_id || '', address: r.address || '', postalCode: r.postal_code || '', city: r.city || '', province: r.province || '', country: r.country || 'España', phone: r.phone || '', email: r.email || '', website: r.website || '', contactName: r.contact_name || '', contactPhone: r.contact_phone || '', contactRole: r.contact_role || '', description: r.description || '', salaMq: r.sala_m2 || '', cocinaMq: r.cocina_m2 || '', terrazaMq: r.terraza_m2 || '', otrosMq: r.otros_m2 || '', totalMq: r.m2_total || '', m2PerDiner: r.m2_per_diner || 1.5, m2PerChef: r.m2_per_chef || 3.4, capacityDiners: r.capacity_diners || '', capacityChefs: r.capacity_chefs || '', esTemporada: !!r.es_temporada, fechaAperturaTemporada: r.fecha_apertura_temporada || '', fechaCierreTemporada: r.fecha_cierre_temporada || '' })
    setLogoFile(null); setLogoPreview(null); setActiveTab('datos')
    try {
      const res = await api.get(`/restaurants/${r.id}`)
      setSpaces((res.data.spaces || []).map(s => ({ spaceTypeId: s.space_type_id, name: s.name || '', m2: s.m2 || 0, assignable: !!s.assignable })))
    } catch { setSpaces([]) }
    setModal(r)
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      let id
      if (modal === 'create') { const r = await api.post('/restaurants', { ...data, spaces }); id = r.data.id; toast.success('Restaurante creado') }
      else { await api.put(`/restaurants/${modal.id}`, { ...data, spaces }); id = modal.id; toast.success('Restaurante actualizado') }
      if (logoFile && id) {
        const fd = new FormData(); fd.append('logo', logoFile)
        await api.post(`/restaurants/upload/${id}?type=logo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      }
      if (modal === 'create') setSearch(data.name || '')
      setPage(1); load(1); setModal(null)
    } catch (err) { toast.error(err.response?.data?.error || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const deleteRestaurant = async (id) => {
    if (!confirm('¿Eliminar este restaurante?')) return
    try { await api.delete(`/restaurants/${id}`); toast.success('Restaurante eliminado'); load() }
    catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const addSpace = () => setSpaces(prev => [...prev, { spaceTypeId: 1, name: '', m2: 0, assignable: false }])
  const removeSpace = (i) => setSpaces(prev => prev.filter((_, idx) => idx !== i))
  const updateSpace = (i, field, val) => setSpaces(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: val } : s))

  const tabs = [{ id: 'datos', label: 'Datos' }, { id: 'espacios', label: 'Espacios' }, { id: 'metricas', label: 'Métricas' }]

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold text-symbio-black">Restaurantes</h1><p className="text-gray-500 text-sm">{total} restaurantes</p></div>
        {isAdmin && <button onClick={openCreate} className="btn-primary"><Plus size={18} />Nuevo restaurante</button>}
      </div>
      <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar restaurante..." className="input-field pl-9" /></div>

      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div> : restaurants.length === 0 ? (
        <div className="card text-center py-16"><Building2 size={48} className="mx-auto text-gray-200 mb-4" /><p className="text-gray-500 font-medium">No hay restaurantes todavía</p>{isAdmin && <button onClick={openCreate} className="btn-primary btn-sm mt-4 inline-flex"><Plus size={14} />Crear restaurante</button>}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {restaurants.map(r => (
            <div key={r.id} className="card hover:shadow-symbio-lg transition-shadow">
              <div className="flex items-start gap-3 mb-3">
                {r.logo_url ? <img src={r.logo_url} alt={r.name} className="w-14 h-14 object-contain rounded-xl border border-gray-100 flex-shrink-0" onError={e => e.target.style.display='none'} /> : <div className="w-14 h-14 rounded-xl bg-symbio-beige flex items-center justify-center flex-shrink-0"><Building2 size={24} className="text-gray-400" /></div>}
                <div className="min-w-0"><p className="font-bold text-symbio-black truncate">{r.name}</p>{r.company_name && <p className="text-xs text-gray-500 truncate">{r.company_name}</p>}{r.business_client_name && <span className="badge-blue text-xs">{r.business_client_name}</span>}</div>
              </div>
              <div className="space-y-1 text-xs text-gray-500">
                {r.city && <p className="flex items-center gap-1"><MapPin size={11} />{r.city}{r.province ? `, ${r.province}` : ''}</p>}
                {r.phone && <p className="flex items-center gap-1"><Phone size={11} />{r.phone}</p>}
                {r.email && <p className="flex items-center gap-1 truncate"><Mail size={11} />{r.email}</p>}
                <div className="flex gap-3 mt-2 flex-wrap">
                  {r.capacity_diners > 0 && <span className="flex items-center gap-1 text-green-700 font-medium"><Users size={11} />{r.capacity_diners} comensales</span>}
                  {r.capacity_chefs > 0 && <span className="flex items-center gap-1 text-orange-600 font-medium"><ChefHat size={11} />{r.capacity_chefs} cocineros</span>}
                  {r.m2_total > 0 && <span className="flex items-center gap-1"><Maximize2 size={11} />{r.m2_total}m²</span>}
                </div>
              </div>
              {isAdmin && <div className="flex gap-2 mt-4"><button onClick={() => openEdit(r)} className="btn-outline btn-sm flex-1"><Edit2 size={14} />Editar</button><button onClick={() => deleteRestaurant(r.id)} className="btn-danger btn-sm"><Trash2 size={14} /></button></div>}
            </div>
          ))}
        </div>
      )}

      {/* Modal crear/editar restaurante */}
      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-3xl my-4">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="text-xl font-bold">{modal === 'create' ? 'Nuevo Restaurante' : `Editar: ${modal.name}`}</h2>
              <button type="button" onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <div className="p-5">
              <form onSubmit={handleSubmit(onSubmit)}>
                {/* Tabs */}
                <div className="flex gap-1 mb-4 border-b overflow-x-auto">
                  {tabs.map(t => (
                    <button key={t.id} type="button" onClick={() => setActiveTab(t.id)}
                      className={`px-3 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${activeTab === t.id ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* TAB: DATOS */}
                {activeTab === 'datos' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="label">Nombre *</label>
                        <input {...register('name', { required: true })} className={`input-field ${errors.name ? 'input-error' : ''}`} placeholder="Nombre del restaurante" />
                      </div>
                      <div>
                        <label className="label">Cliente de asesoría</label>
                        <select {...register('businessClientId')} className="input-field">
                          <option value="">— Sin cliente asignado —</option>
                          {businessClients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        <p className="text-xs text-gray-400 mt-1">Vincula este restaurante a un cliente de consultoría</p>
                      </div>
                      <div>
                        <label className="label">Nombre legal</label>
                        <input {...register('legalName')} className="input-field" placeholder="Razón social" />
                      </div>
                      <div>
                        <label className="label">NIF/CIF</label>
                        <input {...register('taxId')} className="input-field" placeholder="B12345678" />
                      </div>
                      <div>
                        <label className="label">Dirección</label>
                        <input {...register('address')} className="input-field" placeholder="Calle, número..." />
                      </div>
                      <div>
                        <label className="label">Ciudad</label>
                        <input {...register('city')} className="input-field" placeholder="Ciudad" />
                      </div>
                      <div>
                        <label className="label">Provincia</label>
                        <input {...register('province')} className="input-field" placeholder="Provincia" />
                      </div>
                      <div>
                        <label className="label">Código postal</label>
                        <input {...register('postalCode')} className="input-field" placeholder="29000" />
                      </div>
                      <div>
                        <label className="label">Teléfono</label>
                        <input {...register('phone')} className="input-field" placeholder="+34 600 000 000" />
                      </div>
                      <div>
                        <label className="label">Email</label>
                        <input type="email" {...register('email')} className="input-field" placeholder="info@restaurante.com" />
                      </div>
                      <div>
                        <label className="label">Web</label>
                        <input {...register('website')} className="input-field" placeholder="www.restaurante.com" />
                      </div>
                      <div>
                        <label className="label">Contacto</label>
                        <input {...register('contactName')} className="input-field" placeholder="Nombre del contacto" />
                      </div>
                      <div>
                        <label className="label">Teléfono contacto</label>
                        <input {...register('contactPhone')} className="input-field" placeholder="+34 600 000 000" />
                      </div>
                    </div>
                    <div>
                      <label className="label">Descripción</label>
                      <textarea {...register('description')} rows={3} className="input-field" placeholder="Descripción del restaurante..." />
                    </div>
                    {/* Temporada */}
                    <div className="flex items-center gap-3 p-3 bg-symbio-beige rounded-xl">
                      <input type="checkbox" {...register('isTemporada')} className="w-4 h-4 accent-symbio-red" id="isTemporada" />
                      <label htmlFor="isTemporada" className="text-sm font-medium cursor-pointer">Restaurante de temporada</label>
                    </div>
                    {watch('isTemporada') && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="label">Fecha apertura</label>
                          <input type="date" {...register('openingDate')} className="input-field" />
                        </div>
                        <div>
                          <label className="label">Fecha cierre</label>
                          <input type="date" {...register('closingDate')} className="input-field" />
                        </div>
                      </div>
                    )}
                    {/* Logo */}
                    <div>
                      <label className="label">Logo del restaurante</label>
                      {(logoPreview || (modal !== 'create' && modal.logo_url)) && (
                        <div className="mb-2 flex items-center gap-3">
                          <img src={logoPreview || modal.logo_url} alt="Logo" className="w-20 h-20 object-contain rounded-xl border border-gray-200 bg-gray-50" onError={e => e.target.style.display='none'} />
                          {logoPreview ? <span className="text-xs text-green-600 font-medium">✓ Nuevo logo listo para guardar</span> : <span className="text-xs text-orange-500">⚠️ Vuelve a subir el logo (archivo no disponible)</span>}
                        </div>
                      )}
                      <input type="file" accept="image/*" onChange={e => {
                        const file = e.target.files[0]
                        if (file) { setLogoFile(file); setLogoPreview(URL.createObjectURL(file)) }
                      }} className="input-field" />
                    </div>
                  </div>
                )}

                {/* TAB: ESPACIOS */}
                {activeTab === 'espacios' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-sm">Espacios del restaurante</h3>
                      <button type="button" onClick={addSpace} className="btn-outline btn-sm"><Plus size={13} />Añadir espacio</button>
                    </div>
                    {spaces.length === 0 && <div className="text-center py-8 text-gray-400"><p className="text-sm">Sin espacios definidos. Añade el primero.</p></div>}
                    {spaces.map((sp, i) => (
                      <div key={i} className="grid grid-cols-12 gap-2 items-center bg-symbio-beige rounded-xl p-3">
                        <div className="col-span-4">
                          <label className="label text-xs">Tipo</label>
                          <select value={sp.spaceTypeId} onChange={e => updateSpace(i, 'spaceTypeId', parseInt(e.target.value))} className="input-field text-sm">
                            {spaceTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                          </select>
                        </div>
                        <div className="col-span-4">
                          <label className="label text-xs">Nombre (opcional)</label>
                          <input value={sp.name} onChange={e => updateSpace(i, 'name', e.target.value)} placeholder="Ej: Terraza principal" className="input-field text-sm" />
                        </div>
                        <div className="col-span-2">
                          <label className="label text-xs">m²</label>
                          <input type="number" value={sp.m2} onChange={e => updateSpace(i, 'm2', parseFloat(e.target.value) || 0)} min="0" step="0.5" className="input-field text-sm" />
                        </div>
                        <div className="col-span-1 flex flex-col items-center pt-4">
                          <input type="checkbox" checked={sp.assignable} onChange={e => updateSpace(i, 'assignable', e.target.checked)} className="w-4 h-4 accent-symbio-red" title="Asignable a comensales" />
                          <span className="text-xs text-gray-400 mt-0.5">Com.</span>
                        </div>
                        <div className="col-span-1 flex items-end pb-1">
                          <button type="button" onClick={() => removeSpace(i)} className="p-1.5 text-gray-400 hover:text-red-500 rounded"><X size={14} /></button>
                        </div>
                      </div>
                    ))}
                    {spaces.length > 0 && (
                      <p className="text-xs text-gray-400">💡 Marca "Com." en los espacios que cuentan para el aforo de comensales</p>
                    )}
                  </div>
                )}
              {activeTab === 'metricas' && (
                <MetricasTab register={register} control={control} spaces={spaces} setValue={setValue} />
              )}
              <div className="flex gap-3 pt-6 border-t mt-6">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
      )}
    </div>
  )
}
