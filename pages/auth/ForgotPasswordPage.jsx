import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Mail, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false); const [loading, setLoading] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm()
  const onSubmit = async (data) => { setLoading(true); try { await api.post('/auth/forgot-password', data); setSent(true) } catch { toast.error('Error') } finally { setLoading(false) } }
  return (<div className="min-h-screen bg-symbio-beige flex items-center justify-center p-6"><div className="card max-w-md w-full"><img src="/logo-symbio.png" alt="SYMBIO" className="h-12 object-contain mx-auto mb-6" onError={e => e.target.style.display='none'} />{sent ? <div className="text-center"><Mail size={48} className="mx-auto text-symbio-red mb-4" /><h2 className="text-xl font-bold mb-2">Email enviado</h2><p className="text-gray-600 mb-6">Revisa tu bandeja de entrada.</p><Link to="/login" className="btn-primary inline-flex">Volver al login</Link></div> : <><h1 className="text-2xl font-bold mb-1">Recuperar contraseña</h1><p className="text-gray-500 text-sm mb-6">Te enviaremos un enlace para restablecer tu contraseña.</p><form onSubmit={handleSubmit(onSubmit)} className="space-y-4"><div><label className="label">Email</label><input {...register('email', { required: 'Requerido', pattern: { value: /\S+@\S+\.\S+/, message: 'Email inválido' } })} type="email" autoComplete="email" className={`input-field ${errors.email ? 'input-error' : ''}`} />{errors.email && <p className="error-msg">{errors.email.message}</p>}</div><button type="submit" disabled={loading} className="btn-primary w-full">{loading ? <div className="spinner w-5 h-5" /> : 'Enviar enlace'}</button></form><div className="mt-4 text-center"><Link to="/login" className="text-sm text-gray-500 hover:text-symbio-red flex items-center justify-center gap-1"><ArrowLeft size={14} />Volver al login</Link></div></>}</div></div>)
}