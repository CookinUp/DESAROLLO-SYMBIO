import { useState, useEffect, useRef } from 'react'
import { Bell, X, CheckCheck, Building2, ExternalLink } from 'lucide-react'
import api from '../../utils/api'
import { useNavigate } from 'react-router-dom'

export default function SuperAdminNotifications() {
  const [open, setOpen] = useState(false)
  const [notifs, setNotifs] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get('/superadmin/notifications?limit=20')
      setNotifs(r.data.notifications || [])
      setUnread(r.data.total_unread || 0)
    } catch (e) {}
    finally { setLoading(false) }
  }

  useEffect(() => {
    load()
    const interval = setInterval(load, 60000) // Recargar cada minuto
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const handleClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const markRead = async (id = null) => {
    try {
      await api.post('/superadmin/notifications', { action: 'mark_read', id })
      load()
    } catch (e) {}
  }

  const getIcon = (type) => {
    if (type === 'new_license') return <Building2 size={16} className="text-symbio-red" />
    return <Bell size={16} className="text-gray-400" />
  }

  const formatDate = (d) => {
    if (!d) return ''
    const date = new Date(d)
    const now = new Date()
    const diff = Math.floor((now - date) / 1000)
    if (diff < 60) return 'Ahora'
    if (diff < 3600) return `Hace ${Math.floor(diff/60)} min`
    if (diff < 86400) return `Hace ${Math.floor(diff/3600)}h`
    return date.toLocaleDateString('es-ES', { day:'2-digit', month:'short' })
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => { setOpen(o => !o); if (!open) load() }}
        className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
        title="Notificaciones"
      >
        <Bell size={20} className="text-gray-600" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-symbio-red text-white text-xs rounded-full flex items-center justify-center font-bold animate-pulse">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-10 w-80 bg-white rounded-xl shadow-symbio-lg border border-gray-100 z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <h3 className="font-bold text-sm">Notificaciones</h3>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button onClick={() => markRead()} className="text-xs text-symbio-red hover:underline flex items-center gap-1">
                  <CheckCheck size={12} /> Marcar todas leídas
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Lista */}
          <div className="max-h-80 overflow-y-auto">
            {loading && notifs.length === 0 ? (
              <div className="flex justify-center py-8"><div className="spinner w-6 h-6" /></div>
            ) : notifs.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                <Bell size={24} className="mx-auto mb-2 opacity-30" />
                Sin notificaciones
              </div>
            ) : (
              notifs.map(n => (
                <div
                  key={n.id}
                  className={`px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer ${!n.read ? 'bg-red-50/40' : ''}`}
                  onClick={() => {
                    markRead(n.id)
                    if (n.type === 'new_license') { navigate('/superadmin/licenses'); setOpen(false) }
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-symbio-beige flex items-center justify-center flex-shrink-0 mt-0.5">
                      {getIcon(n.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm leading-tight ${!n.read ? 'font-semibold' : 'font-medium'}`}>{n.title}</p>
                        {!n.read && <span className="w-2 h-2 bg-symbio-red rounded-full flex-shrink-0 mt-1" />}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
                      <p className="text-xs text-gray-400 mt-1">{formatDate(n.created_at)}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {notifs.length > 0 && (
            <div className="px-4 py-2 border-t border-gray-100 text-center">
              <button
                onClick={() => { navigate('/superadmin/licenses'); setOpen(false) }}
                className="text-xs text-symbio-red hover:underline flex items-center gap-1 mx-auto"
              >
                Ver todas las licencias <ExternalLink size={10} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
