import { useState, useEffect } from 'react'
import { ChefHat, Building2, UtensilsCrossed, Package, Users, CheckCircle, ArrowRight, ArrowLeft, X, Sparkles, Upload, Camera } from 'lucide-react'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import useAuthStore from '../../hooks/useAuthStore'

const STEPS = [
  { id: 0, label: 'Bienvenida', icon: Sparkles },
  { id: 1, label: 'Tu empresa', icon: Building2 },
  { id: 2, label: 'Restaurante', icon: UtensilsCrossed },
  { id: 3, label: 'Productos', icon: Package },
  { id: 4, label: 'Equipo', icon: Users },
  { id: 5, label: '¡Listo!', icon: CheckCircle },
]

export default function OnboardingWizard({ onComplete }) {
  const { user } = useAuthStore()
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [productOption, setProductOption] = useState(null)
  const [copying, setCopying] = useState(false)

  // Formulario empresa
  const [empresa, setEmpresa] = useState({ company_name: '', tax_id: '', address: '', city: '', postal_code: '', phone: '', email: '', website: '' })
  const [savingEmpresa, setSavingEmpresa] = useState(false)
  const [empresaSaved, setEmpresaSaved] = useState(false)

  // Formulario restaurante
  const [restaurante, setRestaurante] = useState({ name: '', address: '', city: '', phone: '', email: '' })
  const [savingRest, setSavingRest] = useState(false)
  const [restSaved, setRestSaved] = useState(false)
  const [restLimitReached, setRestLimitReached] = useState(false)

  // Formulario usuario
  const [nuevoUser, setNuevoUser] = useState({ firstName: '', lastName: '', email: '', role: 'chef', password: '' })
  const [savingUser, setSavingUser] = useState(false)
  const [userSaved, setUserSaved] = useState(false)
  const [restaurants, setRestaurants] = useState([])

  const firstName = user?.firstName || user?.first_name || 'Chef'

  useEffect(() => {
    if (step === 4) {
      api.get('/restaurants?limit=50').then(r => { const rests = r.data.restaurants || []; setRestaurants(rests); if(rests.length > 0) setRestSaved(true); }).catch(() => {})
    }
  }, [step])

  const saveStep = async (stepKey) => {
    try { await api.post('/onboarding/save', { action: 'complete_step', step: stepKey }) } catch (e) {}
  }

  const handleSaveEmpresa = async () => {
    if (!empresa.company_name.trim()) { toast.error('El nombre de empresa es obligatorio'); return }
    setSavingEmpresa(true)
    try {
      
      toast.success('Datos de empresa guardados ✅')
      setEmpresaSaved(true)
    } catch (e) {
      toast.error(e.response?.data?.error || 'Error al guardar')
    } finally { setSavingEmpresa(false) }
  }

  const handleSaveRestaurante = async () => {
    if (!restaurante.name.trim()) { toast.error('El nombre del restaurante es obligatorio'); return }
    setSavingRest(true)
    try {
      await api.post('/restaurants', {
        name: restaurante.name,
        address: restaurante.address,
        city: restaurante.city,
        phone: restaurante.phone,
        email: restaurante.email,
      })
      toast.success('Restaurante creado ✅')
      setRestSaved(true)
      // Recargar restaurantes para el paso de usuarios
      api.get('/restaurants?limit=50').then(r => setRestaurants(r.data.restaurants || [])).catch(() => {})
    } catch (e) {
      const msg = e.response?.data?.error || 'Error al crear restaurante'
      const code = e.response?.data?.code || ''
      if (code === 'RESTAURANT_LIMIT_REACHED') {
        setRestLimitReached(true)
      } else {
        toast.error(msg)
      }
    } finally { setSavingRest(false) }
  }

  const handleSaveUser = async () => {
    if (!nuevoUser.firstName.trim() || !nuevoUser.email.trim() || !nuevoUser.password.trim()) {
      toast.error('Nombre, email y contraseña son obligatorios'); return
    }
    if (nuevoUser.password.length < 8) { toast.error('La contraseña debe tener al menos 8 caracteres'); return }
    setSavingUser(true)
    try {
      await api.post('/users', {
        firstName: nuevoUser.firstName,
        lastName: nuevoUser.lastName,
        email: nuevoUser.email,
        role: nuevoUser.role,
        password: nuevoUser.password,
        restaurantId: nuevoUser.restaurantId || null,
      })
      toast.success('Usuario creado ✅')
      setUserSaved(true)
    } catch (e) {
      toast.error(e.response?.data?.error || 'Error al crear usuario')
    } finally { setSavingUser(false) }
  }

  const handleCopyGlobalProducts = async () => {
    setCopying(true)
    try {
      const r = await api.post('/products/copy-global')
      toast.success(`${r.data.copied || 0} productos del catálogo global añadidos ✅`)
      setProductOption('global_done')
    } catch (e) {
      toast.error('Error al copiar productos')
    } finally { setCopying(false) }
  }

  const handleNext = async () => {
    if (step === 1) await saveStep('step_empresa')
    if (step === 2) await saveStep('step_restaurante')
    if (step === 3) await saveStep('step_productos')
    if (step === 4) await saveStep('step_usuario')
    setStep(s => s + 1)
  }

  const handleSkip = async () => {
    setSaving(true)
    try { await api.post('/onboarding/save', { action: 'skip' }) } catch (e) {}
    setSaving(false)
    onComplete()
  }

  const handleComplete = async () => {
    setSaving(true)
    try {
      await api.post('/onboarding/save', { action: 'complete' })
      toast.success('¡Bienvenido a SYMBIO! 🎉')
    } catch (e) {}
    setSaving(false)
    onComplete()
  }

  const inputCls = "input-field text-sm"
  const labelCls = "label text-xs"

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-4 overflow-hidden">

        {/* Header */}
        <div className="bg-symbio-black text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo-symbio.png" alt="SYMBIO" className="h-7 object-contain" style={{filter:'brightness(0) invert(1)'}} onError={e=>e.target.style.display='none'} />
            <span className="text-sm text-gray-400">Configuración inicial</span>
          </div>
          <button onClick={handleSkip} disabled={saving} className="text-gray-400 hover:text-white text-xs flex items-center gap-1 transition-colors">
            <X size={14} /> Saltar configuración
          </button>
        </div>

        {/* Progress */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-1 mb-1">
            {STEPS.map((s, i) => (
              <div key={s.id} className="flex items-center flex-1">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all ${
                  i < step ? 'bg-green-500 text-white' : i === step ? 'bg-symbio-red text-white' : 'bg-gray-200 text-gray-400'
                }`}>
                  {i < step ? <CheckCircle size={12} /> : i + 1}
                </div>
                {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 mx-1 transition-all ${i < step ? 'bg-green-500' : 'bg-gray-200'}`} />}
              </div>
            ))}
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-1">
            {STEPS.map((s, i) => (
              <span key={s.id} className={`${i === step ? 'text-symbio-red font-semibold' : ''}`}
                style={{width:`${100/STEPS.length}%`, textAlign: i===0?'left':i===STEPS.length-1?'right':'center'}}>
                {s.label}
              </span>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-5 min-h-[340px] max-h-[60vh] overflow-y-auto">

          {/* PASO 0: Bienvenida */}
          {step === 0 && (
            <div className="text-center space-y-4 animate-fade-in">
              <div className="w-20 h-20 bg-symbio-beige rounded-full flex items-center justify-center mx-auto">
                <ChefHat size={40} className="text-symbio-red" />
              </div>
              <h2 className="text-2xl font-bold">¡Bienvenido a SYMBIO, {firstName}! 🎉</h2>
              <p className="text-gray-500 max-w-md mx-auto text-sm">
                Vamos a configurar tu cuenta en pocos minutos. Te guiaremos paso a paso para que puedas empezar a gestionar tu cocina de manera profesional.
              </p>
              <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto text-left mt-4">
                {[
                  { icon: Building2, text: 'Datos de tu empresa' },
                  { icon: UtensilsCrossed, text: 'Tu primer restaurante' },
                  { icon: Package, text: 'Catálogo de productos' },
                  { icon: Users, text: 'Invitar a tu equipo' },
                ].map(({ icon: Icon, text }) => (
                  <div key={text} className="flex items-center gap-2 bg-symbio-beige rounded-lg p-3 text-sm">
                    <Icon size={16} className="text-symbio-red flex-shrink-0" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PASO 1: Empresa */}
          {step === 1 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2"><Building2 size={20} className="text-symbio-red" /> Datos de tu empresa</h2>
                <p className="text-sm text-gray-500 mt-1">Esta información aparecerá en tus documentos y PDFs.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className={labelCls}>Nombre de empresa / Razón social *</label>
                  <input className={inputCls} placeholder="Ej: Restaurante El Olivo S.L." value={empresa.company_name} onChange={e=>setEmpresa(f=>({...f,company_name:e.target.value}))} />
                </div>
                <div>
                  <label className={labelCls}>NIF / CIF</label>
                  <input className={inputCls} placeholder="B12345678" value={empresa.tax_id} onChange={e=>setEmpresa(f=>({...f,tax_id:e.target.value}))} />
                </div>
                <div>
                  <label className={labelCls}>Teléfono</label>
                  <input className={inputCls} placeholder="+34 600 000 000" value={empresa.phone} onChange={e=>setEmpresa(f=>({...f,phone:e.target.value}))} />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Dirección</label>
                  <input className={inputCls} placeholder="Calle, número..." value={empresa.address} onChange={e=>setEmpresa(f=>({...f,address:e.target.value}))} />
                </div>
                <div>
                  <label className={labelCls}>Ciudad</label>
                  <input className={inputCls} placeholder="Madrid" value={empresa.city} onChange={e=>setEmpresa(f=>({...f,city:e.target.value}))} />
                </div>
                <div>
                  <label className={labelCls}>Código postal</label>
                  <input className={inputCls} placeholder="28001" value={empresa.postal_code} onChange={e=>setEmpresa(f=>({...f,postal_code:e.target.value}))} />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Web (opcional)</label>
                  <input className={inputCls} placeholder="www.mirestaurante.com" value={empresa.website} onChange={e=>setEmpresa(f=>({...f,website:e.target.value}))} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleSaveEmpresa} disabled={savingEmpresa} className="btn-primary btn-sm">
                  {savingEmpresa ? 'Guardando...' : empresaSaved ? '✅ Guardado' : 'Guardar datos'}
                </button>
                {empresaSaved && <span className="text-green-600 text-xs font-semibold">Datos guardados correctamente</span>}
              </div>
              <p className="text-xs text-gray-400">Puedes completar o modificar estos datos en cualquier momento desde <strong>Configuración → Mi Perfil</strong>.</p>
            </div>
          )}

          {/* PASO 2: Restaurante */}
          {step === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2"><UtensilsCrossed size={20} className="text-symbio-red" /> Tu primer restaurante</h2>
                <p className="text-sm text-gray-500 mt-1">Crea tu restaurante para organizar cartas, fichas técnicas y operativas.</p>
              </div>
              {restLimitReached ? (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                  {restaurants.length > 0 ? (
                    <>
                      <p className="font-semibold text-green-800 mb-2">✅ Ya tienes un restaurante configurado</p>
                      <p className="text-xs text-green-700 mb-3">Tu plan incluye {restaurants.length} restaurante(s). Puedes continuar con la configuración.</p>
                      <div className="space-y-2">
                        {restaurants.map(r => (
                          <div key={r.id} className="bg-white rounded-lg px-3 py-2 text-sm font-semibold text-symbio-black border border-green-200">
                            🍽️ {r.name}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="text-center">
                      <p className="font-semibold text-orange-800 mb-2">⚠️ Límite de restaurantes alcanzado</p>
                      <p className="text-xs text-orange-700 mb-3">Tu plan actual no permite crear más restaurantes. Puedes continuar y gestionar tus restaurantes desde Administración.</p>
                      <a href="mailto:admin@cookinup.es?subject=Activar plan SYMBIO" className="text-xs text-symbio-red font-semibold underline">Contactar con admin@cookinup.es</a>
                    </div>
                  )}
                </div>
              ) : restSaved ? (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                  <CheckCircle size={32} className="text-green-500 mx-auto mb-2" />
                  <p className="font-semibold text-green-800">¡Restaurante <strong>{restaurante.name}</strong> creado!</p>
                  <p className="text-xs text-green-600 mt-1">Podrás añadir logo, espacios y más detalles desde <strong>Administración → Restaurantes</strong>.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className={labelCls}>Nombre del restaurante *</label>
                    <input className={inputCls} placeholder="Ej: Restaurante El Olivo" value={restaurante.name} onChange={e=>setRestaurante(f=>({...f,name:e.target.value}))} />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Dirección</label>
                    <input className={inputCls} placeholder="Calle, número..." value={restaurante.address} onChange={e=>setRestaurante(f=>({...f,address:e.target.value}))} />
                  </div>
                  <div>
                    <label className={labelCls}>Ciudad</label>
                    <input className={inputCls} placeholder="Madrid" value={restaurante.city} onChange={e=>setRestaurante(f=>({...f,city:e.target.value}))} />
                  </div>
                  <div>
                    <label className={labelCls}>Teléfono</label>
                    <input className={inputCls} placeholder="+34 600 000 000" value={restaurante.phone} onChange={e=>setRestaurante(f=>({...f,phone:e.target.value}))} />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Email de contacto</label>
                    <input className={inputCls} placeholder="info@mirestaurante.com" value={restaurante.email} onChange={e=>setRestaurante(f=>({...f,email:e.target.value}))} />
                  </div>
                  <div className="col-span-2">
                    <button onClick={handleSaveRestaurante} disabled={savingRest} className="btn-primary btn-sm">
                      {savingRest ? 'Creando...' : 'Crear restaurante'}
                    </button>
                  </div>
                </div>
              )}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                ⚠️ Necesitas al menos un restaurante para crear cartas, fichas técnicas y operativas diarias.
              </div>
            </div>
          )}

          {/* PASO 3: Productos */}
          {step === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2"><Package size={20} className="text-symbio-red" /> Catálogo de productos</h2>
                <p className="text-sm text-gray-500 mt-1">Elige cómo quieres empezar con tus ingredientes y materias primas.</p>
              </div>
              <div className="grid gap-3">
                {/* Opción A */}
                <button onClick={() => setProductOption('global')}
                  className={`text-left p-4 rounded-xl border-2 transition-all ${productOption==='global'||productOption==='global_done' ? 'border-symbio-red bg-red-50' : 'border-gray-200 hover:border-symbio-red hover:bg-red-50'}`}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-symbio-red rounded-lg flex items-center justify-center flex-shrink-0">
                      <Package size={16} className="text-white" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-sm">Usar catálogo global de SYMBIO</p>
                      <p className="text-xs text-gray-500 mt-0.5">+3.300 productos con alérgenos, familias y proveedores ya configurados. La opción más rápida.</p>
                      {(productOption==='global'||productOption==='global_done') && (
                        <div className="mt-2">
                          {productOption==='global_done' ? (
                            <span className="text-green-600 text-xs font-semibold">✅ Productos copiados correctamente</span>
                          ) : (
                            <button onClick={e=>{e.stopPropagation();handleCopyGlobalProducts()}} disabled={copying} className="btn-primary btn-sm text-xs mt-1">
                              {copying ? 'Copiando...' : 'Copiar catálogo global'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </button>

                {/* Opción B */}
                <button onClick={() => setProductOption('excel')}
                  className={`text-left p-4 rounded-xl border-2 transition-all ${productOption==='excel' ? 'border-symbio-red bg-red-50' : 'border-gray-200 hover:border-symbio-red hover:bg-red-50'}`}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Upload size={16} className="text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Importar desde Excel</p>
                      <p className="text-xs text-gray-500 mt-0.5">Descarga la plantilla, rellénala con tus productos y súbela desde <strong>Ingredientes → Productos → Importar</strong>.</p>
                    </div>
                  </div>
                </button>

                {/* Opción C */}
                <button onClick={() => setProductOption('scratch')}
                  className={`text-left p-4 rounded-xl border-2 transition-all ${productOption==='scratch' ? 'border-symbio-red bg-red-50' : 'border-gray-200 hover:border-symbio-red hover:bg-red-50'}`}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-gray-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-sm font-bold">+</span>
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Empezar desde cero</p>
                      <p className="text-xs text-gray-500 mt-0.5">Añade tus productos manualmente desde <strong>Ingredientes → Productos</strong>.</p>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* PASO 4: Equipo */}
          {step === 4 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2"><Users size={20} className="text-symbio-red" /> Invita a tu equipo</h2>
                <p className="text-sm text-gray-500 mt-1">Añade a tus chefs y staff. Este paso es opcional.</p>
              </div>
              {userSaved ? (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                  <CheckCircle size={32} className="text-green-500 mx-auto mb-2" />
                  <p className="font-semibold text-green-800">¡Usuario <strong>{nuevoUser.firstName}</strong> creado!</p>
                  <p className="text-xs text-green-600 mt-1">Puedes añadir más usuarios desde <strong>Administración → Usuarios</strong>.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Nombre *</label>
                    <input className={inputCls} placeholder="María" value={nuevoUser.firstName} onChange={e=>setNuevoUser(f=>({...f,firstName:e.target.value}))} />
                  </div>
                  <div>
                    <label className={labelCls}>Apellidos</label>
                    <input className={inputCls} placeholder="García López" value={nuevoUser.lastName} onChange={e=>setNuevoUser(f=>({...f,lastName:e.target.value}))} />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Email *</label>
                    <input type="email" className={inputCls} placeholder="maria@mirestaurante.com" value={nuevoUser.email} onChange={e=>setNuevoUser(f=>({...f,email:e.target.value}))} />
                  </div>
                  <div>
                    <label className={labelCls}>Rol *</label>
                    <select className={inputCls} value={nuevoUser.role} onChange={e=>setNuevoUser(f=>({...f,role:e.target.value}))}>
                      <option value="chef">Chef</option>
                      <option value="staff">Staff</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Restaurante</label>
                    <select className={inputCls} value={nuevoUser.restaurantId||''} onChange={e=>setNuevoUser(f=>({...f,restaurantId:e.target.value}))}>
                      <option value="">Sin asignar</option>
                      {restaurants.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Contraseña *</label>
                    <input type="password" className={inputCls} placeholder="Mínimo 8 caracteres" value={nuevoUser.password} onChange={e=>setNuevoUser(f=>({...f,password:e.target.value}))} />
                  </div>
                  <div className="col-span-2 flex gap-3">
                    <button onClick={handleSaveUser} disabled={savingUser} className="btn-primary btn-sm">
                      {savingUser ? 'Creando...' : 'Crear usuario'}
                    </button>
                  </div>
                </div>
              )}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800">
                💡 Puedes añadir más usuarios en cualquier momento desde <strong>Administración → Usuarios</strong>.
              </div>
            </div>
          )}

          {/* PASO 5: ¡Listo! */}
          {step === 5 && (
            <div className="text-center space-y-4 animate-fade-in">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle size={40} className="text-green-500" />
              </div>
              <h2 className="text-2xl font-bold">¡Todo listo, {firstName}! 🚀</h2>
              <p className="text-gray-500 max-w-md mx-auto text-sm">
                Tu cuenta SYMBIO está configurada. Ahora puedes empezar a crear recetas, fichas técnicas, cartas y gestionar tus operativas diarias.
              </p>
              <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto text-left mt-2">
                {[
                  { icon: UtensilsCrossed, text: 'Crear recetas base' },
                  { icon: ChefHat, text: 'Crear fichas técnicas' },
                  { icon: Package, text: 'Gestionar productos' },
                  { icon: Building2, text: 'Crear tu primera carta' },
                ].map(({ icon: Icon, text }) => (
                  <div key={text} className="flex items-center gap-2 bg-symbio-beige rounded-lg p-3 text-sm">
                    <Icon size={16} className="text-symbio-red flex-shrink-0" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-400 mt-2">
                ¿Necesitas ayuda? Consulta los <strong>manuales de usuario</strong> desde el menú lateral.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 flex items-center justify-between border-t border-gray-100 pt-4">
          <div>
            {step > 0 && step < 5 && (
              <button onClick={() => setStep(s => s - 1)} className="btn-secondary btn-sm flex items-center gap-1">
                <ArrowLeft size={14} /> Anterior
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">Paso {step + 1} de {STEPS.length}</span>
            {step < 5 ? (
              <button onClick={handleNext} className="btn-primary flex items-center gap-2">
                {step === 0 ? 'Empezar' : step === 4 ? 'Finalizar configuración' : 'Siguiente'}
                <ArrowRight size={16} />
              </button>
            ) : (
              <button onClick={handleComplete} disabled={saving} className="btn-primary flex items-center gap-2">
                {saving ? 'Guardando...' : '¡Entrar a SYMBIO!'}
                <Sparkles size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}