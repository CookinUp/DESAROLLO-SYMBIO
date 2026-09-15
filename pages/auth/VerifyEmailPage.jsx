import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { CheckCircle, XCircle, Loader } from 'lucide-react'
import api from '../../utils/api'
export default function VerifyEmailPage() {
  const [params] = useSearchParams(); const [status, setStatus] = useState('loading')
  useEffect(() => { const token = params.get('token'); if (!token) { setStatus('error'); return } api.post('/auth/verify-email', { token }).then(() => setStatus('success')).catch(() => setStatus('error')) }, [])
  return (<div className="min-h-screen bg-symbio-beige flex items-center justify-center p-6"><div className="card max-w-md w-full text-center"><img src="/logo-symbio.png" alt="SYMBIO" className="h-12 object-contain mx-auto mb-6" onError={e => e.target.style.display='none'} />{status === 'loading' && <><Loader size={48} className="mx-auto text-symbio-red animate-spin mb-4" /><p>Verificando...</p></>}{status === 'success' && <><CheckCircle size={48} className="mx-auto text-green-500 mb-4" /><h2 className="text-xl font-bold mb-2">¡Email verificado!</h2><p className="text-gray-600 mb-6">Ya puedes iniciar sesión.</p><Link to="/login" className="btn-primary inline-flex">Iniciar sesión</Link></>}{status === 'error' && <><XCircle size={48} className="mx-auto text-red-500 mb-4" /><h2 className="text-xl font-bold mb-2">Enlace inválido</h2><p className="text-gray-600 mb-6">El enlace ha expirado.</p><Link to="/login" className="btn-outline inline-flex">Volver al login</Link></>}</div></div>)
}