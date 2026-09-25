import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, Printer, Star } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useBusinessClients, useRestaurants, fmtDate } from './useConsultoria'

const TIPO_COLORS = { presencial: 'badge-green', telematica: 'badge-blue', mixta: 'badge-yellow' }

export default function VisitasTab() {
  const [visitas, setVisitas] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [filterBc, setFilterBc] = useState('')
  const clients = useBusinessClients()
  const restaurants = useRestaurants()

  const load = async () => {
    setLoading(true)
    try {
      const params = filterBc ? `?business_client_id=${filterBc}` : ''
      const r = await api.get(`/consultoria/visitas${params}`)
      setVisitas(r.data.visitas || [])
    } catch { toast.error('Error cargando visitas') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterBc])

  const openCreate = () => {
    setForm({ fechaVisita: new Date().toISOString().split('T')[0], tipoVisita: 'presencial', valoracion: 5 })
    setModal('create')
  }

  const openEdit = async (id) => {
    try {
      const r = await api.get(`/consultoria/visitas/${id}`)
      const v = r.data.visita
      setForm({ ...v, businessClientId: v.business_client_id, restaurantId: v.restaurant_id, fechaVisita: v.fecha_visita, horaInicio: v.hora_inicio, horaFin: v.hora_fin, tipoVisita: v.tipo_visita, personasPresentes: v.personas_presentes, proximosPasos: v.proximos_pasos })
      setModal(id)
    } catch { toast.error('Error cargando visita') }
  }

  const save = async () => {
    if (!form.fechaVisita) { toast.error('La fecha es requerida'); return }
    setSaving(true)
    try {
      if (modal === 'create') await api.post('/consultoria/visitas', form)
      else await api.put(`/consultoria/visitas/${modal}`, form)
      toast.success(modal === 'create' ? 'Visita registrada' : 'Visita actualizada')
      setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar esta visita?')) return
    try { await api.delete(`/consultoria/visitas/${id}`); toast.success('Eliminada'); load() }
    catch { toast.error('Error eliminando') }
  }

  const printPdf = (id) => {
    const token = encodeURIComponent(localStorage.getItem('accessToken') || '')
    window.open(`/api/consultoria/visita-pdf/${id}?token=${token}`, '_blank')
  }

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select value={filterBc} onChange={e=>setFilterBc(e.target.value)} className="input-field text-sm w-48">
          <option value="">Todos los clientes</option>
          {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nueva visita</button>
      </div>

      {visitas.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border-2 border-dashed rounded-xl">Sin visitas registradas</div>
      ) : (
        <div className="space-y-3">
          {visitas.map(v => (
            <div key={v.id} className="card border border-gray-100">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-gray-400">{v.numero}</span>
                    <span className={`badge ${TIPO_COLORS[v.tipo_visita]}`}>{v.tipo_visita}</span>
                    {v.valoracion && <span className="text-yellow-500 text-xs">{'★'.repeat(v.valoracion)}</span>}
                  </div>
                  <p className="font-semibold text-sm">{fmtDate(v.fecha_visita)} {v.hora_inicio && `· ${v.hora_inicio}`}{v.hora_fin && ` - ${v.hora_fin}`}</p>
                  <p className="text-xs text-gray-500">{v.business_client_name||'—'} {v.restaurant_name && `· ${v.restaurant_name}`}</p>
                  {v.objetivos && <p className="text-xs text-gray-600 mt-1 line-clamp-2">{v.objetivos}</p>}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <button onClick={() => printPdf(v.id)} className="text-gray-400 hover:text-symbio-red btn-sm"><Printer size={13} /></button>
                  <button onClick={() => openEdit(v.id)} className="text-gray-400 hover:text-symbio-red"><Edit2 size={13} /></button>
                  <button onClick={() => del(v.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">{modal === 'create' ? 'Nueva visita de seguimiento' : `Editar visita ${form.numero}`}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Cliente</label>
                  <select value={form.businessClientId||''} onChange={e=>setForm(p=>({...p,businessClientId:e.target.value}))} className="input-field text-sm">
                    <option value="">— Sin cliente —</option>
                    {clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label className="label text-xs">Restaurante</label>
                  <select value={form.restaurantId||''} onChange={e=>setForm(p=>({...p,restaurantId:e.target.value}))} className="input-field text-sm">
                    <option value="">— Sin restaurante —</option>
                    {restaurants.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div><label className="label text-xs">Fecha visita *</label><input type="date" value={form.fechaVisita||''} onChange={e=>setForm(p=>({...p,fechaVisita:e.target.value}))} className="input-field text-sm" /></div>
                <div><label className="label text-xs">Tipo</label>
                  <select value={form.tipoVisita||'presencial'} onChange={e=>setForm(p=>({...p,tipoVisita:e.target.value}))} className="input-field text-sm">
                    <option value="presencial">Presencial</option>
                    <option value="telematica">Telemática</option>
                    <option value="mixta">Mixta</option>
                  </select>
                </div>
                <div><label className="label text-xs">Hora inicio</label><input type="time" value={form.horaInicio||''} onChange={e=>setForm(p=>({...p,horaInicio:e.target.value}))} className="input-field text-sm" /></div>
                <div><label className="label text-xs">Hora fin</label><input type="time" value={form.horaFin||''} onChange={e=>setForm(p=>({...p,horaFin:e.target.value}))} className="input-field text-sm" /></div>
              </div>
              <div><label className="label text-xs">Personas presentes</label><input value={form.personasPresentes||''} onChange={e=>setForm(p=>({...p,personasPresentes:e.target.value}))} className="input-field text-sm" placeholder="Rafa da Silva, Chef ejecutivo..." /></div>
              <div><label className="label text-xs">Objetivos de la visita</label><textarea value={form.objetivos||''} onChange={e=>setForm(p=>({...p,objetivos:e.target.value}))} rows={2} className="input-field text-sm resize-none" /></div>
              <div><label className="label text-xs">Observaciones</label><textarea value={form.observaciones||''} onChange={e=>setForm(p=>({...p,observaciones:e.target.value}))} rows={5} className="input-field text-sm resize-none" placeholder="Descripción detallada de lo observado durante la visita..." /></div>
              <div><label className="label text-xs">Conclusiones</label><textarea value={form.conclusiones||''} onChange={e=>setForm(p=>({...p,conclusiones:e.target.value}))} rows={3} className="input-field text-sm resize-none" /></div>
              <div><label className="label text-xs">Próximos pasos</label><textarea value={form.proximosPasos||''} onChange={e=>setForm(p=>({...p,proximosPasos:e.target.value}))} rows={2} className="input-field text-sm resize-none" /></div>
              <div><label className="label text-xs">Valoración (1-5 ★)</label>
                <div className="flex gap-2 mt-1">
                  {[1,2,3,4,5].map(n => (
                    <button key={n} type="button" onClick={() => setForm(p=>({...p,valoracion:n}))}
                      className={`text-2xl ${(form.valoracion||0) >= n ? 'text-yellow-400' : 'text-gray-200'}`}>★</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar visita'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
