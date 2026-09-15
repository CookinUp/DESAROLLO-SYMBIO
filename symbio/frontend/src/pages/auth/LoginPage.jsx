import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Eye, EyeOff, LogIn, UserPlus, Mail } from 'lucide-react'
import toast from 'react-hot-toast'
import useAuthStore from '../../hooks/useAuthStore'
import api from '../../utils/api'
export default function LoginPage() {
  const { login } = useAuthStore(); const navigate = useNavigate()
  const [showPwd, setShowPwd] = useState(false); const [loading, setLoading] = useState(false)
  const [emailNoVerificado, setEmailNoVerificado] = useState(null)
  const [resending, setResending] = useState(false)
  const { register, handleSubmit, getValues, formState: { errors } } = useForm()
  const onSubmit = async (data) => {
    setLoading(true); setEmailNoVerificado(null)
    try { const user = await login(data.email, data.password); toast.success(`¡Bienvenido!`); navigate(user.role === 'superadmin' ? '/superadmin' : '/dashboard') }
    catch (err) {
      const msg = err.response?.data?.error || 'Error al iniciar sesión'
      if (msg.toLowerCase().includes('verif') || msg.toLowerCase().includes('activ')) {
        setEmailNoVerificado(data.email)
      }
      toast.error(msg)
    }
    finally { setLoading(false) }
  }
  const resendVerification = async () => {
    const email = emailNoVerificado || getValues('email')
    if (!email) { toast.error('Introduce tu email primero'); return }
    setResending(true)
    try {
      await api.post('/auth/resend-verification', { email })
      toast.success('Email de verificación reenviado. Revisa tu bandeja de entrada.')
      setEmailNoVerificado(null)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al reenviar el email')
    } finally { setResending(false) }
  }
  return (
    <div className="min-h-screen bg-symbio-black flex">
      <div className="hidden lg:flex flex-1 flex-col items-center justify-between p-12">
        <div className="text-center w-full max-w-sm">
          <img src="/logo-symbio.png" alt="SYMBIO" className="h-20 object-contain mx-auto mb-6 brightness-0 invert" onError={e => e.target.style.display="none"} />
          <p className="text-white/60 text-lg mb-8">Gestión profesional de cocina</p>
          <div className="space-y-3 text-left">
            {[
              "Fichas técnicas con escandallos y alérgenos",
              "Gestión de ingredientes y proveedores",
              "Recetas base, subrecetas y calculadora",
              "Cartas y menús de eventos escandallados",
              "Ingeniería de menús y análisis de rentabilidad",
              "Operativas diarias con etiquetas QR",
              "Inventario de semielaborados con alertas",
              "Registros APPCC digitales y normativos",
              "Módulo de consultoría y presupuestos",
              "Exportación a PDF, Excel y checklist",
            ].map(f => (
              <div key={f} className="flex items-center gap-3 text-white/70">
                <div className="w-2 h-2 rounded-full bg-symbio-red flex-shrink-0" />
                <span className="text-sm">{f}</span>
              </div>
            ))}
          </div>
        </div>
        {/* Frase al pie */}
        <div className="w-full max-w-sm mt-8 pt-6 border-t border-white/20">
          <p className="text-white/65 text-sm leading-relaxed italic text-center">
            Symbio by Cookin'Up es más que tecnología: es experiencia, criterio y oficio transformados en un sistema que mejora el futuro de la hostelería.
          </p>
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center p-6 bg-symbio-beige">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 text-center"><img src="/logo-symbio.png" alt="SYMBIO" className="h-14 object-contain mx-auto" onError={e => e.target.style.display="none"} /></div>
          {/* Logo CookinUp encima del formulario */}
          <div className="flex justify-center mb-6">
            <img src="/logo-cookinup.png" alt="CookinUp" className="h-16 object-contain opacity-90" onError={e => e.target.style.display="none"} />
          </div>
          <div className="card">
            <h1 className="text-2xl font-bold text-symbio-black mb-1">Iniciar sesión</h1>
            <p className="text-gray-500 text-sm mb-6">Accede a tu cuenta SYMBIO</p>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div><label className="label">Email</label><input {...register('email', { required: 'Requerido', pattern: { value: /\S+@\S+\.\S+/, message: 'Email inválido' } })} type="email" autoComplete="email" placeholder="tu@email.com" className={`input-field ${errors.email ? 'input-error' : ''}`} />{errors.email && <p className="error-msg">{errors.email.message}</p>}</div>
              <div><label className="label">Contraseña</label>
                <div className="relative"><input {...register('password', { required: 'Requerida' })} type={showPwd ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" className={`input-field pr-10 ${errors.password ? 'input-error' : ''}`} /><button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{showPwd ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
                {errors.password && <p className="error-msg">{errors.password.message}</p>}
              </div>
              <div className="flex justify-end"><Link to="/forgot-password" className="text-sm text-symbio-red hover:underline">¿Olvidaste tu contraseña?</Link></div>
              <button type="submit" disabled={loading} className="btn-primary w-full btn-lg">{loading ? <div className="spinner w-5 h-5" /> : <><LogIn size={18} />Entrar</>}</button>
            </form>
            {/* Aviso email no verificado */}
            {emailNoVerificado && (
              <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-4">
                <p className="text-sm text-amber-800 font-semibold mb-1">📧 Email pendiente de verificación</p>
                <p className="text-xs text-amber-700 mb-3">Tu cuenta aún no está verificada. Revisa tu bandeja de entrada (y la carpeta de spam) o reenvía el email de verificación.</p>
                <button type="button" onClick={resendVerification} disabled={resending} className="btn-primary btn-sm w-full flex items-center justify-center gap-2">
                  {resending ? <div className="spinner w-4 h-4" /> : <><Mail size={14} />Reenviar email de verificación</>}
                </button>
              </div>
            )}
            {/* Separador */}
            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-xs text-gray-400 font-medium">¿Nuevo en SYMBIO?</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>
            {/* Botón crear cuenta prominente */}
            <Link to="/register" className="btn-outline w-full btn-lg flex items-center justify-center gap-2">
              <UserPlus size={18} />Crear cuenta gratuita
            </Link>
            <p className="text-center text-xs text-gray-400 mt-3">5 días de demo · Sin tarjeta de crédito</p>
          </div>
          <p className="text-center text-xs text-gray-400 mt-4">© 2026 CookinUp · SYMBIO v1.0</p>
        </div>
      </div>
    </div>
  )
}
