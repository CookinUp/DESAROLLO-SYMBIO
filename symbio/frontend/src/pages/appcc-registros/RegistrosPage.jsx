import { useState, useEffect } from 'react'
import { ClipboardCheck, Plus, CheckCircle, AlertTriangle, ArrowLeft, Camera, Filter } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import useAuthStore from '../../hooks/useAuthStore'

const ESTADO_CONFIG = {
  correcto: { label: 'Correcto', color: 'badge-green', icon: '✓' },
  incidencia: { label: 'Incidencia', color: 'badge-red', icon: '⚠' },
  no_aplica: { label: 'No aplica', color: 'badge-gray', icon: '—' },
}

export default function RegistrosPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const equipoIdParam = searchParams.get('equipo_id')
  
  const [registros, setRegistros] = useState([])
  const [equipos, setEquipos] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [mpRows, setMpRows] = useState([{ materia: '', proveedor: '', lote: '', cantidad: '' }])
  const [pccRows, setPccRows] = useState([{ hora: '', etapa: '', parametro: '', limite: '', valor: '', conforme: '' }])
  const [saving, setSaving] = useState(false)
  const [filterEquipo, setFilterEquipo] = useState(equipoIdParam || '')
  const [filterRestaurant, setFilterRestaurant] = useState('')
  const [filterFecha, setFilterFecha] = useState(new Date().toISOString().split('T')[0])
  const mesActual = new Date().toISOString().slice(0, 7)
  const [filterMes, setFilterMes] = useState(mesActual)
  const [resolverModal, setResolverModal] = useState(null)
  const [resolverTexto, setResolverTexto] = useState('')
  const isAdmin = ['admin','superadmin'].includes(user?.role)
  const isChef = user?.role === 'chef'
  const isStaff = user?.role === 'staff'

  const load = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterEquipo) params.set('equipo_id', filterEquipo)
      if (filterRestaurant) params.set('restaurant_id', filterRestaurant)
      if (filterFecha) params.set('fecha', filterFecha)
      else if (filterMes) params.set('mes', filterMes)
      const equiposParams = filterRestaurant ? `?restaurant_id=${filterRestaurant}` : ''
      const [r1, r2] = await Promise.all([
        api.get(`/appcc-registros/registros?${params}`),
        api.get(`/appcc-registros/equipos${equiposParams}`),
      ])
      setRegistros(r1.data.registros || [])
      setEquipos(r2.data.equipos || [])
    } catch { } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterEquipo, filterFecha, filterMes, filterRestaurant])

  const checkAppccAlerts = async () => {
    try {
      const r = await api.post('/appcc-registros/check-alerts')
      if (r.data.nuevas > 0) {
        toast.success(`${r.data.nuevas} nuevas alertas APPCC generadas`)
      } else {
        toast('Sin alertas nuevas — todos los registros al día ✅', { icon: '✅' })
      }
    } catch { toast.error('Error verificando alertas') }
  }

  const resolverIncidencia = (registroId) => {
    setResolverTexto('')
    setResolverModal(registroId)
  }

  const confirmarResolver = async () => {
    if (!resolverTexto.trim()) { toast.error('Describe la acción correctora'); return }
    try {
      await api.post('/appcc-registros/registros', { 
        action: 'resolver',
        id: resolverModal,
        accionCorrectora: resolverTexto.trim(), 
        accionFecha: new Date().toISOString().split('T')[0] 
      })
      toast.success('Incidencia resuelta correctamente')
      setResolverModal(null)
      setResolverTexto('')
      load()
    } catch (err) { 
      toast.error(err.response?.data?.error || 'Error al resolver incidencia') 
    }
  }

  const openCreate = (equipoId = '') => {
    const eq = equipos.find(e => e.id == (equipoId || filterEquipo))
    setForm({
      equipoId: equipoId || filterEquipo || '',
      fecha: new Date().toISOString().split('T')[0],
      hora: new Date().toTimeString().slice(0,5),
      estado: 'correcto',
      // Para abatidor y congeladores: no inicializar temperatura
    temperatura: ['abatidor','camara_congelacion'].includes(eq?.tipo) ? '' : (eq?.temperatura_min ?? ''),
    })
    setMpRows([{ materia: '', proveedor: '', lote: '', cantidad: '' }])
    setPccRows([{ hora: '', etapa: '', parametro: '', limite: '', valor: '', conforme: '' }])
    setModal('create')
  }

  const save = async () => {
    if (!form.equipoId) { toast.error('Selecciona un equipo'); return }
    setSaving(true)
    try {
      // Serializar filas dinámicas de producción
      const eq = equipos.find(e => e.id == form.equipoId)
      let tempVal = form.temperatura
      let numVal = form.valorNumerico
      if (eq?.tipo === 'produccion') {
        const mpFilled = mpRows.filter(r => r.materia || r.lote || r.cantidad)
        const pccFilled = pccRows.filter(r => r.etapa || r.valor)
        if (mpFilled.length > 0) {
          tempVal = mpFilled.map(r => [r.materia, r.proveedor, r.lote, r.cantidad].filter(Boolean).join(' | ')).join('\n')
        }
        if (pccFilled.length > 0) {
          numVal = pccFilled.map(r => [r.hora, r.etapa, r.parametro, r.limite, r.valor, r.conforme].filter(Boolean).join(' | ')).join('\n')
        }
      }
      // Serializar campos de aceite/freidora
      if (eq?.tipo === 'aceite' || eq?.tipo === 'freidora') {
        const metodo = form.metodoMedicionAceite || 'medidor'
        if (metodo === 'visual') {
          // Observación visual: guardar en observaciones y limpiar valores numéricos
          const resumenVisual = [
            form.colorAceite ? `Color: ${form.colorAceite}` : '',
            form.turbidezAceite ? `Turbidez: ${form.turbidezAceite}` : '',
            form.olorAceite ? `Olor: ${form.olorAceite}` : '',
          ].filter(Boolean).join(' | ')
          if (resumenVisual) {
            form.observaciones = (form.observaciones ? form.observaciones + ' | ' : '') + 'Observación visual: ' + resumenVisual
          }
          tempVal = null
          numVal = null
        }
        // Guardar método en metodoLimpieza para el PDF
        form.metodoLimpieza = metodo === 'visual' ? 'Observación visual' : 'Medidor digital'
      }

      await api.post('/appcc-registros/registros', { 
        ...form,
        temperatura: tempVal,
        valorNumerico: numVal,
        productoLimpieza: form.productoLimpieza || null, 
        metodoLimpieza: form.metodoLimpieza || null, 
        verificadoPor: form.verificadoPor || null,
        codigoEquipo: form.codigoEquipo || null,
        nombreItem: form.nombreItem || null
      })
      toast.success('Registro guardado')
      setModal(null)
      load()
    } catch (e) { toast.error(e.response?.data?.error || 'Error') }
    finally { setSaving(false) }
  }

  const validar = async (id) => {
    try {
      await api.post('/appcc-registros/registros', { action: 'validar', id })
      toast.success('Registro validado')
      load()
    } catch (e) { toast.error(e.response?.data?.error || 'Error') }
  }

  const selectedEquipo = equipos.find(e => e.id == filterEquipo)

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" onClick={() => navigate('/dashboard/appcc-registros')} className="btn-secondary btn-sm"><ArrowLeft size={14} />Volver</button>
        <h2 className="text-xl font-bold flex-1">
          {selectedEquipo ? `Registros: ${selectedEquipo.nombre}` : 'Registros de control'}
        </h2>
        <button type="button" onClick={() => openCreate()} className="btn-primary btn-sm"><Plus size={14} />Nuevo registro</button>
        <button type="button" onClick={() => {
          const token = localStorage.getItem('accessToken')
          const restId = filterRestaurant || equipos[0]?.restaurant_id || ''
          window.open(`/api/appcc-registros/cierre-pdf?restaurant_id=${restId}&mes=${filterMes}&parcial=1&token=${encodeURIComponent(token)}`, '_blank')
        }} className="btn-outline btn-sm text-xs" title="Informe parcial del mes actual">
          📄 Informe parcial
        </button>
        {(isAdmin || isChef) && (
          <button type="button" onClick={checkAppccAlerts} className="btn-secondary btn-sm text-xs" title="Verificar registros pendientes">
            🔔 Verificar alertas
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="flex gap-3 flex-wrap items-center">
        <select value={filterRestaurant} onChange={e => { setFilterRestaurant(e.target.value); setFilterEquipo('') }} className="input-field max-w-xs text-sm">
          <option value="">Todos los restaurantes</option>
          {[...new Map(equipos.map(e => [e.restaurant_id, {id: e.restaurant_id, name: e.restaurant_name || e.nombre}])).values()].filter(r => r.id).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select value={filterEquipo} onChange={e => setFilterEquipo(e.target.value)} className="input-field max-w-xs text-sm">
          <option value="">Todos los equipos</option>
          {equipos.filter(e => !filterRestaurant || e.restaurant_id == filterRestaurant).map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
        <input type="month" value={filterMes} onChange={e => { setFilterMes(e.target.value); setFilterFecha('') }} className="input-field w-auto text-sm" title="Filtrar por mes" />
        <input type="date" value={filterFecha} onChange={e => setFilterFecha(e.target.value)} className="input-field max-w-xs text-sm" placeholder="Filtrar por día" />
        <button type="button" onClick={() => { setFilterFecha(''); setFilterMes(mesActual) }} className="btn-secondary btn-sm text-xs">Este mes</button>
        <button type="button" onClick={() => { setFilterFecha(''); setFilterMes('') }} className="btn-secondary btn-sm text-xs">Todos</button>
      </div>

      {loading ? <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div> : (
        registros.length === 0 ? (
          <div className="card text-center py-12">
            <ClipboardCheck size={32} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">Sin registros para los filtros seleccionados</p>
            <button type="button" onClick={() => openCreate()} className="btn-primary btn-sm mt-4"><Plus size={14} />Añadir registro</button>
          </div>
        ) : (
          <div className="space-y-2">
            {registros.map(r => {
              const est = ESTADO_CONFIG[r.estado] || ESTADO_CONFIG.correcto
              const eq = equipos.find(e => e.id === r.equipo_id)
              const tempOk = (() => {
                if (!eq || r.temperatura === null) return true
                const t = parseFloat(r.temperatura)
                const tipo = eq.tipo || ''
                // Para congeladores: correcto si temp <= temperatura_max (cuanto más frío mejor)
                if (tipo === 'camara_congelacion') return t <= parseFloat(eq.temperatura_max ?? -18)
                // Para abatidor: no validar temperatura genérica (tiene su propio formulario)
                if (tipo === 'abatidor') return true
                // Para el resto: validar rango normal
                return t >= (eq.temperatura_min ?? -999) && t <= (eq.temperatura_max ?? 999)
              })()
              return (
                <div key={r.id} className={`card flex items-center gap-3 p-3 ${r.estado === 'incidencia' ? 'border-red-200 bg-red-50' : ''}`}>
                  <div className="flex-shrink-0">
                    {r.estado === 'correcto' ? <CheckCircle size={20} className="text-green-500" /> : <AlertTriangle size={20} className="text-red-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm">{r.equipo_nombre}</p>
                      <span className={`badge text-xs ${est.color}`}>{est.label}</span>
                      {!tempOk && r.temperatura !== null && <span className="badge badge-red text-xs">⚠ Temp. fuera de rango</span>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5 flex-wrap">
                      <span>{new Date(r.fecha).toLocaleDateString('es-ES')} {r.hora ? r.hora.slice(0,5) : ''}</span>
                      {r.temperatura !== null && (() => {
                        const tipo = eq?.tipo || ''
                        if (tipo === 'desinfeccion_verduras') return <span>🧪 {r.temperatura} ppm</span>
                        if (tipo === 'agua_cloro' || tipo === 'agua') return <span>💧 {r.valor_numerico ?? r.temperatura} mg/L</span>
                        if (tipo === 'produccion') return null // se muestra en observaciones
                        return <span>🌡️ {r.temperatura}°C</span>
                      })()}
                      {r.valor_numerico !== null && <span>📊 {r.valor_numerico}</span>}
                      {r.nombre_item && <span>🍲 {r.nombre_item}</span>}
                      {r.codigo_equipo && <span>📍 {r.codigo_equipo}</span>}
                      {r.producto_limpieza && <span>🧴 {r.producto_limpieza}</span>}
                      {r.metodo_limpieza && <span>⚙️ {r.metodo_limpieza}</span>}
                      <span>✍️ {r.firmado_por_nombre}</span>
                      {r.validado ? <span className="text-green-600">✓ {r.validado_por_nombre === r.firmado_por_nombre ? 'Auto-validado' : `Validado por ${r.validado_por_nombre}`}</span> : <span className="text-amber-600">⏳ Pendiente validación (staff)</span>}
                    </div>
                    {r.observaciones && <p className="text-xs text-gray-500 mt-0.5 truncate">{r.observaciones}</p>}
                    {r.estado === 'incidencia' && r.accion_correctora && (
                      <p className="text-xs text-green-700 mt-0.5 font-medium">✅ Resuelta: {r.accion_correctora} {r.accion_fecha ? `(${new Date(r.accion_fecha).toLocaleDateString('es-ES')})` : ''}</p>
                    )}
                    {r.estado === 'incidencia' && !r.accion_correctora && (
                      <p className="text-xs text-red-600 mt-0.5 font-bold">⚠️ Incidencia pendiente de resolución</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 flex-shrink-0">
                    {r.estado === 'incidencia' && !r.accion_correctora && (isAdmin || isChef) && (
                      <button type="button" onClick={() => resolverIncidencia(r.id)} className="btn-danger btn-sm text-xs">
                        🔧 Resolver
                      </button>
                    )}
                    {!r.validado && (isAdmin || isChef) && (
                      <button type="button" onClick={() => validar(r.id)} className="btn-secondary btn-sm flex-shrink-0 text-xs">&#10003; Validar</button>
                    )}
                    {r.equipo_tipo === 'personal' && (
                      <button type="button" onClick={() => {
                        const token = encodeURIComponent(localStorage.getItem('accessToken') || '')
                        window.open(`/api/appcc-registros/formacion-pdf/${r.id}?token=${token}`, '_blank')
                      }} className="btn-secondary btn-sm flex-shrink-0 text-xs">&#128196; Acta PDF</button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )
      )}

      {/* Modal resolver incidencia */}
      {resolverModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setResolverModal(null)}>
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">🔧 Resolver incidencia</h3>
              <button type="button" onClick={() => setResolverModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800">
                <p className="font-semibold">⚠️ Acción correctora obligatoria</p>
                <p className="text-xs mt-1">Describe qué medida se tomó para corregir la incidencia detectada.</p>
              </div>
              <div>
                <label className="label">Descripción de la acción correctora *</label>
                <textarea
                  value={resolverTexto}
                  onChange={e => setResolverTexto(e.target.value)}
                  rows={4}
                  className="input-field resize-none"
                  placeholder="Ej: Se ajustó la temperatura del equipo. Se verificó el correcto funcionamiento. Se notificó al responsable..."
                  autoFocus
                />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setResolverModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="button" onClick={confirmarResolver} className="btn-primary flex-1">✅ Confirmar resolución</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal nuevo registro */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-start justify-center p-0 sm:p-4 overflow-y-auto" onClick={() => setModal(null)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-symbio-lg w-full sm:max-w-2xl lg:max-w-3xl sm:my-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">Nuevo registro de control</h3>
              <button type="button" onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3 max-h-[80vh] overflow-y-auto">
              <div><label className="label">Equipo *</label>
                <select value={form.equipoId||''} onChange={e => {
                  const eq = equipos.find(x => x.id == e.target.value)
                  // Para abatidor y congeladores: no inicializar temperatura (el usuario la introduce manualmente)
                  const initTemp = ['abatidor','camara_congelacion'].includes(eq?.tipo) ? '' : (eq?.temperatura_min ?? '')
                  setForm(f => ({ ...f, equipoId: e.target.value, temperatura: initTemp }))
                }} className="input-field">
                  <option value="">Seleccionar equipo...</option>
                  {equipos.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                </select>
              </div>
              {/* Panel de límites de referencia según equipo seleccionado */}
              {form.equipoId && (() => {
                const eq = equipos.find(e => e.id == form.equipoId)
                if (!eq) return null
                const tipo = eq.tipo
                const limites = {
                  camara_refrigerada: { color: 'bg-blue-50 border-blue-200 text-blue-800', icon: '🧊', titulo: 'Cámara frigorífica', lineas: [`✅ Temperatura correcta: ${eq.temperatura_min ?? 0}°C a ${eq.temperatura_max ?? 5}°C`, '❌ Fuera de rango: actuar inmediatamente', '📋 Reglamento CE 852/2004'] },
                  camara_congelacion: { color: 'bg-indigo-50 border-indigo-200 text-indigo-800', icon: '❄️', titulo: 'Cámara de congelación', lineas: [`✅ Temperatura correcta: ≤ ${eq.temperatura_max ?? -18}°C`, '❌ Si supera -18°C: revisar y notificar', '📋 Reglamento CE 852/2004'] },
                  freidora: { color: 'bg-orange-50 border-orange-200 text-orange-800', icon: '🍳', titulo: 'Freidora', lineas: [`✅ Temperatura: ${eq.temperatura_min ?? 160}°C - ${eq.temperatura_max ?? 180}°C`, '✅ Compuestos polares: máx 25%', '❌ Si supera 180°C o 25% polares: cambiar aceite', '📋 RD 1334/1999'] },
                  aceite: { color: 'bg-amber-50 border-amber-200 text-amber-800', icon: '🫙', titulo: 'Aceite de fritura', lineas: ['✅ Compuestos polares: máx 25%', '✅ Temperatura máx: 180°C', '❌ Si supera límites: cambio obligatorio', '📋 RD 1334/1999'] },
                  bano_maria: { color: 'bg-yellow-50 border-yellow-200 text-yellow-800', icon: '♨️', titulo: 'Baño María', lineas: [`✅ Temperatura mínima: ${eq.temperatura_min ?? 65}°C`, '❌ Si baja de 65°C: subir temperatura o retirar', '📋 RD 3484/2000'] },
                  abatidor: { color: 'bg-cyan-50 border-cyan-200 text-cyan-800', icon: '🌡️', titulo: 'Abatidor', lineas: ['✅ Abatimiento positivo: 65°C → 10°C en menos de 2 horas', '✅ Abatimiento negativo: 65°C → -18°C en menos de 4 horas', '❌ Si no alcanza temperatura: desechar producto', '📋 Reglamento CE 852/2004'] },
                  agua: { color: 'bg-blue-50 border-blue-200 text-blue-800', icon: '💧', titulo: 'Agua potable', lineas: ['✅ Cloro residual libre: 0.2 - 1.0 mg/L', '✅ pH: 6.5 - 9.5', '❌ Fuera de rango: notificar a empresa suministradora', '📋 RD 140/2003'] },
                  agua_cloro: { color: 'bg-blue-50 border-blue-200 text-blue-800', icon: '🧪', titulo: 'Control de cloro en agua', lineas: ['✅ Cloro residual libre: 0.2 - 1.0 mg/L', '⚠️ < 0.2 mg/L: riesgo microbiológico', '⚠️ > 1.0 mg/L: exceso de cloro', '❌ Fuera de rango: notificar y tomar muestra', '📋 RD 140/2003'] },
                  servicio: { color: 'bg-rose-50 border-rose-200 text-rose-800', icon: '🍽️', titulo: 'Control en servicio', lineas: [`✅ Platos calientes: ≥ ${eq.temperatura_min ?? 65}°C`, '✅ Platos fríos: ≤ 8°C', '❌ Fuera de rango: retirar y recalentar/enfriar', '📋 RD 3484/2000'] },
                  recepcion: { color: 'bg-green-50 border-green-200 text-green-800', icon: '📦', titulo: 'Recepción de mercancías', lineas: ['✅ Refrigerados: ≤ 5°C', '✅ Congelados: ≤ -18°C', '✅ Verificar etiquetado y fechas de caducidad', '❌ No conforme: rechazar lote y anotar incidencia', '📋 Reglamento CE 852/2004'] },
                  superficie: { color: 'bg-green-50 border-green-200 text-green-800', icon: '🧹', titulo: 'Limpieza y desinfección', lineas: ['✅ Aplicar producto desinfectante homologado', '✅ Respetar tiempos de contacto del producto', '✅ Aclarar con agua potable si es necesario', '📋 RD 3484/2000'] },
                  utensilio: { color: 'bg-green-50 border-green-200 text-green-800', icon: '🍴', titulo: 'Limpieza de utensilios', lineas: ['✅ Lavar con detergente y agua caliente (≥ 60°C)', '✅ Desinfectar y dejar secar al aire', '✅ Almacenar en lugar limpio y seco', '📋 RD 3484/2000'] },
                  plaga: { color: 'bg-purple-50 border-purple-200 text-purple-800', icon: '🐛', titulo: 'Control de plagas', lineas: ['✅ Revisar trampas y cebos', '✅ Verificar ausencia de evidencias (excrementos, roeduras)', '❌ Si hay evidencias: notificar a empresa autorizada', '📋 RD 3484/2000'] },
                  personal: { color: 'bg-pink-50 border-pink-200 text-pink-800', icon: '👤', titulo: 'Formación del personal', lineas: ['✅ Registrar fecha, contenido y asistentes', '✅ Firma del formador obligatoria', '✅ Conservar certificados de formación', '📋 Reglamento CE 852/2004 Art.4'] },
                  anisakis: { color: 'bg-blue-50 border-blue-200 text-blue-800', icon: '🐟', titulo: 'Control de Anisakis', lineas: ['✅ Temperatura: ≤ -20°C durante mínimo 24h', '✅ Congelador doméstico: -20°C durante 7 días', '⚠️ Obligatorio: pescado azul crudo/marinado, cefalópodos, salmón', '❌ Sin tratamiento: NO servir crudo', '📋 RD 1420/2006 y Reglamento CE 853/2004'] },
                  desinfeccion_verduras: { color: 'bg-green-50 border-green-200 text-green-800', icon: '🥬', titulo: 'Desinfección de Verduras', lineas: ['✅ LAVADO: agua corriente abundante', '✅ DESINFECCIÓN: lejía alimentaria >70ppm (5ml/1L agua, >5 min)', '✅ ACLARADO: agua hasta ausencia de olor a cloro', '📋 RD 3484/2000 - Archivar 2 años'] },
                  trazabilidad: { color: 'bg-slate-50 border-slate-200 text-slate-800', icon: '📋', titulo: 'Trazabilidad', lineas: ['✅ Registrar: producto, proveedor, lote y temperatura', '✅ Refrigerados: ≤ 5°C | Congelados: ≤ -18°C', '✅ Foto de etiqueta/albarán recomendada', '❌ No conforme: rechazar y registrar incidencia', '📋 Reglamento CE 178/2002 - Archivar 5 años'] },
                  produccion: { color: 'bg-violet-50 border-violet-200 text-violet-800', icon: '🏭', titulo: 'Control de Producción', lineas: ['✅ Registrar lote final y materias primas utilizadas', '✅ Controlar PCC durante el proceso', '✅ Registrar cantidad fabricada y fecha caducidad', '❌ Incidencia: retener producto y registrar acción correctora', '📋 Reglamento CE 852/2004 - Archivar 2 años'] },
                }
                const ref = limites[tipo]
                // Si no hay referencia específica pero el equipo tiene temperaturas, mostrar esas
                if (!ref && !eq.temperatura_min && !eq.temperatura_max && !eq.descripcion) return null
                return (
                  <div className={`rounded-xl p-3 border text-xs ${ref?.color || 'bg-gray-50 border-gray-200 text-gray-700'}`}>
                    <p className="font-bold text-sm mb-1">{ref?.icon || '📋'} {ref?.titulo || eq.nombre} — Referencia</p>
                    {ref?.lineas ? ref.lineas.map((l, i) => <p key={i} className="leading-5">{l}</p>) : null}
                    {!ref && eq.temperatura_min !== null && eq.temperatura_max !== null && (
                      <p>✅ Temperatura correcta: {eq.temperatura_min}°C a {eq.temperatura_max}°C</p>
                    )}
                    {!ref && eq.descripcion && <p className="mt-1 opacity-80">{eq.descripcion}</p>}
                  </div>
                )
              })()}
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Fecha</label><input type="date" value={form.fecha||''} onChange={e=>setForm(f=>({...f,fecha:e.target.value}))} className="input-field" /></div>
                <div><label className="label">Hora</label><input type="time" value={form.hora||''} onChange={e=>setForm(f=>({...f,hora:e.target.value}))} className="input-field" /></div>
              </div>
              {/* Selector turno para cámaras - FUERA del grid */}
              {['camara_refrigerada','camara_congelacion','abatidor'].includes(equipos.find(e => e.id == form.equipoId)?.tipo) && (
                <div><label className="label">Turno</label>
                  <select value={form.codigoEquipo||''} onChange={e=>setForm(f=>({...f,codigoEquipo:e.target.value}))} className="input-field">
                    <option value="">Seleccionar turno...</option>
                    <option value="Mañana">🌅 Mañana</option>
                    <option value="Tarde">🌆 Tarde</option>
                    <option value="Noche">🌙 Noche</option>
                  </select>
                </div>
              )}
              {/* Campos específicos para abatidor - FUERA del grid */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'abatidor' && (
                  <div className="space-y-2 p-3 bg-cyan-50 rounded-lg border border-cyan-200">
                    <p className="text-xs font-semibold text-cyan-800 uppercase tracking-wide">🌡️ Datos de abatimiento</p>
                    <div>
                      <label className="label text-xs">Producto abatido</label>
                      <input type="text" placeholder="Ej: Caldo de pollo, Crema de verduras..." value={form.nombreItem||''} onChange={e=>setForm(f=>({...f,nombreItem:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="label text-xs">Hora entrada</label>
                        <input type="time" value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm" />
                      </div>
                      <div>
                        <label className="label text-xs">Hora salida</label>
                        <input type="time" value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm" />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="label text-xs">Temp. entrada (°C)</label>
                        <input type="number" step="0.1" placeholder="Ej: 85" value={form.temperatura||''} onChange={e=>setForm(f=>({...f,temperatura:e.target.value}))} className="input-field text-sm" />
                      </div>
                      <div>
                        <label className="label text-xs">Temp. salida (°C)</label>
                        <input type="number" step="0.1" placeholder="Ej: 3" value={form.valorNumerico||''} onChange={e=>setForm(f=>({...f,valorNumerico:e.target.value}))} className="input-field text-sm" />
                        {form.valorNumerico && (() => {
                          const tSalida = parseFloat(form.valorNumerico)
                          const ok = tSalida <= 10
                          return <p className={`text-xs mt-1 font-medium ${ok ? 'text-green-600' : 'text-red-600'}`}>{ok ? '✅ Temp. salida correcta (≤ 10°C)' : '❌ Temp. salida fuera de rango (debe ser ≤ 10°C)'}</p>
                        })()}
                      </div>
                    </div>
                    <div className="text-xs bg-cyan-100 rounded p-2 text-cyan-700">
                      ⚠️ Límite crítico: De 65°C a ≤ 10°C en menos de 2h (abatimiento positivo) | De 65°C a ≤ -18°C en menos de 4h (abatimiento negativo)
                    </div>
                  </div>
                )}
              {/* Formulario genérico - oculto para tipos con formulario específico */}
              {!['anisakis','desinfeccion_verduras','aceite','freidora'].includes(equipos.find(e => e.id == form.equipoId)?.tipo) && (<>
              <div><label className="label">Estado *</label>
                <div className="flex gap-2">
                  {Object.entries(ESTADO_CONFIG).map(([k,v]) => (
                    <button key={k} type="button" onClick={() => setForm(f=>({...f,estado:k}))} className={`flex-1 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${form.estado===k ? 'border-symbio-red bg-symbio-red text-white' : 'border-gray-200 text-gray-600'}`}>
                      {v.icon} {v.label}
                    </button>
                  ))}
                </div>
              </div>
              {equipos.find(e => e.id == form.equipoId)?.tipo?.includes('camara') || equipos.find(e => e.id == form.equipoId)?.tipo?.includes('freidora') || equipos.find(e => e.id == form.equipoId)?.tipo?.includes('bano') || equipos.find(e => e.id == form.equipoId)?.tipo === 'servicio' ? (
                <div>
                  <label className="label">Temperatura (°C)</label>
                  <input type="number" step="0.1" value={form.temperatura??''} onChange={e=>setForm(f=>({...f,temperatura:e.target.value}))} className="input-field text-lg font-bold" placeholder="Ej: 4.5" />
                  {(() => {
                    const eq = equipos.find(e => e.id == form.equipoId)
                    if (!eq || form.temperatura === '' || form.temperatura === undefined) return null
                    const t = parseFloat(form.temperatura)
                    const tMin = eq.temperatura_min ?? -999
                    const tMax = eq.temperatura_max ?? 999
                    const ok = t >= tMin && t <= tMax
                    return ok
                      ? <p className="text-green-600 text-xs mt-1 font-medium">✅ Temperatura dentro del rango correcto ({tMin}°C - {tMax}°C)</p>
                      : <p className="text-red-600 text-xs mt-1 font-bold">❌ FUERA DE RANGO — Acción correctora obligatoria ({tMin}°C - {tMax}°C)</p>
                  })()}
                </div>
              ) : (
                <div>
                  {(() => {
                    const eq = equipos.find(e => e.id == form.equipoId)
                    const tipo = eq?.tipo || ''
                    const nombre = (eq?.nombre || '').toLowerCase()
                    const esAgua = tipo === 'agua_cloro' || tipo === 'agua' || nombre.includes('grifo') || nombre.includes('agua') || nombre.includes('cloro')
                    const esAceite = tipo === 'aceite' || tipo === 'freidora'
                    return (
                      <>
                        {esAgua && (
                          <div className="mb-2">
                            <label className="label text-xs">Punto de medición</label>
                            <select value={form.puntoMedicion||''} onChange={e=>setForm(f=>({...f,puntoMedicion:e.target.value}))} className="input-field text-sm">
                              <option value="">Seleccionar punto...</option>
                              <option value="Grifo cocina">Grifo cocina</option>
                              <option value="Grifo barra">Grifo barra</option>
                              <option value="Grifo office">Grifo office</option>
                              <option value="Grifo zona fría">Grifo zona fría</option>
                              <option value="Grifo vestuarios">Grifo vestuarios</option>
                              <option value="Grifo terraza">Grifo terraza</option>
                              <option value="Depósito principal">Depósito principal</option>
                              <option value="Otro punto">Otro punto</option>
                            </select>
                          </div>
                        )}
                        <label className="label">
                          {esAgua ? 'Cloro residual libre (mg/L)' : esAceite ? 'Compuestos polares (%)' : 'Valor / Medición'}
                        </label>
                      </>
                    )
                  })()}
                  <input type="number" step="0.01" value={form.valorNumerico??''} onChange={e=>setForm(f=>({...f,valorNumerico:e.target.value}))} className="input-field" 
                    placeholder={(() => {
                      const eq = equipos.find(e => e.id == form.equipoId)
                      const tipo = eq?.tipo || ''
                      const nombre = (eq?.nombre || '').toLowerCase()
                      const esAgua = tipo === 'agua_cloro' || tipo === 'agua' || nombre.includes('grifo') || nombre.includes('agua') || nombre.includes('cloro')
                      const esAceite = tipo === 'aceite' || tipo === 'freidora'
                      return esAgua ? 'Ej: 0.5 (rango: 0.2-1.0 mg/L)' : esAceite ? 'Ej: 18 (máx: 25%)' : 'Valor medido'
                    })()}
                  />
                  {(() => {
                    const eq = equipos.find(e => e.id == form.equipoId)
                    if (!eq || form.valorNumerico === '' || form.valorNumerico === undefined) return null
                    const v = parseFloat(form.valorNumerico)
                    const nombreEq = (eq.nombre || '').toLowerCase()
                    const esAguaEq = eq.tipo === 'agua_cloro' || eq.tipo === 'agua' || nombreEq.includes('grifo') || nombreEq.includes('agua') || nombreEq.includes('cloro')
                    if (esAguaEq) {
                      const ok = v >= 0.2 && v <= 1.0
                      return ok
                        ? <p className="text-green-600 text-xs mt-1 font-medium">✅ Cloro dentro del rango correcto (0.2-1.0 mg/L)</p>
                        : v < 0.2
                          ? <p className="text-red-600 text-xs mt-1 font-bold">❌ CLORO INSUFICIENTE — Riesgo microbiológico. Notificar inmediatamente</p>
                          : <p className="text-orange-600 text-xs mt-1 font-bold">⚠️ EXCESO DE CLORO — Notificar a empresa suministradora</p>
                    }
                    if (eq.tipo === 'aceite' || eq.tipo === 'freidora' || nombreEq.includes('aceite') || nombreEq.includes('freidora')) {
                      const ok = v <= 25
                      return ok
                        ? <p className="text-green-600 text-xs mt-1 font-medium">✅ Compuestos polares dentro del límite legal (≤25%)</p>
                        : <p className="text-red-600 text-xs mt-1 font-bold">❌ SUPERA EL 25% — Cambio de aceite OBLIGATORIO</p>
                    }
                    return null
                  })()}
                </div>
              )}
              <div><label className="label">Observaciones</label><textarea value={form.observaciones||''} onChange={e=>setForm(f=>({...f,observaciones:e.target.value}))} rows={2} className="input-field resize-none" /></div>
              {/* Campos específicos de limpieza */}
              </>) } {/* fin formulario genérico */}

              {/* FORMULARIO ANISAKIS - RD 1420/2006 */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'anisakis' && (() => {
                const temp = parseFloat(form.temperatura)
                const horas = parseFloat(form.valorNumerico)
                const tempOk = !isNaN(temp) && temp <= -20
                const horasOk = !isNaN(horas) && horas >= 24
                const conforme = tempOk && horasOk
                return (
                <div className="space-y-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-xs font-semibold text-blue-800 uppercase tracking-wide">🐟 Control de Anisakis — RD 1420/2006 [v2]</p>
                  <div className="text-xs bg-blue-100 rounded p-2 text-blue-700">
                    ⚠️ Límite crítico: ≤ -20°C durante mínimo 24h | ≤ -35°C durante mínimo 15h
                  </div>
                  {/* Sección 1: Datos recepción */}
                  <p className="text-xs font-semibold text-blue-700">1. Datos de recepción</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Especie de pescado *</label>
                      <input type="text" placeholder="Ej: Boquerones, Sardinas, Salmón..." value={form.nombreItem||''} onChange={e=>setForm(f=>({...f,nombreItem:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Proveedor</label>
                      <input type="text" placeholder="Nombre proveedor" value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="label text-xs">Nº Lote / Albarán *</label>
                    <input type="text" placeholder="Ej: LOT-2026-001, Albarán 12345..." value={form.puntoMedicion||''} onChange={e=>setForm(f=>({...f,puntoMedicion:e.target.value}))} className="input-field text-sm" />
                    <p className="text-xs text-gray-400 mt-0.5">Obligatorio según RD 1420/2006 — conservar 2 años</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">¿Para consumir crudo?</label>
                      <select value={form.superficieZona||''} onChange={e=>setForm(f=>({...f,superficieZona:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar...</option>
                        <option value="Sí - requiere congelación">✅ Sí — requiere congelación</option>
                        <option value="No - cocinado >60°C">🔥 No — cocinado >60°C</option>
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs">Método tratamiento</label>
                      <select value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar...</option>
                        <option value="Congelado en origen (certificado proveedor)">Congelado en origen (certificado)</option>
                        <option value="Congelación propia -20°C / 24h mínimo">Congelación propia -20°C / 24h</option>
                        <option value="Congelación propia -35°C / 15h mínimo">Congelación propia -35°C / 15h</option>
                        <option value="Cocinado >60°C (no aplica anisakis)">Cocinado >60°C (no aplica)</option>
                      </select>
                    </div>
                  </div>
                  {/* Sección 2: Control congelación */}
                  <p className="text-xs font-semibold text-blue-700">2. Control del proceso de congelación</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Temperatura cámara (°C) *</label>
                      <input type="number" step="0.1" placeholder="-20" value={form.temperatura||''} onChange={e=>setForm(f=>({...f,temperatura:e.target.value}))} className={`input-field text-sm ${form.temperatura ? (tempOk ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.temperatura && <p className={`text-xs mt-1 font-medium ${tempOk ? 'text-green-600' : 'text-red-600'}`}>{tempOk ? '✅ Temperatura correcta (≤ -20°C)' : '❌ Temperatura fuera de rango (debe ser ≤ -20°C)'}</p>}
                    </div>
                    <div>
                      <label className="label text-xs">Horas totales congelación *</label>
                      <input type="number" step="0.5" placeholder="24" value={form.valorNumerico||''} onChange={e=>setForm(f=>({...f,valorNumerico:e.target.value}))} className={`input-field text-sm ${form.valorNumerico ? (horasOk ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.valorNumerico && <p className={`text-xs mt-1 font-medium ${horasOk ? 'text-green-600' : 'text-red-600'}`}>{horasOk ? '✅ Tiempo correcto (≥ 24h)' : '❌ Tiempo insuficiente (mínimo 24h a -20°C)'}</p>}
                    </div>
                  </div>
                  {/* Sección 3: Inspección visual */}
                  <p className="text-xs font-semibold text-blue-700">3. Inspección visual</p>
                  <div>
                    <label className="label text-xs">¿Presencia de parásitos visible?</label>
                    <select value={form.verificadoPor||''} onChange={e=>setForm(f=>({...f,verificadoPor:e.target.value}))} className="input-field text-sm">
                      <option value="">Seleccionar...</option>
                      <option value="No - apto para servicio">✅ No — apto para servicio</option>
                      <option value="Sí - retirado del servicio">❌ Sí — retirado del servicio</option>
                    </select>
                  </div>
                  {/* Resultado */}
                  {(form.temperatura || form.valorNumerico) && (
                    <div className={`p-2 rounded text-xs font-semibold text-center ${conforme ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {conforme ? '✅ CONFORME — Parámetros dentro del límite crítico' : '❌ NO CONFORME — Revisar temperatura y/o tiempo de congelación'}
                    </div>
                  )}
                </div>
                )
              })()}

              {/* Estado + Observaciones para anisakis */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'anisakis' && (<>
                <div><label className="label">Estado *</label>
                  <div className="flex gap-2">
                    {Object.entries(ESTADO_CONFIG).map(([k,v]) => (
                      <button key={k} type="button" onClick={() => setForm(f=>({...f,estado:k}))} className={`flex-1 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${form.estado===k ? 'border-symbio-red bg-symbio-red text-white' : 'border-gray-200 text-gray-600'}`}>
                        {v.icon} {v.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div><label className="label">Observaciones / Medidas correctoras</label><textarea value={form.observaciones||''} onChange={e=>setForm(f=>({...f,observaciones:e.target.value}))} rows={2} className="input-field resize-none" placeholder="Ej: Producto retirado, certificado de congelación adjunto..." /></div>
              </>)}

              {/* FORMULARIO DESINFECCIÓN VERDURAS - RD 3484/2000 */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'desinfeccion_verduras' && (() => {
                const ppm = parseFloat(form.temperatura)
                const mins = parseFloat(form.valorNumerico)
                const ppmOk = isNaN(ppm) || (ppm >= 50 && ppm <= 100)
                const minsOk = isNaN(mins) || (mins >= 5 && mins <= 15)
                const lavadoOk = form.metodoLimpieza === 'Sí'
                const aclaradoOk = form.verificadoPor === 'Sí'
                const conforme = lavadoOk && minsOk && aclaradoOk
                return (
                <div className="space-y-3 p-3 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-xs font-semibold text-green-800 uppercase tracking-wide">🥬 Higienización de Vegetales — RD 3484/2000</p>
                  <div className="text-xs bg-green-100 rounded p-2 text-green-700">
                    ⚠️ Límite crítico: Cloro 50-100 ppm | Inmersión 5-15 min | Enjuague posterior obligatorio
                  </div>
                  {/* Sección 1: Datos lote */}
                  <p className="text-xs font-semibold text-green-700">1. Información del lote</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Producto / Variedad *</label>
                      <input type="text" placeholder="Ej: Lechuga Romana, Tomates, Pimientos..." value={form.codigoEquipo||''} onChange={e=>setForm(f=>({...f,codigoEquipo:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Proveedor</label>
                      <input type="text" placeholder="Nombre proveedor" value={form.superficieZona||''} onChange={e=>setForm(f=>({...f,superficieZona:e.target.value}))} className="input-field text-sm" />
                    </div>
                  </div>
                  {/* Sección 2: Monitoreo desinfección */}
                  <p className="text-xs font-semibold text-green-700">2. Monitoreo de desinfección (PCC)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Producto químico / Marca</label>
                      <select value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar...</option>
                        <option value="Hipoclorito alimentario (1.5ml/L)">Hipoclorito alimentario (1.5ml/L)</option>
                        <option value="Lejía alimentaria >70ppm (5ml/1L)">Lejía alimentaria >70ppm (5ml/1L)</option>
                        <option value="Desinfectante vegetal homologado">Desinfectante vegetal homologado</option>
                        <option value="Otro producto homologado ROESBA">Otro producto ROESBA</option>
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs">Concentración cloro (ppm) <span className="text-gray-400">[50-100 ppm]</span></label>
                      <input type="number" step="1" placeholder="70" value={form.temperatura||''} onChange={e=>setForm(f=>({...f,temperatura:e.target.value}))} className={`input-field text-sm ${form.temperatura ? (ppmOk ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.temperatura && <p className={`text-xs mt-1 font-medium ${ppmOk ? 'text-green-600' : 'text-red-600'}`}>{ppmOk ? '✅ Concentración correcta (50-100 ppm)' : '❌ Fuera de rango — ajustar dosis'}</p>}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Tiempo inmersión (min) <span className="text-gray-400">[5-15 min]</span></label>
                      <input type="number" step="1" placeholder="10" value={form.valorNumerico||''} onChange={e=>setForm(f=>({...f,valorNumerico:e.target.value}))} className={`input-field text-sm ${form.valorNumerico ? (minsOk ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.valorNumerico && <p className={`text-xs mt-1 font-medium ${minsOk ? 'text-green-600' : 'text-red-600'}`}>{minsOk ? '✅ Tiempo correcto (5-15 min)' : '❌ Tiempo fuera de rango'}</p>}
                    </div>
                    <div className="space-y-2">
                      <div>
                        <label className="label text-xs">Lavado previo con agua</label>
                        <select value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className={`input-field text-sm ${form.metodoLimpieza ? (lavadoOk ? 'border-green-400' : 'border-red-400') : ''}`}>
                          <option value="">-</option>
                          <option value="Sí">✅ Sí</option>
                          <option value="No">❌ No</option>
                        </select>
                      </div>
                      <div>
                        <label className="label text-xs">Enjuague posterior</label>
                        <select value={form.verificadoPor||''} onChange={e=>setForm(f=>({...f,verificadoPor:e.target.value}))} className={`input-field text-sm ${form.verificadoPor ? (aclaradoOk ? 'border-green-400' : 'border-red-400') : ''}`}>
                          <option value="">-</option>
                          <option value="Sí">✅ Sí — hasta ausencia de olor</option>
                          <option value="No">❌ No</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  {/* Resultado */}
                  {(form.metodoLimpieza || form.verificadoPor || form.valorNumerico) && (
                    <div className={`p-2 rounded text-xs font-semibold text-center ${conforme ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {conforme ? '✅ CONFORME — Proceso de higienización correcto' : '❌ NO CONFORME — Verificar pasos del proceso'}
                    </div>
                  )}
                </div>
                )
              })()}

              {/* Estado + Observaciones para desinfección verduras */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'desinfeccion_verduras' && (<>
                <div><label className="label">Estado *</label>
                  <div className="flex gap-2">
                    {Object.entries(ESTADO_CONFIG).map(([k,v]) => (
                      <button key={k} type="button" onClick={() => setForm(f=>({...f,estado:k}))} className={`flex-1 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${form.estado===k ? 'border-symbio-red bg-symbio-red text-white' : 'border-gray-200 text-gray-600'}`}>
                        {v.icon} {v.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div><label className="label">Observaciones / Incidencias</label><textarea value={form.observaciones||''} onChange={e=>setForm(f=>({...f,observaciones:e.target.value}))} rows={2} className="input-field resize-none" placeholder="Ej: Concentración ajustada, producto retirado..." /></div>
              </>)}

              {/* FORMULARIO TRAZABILIDAD - CE 178/2002 */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'trazabilidad' && (
                <div className="space-y-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-xs font-semibold text-slate-800 uppercase tracking-wide">📋 Trazabilidad — CE 178/2002</p>
                  <div className="text-xs bg-slate-100 rounded p-2 text-slate-700">
                    ⚠️ Obligatorio: producto, proveedor, lote y temperatura. Archivar 5 años.
                  </div>
                  <div>
                    <label className="label text-xs">Producto *</label>
                    <input type="text" placeholder="Nombre del producto recibido" value={form.nombreItem||''} onChange={e=>setForm(f=>({...f,nombreItem:e.target.value}))} className="input-field text-sm" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Proveedor</label>
                      <input type="text" placeholder="Nombre del proveedor" value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Nº Albarán / Lote</label>
                      <input type="text" placeholder="Ej: L-2026-001" value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Cantidad recibida</label>
                      <input type="text" placeholder="Ej: 15 kg" value={form.codigoEquipo||''} onChange={e=>setForm(f=>({...f,codigoEquipo:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Temp. recepción (°C)</label>
                      <input type="number" step="0.1" placeholder="Ej: 4" value={form.temperatura||''} onChange={e=>setForm(f=>({...f,temperatura:e.target.value}))} className={`input-field text-sm ${form.temperatura ? (parseFloat(form.temperatura) <= 5 ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.temperatura && <p className={`text-xs mt-1 font-medium ${parseFloat(form.temperatura) <= 5 ? 'text-green-600' : 'text-red-600'}`}>{parseFloat(form.temperatura) <= 5 ? '✅ Temp. correcta (≤ 5°C)' : '❌ Temp. fuera de rango'}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="label text-xs">Estado / Conformidad *</label>
                    <select value={form.verificadoPor||''} onChange={e=>setForm(f=>({...f,verificadoPor:e.target.value}))} className="input-field text-sm">
                      <option value="">Seleccionar...</option>
                      <option value="Conforme — aceptado">✅ Conforme — aceptado</option>
                      <option value="No conforme — rechazado">❌ No conforme — rechazado</option>
                      <option value="Aceptado con reservas">⚠️ Aceptado con reservas</option>
                    </select>
                  </div>
                  {/* Foto de etiqueta */}
                  <div>
                    <label className="label text-xs">📷 Foto etiqueta / albarán (recomendado)</label>
                    <div className="flex gap-2">
                      <label className="flex-1 cursor-pointer">
                        <div className="border-2 border-dashed border-slate-300 rounded-lg p-3 text-center text-xs text-slate-500 hover:border-slate-400 transition-colors">
                          {form.fotoEtiqueta ? <span className="text-green-600 font-medium">✅ Foto adjunta</span> : <span>📷 Tomar foto o seleccionar archivo</span>}
                        </div>
                        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => {
                          const file = e.target.files[0]
                          if (file) {
                            const reader = new FileReader()
                            reader.onload = ev => setForm(f => ({...f, fotoEtiqueta: ev.target.result, observaciones: (f.observaciones || '') + ' [Foto etiqueta adjunta]'}))
                            reader.readAsDataURL(file)
                          }
                        }} />
                      </label>
                      {form.fotoEtiqueta && <button type="button" onClick={() => setForm(f=>({...f,fotoEtiqueta:null}))} className="text-red-400 text-xs px-2">✕</button>}
                    </div>
                    {form.fotoEtiqueta && <img src={form.fotoEtiqueta} alt="Etiqueta" className="mt-2 rounded-lg max-h-32 object-contain border" />}
                  </div>
                </div>
              )}

              {/* FORMULARIO PRODUCCIÓN - CE 852/2004 */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'produccion' && (
                <div className="space-y-3 p-3 bg-violet-50 rounded-lg border border-violet-200">
                  <p className="text-xs font-semibold text-violet-800 uppercase tracking-wide">🏭 Control de Producción — CE 852/2004</p>
                  <div className="text-xs bg-violet-100 rounded p-2 text-violet-700">
                    ⚠️ Registrar lote final, materias primas y PCC. Archivar 2 años.
                  </div>
                  {/* Datos generales */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Producto fabricado *</label>
                      <input type="text" placeholder="Nombre del producto terminado" value={form.nombreItem||''} onChange={e=>setForm(f=>({...f,nombreItem:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Lote final asignado</label>
                      <input type="text" placeholder="Ej: L-2026-001" value={form.codigoEquipo||''} onChange={e=>setForm(f=>({...f,codigoEquipo:e.target.value}))} className="input-field text-sm" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="label text-xs">Cantidad fabricada</label>
                      <input type="text" placeholder="Ej: 50 kg" value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Fecha caducidad</label>
                      <input type="date" value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Turno</label>
                      <select value={form.verificadoPor||''} onChange={e=>setForm(f=>({...f,verificadoPor:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar...</option>
                        <option value="Mañana">🌅 Mañana</option>
                        <option value="Tarde">🌆 Tarde</option>
                        <option value="Noche">🌙 Noche</option>
                      </select>
                    </div>
                  </div>
                  {/* Trazabilidad materias primas - tabla dinámica */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="label text-xs mb-0">Materias primas / Ingredientes / Envases (con lote)</label>
                      <button type="button" onClick={() => setMpRows(r => [...r, { materia: '', proveedor: '', lote: '', cantidad: '' }])} className="text-xs text-violet-700 font-semibold hover:text-violet-900 flex items-center gap-1">+ Añadir fila</button>
                    </div>
                    <div className="space-y-1">
                      {/* Cabecera */}
                      <div className="hidden sm:grid grid-cols-12 gap-1 text-xs font-semibold text-gray-500 px-1">
                        <span className="col-span-4">Materia prima / Ingrediente</span>
                        <span className="col-span-3">Proveedor</span>
                        <span className="col-span-2">Lote</span>
                        <span className="col-span-2">Cantidad</span>
                        <span className="col-span-1"></span>
                      </div>
                      {mpRows.map((row, i) => (
                        <div key={i} className="grid grid-cols-2 sm:grid-cols-12 gap-1 items-center">
                          <input className="col-span-2 sm:col-span-4 input-field text-xs py-1.5" placeholder="Materia prima / ingrediente" value={row.materia} onChange={e => setMpRows(r => r.map((x,j) => j===i ? {...x, materia: e.target.value} : x))} />
                          <input className="col-span-1 sm:col-span-3 input-field text-xs py-1.5" placeholder="Proveedor" value={row.proveedor} onChange={e => setMpRows(r => r.map((x,j) => j===i ? {...x, proveedor: e.target.value} : x))} />
                          <input className="col-span-1 sm:col-span-2 input-field text-xs py-1.5" placeholder="Lote" value={row.lote} onChange={e => setMpRows(r => r.map((x,j) => j===i ? {...x, lote: e.target.value} : x))} />
                          <input className="col-span-1 sm:col-span-2 input-field text-xs py-1.5" placeholder="Cantidad" value={row.cantidad} onChange={e => setMpRows(r => r.map((x,j) => j===i ? {...x, cantidad: e.target.value} : x))} />
                          <button type="button" onClick={() => setMpRows(r => r.length > 1 ? r.filter((_,j) => j!==i) : r)} className="col-span-1 text-red-400 hover:text-red-600 text-xs font-bold text-center">✕</button>
                        </div>
                      ))}
                    </div>
                  </div>
                  {/* Control de proceso y PCC - tabla dinámica */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="label text-xs mb-0">Control de proceso y PCC (Puntos Críticos de Control)</label>
                      <button type="button" onClick={() => setPccRows(r => [...r, { hora: '', etapa: '', parametro: '', limite: '', valor: '', conforme: '' }])} className="text-xs text-violet-700 font-semibold hover:text-violet-900 flex items-center gap-1">+ Añadir fila</button>
                    </div>
                    <div className="space-y-1">
                      {/* Cabecera */}
                      <div className="hidden sm:grid grid-cols-12 gap-1 text-xs font-semibold text-gray-500 px-1">
                        <span className="col-span-1">Hora</span>
                        <span className="col-span-2">Etapa</span>
                        <span className="col-span-2">Parámetro</span>
                        <span className="col-span-2">Límite crítico</span>
                        <span className="col-span-2">Valor medido</span>
                        <span className="col-span-2">¿Conforme?</span>
                        <span className="col-span-1"></span>
                      </div>
                      {pccRows.map((row, i) => (
                        <div key={i} className="grid grid-cols-2 sm:grid-cols-12 gap-1 items-center">
                          <input className="col-span-1 sm:col-span-1 input-field text-xs py-1.5" placeholder="Hora" type="time" value={row.hora} onChange={e => setPccRows(r => r.map((x,j) => j===i ? {...x, hora: e.target.value} : x))} />
                          <input className="col-span-1 sm:col-span-2 input-field text-xs py-1.5" placeholder="Etapa" value={row.etapa} onChange={e => setPccRows(r => r.map((x,j) => j===i ? {...x, etapa: e.target.value} : x))} />
                          <input className="col-span-1 sm:col-span-2 input-field text-xs py-1.5" placeholder="Parámetro" value={row.parametro} onChange={e => setPccRows(r => r.map((x,j) => j===i ? {...x, parametro: e.target.value} : x))} />
                          <input className="col-span-1 sm:col-span-2 input-field text-xs py-1.5" placeholder="Límite" value={row.limite} onChange={e => setPccRows(r => r.map((x,j) => j===i ? {...x, limite: e.target.value} : x))} />
                          <input className="col-span-1 sm:col-span-2 input-field text-xs py-1.5" placeholder="Valor" value={row.valor} onChange={e => setPccRows(r => r.map((x,j) => j===i ? {...x, valor: e.target.value} : x))} />
                          <select className="col-span-1 sm:col-span-2 input-field text-xs py-1.5" value={row.conforme} onChange={e => setPccRows(r => r.map((x,j) => j===i ? {...x, conforme: e.target.value} : x))}>
                            <option value="">¿Conforme?</option>
                            <option value="✅ Sí">✅ Sí</option>
                            <option value="❌ No">❌ No</option>
                            <option value="N/A">N/A</option>
                          </select>
                          <button type="button" onClick={() => setPccRows(r => r.length > 1 ? r.filter((_,j) => j!==i) : r)} className="col-span-1 text-red-400 hover:text-red-600 text-xs font-bold text-center">✕</button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* FORMULARIO ACEITE DE FRITURA / FREIDORA - RD 1334/1999 */}
              {(equipos.find(e => e.id == form.equipoId)?.tipo === 'aceite' || equipos.find(e => e.id == form.equipoId)?.tipo === 'freidora') && (() => {
                const eq = equipos.find(e => e.id == form.equipoId)
                const metodo = form.metodoMedicionAceite || 'medidor'
                const polares = parseFloat(form.valorNumerico)
                const temp = parseFloat(form.temperatura)
                const polaresOk = !isNaN(polares) && polares <= 25
                const tempOk = !isNaN(temp) && temp <= 180
                // Observación visual
                const colorOk = form.colorAceite === 'claro'
                const turbidezOk = form.turbidezAceite === 'limpio'
                const olorOk = form.olorAceite === 'normal'
                const visualOk = colorOk && turbidezOk && olorOk
                const conforme = metodo === 'medidor'
                  ? (!isNaN(polares) ? polaresOk : true) && (!isNaN(temp) ? tempOk : true)
                  : visualOk
                return (
                <div className="space-y-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                  <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide">🫙 Control de Aceite de Fritura — RD 1334/1999</p>
                  
                  {/* Selector método de medición */}
                  <div>
                    <label className="label">Método de control *</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button"
                        onClick={() => setForm(f => ({...f, metodoMedicionAceite: 'medidor'}))}
                        className={`py-2.5 px-3 rounded-xl border-2 text-sm font-semibold transition-all flex flex-col items-center gap-1 ${
                          metodo === 'medidor' ? 'border-amber-500 bg-amber-500 text-white' : 'border-gray-200 text-gray-600 bg-white'
                        }`}>
                        <span className="text-lg">📊</span>
                        <span>Medidor digital</span>
                        <span className="text-xs opacity-75">Compuestos polares</span>
                      </button>
                      <button type="button"
                        onClick={() => setForm(f => ({...f, metodoMedicionAceite: 'visual'}))}
                        className={`py-2.5 px-3 rounded-xl border-2 text-sm font-semibold transition-all flex flex-col items-center gap-1 ${
                          metodo === 'visual' ? 'border-amber-500 bg-amber-500 text-white' : 'border-gray-200 text-gray-600 bg-white'
                        }`}>
                        <span className="text-lg">👁️</span>
                        <span>Observación visual</span>
                        <span className="text-xs opacity-75">Sin medidor</span>
                      </button>
                    </div>
                  </div>

                  {/* MÉTODO MEDIDOR DIGITAL */}
                  {metodo === 'medidor' && (<>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label">Compuestos polares (%)</label>
                        <input type="number" step="0.1" min="0" max="100"
                          value={form.valorNumerico ?? ''}
                          onChange={e => setForm(f => ({...f, valorNumerico: e.target.value}))}
                          className="input-field text-lg font-bold"
                          placeholder="Ej: 18" />
                        {!isNaN(polares) && (
                          polaresOk
                            ? <p className="text-green-600 text-xs mt-1 font-medium">✅ Dentro del límite (≤25%)</p>
                            : <p className="text-red-600 text-xs mt-1 font-bold">❌ SUPERA 25% — Cambio OBLIGATORIO</p>
                        )}
                      </div>
                      <div>
                        <label className="label">Temperatura (°C)</label>
                        <input type="number" step="0.1" min="0" max="250"
                          value={form.temperatura ?? ''}
                          onChange={e => setForm(f => ({...f, temperatura: e.target.value}))}
                          className="input-field text-lg font-bold"
                          placeholder="Ej: 175" />
                        {!isNaN(temp) && (
                          tempOk
                            ? <p className="text-green-600 text-xs mt-1 font-medium">✅ Temperatura correcta (≤180°C)</p>
                            : <p className="text-red-600 text-xs mt-1 font-bold">❌ SUPERA 180°C — Reducir temperatura</p>
                        )}
                      </div>
                    </div>
                    <div className="bg-amber-100 rounded-lg p-2 text-xs text-amber-800">
                      <strong>Referencia legal:</strong> Compuestos polares máx. 25% · Temperatura máx. 180°C · RD 1334/1999
                    </div>
                  </>)}

                  {/* MÉTODO OBSERVACIÓN VISUAL */}
                  {metodo === 'visual' && (<>
                    <div className="space-y-3">
                      {/* Color */}
                      <div>
                        <label className="label">Color del aceite</label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            {v:'claro', label:'Claro/Dorado', icon:'🟡', ok:true},
                            {v:'oscuro', label:'Oscuro/Marrón', icon:'🟤', ok:false},
                            {v:'negro', label:'Negro/Quemado', icon:'⚫', ok:false},
                          ].map(opt => (
                            <button key={opt.v} type="button"
                              onClick={() => setForm(f => ({...f, colorAceite: opt.v}))}
                              className={`py-2 px-2 rounded-xl border-2 text-xs font-semibold transition-all flex flex-col items-center gap-1 ${
                                form.colorAceite === opt.v
                                  ? opt.ok ? 'border-green-500 bg-green-50 text-green-700' : 'border-red-500 bg-red-50 text-red-700'
                                  : 'border-gray-200 text-gray-600 bg-white'
                              }`}>
                              <span className="text-lg">{opt.icon}</span>
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      {/* Turbidez */}
                      <div>
                        <label className="label">Turbidez / Aspecto</label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            {v:'limpio', label:'Limpio/Claro', icon:'✨', ok:true},
                            {v:'turbio', label:'Turbio', icon:'🌫️', ok:false},
                            {v:'espuma', label:'Con espuma', icon:'🫧', ok:false},
                          ].map(opt => (
                            <button key={opt.v} type="button"
                              onClick={() => setForm(f => ({...f, turbidezAceite: opt.v}))}
                              className={`py-2 px-2 rounded-xl border-2 text-xs font-semibold transition-all flex flex-col items-center gap-1 ${
                                form.turbidezAceite === opt.v
                                  ? opt.ok ? 'border-green-500 bg-green-50 text-green-700' : 'border-red-500 bg-red-50 text-red-700'
                                  : 'border-gray-200 text-gray-600 bg-white'
                              }`}>
                              <span className="text-lg">{opt.icon}</span>
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      {/* Olor */}
                      <div>
                        <label className="label">Olor</label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            {v:'normal', label:'Normal/Neutro', icon:'👃', ok:true},
                            {v:'rancio', label:'Rancio', icon:'🤢', ok:false},
                            {v:'quemado', label:'Quemado', icon:'🔥', ok:false},
                          ].map(opt => (
                            <button key={opt.v} type="button"
                              onClick={() => setForm(f => ({...f, olorAceite: opt.v}))}
                              className={`py-2 px-2 rounded-xl border-2 text-xs font-semibold transition-all flex flex-col items-center gap-1 ${
                                form.olorAceite === opt.v
                                  ? opt.ok ? 'border-green-500 bg-green-50 text-green-700' : 'border-red-500 bg-red-50 text-red-700'
                                  : 'border-gray-200 text-gray-600 bg-white'
                              }`}>
                              <span className="text-lg">{opt.icon}</span>
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    {/* Resultado visual */}
                    {form.colorAceite && form.turbidezAceite && form.olorAceite && (
                      <div className={`rounded-xl p-3 text-sm font-bold text-center ${
                        visualOk ? 'bg-green-100 text-green-700 border border-green-300' : 'bg-red-100 text-red-700 border border-red-300'
                      }`}>
                        {visualOk
                          ? '✅ Aceite en buen estado — Apto para uso'
                          : '❌ Aceite en mal estado — Cambio OBLIGATORIO'}
                      </div>
                    )}
                    <div className="bg-amber-100 rounded-lg p-2 text-xs text-amber-800">
                      <strong>Criterios visuales:</strong> Color claro/dorado · Sin turbidez ni espuma · Sin olor rancio o quemado · RD 1334/1999
                    </div>
                  </>)}

                  {/* Estado automático */}
                  <div>
                    <label className="label">Estado del control</label>
                    <div className="flex gap-2">
                      {Object.entries(ESTADO_CONFIG).map(([k,v]) => (
                        <button key={k} type="button" onClick={() => setForm(f=>({...f,estado:k}))}
                          className={`flex-1 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${form.estado===k ? 'border-symbio-red bg-symbio-red text-white' : 'border-gray-200 text-gray-600'}`}>
                          {v.icon} {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div><label className="label">Observaciones</label>
                    <textarea value={form.observaciones||''} onChange={e=>setForm(f=>({...f,observaciones:e.target.value}))} rows={2} className="input-field resize-none" placeholder="Notas adicionales, acciones tomadas..." />
                  </div>
                </div>
                )
              })()}

              {/* FORMULARIO LAVAVAJILLAS */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'lavavajillas' && (() => {
                const tLavado = parseFloat(form.temperatura)
                const tAclarado = parseFloat(form.valorNumerico)
                const lavadoOk = !isNaN(tLavado) && tLavado >= 55
                const aclaradoOk = !isNaN(tAclarado) && tAclarado >= 82
                const conforme = lavadoOk && aclaradoOk
                return (
                <div className="space-y-3 p-3 bg-teal-50 rounded-lg border border-teal-200">
                  <p className="text-xs font-semibold text-teal-800 uppercase tracking-wide">🍽️ Control Lavavajillas — RD 3484/2000</p>
                  <div className="text-xs bg-teal-100 rounded p-2 text-teal-700">
                    ⚠️ Límite crítico: Lavado ≥ 55°C | Aclarado ≥ 82°C
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Temp. lavado (°C) *</label>
                      <input type="number" step="0.1" placeholder="55" value={form.temperatura||''} onChange={e=>setForm(f=>({...f,temperatura:e.target.value}))} className={`input-field text-sm ${form.temperatura ? (lavadoOk ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.temperatura && <p className={`text-xs mt-1 font-medium ${lavadoOk ? 'text-green-600' : 'text-red-600'}`}>{lavadoOk ? '✅ Correcto (≥ 55°C)' : '❌ Insuficiente (mín. 55°C)'}</p>}
                    </div>
                    <div>
                      <label className="label text-xs">Temp. aclarado (°C) *</label>
                      <input type="number" step="0.1" placeholder="82" value={form.valorNumerico||''} onChange={e=>setForm(f=>({...f,valorNumerico:e.target.value}))} className={`input-field text-sm ${form.valorNumerico ? (aclaradoOk ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.valorNumerico && <p className={`text-xs mt-1 font-medium ${aclaradoOk ? 'text-green-600' : 'text-red-600'}`}>{aclaradoOk ? '✅ Correcto (≥ 82°C)' : '❌ Insuficiente (mín. 82°C)'}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="label text-xs">Producto detergente / Dosis</label>
                    <input type="text" placeholder="Ej: Detergente X — 5ml/L" value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm" />
                  </div>
                  {(form.temperatura || form.valorNumerico) && (
                    <div className={`p-2 rounded text-xs font-semibold text-center ${conforme ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {conforme ? '✅ CONFORME — Temperaturas correctas' : '❌ NO CONFORME — Revisar temperaturas'}
                    </div>
                  )}
                </div>
                )
              })()}

              {/* FORMULARIO RECEPCIÓN DE MERCANCÍAS */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'recepcion' && (() => {
                const temp = parseFloat(form.temperatura)
                const esRefrig = form.superficieZona?.toLowerCase().includes('refrig') || form.superficieZona?.toLowerCase().includes('fresc')
                const esCongelado = form.superficieZona?.toLowerCase().includes('congel')
                const tempOk = isNaN(temp) || (esCongelado ? temp <= -18 : temp <= 5)
                return (
                <div className="space-y-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                  <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide">📦 Recepción de Mercancías — CE 852/2004</p>
                  <div className="text-xs bg-amber-100 rounded p-2 text-amber-700">
                    ⚠️ Refrigerados: ≤ 5°C | Congelados: ≤ -18°C | Verificar etiquetado y fechas
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Producto / Proveedor *</label>
                      <input type="text" placeholder="Ej: Pescado fresco — Proveedor X" value={form.nombreItem||''} onChange={e=>setForm(f=>({...f,nombreItem:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Temperatura recepción (°C)</label>
                      <input type="number" step="0.1" placeholder="Ej: 4" value={form.temperatura||''} onChange={e=>setForm(f=>({...f,temperatura:e.target.value}))} className={`input-field text-sm ${form.temperatura ? (tempOk ? 'border-green-400 bg-green-50' : 'border-red-400 bg-red-50') : ''}`} />
                      {form.temperatura && <p className={`text-xs mt-1 font-medium ${tempOk ? 'text-green-600' : 'text-red-600'}`}>{tempOk ? '✅ Temperatura correcta' : '❌ Temperatura fuera de rango'}</p>}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Estado del envase</label>
                      <select value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar...</option>
                        <option value="Correcto — envase íntegro">✅ Correcto — envase íntegro</option>
                        <option value="Defectuoso — envase dañado">❌ Defectuoso — envase dañado</option>
                        <option value="Aceptable con reservas">⚠️ Aceptable con reservas</option>
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs">Etiquetado / Caducidad</label>
                      <select value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar...</option>
                        <option value="Correcto — etiquetado completo y vigente">✅ Correcto y vigente</option>
                        <option value="Incorrecto — etiquetado incompleto">❌ Etiquetado incompleto</option>
                        <option value="Caducado — rechazado">❌ Caducado — rechazado</option>
                      </select>
                    </div>
                  </div>
                </div>
                )
              })()}

              {/* FORMULARIO FORMACIÓN DE PERSONAL */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'personal' && (
                <div className="space-y-3 p-3 bg-pink-50 rounded-lg border border-pink-200">
                  <p className="text-xs font-semibold text-pink-800 uppercase tracking-wide">👤 Formación de Personal — CE 852/2004 Art.4</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Nombre del formador *</label>
                      <input type="text" placeholder="Nombre y apellidos" value={form.superficieZona||''} onChange={e=>setForm(f=>({...f,superficieZona:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Empresa / Organismo formador</label>
                      <input type="text" placeholder="Empresa u organismo formador" value={form.puntoMedicion||''} onChange={e=>setForm(f=>({...f,puntoMedicion:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">CIF / NIF empresa formadora</label>
                      <input type="text" placeholder="B12345678" value={form.formadorCif||''} onChange={e=>setForm(f=>({...f,formadorCif:e.target.value}))} className="input-field text-sm" />
                    </div>
                    <div>
                      <label className="label text-xs">Dirección empresa formadora</label>
                      <input type="text" placeholder="Calle, ciudad..." value={form.formadorDireccion||''} onChange={e=>setForm(f=>({...f,formadorDireccion:e.target.value}))} className="input-field text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="label text-xs">Lugar de formación</label>
                    <input type="text" placeholder="Ej: Sala de reuniones, Cocina..." value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm" />
                  </div>
                  <div>
                    <label className="label text-xs">Contenido de la formación</label>
                    <input type="text" placeholder="Ej: Higiene alimentaria, APPCC, Alérgenos..." value={form.verificadoPor||''} onChange={e=>setForm(f=>({...f,verificadoPor:e.target.value}))} className="input-field text-sm" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="label text-xs mb-0">Asistentes</label>
                      <button type="button" onClick={() => {
                        const current = form.productoLimpieza ? JSON.parse(form.productoLimpieza) : []
                        const arr = [...current, {nombre:'',dni:'',apto:''}]
                        setForm(f=>({...f, productoLimpieza: JSON.stringify(arr)}))
                      }} className="text-xs text-symbio-red font-semibold">+ Añadir</button>
                    </div>
                    {(form.productoLimpieza ? JSON.parse(form.productoLimpieza) : [{nombre:'',dni:'',apto:''}]).map((a,i,arr) => (
                      <div key={i} className="flex gap-1 mb-1 flex-wrap">
                        <input type="text" placeholder="Nombre" value={a.nombre||''} onChange={e=>{const na=[...arr];na[i]={...na[i],nombre:e.target.value};setForm(f=>({...f,productoLimpieza:JSON.stringify(na)}))}} className="input-field text-xs flex-1 min-w-0" style={{minWidth:'100px'}} />
                        <input type="text" placeholder="DNI" value={a.dni||''} onChange={e=>{const na=[...arr];na[i]={...na[i],dni:e.target.value};setForm(f=>({...f,productoLimpieza:JSON.stringify(na)}))}} className="input-field text-xs w-24" />
                        <select value={a.apto||''} onChange={e=>{const na=[...arr];na[i]={...na[i],apto:e.target.value};setForm(f=>({...f,productoLimpieza:JSON.stringify(na)}))}} className="input-field text-xs w-24">
                          <option value="">-</option>
                          <option value="Apto">✅ Apto</option>
                          <option value="No apto">❌ No apto</option>
                        </select>
                        <button type="button" onClick={()=>{const na=arr.filter((_,j)=>j!==i);setForm(f=>({...f,productoLimpieza:JSON.stringify(na)}))}} className="text-red-400 text-xs px-1">✕</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FORMULARIO CONTROL DE PLAGAS */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'plaga' && (() => {
                const trampasOk = form.superficieZona === 'Sí'
                const ausenciaOk = form.productoLimpieza === 'Sí'
                const conforme = trampasOk && ausenciaOk
                return (
                <div className="space-y-3 p-3 bg-purple-50 rounded-lg border border-purple-200">
                  <p className="text-xs font-semibold text-purple-800 uppercase tracking-wide">🐛 Control de Plagas — RD 3484/2000</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Revisión trampas y cebos</label>
                      <select value={form.superficieZona||''} onChange={e=>setForm(f=>({...f,superficieZona:e.target.value}))} className={`input-field text-sm ${form.superficieZona ? (trampasOk ? 'border-green-400' : 'border-red-400') : ''}`}>
                        <option value="">Seleccionar...</option>
                        <option value="Sí">✅ Sí — trampas en buen estado</option>
                        <option value="No">❌ No — revisar trampas</option>
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs">Ausencia de evidencias</label>
                      <select value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className={`input-field text-sm ${form.productoLimpieza ? (ausenciaOk ? 'border-green-400' : 'border-red-400') : ''}`}>
                        <option value="">Seleccionar...</option>
                        <option value="Sí">✅ Sí — sin evidencias de plagas</option>
                        <option value="No">❌ No — evidencias detectadas</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="label text-xs">Empresa de control de plagas</label>
                    <input type="text" placeholder="Nombre empresa autorizada" value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm" />
                  </div>
                  {(form.superficieZona || form.productoLimpieza) && (
                    <div className={`p-2 rounded text-xs font-semibold text-center ${conforme ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {conforme ? '✅ CONFORME — Sin evidencias de plagas' : '❌ NO CONFORME — Notificar a empresa autorizada y registrar incidencia'}
                    </div>
                  )}
                  {!conforme && (form.superficieZona === 'No' || form.productoLimpieza === 'No') && (
                    <div>
                      <label className="label text-xs text-red-600">⚠️ Descripción de la incidencia *</label>
                      <textarea value={form.verificadoPor||''} onChange={e=>setForm(f=>({...f,verificadoPor:e.target.value}))} rows={2} className="input-field resize-none text-sm border-red-300" placeholder="Describir evidencias encontradas y acciones tomadas..." />
                    </div>
                  )}
                </div>
                )
              })()}

              {['superficie','utensilio','lavavajillas','freidora','horno','plancha','otro'].includes(equipos.find(e => e.id == form.equipoId)?.tipo) && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-3 space-y-3">
                  <p className="text-xs font-bold text-green-800">🧹 Datos de limpieza</p>
                  {/* Selector de superficie específica */}
                  {['superficie'].includes(equipos.find(e => e.id == form.equipoId)?.tipo) && (
                    <div>
                      <label className="label text-xs">Superficie / Zona limpiada *</label>
                      <select value={form.superficieZona||''} onChange={e=>setForm(f=>({...f,superficieZona:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar superficie...</option>
                        <optgroup label="Superficies de trabajo">
                          <option value="Mesa de trabajo 1">Mesa de trabajo 1</option>
                          <option value="Mesa de trabajo 2">Mesa de trabajo 2</option>
                          <option value="Mesa de trabajo 3">Mesa de trabajo 3</option>
                          <option value="Tabla de corte">Tabla de corte</option>
                          <option value="Encimera cocina">Encimera cocina</option>
                        </optgroup>
                        <optgroup label="Equipos de frío">
                          <option value="Nevera 1 (interior)">Nevera 1 (interior)</option>
                          <option value="Nevera 2 (interior)">Nevera 2 (interior)</option>
                          <option value="Congelador (interior)">Congelador (interior)</option>
                          <option value="Cámara frigorífica (interior)">Cámara frigorífica (interior)</option>
                        </optgroup>
                        <optgroup label="Suelos y paredes">
                          <option value="Suelo cocina">Suelo cocina</option>
                          <option value="Suelo zona fría">Suelo zona fría</option>
                          <option value="Suelo almacén">Suelo almacén</option>
                          <option value="Paredes cocina">Paredes cocina</option>
                          <option value="Azulejos zona cocción">Azulejos zona cocción</option>
                        </optgroup>
                        <optgroup label="Desagües y ventilación">
                          <option value="Sumidero cocina">Sumidero cocina</option>
                          <option value="Sumidero zona fría">Sumidero zona fría</option>
                          <option value="Sumidero almacén">Sumidero almacén</option>
                          <option value="Ventana cocina">Ventana cocina</option>
                          <option value="Ventana almacén">Ventana almacén</option>
                          <option value="Rejilla ventilación">Rejilla ventilación</option>
                        </optgroup>
                        <optgroup label="Otros">
                          <option value="Fregadero">Fregadero</option>
                          <option value="Grifo y zona de lavado">Grifo y zona de lavado</option>
                          <option value="Campana extractora (exterior)">Campana extractora (exterior)</option>
                          <option value="Zona de emplatado">Zona de emplatado</option>
                          <option value="Cubo de basura">Cubo de basura</option>
                          <option value="Zona de residuos">Zona de residuos</option>
                          <option value="Otra superficie">Otra superficie</option>
                        </optgroup>
                      </select>
                    </div>
                  )}
                  {/* Selector de equipo específico */}
                  {['utensilio','freidora','horno','plancha','otro'].includes(equipos.find(e => e.id == form.equipoId)?.tipo) && (
                    <div>
                      <label className="label text-xs">Equipo / Utensilio limpiado *</label>
                      <select value={form.superficieZona||''} onChange={e=>setForm(f=>({...f,superficieZona:e.target.value}))} className="input-field text-sm">
                        <option value="">Seleccionar equipo...</option>
                        <optgroup label="Freidoras">
                          <option value="Freidora 1 (cuba)">Freidora 1 (cuba)</option>
                          <option value="Freidora 1 (exterior)">Freidora 1 (exterior)</option>
                          <option value="Freidora 2 (cuba)">Freidora 2 (cuba)</option>
                          <option value="Freidora 2 (exterior)">Freidora 2 (exterior)</option>
                        </optgroup>
                        <optgroup label="Hornos">
                          <option value="Horno 1 (interior)">Horno 1 (interior)</option>
                          <option value="Horno 1 (exterior)">Horno 1 (exterior)</option>
                          <option value="Horno 2 (interior)">Horno 2 (interior)</option>
                          <option value="Horno 2 (exterior)">Horno 2 (exterior)</option>
                          <option value="Horno de convección">Horno de convección</option>
                          <option value="Horno de pizza">Horno de pizza</option>
                        </optgroup>
                        <optgroup label="Equipos de cocción">
                          <option value="Plancha 1">Plancha 1</option>
                          <option value="Plancha 2">Plancha 2</option>
                          <option value="Parrilla">Parrilla</option>
                          <option value="Salamandra">Salamandra</option>
                          <option value="Microondas">Microondas</option>
                          <option value="Baño María">Baño María</option>
                          <option value="Cocina de gas (quemadores)">Cocina de gas (quemadores)</option>
                          <option value="Cocina de inducción">Cocina de inducción</option>
                          <option value="Wok">Wok</option>
                        </optgroup>
                        <optgroup label="Equipos de extracción">
                          <option value="Campana extractora (filtros)">Campana extractora (filtros)</option>
                          <option value="Campana extractora (interior)">Campana extractora (interior)</option>
                          <option value="Campana extractora (exterior)">Campana extractora (exterior)</option>
                          <option value="Filtros de campana">Filtros de campana</option>
                          <option value="Extractor de humos">Extractor de humos</option>
                        </optgroup>
                        <optgroup label="Utensilios">
                          <option value="Cuchillos y utensilios de corte">Cuchillos y utensilios de corte</option>
                          <option value="Ollas y cazuelas">Ollas y cazuelas</option>
                          <option value="Sartenes">Sartenes</option>
                          <option value="Bandejas GN">Bandejas GN</option>
                          <option value="Coladores y escurridores">Coladores y escurridores</option>
                          <option value="Batidora/Thermomix">Batidora/Thermomix</option>
                          <option value="Cortadora de fiambres">Cortadora de fiambres</option>
                          <option value="Otro utensilio">Otro utensilio</option>
                        </optgroup>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="label text-xs">Producto de limpieza utilizado</label>
                    <input type="text" value={form.productoLimpieza||''} onChange={e=>setForm(f=>({...f,productoLimpieza:e.target.value}))} className="input-field text-sm" placeholder="Ej: Desengrasante X, Desinfectante Y..." />
                  </div>
                  <div>
                    <label className="label text-xs">Método de aplicación</label>
                    <select value={form.metodoLimpieza||''} onChange={e=>setForm(f=>({...f,metodoLimpieza:e.target.value}))} className="input-field text-sm">
                      <option value="">Seleccionar método...</option>
                      <option value="Fregado manual">Fregado manual</option>
                      <option value="Fregado mecánico">Fregado mecánico</option>
                      <option value="Pulverización">Pulverización</option>
                      <option value="Inmersión">Inmersión</option>
                      <option value="Espuma">Espuma</option>
                      <option value="Vapor">Vapor</option>
                      <option value="Lavavajillas">Lavavajillas</option>
                    </select>
                  </div>
                  <div>
                    <label className="label text-xs">Verificado por (supervisor)</label>
                    <input type="text" value={form.verificadoPor||''} onChange={e=>setForm(f=>({...f,verificadoPor:e.target.value}))} className="input-field text-sm" placeholder="Nombre del supervisor que verifica..." />
                  </div>
                </div>
              )}
              {/* Campo temperatura para lavavajillas */}
              {equipos.find(e => e.id == form.equipoId)?.tipo === 'lavavajillas' && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800">
                  <p className="font-bold">🍽️ Lavavajillas profesional — Referencia</p>
                  <p>✅ Temperatura lavado: 60-65°C</p>
                  <p>✅ Temperatura aclarado: 82-85°C</p>
                  <p>✅ Verificar dosificación detergente y abrillantador</p>
                  <p>✅ Limpiar filtros diariamente</p>
                  <p>📋 Reglamento CE 852/2004</p>
                </div>
              )}
              {form.estado === 'incidencia' && (
                <div className="bg-red-50 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold text-red-700">Acción correctora (obligatoria en incidencias)</p>
                  <textarea value={form.accionCorrectora||''} onChange={e=>setForm(f=>({...f,accionCorrectora:e.target.value}))} rows={2} className="input-field resize-none" placeholder="Describe la acción tomada..." />
                  <div><label className="label text-xs">Fecha acción</label><input type="date" value={form.accionFecha||''} onChange={e=>setForm(f=>({...f,accionFecha:e.target.value}))} className="input-field" /></div>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : '✍️ Firmar y guardar'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
