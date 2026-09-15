import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Eye, EyeOff, UserPlus, Mail, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
export default function RegisterPage() {
  const navigate = useNavigate()
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [registered, setRegistered] = useState(null) // { email, name }
  const [mathQ, setMathQ] = useState(() => {
    const a = Math.floor(Math.random() * 10) + 1
    const b = Math.floor(Math.random() * 10) + 1
    return { a, b, answer: String(a + b) }
  })
  const [mathAnswer, setMathAnswer] = useState('')
  const [mathError, setMathError] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm()

  const onSubmit = async (data) => {
    setLoading(true)
    try {
      // Validar captcha matemático
      if (mathAnswer.trim() !== mathQ.answer) {
        setMathError(true)
        setMathQ(() => { const a = Math.floor(Math.random()*10)+1; const b = Math.floor(Math.random()*10)+1; return { a, b, answer: String(a+b) } })
        setMathAnswer('')
        return
      }
      setMathError(false)
      await api.post('/auth/register', { firstName: data.firstName, lastName: data.lastName, email: data.email, password: data.password, companyName: data.companyName, phone: data.phone })
      setRegistered({ email: data.email, name: data.firstName })
    } catch (err) { toast.error(err.response?.data?.error || 'Error al crear la cuenta') }
    finally { setLoading(false) }
  }

  // Pantalla de bienvenida tras registro exitoso
  if (registered) return (
    <div className="min-h-screen bg-symbio-black flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="card text-center">
          <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
            <CheckCircle size={40} className="text-green-500" />
          </div>
          <img src="/logo-symbio.png" alt="SYMBIO" className="h-12 object-contain mx-auto mb-4" onError={e => e.target.style.display="none"} />
          <h1 className="text-2xl font-bold text-symbio-black mb-2">¡Bienvenido a SYMBIO, {registered.name}!</h1>
          <p className="text-gray-600 mb-6">Tu cuenta ha sido creada correctamente.</p>
          
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 mb-6 text-left">
            <div className="flex items-start gap-3">
              <Mail size={22} className="text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-bold text-amber-800 mb-1">⚠️ Verifica tu email antes de continuar</p>
                <p className="text-amber-700 text-sm">Hemos enviado un email de verificación a:</p>
                <p className="font-semibold text-amber-900 text-sm mt-1">{registered.email}</p>
                <p className="text-amber-700 text-sm mt-2">Debes hacer clic en el enlace del email para activar tu cuenta y comenzar tu <strong>demo gratuita de 5 días</strong>.</p>
              </div>
            </div>
          </div>

          <div className="bg-symbio-beige rounded-xl p-4 mb-6 text-left">
            <p className="font-semibold text-symbio-black mb-2 text-sm">Tu demo incluye:</p>
            <div className="space-y-1.5">
              {["Acceso completo a todos los módulos","Fichas técnicas con escandallos","Gestión de ingredientes y proveedores","Recetas base con cálculo de costes","Sin tarjeta de crédito requerida"].map(f => (
                <div key={f} className="flex items-center gap-2 text-sm text-gray-600"><div className="w-1.5 h-1.5 rounded-full bg-symbio-red flex-shrink-0" />{f}</div>
              ))}
            </div>
          </div>

          <p className="text-xs text-gray-400 mb-4">¿No has recibido el email? Revisa tu carpeta de spam.</p>
          <Link to="/login" className="btn-primary w-full">Ir al inicio de sesión</Link>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-symbio-beige flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8"><img src="/logo-symbio.png" alt="SYMBIO" className="h-14 object-contain mx-auto" onError={e => e.target.style.display="none"} /></div>
        <div className="card">
          <h1 className="text-2xl font-bold mb-1">Crear cuenta gratuita</h1>
          <p className="text-gray-500 text-sm mb-6">Empieza con 5 días de demo · Sin tarjeta de crédito</p>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Nombre *</label><input {...register('firstName', { required: 'Requerido' })} placeholder="Juan" className={`input-field ${errors.firstName ? 'input-error' : ''}`} />{errors.firstName && <p className="error-msg">{errors.firstName.message}</p>}</div>
              <div><label className="label">Apellido *</label><input {...register('lastName', { required: 'Requerido' })} placeholder="García" className={`input-field ${errors.lastName ? 'input-error' : ''}`} />{errors.lastName && <p className="error-msg">{errors.lastName.message}</p>}</div>
            </div>
            <div><label className="label">Email *</label><input {...register('email', { required: 'Requerido', pattern: { value: /\S+@\S+\.\S+/, message: 'Email inválido' } })} type="email" autoComplete="email" placeholder="tu@email.com" className={`input-field ${errors.email ? 'input-error' : ''}`} />{errors.email && <p className="error-msg">{errors.email.message}</p>}</div>
            <div><label className="label">Empresa / Nombre comercial</label><input {...register('companyName')} placeholder="Mi Restaurante S.L." className="input-field" /></div>
            <div><label className="label">Teléfono</label><input {...register('phone')} type="tel" placeholder="+34 600 000 000" className="input-field" /></div>
            <div><label className="label">Contraseña *</label>
              <div className="relative"><input {...register('password', { required: 'Requerida', minLength: { value: 8, message: 'Mínimo 8 caracteres' }, pattern: { value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, message: 'Mayúsculas, minúsculas y números' } })} type={showPwd ? 'text' : 'password'} autoComplete="new-password" placeholder="••••••••" className={`input-field pr-10 ${errors.password ? 'input-error' : ''}`} /><button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{showPwd ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              {errors.password && <p className="error-msg">{errors.password.message}</p>}
            </div>
            {/* Captcha matemático */}
            <div className="bg-symbio-beige rounded-xl p-4">
              <label className="label text-sm">Verificación de seguridad *</label>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-lg font-bold text-symbio-black bg-white px-4 py-2 rounded-lg border border-gray-200 select-none">
                  {mathQ.a} + {mathQ.b} = ?
                </span>
                <input
                  type="number"
                  value={mathAnswer}
                  onChange={e => { setMathAnswer(e.target.value); setMathError(false) }}
                  placeholder="Resultado"
                  className={`input-field w-28 text-center text-lg font-bold ${mathError ? 'input-error' : ''}`}
                  autoComplete="off"
                />
              </div>
              {mathError && <p className="error-msg mt-1">Respuesta incorrecta. Inténtalo de nuevo.</p>}
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full btn-lg">{loading ? <div className="spinner w-5 h-5" /> : <><UserPlus size={18} />Crear cuenta gratuita</>}</button>
          </form>
          <div className="mt-4 text-center text-sm text-gray-500">¿Ya tienes cuenta? <Link to="/login" className="text-symbio-red font-semibold hover:underline">Iniciar sesión</Link></div>
        </div>
      </div>
    </div>
  )
}
