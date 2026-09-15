import { useEffect, useState } from 'react'
import { Smartphone, Monitor, Trash2, Shield, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'

export default function DevicesPage() {
  const [devices, setDevices] = useState([])
  const [maxDevices, setMaxDevices] = useState(3)
  const [unlimited, setUnlimited] = useState(false)
  const [loading, setLoading] = useState(true)
  const { user } = useAuthStore()

  const load = () => {
    setLoading(true)
    api.get('/users/my-devices')
      .then(r => {
        setDevices(r.data.devices || [])
        setMaxDevices(r.data.max_devices || 3)
        setUnlimited(r.data.unlimited || false)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const revoke = async (id) => {
    if (!confirm('¿Revocar este dispositivo?')) return
    try { await api.delete(`/users/my-devices/${id}`); toast.success('Dispositivo revocado'); load() }
    catch { toast.error('Error') }
  }

  if (loading) return <div className="flex justify-center py-20"><div className="spinner w-10 h-10" /></div>

  const limitLabel = unlimited ? '∞' : maxDevices

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold text-symbio-black">Mis Dispositivos</h1>
        <div className="flex items-center gap-2">
          <span className={`badge ${devices.length >= maxDevices && !unlimited ? 'badge-red' : 'badge-gray'}`}>
            {devices.length}/{limitLabel} dispositivos
          </span>
          <button onClick={load} className="btn-secondary btn-sm"><RefreshCw size={13} />Actualizar</button>
        </div>
      </div>
      <div className="card bg-symbio-beige border-0 flex items-start gap-3">
        <Shield size={18} className="text-symbio-red mt-0.5 flex-shrink-0" />
        <p className="text-sm text-gray-600">
          {unlimited
            ? 'Tu cuenta tiene dispositivos ilimitados.'
            : <>Puedes tener hasta <strong>{maxDevices} dispositivos</strong> registrados (PC, tablet y móvil). Si necesitas revocar uno, pulsa el botón correspondiente.</>
          }
        </p>
      </div>
      {devices.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">No hay dispositivos registrados.</div>
      ) : (
        <div className="space-y-3">
          {devices.map(d => (
            <div key={d.id} className="card flex items-center gap-4">
              {d.device_type === 'mobile' ? <Smartphone size={24} className="text-symbio-red flex-shrink-0" /> : <Monitor size={24} className="text-symbio-red flex-shrink-0" />}
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{d.device_name || 'Dispositivo desconocido'}</p>
                <p className="text-xs text-gray-400 capitalize">{d.device_type || 'desktop'}</p>
                {d.last_seen_at && <p className="text-xs text-gray-400">Último acceso: {new Date(d.last_seen_at).toLocaleString('es-ES')}</p>}
                {d.ip_address && <p className="text-xs text-gray-300">IP: {d.ip_address}</p>}
              </div>
              <button onClick={() => revoke(d.id)} className="btn-danger btn-sm flex-shrink-0"><Trash2 size={14} />Revocar</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
