import { useState, useEffect } from 'react'
import { Thermometer, Plus, Edit2, Trash2, QrCode, ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import useAuthStore from '../../hooks/useAuthStore'

const TIPOS = {
  camara_refrigerada: { label: 'Cámara frigorífica', color: 'bg-blue-100 text-blue-700', icon: '🧊' },
  camara_congelacion: { label: 'Cámara congelación', color: 'bg-indigo-100 text-indigo-700', icon: '❄️' },
  freidora: { label: 'Freidora', color: 'bg-orange-100 text-orange-700', icon: '🍳' },
  bano_maria: { label: 'Baño María', color: 'bg-yellow-100 text-yellow-700', icon: '♨️' },
  abatidor: { label: 'Abatidor', color: 'bg-cyan-100 text-cyan-700', icon: '🌡️' },
  horno: { label: 'Horno', color: 'bg-red-100 text-red-700', icon: '🔥' },
  plancha: { label: 'Plancha', color: 'bg-red-100 text-red-700', icon: '🔥' },
  agua: { label: 'Agua', color: 'bg-blue-100 text-blue-700', icon: '💧' },
  superficie: { label: 'Superficie/Limpieza', color: 'bg-green-100 text-green-700', icon: '🧹' },
  utensilio: { label: 'Utensilios', color: 'bg-green-100 text-green-700', icon: '🍴' },
  aceite: { label: 'Aceite fritura', color: 'bg-yellow-100 text-yellow-700', icon: '🫙' },
  plaga: { label: 'Control plagas', color: 'bg-purple-100 text-purple-700', icon: '🐛' },
  personal: { label: 'Personal', color: 'bg-pink-100 text-pink-700', icon: '👤' },
  trazabilidad: { label: 'Trazabilidad', color: 'bg-gray-100 text-gray-700', icon: '📋' },
  agua_cloro: { label: 'Control cloro agua', color: 'bg-blue-100 text-blue-700', icon: '🧪' },
  lavavajillas: { label: 'Lavavajillas', color: 'bg-teal-100 text-teal-700', icon: '🍽️' },
  recepcion: { label: 'Recepción mercancías', color: 'bg-amber-100 text-amber-700', icon: '📦' },
  servicio: { label: 'Control servicio', color: 'bg-rose-100 text-rose-700', icon: '🍽️' },
  otro: { label: 'Otro', color: 'bg-gray-100 text-gray-700', icon: '📌' },
  anisakis: { label: 'Control Anisakis', color: 'bg-blue-100 text-blue-700', icon: '🐟' },
  desinfeccion_verduras: { label: 'Desinfección Verduras', color: 'bg-green-100 text-green-700', icon: '🥬' },
  trazabilidad: { label: 'Trazabilidad', color: 'bg-slate-100 text-slate-700', icon: '📋' },
  produccion: { label: 'Control Producción', color: 'bg-violet-100 text-violet-700', icon: '🏭' },
}

const PERIODICIDADES = ['diaria','semanal','quincenal','mensual','trimestral','anual','a_demanda']

export default function EquiposPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [equipos, setEquipos] = useState([])
  const [restaurantes, setRestaurantes] = useState([])
  const [plantillas, setPlantillas] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [filterRest, setFilterRest] = useState('')
  const isAdmin = ['admin','superadmin'].includes(user?.role)
  const isChef = user?.role === 'chef'

  useEffect(() => {
    Promise.all([
      api.get('/appcc-registros/equipos').then(r => setEquipos(r.data.equipos || [])),
      api.get('/appcc-registros/restaurantes-appcc').then(r => setRestaurantes(r.data.restaurants || [])),
      api.get('/appcc-registros/plantillas').then(r => { const p = r.data.plantillas || []; const unique = p.filter((x,i,a) => a.findIndex(y => y.id === x.id) === i); setPlantillas(unique) }),
    ]).finally(() => setLoading(false))
  }, [])

  const openCreate = () => {
    const defaultRestId = user?.restaurantId || (restaurantes.length > 0 ? restaurantes[0].id : '')
    setForm({ tipo: 'camara_refrigerada', periodicidad: 'diaria', restaurantId: defaultRestId })
    setModal('create')
  }

  const openEdit = (eq) => {
    setForm({ ...eq, restaurantId: eq.restaurant_id, temperaturaMin: eq.temperatura_min, temperaturaMax: eq.temperatura_max, horaControl: eq.hora_control })
    setModal('edit')
  }

  const applyPlantilla = (p) => {
    setForm(f => ({ ...f, nombre: p.nombre, tipo: p.tipo, temperaturaMin: p.temperatura_min, temperaturaMax: p.temperatura_max, periodicidad: p.periodicidad, descripcion: p.descripcion }))
  }

  const save = async () => {
    if (!form.nombre) { toast.error('Nombre requerido'); return }
    if (!form.restaurantId && restaurantes.length > 0) {
      setForm(f => ({ ...f, restaurantId: restaurantes[0].id }))
    }
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/appcc-registros/equipos', form)
        toast.success('Equipo creado')
      } else {
        await api.put(`/appcc-registros/equipos?id=${form.id}`, form)
        toast.success('Equipo actualizado')
      }
      setModal(null)
      const r = await api.get('/appcc-registros/equipos')
      setEquipos(r.data.equipos || [])
    } catch (e) { toast.error(e.response?.data?.error || 'Error') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este equipo?')) return
    try {
      await api.delete(`/appcc-registros/equipos?id=${id}`)
      setEquipos(e => e.filter(x => x.id !== id))
      toast.success('Equipo eliminado')
    } catch { toast.error('Error') }
  }

  const filtered = filterRest ? equipos.filter(e => e.restaurant_id == filterRest) : equipos

  if (loading) return <div className="flex justify-center py-20"><div className="spinner w-10 h-10" /></div>

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" onClick={() => navigate('/dashboard/appcc-registros')} className="btn-secondary btn-sm"><ArrowLeft size={14} />Volver</button>
        <h2 className="text-xl font-bold flex-1">Equipos y elementos de control</h2>
        {(isAdmin || isChef) && (
          <button type="button" onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo equipo</button>
        )}
      </div>

      {isAdmin && restaurantes.length > 1 && (
        <select value={filterRest} onChange={e => setFilterRest(e.target.value)} className="input-field max-w-xs">
          <option value="">Todos los restaurantes</option>
          {restaurantes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      )}

      {filtered.length === 0 ? (
        <div className="card text-center py-12">
          <Thermometer size={32} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500">Sin equipos configurados</p>
          <p className="text-xs text-gray-400 mt-1">Crea equipos o usa las plantillas predefinidas</p>
          {(isAdmin || isChef) && plantillas.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold mb-2">Plantillas disponibles:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {plantillas.slice(0,5).map(p => (
                  <button key={p.id} type="button" onClick={() => { setForm({ tipo: p.tipo, nombre: p.nombre, temperaturaMin: p.temperatura_min, temperaturaMax: p.temperatura_max, periodicidad: p.periodicidad, restaurantId: user?.restaurantId || '' }); setModal('create') }} className="btn-outline btn-sm text-xs">{p.nombre}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map(eq => {
            const tipo = TIPOS[eq.tipo] || TIPOS.otro
            return (
              <div key={eq.id} className="card space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-lg">{tipo.icon}</span>
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{eq.nombre}</p>
                      <span className={`badge text-xs ${tipo.color}`}>{tipo.label}</span>
                    </div>
                  </div>
                  {(isAdmin || isChef) && (
                    <div className="flex gap-1 flex-shrink-0">
                      <button type="button" onClick={() => openEdit(eq)} className="text-gray-400 hover:text-symbio-red p-1"><Edit2 size={13} /></button>
                      {isAdmin && <button type="button" onClick={() => del(eq.id)} className="text-gray-400 hover:text-red-500 p-1"><Trash2 size={13} /></button>}
                    </div>
                  )}
                </div>
                {eq.restaurant_name && <p className="text-xs text-gray-400">{eq.restaurant_name}</p>}
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  {(eq.temperatura_min !== null || eq.temperatura_max !== null) && (
                    <span>🌡️ {eq.temperatura_min ?? '?'}°C / {eq.temperatura_max ?? '?'}°C</span>
                  )}
                  <span className="capitalize">📅 {eq.periodicidad}</span>
                </div>
                {eq.qr_code && (
                  <div className="flex items-center gap-1 text-xs text-gray-400">
                    <QrCode size={11} />{eq.qr_code}
                  </div>
                )}
                <button type="button" onClick={() => navigate(`/dashboard/appcc-registros/registros?equipo_id=${eq.id}`)} className="btn-primary btn-sm w-full text-xs">Registrar control</button>
              </div>
            )
          })}
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto" onClick={() => setModal(null)}>
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-lg my-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">{modal === 'create' ? 'Nuevo equipo' : 'Editar equipo'}</h3>
              <button type="button" onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
              {modal === 'create' && plantillas.length > 0 && (
                <div>
                  <label className="label text-xs">Usar plantilla</label>
                  <select onChange={e => { const p = plantillas.find(x => x.id == e.target.value); if(p) applyPlantilla(p) }} className="input-field text-sm">
                    <option value="">Seleccionar plantilla...</option>
                    {plantillas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </div>
              )}
              <div><label className="label">Nombre *</label><input value={form.nombre||''} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))} className="input-field" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Tipo</label>
                  <select value={form.tipo||''} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))} className="input-field">
                    <option value="">Seleccionar tipo...</option>
                    {Object.entries(TIPOS).map(([k,v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
                  </select>
                </div>
                <div><label className="label">Periodicidad</label>
                  <select value={form.periodicidad||'diaria'} onChange={e=>setForm(f=>({...f,periodicidad:e.target.value}))} className="input-field">
                    {PERIODICIDADES.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
              </div>
              {/* Campos de temperatura solo para equipos que la requieren */}
              {['camara_refrigerada','camara_congelacion','freidora','bano_maria','abatidor','horno','plancha','servicio'].includes(form.tipo) && (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label">Temp. mín (°C)</label><input type="number" step="0.1" value={form.temperaturaMin??''} onChange={e=>setForm(f=>({...f,temperaturaMin:e.target.value}))} className="input-field" /></div>
                  <div><label className="label">Temp. máx (°C)</label><input type="number" step="0.1" value={form.temperaturaMax??''} onChange={e=>setForm(f=>({...f,temperaturaMax:e.target.value}))} className="input-field" /></div>
                </div>
              )}
              {/* Campo de rango para cloro en agua */}
              {form.tipo === 'agua_cloro' && (
                <div className="bg-blue-50 rounded-xl p-3 text-xs text-blue-700">
                  <p className="font-semibold">📋 Normativa RD 140/2003</p>
                  <p>Cloro residual libre: <strong>0.2 - 1.0 mg/L</strong></p>
                  <p>Medir en el punto de uso más alejado de la red</p>
                </div>
              )}
              {/* Info para aceite */}
              {form.tipo === 'aceite' && (
                <div className="bg-amber-50 rounded-xl p-3 text-xs text-amber-700">
                  <p className="font-semibold">📋 Normativa RD 1334/1999</p>
                  <p>Compuestos polares: <strong>máx 25%</strong></p>
                  <p>Temperatura máxima de fritura: <strong>180°C</strong></p>
                </div>
              )}
              {/* Info para recepción */}
              {form.tipo === 'recepcion' && (
                <div className="bg-green-50 rounded-xl p-3 text-xs text-green-700">
                  <p className="font-semibold">📋 Control en recepción</p>
                  <p>Refrigerados: ≤ 5°C | Congelados: ≤ -18°C</p>
                  <p>Verificar etiquetado, fechas y estado de envases</p>
                </div>
              )}
              <div><label className="label">Ubicación</label><input value={form.ubicacion||''} onChange={e=>setForm(f=>({...f,ubicacion:e.target.value}))} placeholder="Ej: Cocina fría, Zona de frío..." className="input-field" /></div>
              {isAdmin && restaurantes.length > 0 && (
                <div><label className="label">Restaurante *</label>
                  <select value={form.restaurantId||''} onChange={e=>setForm(f=>({...f,restaurantId:e.target.value}))} className="input-field">
                    <option value="">Seleccionar...</option>
                    {restaurantes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
              )}
              {!isAdmin && user?.restaurantId && (
                <div className="bg-symbio-beige rounded-xl p-3 text-sm">
                  <span className="text-gray-500">Restaurante: </span>
                  <strong>{restaurantes.find(r => r.id == user.restaurantId)?.name || 'Tu restaurante'}</strong>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
