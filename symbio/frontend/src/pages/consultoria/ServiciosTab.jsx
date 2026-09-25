import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, Tag, Copy } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { fmtMoney } from './useConsultoria'

export default function ServiciosTab() {
  const [servicios, setServicios] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get('/consultoria/servicios')
      setServicios(r.data.servicios || [])
    } catch { toast.error('Error cargando servicios') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setForm({ nombre: '', descripcion: '', precioDefecto: 0, unidad: 'ud' })
    setModal('create')
  }

  const openEdit = (s) => {
    setForm({
      nombre: s.nombre,
      descripcion: s.descripcion || '',
      precioDefecto: s.precio_defecto,
      unidad: s.unidad || 'ud',
    })
    setModal(s.id)
  }

  const clonar = async (s) => {
    try {
      await api.post('/consultoria/servicios', {
        nombre: s.nombre,
        descripcion: s.descripcion || '',
        precioDefecto: s.precio_defecto,
        unidad: s.unidad || 'ud',
      })
      toast.success(`"${s.nombre}" copiado a tu catálogo`)
      load()
    } catch { toast.error('Error al copiar') }
  }

  const save = async () => {
    if (!form.nombre) { toast.error('El nombre es requerido'); return }
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/consultoria/servicios', form)
        toast.success('Servicio creado')
      } else {
        await api.put(`/consultoria/servicios/${modal}`, form)
        toast.success('Servicio actualizado')
      }
      setModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este servicio?')) return
    try { await api.delete(`/consultoria/servicios/${id}`); toast.success('Eliminado'); load() }
    catch { toast.error('Error eliminando') }
  }

  const UNIDADES = ['ud', 'hora', 'día', 'sesión', 'visita', 'mes', 'proyecto', 'receta', 'página']

  const globales = servicios.filter(s => s.client_id === null)
  const propios = servicios.filter(s => s.client_id !== null)

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-6">

      {/* Catálogo propio */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm text-symbio-black flex items-center gap-2">
            <Tag size={14} className="text-symbio-red" />Mi catálogo
          </h3>
          <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Nuevo servicio</button>
        </div>

        {propios.length === 0 ? (
          <div className="text-center py-8 text-gray-400 border-2 border-dashed rounded-xl text-sm">
            Sin servicios propios — crea uno nuevo o copia del catálogo global
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {propios.map(s => (
              <div key={s.id} className="card border border-gray-100">
                <div className="flex items-start justify-between mb-2">
                  <p className="font-semibold text-sm text-symbio-black">{s.nombre}</p>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(s)} className="text-gray-400 hover:text-symbio-red"><Edit2 size={13} /></button>
                    <button onClick={() => del(s.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>
                  </div>
                </div>
                {s.descripcion && <p className="text-xs text-gray-500 mb-2 line-clamp-2">{s.descripcion}</p>}
                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <span className="text-xs text-gray-400">{s.unidad}</span>
                  <span className="font-bold text-symbio-red">{fmtMoney(s.precio_defecto)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Catálogo global */}
      {globales.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <h3 className="font-semibold text-sm text-gray-500 flex items-center gap-2">
              <Tag size={14} className="text-gray-400" />Catálogo global
            </h3>
            <span className="text-xs text-gray-400">(copia los que necesites a tu catálogo)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {globales.map(s => (
              <div key={s.id} className="card border border-symbio-beige-dark bg-symbio-beige/20">
                <div className="flex items-start justify-between mb-2">
                  <p className="font-semibold text-sm text-gray-600">{s.nombre}</p>
                  <button onClick={() => clonar(s)} className="text-gray-400 hover:text-symbio-red flex items-center gap-1 text-xs" title="Copiar a mi catálogo">
                    <Copy size={13} />
                  </button>
                </div>
                {s.descripcion && <p className="text-xs text-gray-400 mb-2 line-clamp-2">{s.descripcion}</p>}
                <div className="flex items-center justify-between pt-2 border-t border-symbio-beige-dark">
                  <span className="text-xs text-gray-400">{s.unidad}</span>
                  <span className="font-semibold text-gray-500">{fmtMoney(s.precio_defecto)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal crear / editar */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md my-4 shadow-symbio-lg">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">{modal === 'create' ? 'Nuevo servicio' : 'Editar servicio'}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="label text-xs">Nombre *</label>
                <input value={form.nombre || ''} onChange={e => setForm(p => ({ ...p, nombre: e.target.value }))} className="input-field" placeholder="Ej: Visita de asesoría presencial" />
              </div>
              <div>
                <label className="label text-xs">Descripción</label>
                <textarea value={form.descripcion || ''} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} rows={2} className="input-field resize-none" placeholder="Descripción del servicio..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs">Precio por defecto (€)</label>
                  <input type="number" step="0.01" min="0" value={form.precioDefecto ?? 0} onChange={e => setForm(p => ({ ...p, precioDefecto: e.target.value }))} className="input-field" />
                </div>
                <div>
                  <label className="label text-xs">Unidad</label>
                  <select value={form.unidad || 'ud'} onChange={e => setForm(p => ({ ...p, unidad: e.target.value }))} className="input-field">
                    {UNIDADES.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary flex-1">
                {saving ? <div className="spinner w-5 h-5" /> : modal === 'create' ? 'Crear servicio' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}