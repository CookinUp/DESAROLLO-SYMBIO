import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Lock, Save, User, Building2, Phone, Mail, Camera, CreditCard } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore()
  const [loading, setLoading] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState(null)

  const { register: regPwd, handleSubmit: handlePwd, reset: resetPwd, formState: { errors: errPwd } } = useForm()
  const { register: regProfile, handleSubmit: handleProfile, reset: resetProfile, watch: watchProfile } = useForm()
  const watchedPaymentMethod = watchProfile('paymentMethod', 'transferencia')

  useEffect(() => {
    api.get('/users/profile').then(r => {
      resetProfile({
        firstName: r.data.user?.first_name || user?.firstName || '',
        lastName: r.data.user?.last_name || user?.lastName || '',
        phone: r.data.user?.phone || '',
        nombreComercial: r.data.client?.nombre_comercial || '',
        companyName: r.data.client?.company_name || '',
        companyNif: r.data.client?.tax_id || '',
        companyEmail: r.data.client?.email || '',
        companyPhone: r.data.client?.phone || '',
        companyAddress: r.data.client?.address || '',
        companyCity: r.data.client?.city || '',
        companyProvince: r.data.client?.province || '',
        companyPostal: r.data.client?.postal_code || '',
        companyCountry: r.data.client?.country || 'España',
        companyWeb: r.data.client?.website || '',
        companyNotes: r.data.client?.notes || '',
        paymentMethod: r.data.client?.payment_method || 'transferencia',
        iban: r.data.client?.iban || '',
        banco: r.data.client?.banco || '',
        titularCuenta: r.data.client?.titular_cuenta || '',
        notasPago: r.data.client?.notas_pago || '',
      })
    }).catch(() => {
      resetProfile({
        firstName: user?.firstName || user?.first_name || '',
        lastName: user?.lastName || user?.last_name || '',
      })
    })
  }, [])

  const handleAvatarChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  const onSaveProfile = async (data) => {
    setSavingProfile(true)
    try {
      if (avatarFile) {
        const fd = new FormData(); fd.append('avatar', avatarFile)
        const r = await api.post('/users/upload-avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        if (r.data.avatarUrl) updateUser({ avatarUrl: r.data.avatarUrl })
      }
      await api.put('/users/update-profile', data)
      toast.success('Perfil actualizado correctamente')
      updateUser({ firstName: data.firstName, first_name: data.firstName, lastName: data.lastName, last_name: data.lastName })
    } catch (err) { toast.error(err.response?.data?.error || 'Error al guardar') }
    finally { setSavingProfile(false) }
  }

  const onChangePwd = async (data) => {
    if (data.newPassword !== data.confirmPassword) { toast.error('Las contraseñas no coinciden'); return }
    setLoading(true)
    try {
      await api.put('/users/change-password', { currentPassword: data.currentPassword, newPassword: data.newPassword })
      toast.success('Contraseña actualizada. Inicia sesión de nuevo.')
      resetPwd()
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
    finally { setLoading(false) }
  }

  const avatarUrl = avatarPreview || user?.avatarUrl || null
  const initials = ((user?.firstName || user?.first_name || 'U')[0] + (user?.lastName || user?.last_name || '')[0]).toUpperCase()

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <h1 className="text-2xl font-bold text-symbio-black">Mi Perfil</h1>

      {/* Datos personales + empresa */}
      <div className="card">
        <h3 className="font-bold text-lg mb-5 flex items-center gap-2"><User size={18} className="text-symbio-red" />Datos personales</h3>
        <form onSubmit={handleProfile(onSaveProfile)} className="space-y-5">

          {/* Avatar */}
          <div className="flex items-center gap-5">
            <div className="relative flex-shrink-0">
              {avatarUrl
                ? <img src={avatarUrl} alt="Avatar" className="w-20 h-20 rounded-full object-cover border-2 border-symbio-beige" />
                : <div className="w-20 h-20 rounded-full bg-symbio-red flex items-center justify-center text-white text-2xl font-bold">{initials}</div>
              }
              <label className="absolute -bottom-1 -right-1 w-7 h-7 bg-symbio-black rounded-full flex items-center justify-center cursor-pointer hover:bg-symbio-red transition-colors">
                <Camera size={14} className="text-white" />
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
              </label>
            </div>
            <div>
              <p className="font-semibold text-symbio-black">{user?.firstName || user?.first_name} {user?.lastName || user?.last_name}</p>
              <p className="text-gray-500 text-sm">{user?.email}</p>
              <span className="badge-blue capitalize text-xs mt-1">{user?.role}</span>
            </div>
          </div>

          {/* Datos personales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Nombre</label><input {...regProfile('firstName')} className="input-field" /></div>
            <div><label className="label">Apellido</label><input {...regProfile('lastName')} className="input-field" /></div>
            <div><label className="label">Teléfono personal</label><input {...regProfile('phone')} type="tel" placeholder="+34 600 000 000" className="input-field" /></div>
          </div>

          {/* Datos empresa */}
          <div className="border-t pt-5 mt-2">
            <h4 className="font-semibold text-gray-700 mb-4 flex items-center gap-2"><Building2 size={16} className="text-symbio-red" />Datos de empresa</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label">Nombre comercial <span className="text-xs text-gray-400">(aparece en PDFs y documentos)</span></label>
                <input {...regProfile('nombreComercial')} className="input-field" placeholder="Nombre con el que aparece en documentos..." />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Razón social</label>
                <input {...regProfile('companyName')} className="input-field" />
              </div>
              <div>
                <label className="label">NIF / CIF</label>
                <input {...regProfile('companyNif')} className="input-field" placeholder="B12345678" />
              </div>
              <div>
                <label className="label">Email empresa</label>
                <input {...regProfile('companyEmail')} type="email" className="input-field" placeholder="empresa@ejemplo.com" />
              </div>
              <div>
                <label className="label">Teléfono empresa</label>
                <input {...regProfile('companyPhone')} type="tel" className="input-field" />
              </div>
              <div>
                <label className="label">Web</label>
                <input {...regProfile('companyWeb')} type="url" placeholder="https://..." className="input-field" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Dirección</label>
                <input {...regProfile('companyAddress')} className="input-field" />
              </div>
              <div>
                <label className="label">Ciudad</label>
                <input {...regProfile('companyCity')} className="input-field" />
              </div>
              <div>
                <label className="label">Provincia</label>
                <input {...regProfile('companyProvince')} className="input-field" />
              </div>
              <div>
                <label className="label">Código postal</label>
                <input {...regProfile('companyPostal')} className="input-field" placeholder="46001" />
              </div>
              <div>
                <label className="label">País</label>
                <input {...regProfile('companyCountry')} className="input-field" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Notas</label>
                <textarea {...regProfile('companyNotes')} rows={2} className="input-field resize-none" />
              </div>
            </div>
          </div>

          {/* Métodos de pago */}
          <div className="border border-gray-200 rounded-xl p-4">
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><CreditCard size={14} className="text-symbio-red" />Método de pago preferido</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Método de pago</label>
                <select {...regProfile('paymentMethod')} className="input-field">
                  <option value="transferencia">Transferencia bancaria</option>
                  <option value="domiciliacion">Domiciliación bancaria (SEPA)</option>
                  <option value="tarjeta">Tarjeta de crédito/débito</option>
                  <option value="paypal">PayPal</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
              {['transferencia', 'domiciliacion'].includes(watchedPaymentMethod) && (<>
                <div><label className="label">Banco</label><input {...regProfile('banco')} placeholder="Nombre del banco..." className="input-field" /></div>
                <div><label className="label">IBAN</label><input {...regProfile('iban')} placeholder="ES00 0000 0000 0000 0000 0000" className="input-field font-mono" /></div>
                <div><label className="label">Titular de la cuenta</label><input {...regProfile('titularCuenta')} placeholder="Nombre del titular..." className="input-field" /></div>
              </>)}
              {watchedPaymentMethod === 'paypal' && (
                <div className="sm:col-span-2"><label className="label">Email de PayPal</label><input {...regProfile('iban')} placeholder="email@paypal.com" className="input-field" /></div>
              )}
              {watchedPaymentMethod === 'tarjeta' && (
                <div className="sm:col-span-2 bg-blue-50 rounded-xl p-3 text-sm text-blue-700">
                  <p className="font-semibold">💳 Pago con tarjeta</p>
                  <p className="text-xs mt-1">El cobro se realizará a la tarjeta registrada. Contacta con admin@cookinup.es para actualizar los datos de tarjeta.</p>
                </div>
              )}
              <div className="sm:col-span-2"><label className="label">Notas de pago</label><textarea {...regProfile('notasPago')} rows={2} className="input-field resize-none" placeholder="Instrucciones especiales de pago..." /></div>
            </div>
          </div>

          <button type="submit" disabled={savingProfile} className="btn-primary">
            {savingProfile ? <div className="spinner w-5 h-5" /> : <><Save size={16} />Guardar perfil</>}
          </button>
        </form>
      </div>

      {/* Cambiar contraseña */}
      <div className="card">
        <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Lock size={18} className="text-symbio-red" />Cambiar contraseña</h3>
        <form onSubmit={handlePwd(onChangePwd)} className="space-y-4">
          <div><label className="label">Contraseña actual</label><input {...regPwd('currentPassword', { required: 'Requerida' })} type="password" autoComplete="current-password" className={`input-field ${errPwd.currentPassword ? 'input-error' : ''}`} /></div>
          <div><label className="label">Nueva contraseña</label><input {...regPwd('newPassword', { required: 'Requerida', minLength: { value: 8, message: 'Mínimo 8 caracteres' }, pattern: { value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, message: 'Mayúsculas, minúsculas y números' } })} type="password" autoComplete="new-password" className={`input-field ${errPwd.newPassword ? 'input-error' : ''}`} />{errPwd.newPassword && <p className="error-msg">{errPwd.newPassword.message}</p>}</div>
          <div><label className="label">Confirmar contraseña</label><input {...regPwd('confirmPassword', { required: 'Requerida' })} type="password" autoComplete="new-password" className="input-field" /></div>
          <button type="submit" disabled={loading} className="btn-primary">{loading ? <div className="spinner w-5 h-5" /> : <><Save size={16} />Guardar contraseña</>}</button>
        </form>
      </div>

      {/* Info licencia */}
      <div className="card bg-symbio-beige border-0">
        <p className="text-sm text-gray-600">Para cambiar de plan o contratar contacta con <a href="mailto:admin@cookinup.es" className="text-symbio-red font-semibold">admin@cookinup.es</a></p>
      </div>
    </div>
  )
}