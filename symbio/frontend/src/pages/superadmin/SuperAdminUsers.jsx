import { useEffect, useState } from 'react'
import { Search, ChevronLeft, ChevronRight, Plus, X, Eye, EyeOff, Edit2, FileText } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import Pagination from '../../components/shared/Pagination'

export default function SuperAdminUsers() {
  const [users, setUsers] = useState([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editModal, setEditModal] = useState(null) // {id, name, notes, costeCero}
  const [saving, setSaving] = useState(false)
  const [showPwd, setShowPwd] = useState(false)
  const limit = 25

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({ defaultValues: { role: 'admin', zeroCost: false } })
  const watchRole = watch('role')
  const watchZeroCost = watch('zeroCost')

  const load = () => {
    setLoading(true)
    api.get('/users', { params: { search, page, limit } })
      .then(r => { setUsers(r.data.users || []); setTotal(r.data.total || 0) })
      .catch(() => {}).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [search, page])

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      await api.post('/users/superadmin-create', data)
      toast.success(`Usuario creado${data.zeroCost ? ' con licencia gratuita' : ''}`)
      setModal(false); reset(); load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error al crear') }
    finally { setSaving(false) }
  }

  const openEdit = async (u) => {
    try {
      const r = await api.get(`/superadmin/user-notes/${u.id}`)
      const d = r.data.user
      setEditModal({ id: u.id, name: `${u.first_name} ${u.last_name}`, email: u.email, notes: d.internal_notes || '', costeCero: !!d.coste_cero })
    } catch { toast.error('Error cargando datos') }
  }

  const saveEdit = async () => {
    setSaving(true)
    try {
      await api.put(`/superadmin/user-notes/${editModal.id}`, { internalNotes: editModal.notes, costeCero: editModal.costeCero ? 1 : 0 })
      toast.success('Notas guardadas')
      setEditModal(null); load()
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const clientePdf = (u) => {
    // Buscar client_id del usuario
    const token = localStorage.getItem('accessToken')
    if (u.client_id) window.open(`/api/superadmin/cliente-pdf?client_id=${u.client_id}&token=${token}`, '_blank')
    else toast.error('Este usuario no tiene empresa asociada')
  }

  const roleMap = { admin: 'badge-blue', chef: 'badge-orange', staff: 'badge-gray', superadmin: 'badge-red' }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold">Todos los Usuarios</h1><p className="text-gray-500 text-sm">{total} usuarios en el sistema</p></div>
        <button onClick={() => { reset({ role: 'admin', zeroCost: false }); setModal(true) }} className="btn-primary btn-sm"><Plus size={16} />Crear usuario</button>
      </div>

      <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar por nombre o email..." className="input-field pl-9" /></div>

      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div> : (
        <div className="table-container">
          <table className="table">
            <thead><tr><th>Nombre</th><th>Email</th><th>Empresa</th><th>Rol</th><th>Estado</th><th>Último acceso</th><th>Notas</th><th></th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td className="font-medium">{u.first_name} {u.last_name}</td>
                  <td className="text-gray-500 text-xs">{u.email}</td>
                  <td className="text-gray-500 text-xs">{u.company_name || '—'}</td>
                  <td><span className={roleMap[u.role] || 'badge-gray'}>{u.role}</span></td>
                  <td><span className={u.is_active ? 'badge-green' : 'badge-red'}>{u.is_active ? 'Activo' : 'Inactivo'}</span></td>
                  <td className="text-gray-400 text-xs">{u.last_login_at ? new Date(u.last_login_at).toLocaleString('es-ES') : 'Nunca'}</td>
                  <td className="text-xs text-gray-400 max-w-32 truncate">{u.internal_notes || '—'}</td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(u)} className="text-gray-400 hover:text-symbio-red" title="Editar notas"><Edit2 size={13}/></button>
                      {u.client_id && <button onClick={() => clientePdf(u)} className="text-gray-400 hover:text-symbio-red" title="PDF cliente"><FileText size={13}/></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal crear usuario */}
      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b"><h2 className="text-lg font-bold">Crear usuario</h2><button onClick={() => setModal(false)}><X size={20} /></button></div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Nombre *</label><input {...register('firstName', { required: 'Requerido' })} className="input-field" /></div>
                <div><label className="label">Apellido *</label><input {...register('lastName', { required: 'Requerido' })} className="input-field" /></div>
              </div>
              <div><label className="label">Email *</label><input {...register('email', { required: 'Requerido', pattern: { value: /\S+@\S+\.\S+/, message: 'Email inválido' } })} type="email" autoComplete="email" className={`input-field ${errors.email ? 'input-error' : ''}`} />{errors.email && <p className="error-msg">{errors.email.message}</p>}</div>
              <div><label className="label">Rol *</label>
                <select {...register('role')} className="input-field">
                  <option value="admin">Admin (crea nueva empresa)</option>
                  <option value="chef">Chef</option>
                  <option value="staff">Staff</option>
                </select>
              </div>
              {watchRole === 'admin' && (
                <>
                  <div><label className="label">Nombre empresa</label><input {...register('companyName')} placeholder="Mi Restaurante S.L." className="input-field" /></div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input {...register('zeroCost')} type="checkbox" className="w-4 h-4 mt-0.5 accent-symbio-red" />
                      <div>
                        <p className="font-semibold text-amber-800 text-sm">Aplicar coste 0 (cuenta gratuita)</p>
                        <p className="text-amber-700 text-xs mt-0.5">Se creará con Plan Empresa Premium activo sin coste.</p>
                      </div>
                    </label>
                    {watchZeroCost && <div className="mt-2 bg-green-100 rounded-lg px-3 py-2 text-xs text-green-800 font-medium">✓ Plan Empresa Premium · Licencia activa · Sin fecha de expiración</div>}
                  </div>
                </>
              )}
              <div><label className="label">Contraseña *</label>
                <div className="relative"><input {...register('password', { required: 'Requerida', minLength: { value: 8, message: 'Mínimo 8 caracteres' } })} type={showPwd ? 'text' : 'password'} autoComplete="new-password" className={`input-field pr-10 ${errors.password ? 'input-error' : ''}`} /><button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{showPwd ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
                {errors.password && <p className="error-msg">{errors.password.message}</p>}
              </div>
              <div className="flex gap-3 pt-2"><button type="button" onClick={() => setModal(false)} className="btn-secondary flex-1">Cancelar</button><button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Crear usuario'}</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Modal editar notas internas */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b">
              <div><h2 className="font-bold">Notas internas</h2><p className="text-xs text-gray-500">{editModal.name} · {editModal.email}</p></div>
              <button onClick={() => setEditModal(null)}><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="label text-xs">Notas internas (solo visible para SuperAdmin)</label>
                <textarea value={editModal.notes} onChange={e=>setEditModal(p=>({...p,notes:e.target.value}))} rows={4} className="input-field resize-none text-sm" placeholder="Condiciones especiales, acuerdos, observaciones..." />
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editModal.costeCero} onChange={e=>setEditModal(p=>({...p,costeCero:e.target.checked}))} className="w-4 h-4 accent-symbio-red" />
                  <span className="text-sm font-medium text-amber-800">Cliente de coste 0</span>
                </label>
                <p className="text-xs text-amber-600 mt-1">No computa en los ingresos de facturación</p>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setEditModal(null)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={saveEdit} disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
