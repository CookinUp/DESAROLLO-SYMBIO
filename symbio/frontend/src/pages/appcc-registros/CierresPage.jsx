import { useState, useEffect } from 'react'
import { FileText, Lock, Unlock, ArrowLeft, Download, CheckCircle, AlertTriangle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import useAuthStore from '../../hooks/useAuthStore'

export default function CierresPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [cierres, setCierres] = useState([])
  const [restaurantes, setRestaurantes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [filterRest, setFilterRest] = useState('')
  const isAdmin = ['admin','superadmin'].includes(user?.role)
  const isChef = user?.role === 'chef'

  const load = async () => {
    setLoading(true)
    // Cargar cierres
    try {
      const r1 = await api.get('/appcc-registros/cierres')
      setCierres(r1.data.cierres || [])
    } catch(e) { console.error('Error cierres:', e) }
    // Cargar restaurantes por separado
    try {
      const r2 = await api.get('/appcc-registros/restaurantes-appcc')
      const rests = r2.data.restaurants || []
      console.log('Restaurantes en load:', rests.length)
      setRestaurantes(rests)
    } catch(e) {
      console.error('Error restaurantes:', e)
      // Fallback: intentar con debug-cierres
      try {
        const r3 = await api.get('/appcc-registros/debug-cierres')
        setRestaurantes(r3.data.restaurants || [])
        console.log('Restaurantes desde debug-cierres:', r3.data.restaurants?.length)
      } catch(e2) { console.error('Error fallback:', e2) }
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const cerrarMes = async () => {
    if (!form.restaurantId || !form.mes) { toast.error('Selecciona restaurante y mes'); return }
    setSaving(true)
    try {
      const r = await api.post('/appcc-registros/cierres', form)
      toast.success(`Mes cerrado: ${r.data.data?.total || 0} registros, ${r.data.data?.pct || 0}% cumplimiento`)
      setModal(null)
      load()
    } catch (e) { toast.error(e.response?.data?.error || 'Error') }
    finally { setSaving(false) }
  }

  const reabrir = async (id) => {
    if (!confirm('¿Reabrir este mes? Se podrán añadir registros de nuevo.')) return
    try {
      await api.delete(`/appcc-registros/cierres?id=${id}`)
      toast.success('Mes reabierto')
      load()
    } catch (e) { toast.error(e.response?.data?.error || 'Error') }
  }

  const exportPdf = (cierre) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/appcc-registros/cierre-pdf?restaurant_id=${cierre.restaurant_id}&mes=${cierre.mes_anio}&token=${encodeURIComponent(token)}`, '_blank')
  }

  const filtered = filterRest ? cierres.filter(c => c.restaurant_id == filterRest) : cierres

  // Mes actual para sugerir cierre
  const mesActual = new Date().toISOString().slice(0,7)
  const mesAnterior = new Date(new Date().setMonth(new Date().getMonth()-1)).toISOString().slice(0,7)

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" onClick={() => navigate('/dashboard/appcc-registros')} className="btn-secondary btn-sm"><ArrowLeft size={14} />Volver</button>
        <h2 className="text-xl font-bold flex-1">Cierres mensuales</h2>
        {(isAdmin || isChef) && (
          <button type="button" onClick={async () => {
            setForm({ mes: mesAnterior, restaurantId: user?.restaurantId || '' })
            setModal('cerrar')
            // Cargar restaurantes al abrir el modal
            try {
              const r = await api.get('/appcc-registros/restaurantes-appcc')
              console.log('Restaurantes cargados al abrir modal:', r.data)
              setRestaurantes(r.data.restaurants || [])
            } catch(e) { console.error('Error cargando restaurantes:', e) }
          }} className="btn-primary btn-sm"><Lock size={14} />Cerrar mes</button>
        )}
      </div>

      {restaurantes.length > 1 && (
        <select value={filterRest} onChange={e => setFilterRest(e.target.value)} className="input-field max-w-xs">
          <option value="">Todos los restaurantes</option>
          {restaurantes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      )}

      {loading ? <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div> : (
        filtered.length === 0 ? (
          <div className="card text-center py-12">
            <FileText size={32} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">Sin cierres mensuales</p>
            <p className="text-xs text-gray-400 mt-1">Cierra el mes para generar el informe PDF</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(c => {
              const pct = parseFloat(c.porcentaje_cumplimiento)
              const color = pct >= 90 ? 'text-green-600' : pct >= 70 ? 'text-amber-600' : 'text-red-600'
              const bgColor = pct >= 90 ? 'bg-green-50 border-green-200' : pct >= 70 ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'
              return (
                <div key={c.id} className={`card border ${bgColor}`}>
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Lock size={16} className="text-gray-500" />
                        <p className="font-bold">{c.restaurant_name} — {c.mes_anio}</p>
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-xs text-gray-500 flex-wrap">
                        <span>{c.total_registros} registros</span>
                        <span className="text-green-600">✓ {c.registros_correctos} correctos</span>
                        {c.registros_incidencias > 0 && <span className="text-red-600">⚠ {c.registros_incidencias} incidencias</span>}
                        <span className={`font-bold ${color}`}>{pct}% cumplimiento</span>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">Cerrado por {c.cerrado_por_nombre} el {new Date(c.cerrado_at).toLocaleDateString('es-ES')}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => exportPdf(c)} className="btn-secondary btn-sm"><Download size={13} />PDF</button>
                      {isAdmin && <button type="button" onClick={() => reabrir(c.id)} className="btn-outline btn-sm text-xs"><Unlock size={13} />Reabrir</button>}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      )}

      {modal === 'cerrar' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setModal(null)}>
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg flex items-center gap-2"><Lock size={18} className="text-symbio-red" />Cerrar mes</h3>
              <button type="button" onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">
                <strong>⚠️ Atención:</strong> Al cerrar el mes no se podrán añadir más registros para ese período. Esta acción es reversible solo por el administrador.
              </div>
              <div><label className="label">Restaurante *</label>
                <select value={form.restaurantId||''} onChange={e=>setForm(f=>({...f,restaurantId:e.target.value}))} className="input-field">
                  <option value="">Seleccionar...</option>
                  {restaurantes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div><label className="label">Mes a cerrar *</label>
                <input type="month" value={form.mes||''} onChange={e=>setForm(f=>({...f,mes:e.target.value}))} className="input-field" max={mesActual} />
              </div>
              <div><label className="label">Notas del cierre</label><textarea value={form.notas||''} onChange={e=>setForm(f=>({...f,notas:e.target.value}))} rows={2} className="input-field resize-none" placeholder="Observaciones generales del mes..." /></div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="button" onClick={cerrarMes} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : <><Lock size={14} />Cerrar mes</>}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
