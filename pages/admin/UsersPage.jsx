import { useEffect, useState } from 'react'
import { Plus, Edit2, Trash2, X, Eye, EyeOff, Save, Users, Building2, Shield, UserMinus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'

const ROLES = [
  { value: 'chef', label: 'Chef / Jefe de cocina', desc: 'Puede crear y editar recetas, fichas y cartas de su restaurante' },
  { value: 'staff', label: 'Staff', desc: 'Solo lectura: puede ver recetas y usar la calculadora' },
]

const ROLE_BADGE = {
  admin: 'badge-blue', chef: 'badge-orange', staff: 'badge-gray', superadmin: 'badge-red'
}
const ROLE_LABEL = {
  admin: 'Admin', chef: 'Chef', staff: 'Staff', superadmin: 'SuperAdmin'
}

export default function UsersPage() {
  const { user: me } = useAuthStore()
  const isSA = me?.role === 'superadmin'
  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm()
  const [users, setUsers] = useState([])
  const [meta, setMeta] = useState({ maxUsers: 0, canAddMore: true })
  const [restaurants, setRestaurants] = useState([])
  const [modal, setModal] = useState(null) // null | 'create' | {id, ...user}
  const [showPwd, setShowPwd] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  const loadUsers = async () => {
    setLoading(true)
    try {
      const r = await api.get('/users')
      setUsers(r.data.users || [])
      setMeta({ maxUsers: r.data.maxUsers || 0, canAddMore: r.data.canAddMore !== false })
    } catch { toast.error('Error cargando usuarios') }
    finally { setLoading(false) }
  }

  const loadRestaurants = async () => {
    try {
      const r = await api.get('/restaurants', { params: { limit: 50 } })
      setRestaurants(r.data.restaurants || [])
    } catch {}
  }

  useEffect(() => { loadUsers(); if (!isSA) loadRestaurants() }, [])

  const openCreate = () => {
    reset({ role: 'chef', isActive: true })
    setShowPwd(false)
    setModal('create')
  }

  const openEdit = (u) => {
    reset({
      firstName: u.first_name,
      lastName: u.last_name,
      email: u.email,
      role: u.role,
      restaurantId: u.restaurant_id || '',
      isActive: u.is_active ? true : false,
      password: ''
    })
    setShowPwd(false)
    setModal(u)
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      if (modal === 'create') {
        await api.post('/users', data)
        toast.success('Usuario creado correctamente')
      } else {
        await api.put(`/users/${modal.id}`, data)
        toast.success('Usuario actualizado correctamente')
      }
      await loadUsers(); setModal(null)
    } catch (e) {
      toast.error(e.response?.data?.error || 'Error guardando usuario')
    } finally { setSaving(false) }
  }

  const deleteUser = async (u) => {
    if (!confirm(`¿Desactivar al usuario ${u.first_name} ${u.last_name}?\n\nEl usuario quedará inactivo pero sus datos se conservarán.`)) return
    try {
      await api.delete(`/users/${u.id}`)
      toast.success('Usuario desactivado')
      loadUsers()
    } catch (e) { toast.error(e.response?.data?.error || 'Error desactivando usuario') }
  }

  const permanentDeleteUser = async (u) => {
    if (!confirm(`⚠️ ELIMINAR DEFINITIVAMENTE\n\n¿Estás seguro de que quieres eliminar permanentemente a ${u.first_name} ${u.last_name}?\n\nEsta acción NO se puede deshacer.`)) return
    try {
      await api.delete(`/users/${u.id}?permanent=1`)
      toast.success('Usuario eliminado definitivamente')
      loadUsers()
    } catch (e) { toast.error(e.response?.data?.error || 'Error eliminando usuario') }
  }

  const isEditing = modal && modal !== 'create'

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-symbio-black flex items-center gap-2"><Users size={22} className="text-symbio-red" />Usuarios</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {users.length} usuarios{!isSA && meta.maxUsers > 0 ? ` · máx. ${meta.maxUsers}` : ''}
          </p>
        </div>
        {!isSA && meta.canAddMore && (
          <button onClick={openCreate} className="btn-primary"><Plus size={16} />Nuevo usuario</button>
        )}
      </div>

      {/* Info roles */}
      {!isSA && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700 flex items-start gap-2">
          <Shield size={14} className="mt-0.5 flex-shrink-0" />
          <div>
            <strong>Roles disponibles:</strong> Chef (puede crear/editar recetas y fichas de su restaurante) · Staff (solo lectura: calculadora y consulta de recetas)
          </div>
        </div>
      )}

      {/* Tabla */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-10"><div className="spinner w-7 h-7" /></div>
        ) : users.length === 0 ? (
          <div className="text-center py-10 text-gray-400"><Users size={36} className="mx-auto mb-2 opacity-30" /><p className="text-sm">Sin usuarios. Crea el primero.</p></div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Restaurante</th>
                <th>Estado</th>
                <th>Último acceso</th>
                {!isSA && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td className="font-medium">{u.first_name} {u.last_name}</td>
                  <td className="text-gray-500 text-xs">{u.email}</td>
                  <td><span className={`badge ${ROLE_BADGE[u.role] || 'badge-gray'}`}>{ROLE_LABEL[u.role] || u.role}</span></td>
                  <td className="text-gray-500 text-xs">{u.restaurant_name || '—'}</td>
                  <td>
                    <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>
                      {u.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="text-gray-400 text-xs">{u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('es-ES') : 'Nunca'}</td>
                  {!isSA && (
                    <td>
                      <div className="flex items-center gap-1">
                        {u.role !== 'admin' && (
                          <>
                            <button onClick={() => openEdit(u)} className="p-1.5 text-gray-400 hover:text-symbio-red rounded" title="Editar"><Edit2 size={13} /></button>
                            <button onClick={() => deleteUser(u)} className="p-1.5 text-gray-400 hover:text-orange-500 rounded" title={u.is_active ? 'Desactivar' : 'Activar'}>
                              {u.is_active ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                            <button onClick={() => permanentDeleteUser(u)} className="p-1.5 text-gray-400 hover:text-red-600 rounded" title="Eliminar definitivamente"><Trash2 size={13} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal crear/editar */}
      {modal !== null && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-lg my-auto">
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h2 className="text-lg font-bold">{isEditing ? `Editar: ${modal.first_name} ${modal.last_name}` : 'Nuevo usuario'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Nombre *</label>
                  <input {...register('firstName', { required: 'Requerido' })} className={`input-field ${errors.firstName ? 'input-error' : ''}`} />
                  {errors.firstName && <p className="error-msg">{errors.firstName.message}</p>}
                </div>
                <div>
                  <label className="label">Apellido *</label>
                  <input {...register('lastName', { required: 'Requerido' })} className={`input-field ${errors.lastName ? 'input-error' : ''}`} />
                </div>
              </div>

              <div>
                <label className="label">Email o nombre de usuario *</label>
                <input {...register('email', { required: 'Requerido', minLength: { value: 3, message: 'Mínimo 3 caracteres' } })}
                  type="text" autoComplete="username" readOnly={isEditing}
                  className={`input-field ${errors.email ? 'input-error' : ''} ${isEditing ? 'bg-gray-50 text-gray-500' : ''}`}
                  placeholder="email@dominio.com o nombre_usuario" />
                {!isEditing && <p className="text-xs text-gray-400 mt-1">Para chef/staff puedes usar un nombre de usuario simple (ej: "juan_cocina")</p>}
                {errors.email && <p className="error-msg">{errors.email.message}</p>}
              </div>

              {/* Rol */}
              <div>
                <label className="label">Rol *</label>
                <div className="grid grid-cols-2 gap-2">
                  {ROLES.map(r => (
                    <label key={r.value} className="relative cursor-pointer">
                      <input {...register('role', { required: 'Requerido' })} type="radio" value={r.value} className="sr-only peer" />
                      <div className="border-2 border-gray-200 peer-checked:border-symbio-red rounded-xl p-3 transition-colors">
                        <p className="font-semibold text-sm">{r.label}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{r.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
                {errors.role && <p className="error-msg">{errors.role.message}</p>}
              </div>

              {/* Restaurante */}
              <div>
                <label className="label flex items-center gap-1.5"><Building2 size={13} className="text-symbio-red" />Restaurante asociado</label>
                <select {...register('restaurantId')} className="input-field">
                  <option value="">Sin restaurante específico</option>
                  {restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <p className="text-xs text-gray-400 mt-1">Chef y Staff solo verán recursos de este restaurante</p>
              </div>

              {/* Estado (solo edición) */}
              {isEditing && (
                <div className="flex items-center gap-3">
                  <input {...register('isActive')} type="checkbox" id="isActive" className="w-4 h-4 accent-symbio-red" />
                  <label htmlFor="isActive" className="text-sm font-medium">Usuario activo</label>
                </div>
              )}

              {/* Contraseña */}
              <div className={isEditing ? 'bg-amber-50 border border-amber-200 rounded-xl p-3' : ''}>
                {isEditing && <p className="text-xs font-semibold text-amber-700 mb-2">🔑 Cambiar contraseña (dejar vacío para mantener la actual)</p>}
                <label className="label">{isEditing ? 'Nueva contraseña' : 'Contraseña *'}</label>
                <div className="relative">
                  <input {...register('password', {
                    required: !isEditing ? 'Requerida' : false,
                    validate: v => !v || v.length >= 8 || 'Mínimo 8 caracteres'
                  })}
                    type={showPwd ? 'text' : 'password'} autoComplete="new-password"
                    className={`input-field pr-10 ${errors.password ? 'input-error' : ''}`}
                    placeholder={isEditing ? 'Nueva contraseña (mín. 8 caracteres)' : 'Mínimo 8 caracteres'} />
                  <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <p className="error-msg">{errors.password.message}</p>}
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? <div className="spinner w-5 h-5" /> : <Save size={14} />}
                  {isEditing ? 'Guardar cambios' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
