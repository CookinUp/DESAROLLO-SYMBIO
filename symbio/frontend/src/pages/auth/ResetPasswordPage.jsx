import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
export default function ResetPasswordPage() {
  const [params] = useSearchParams(); const navigate = useNavigate(); const [showPwd, setShowPwd] = useState(false); const [loading, setLoading] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm()
  const onSubmit = async (data) => { setLoading(true); try { await api.post('/auth/reset-password', { token: params.get('token'), password: data.password }); toast.success('Contraseña restablecida'); navigate('/login') } catch (err) { toast.error(err.response?.data?.error || 'Error') } finally { setLoading(false) } }
  return (<div className="min-h-screen bg-symbio-beige flex items-center justify-center p-6"><div className="card max-w-md w-full"><img src="/logo-symbio.png" alt="SYMBIO" className="h-12 object-contain mx-auto mb-6" onError={e => e.target.style.display='none'} /><h1 className="text-2xl font-bold mb-1">Nueva contraseña</h1><form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4"><div><label className="label">Nueva contraseña</label><div className="relative"><input {...register('password', { required: 'Requerida', minLength: { value: 8, message: 'Mínimo 8 caracteres' }, pattern: { value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, message: 'Mayúsculas, minúsculas y números' } })} type={showPwd ? 'text' : 'password'} autoComplete="new-password" className={`input-field pr-10 ${errors.password ? 'input-error' : ''}`} /><button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{showPwd ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>{errors.password && <p className="error-msg">{errors.password.message}</p>}</div><button type="submit" disabled={loading} className="btn-primary w-full">{loading ? <div className="spinner w-5 h-5" /> : 'Restablecer contraseña'}</button></form></div></div>)
}