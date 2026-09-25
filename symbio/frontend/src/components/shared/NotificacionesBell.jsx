import { useEffect, useState, useCallback, useRef } from 'react'
import { Bell, X, CheckCheck, AlertTriangle, Clock } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'

const POLL_INTERVAL = 30000 // 30 segundos

export default function NotificacionesBell({ restaurantId }) {
  const { user } = useAuthStore()
  const [alertas, setAlertas] = useState([])
  const [noLeidas, setNoLeidas] = useState(0)
  const [open, setOpen] = useState(false)
  const [pushEnabled, setPushEnabled] = useState(false)
  const panelRef = useRef(null)
  const intervalRef = useRef(null)

  const loadAlertas = useCallback(async () => {
    try {
      const params = { no_leidas: '0' }
      if (restaurantId) params.restaurant_id = restaurantId
      const r = await api.get('/push/alertas', { params })
      const newAlertas = r.data.alertas || []
      const newNoLeidas = newAlertas.filter(a => !a.leida).length

      // Si hay nuevas alertas no leídas → notificación nativa
      if (newNoLeidas > noLeidas && noLeidas >= 0 && document.visibilityState === 'hidden') {
        const nuevas = newAlertas.filter(a => !a.leida).slice(0, newNoLeidas - noLeidas)
        nuevas.forEach(a => {
          if (Notification.permission === 'granted') {
            new Notification('SYMBIO — Alerta de stock', {
              body: a.mensaje,
              icon: '/favicon-sbo.png',
              badge: '/favicon-sbo.png',
              tag: `stock-${a.stock_id}`,
            })
          }
        })
      }

      setAlertas(newAlertas)
      setNoLeidas(newNoLeidas)
    } catch {}
  }, [restaurantId, noLeidas])

  // Polling cada 30s - arrancar inmediatamente
  useEffect(() => {
    // Pequeño delay para asegurar que el token está disponible
    const timer = setTimeout(() => {
      loadAlertas()
    }, 500)
    intervalRef.current = setInterval(loadAlertas, POLL_INTERVAL)
    // Escuchar evento de nueva alerta para recarga inmediata
    const handleStockAlerta = () => { setTimeout(loadAlertas, 1000) }
    window.addEventListener('stock-alerta', handleStockAlerta)
    return () => {
      clearTimeout(timer)
      clearInterval(intervalRef.current)
      window.removeEventListener('stock-alerta', handleStockAlerta)
    }
  }, [loadAlertas])

  // Cerrar panel al hacer clic fuera
  useEffect(() => {
    const handler = (e) => { if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Solicitar permiso de notificaciones
  const requestPermission = async () => {
    if (!('Notification' in window)) { toast.error('Tu navegador no soporta notificaciones'); return }
    const perm = await Notification.requestPermission()
    setPushEnabled(perm === 'granted')
    if (perm === 'granted') toast.success('Notificaciones activadas ✅')
    else toast.error('Notificaciones denegadas')
  }

  useEffect(() => {
    if ('Notification' in window) setPushEnabled(Notification.permission === 'granted')
  }, [])

  const marcarLeidas = async (ids) => {
    try {
      const body = { ids }
      if (restaurantId) body.restaurant_id = restaurantId
      await api.put('/push/alertas', body)
      setAlertas(prev => prev.map(a => ids.length === 0 || ids.includes(a.id) ? { ...a, leida: 1 } : a))
      setNoLeidas(0)
    } catch {}
  }

  const marcarTodas = () => marcarLeidas([])

  const eliminarLeidas = async () => {
    try {
      await api.delete('/push/alertas', { data: { restaurant_id: restaurantId } })
      setAlertas(prev => prev.filter(a => !a.leida))
      toast.success('Alertas leídas eliminadas')
    } catch {}
  }
  const marcarUna = (id) => marcarLeidas([id])

  const tipoIcon = (tipo) => tipo === 'caducidad_proxima'
    ? <Clock size={14} className="text-orange-500 flex-shrink-0"/>
    : <AlertTriangle size={14} className="text-red-500 flex-shrink-0"/>

  return (
    <div className="relative" ref={panelRef}>
      {/* Botón campana */}
      <button onClick={() => { setOpen(o => !o); if (!open) loadAlertas() }}
        className="relative p-2 text-gray-400 hover:text-symbio-black rounded-lg transition-colors">
        <Bell size={18}/>
        {noLeidas > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold leading-none">
            {noLeidas > 9 ? '9+' : noLeidas}
          </span>
        )}
      </button>

      {/* Panel de alertas */}
      {open && (
        <div className="fixed top-16 left-4 right-4 sm:left-auto sm:right-auto sm:absolute sm:top-full sm:mt-2 sm:w-80 w-auto max-w-sm bg-white rounded-2xl shadow-symbio-lg border border-gray-100 z-[9999] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-symbio-beige">
            <div className="flex items-center gap-2">
              <Bell size={15} className="text-symbio-red"/>
              <span className="font-semibold text-sm">Alertas de stock</span>
              {noLeidas > 0 && <span className="badge-red text-xs">{noLeidas} nuevas</span>}
            </div>
            <div className="flex items-center gap-1">
              <div className="flex items-center gap-2">
                {noLeidas > 0 && (
                  <button onClick={marcarTodas} className="text-xs text-gray-500 hover:text-symbio-red flex items-center gap-1">
                    <CheckCheck size={12}/>Marcar leídas
                  </button>
                )}
                {alertas.some(a => a.leida) && (
                  <button onClick={eliminarLeidas} className="text-xs text-red-400 hover:text-red-600 flex items-center gap-1">
                    <X size={11}/>Limpiar
                  </button>
                )}
              </div>
              <button onClick={() => setOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded"><X size={14}/></button>
            </div>
          </div>

          {/* Lista de alertas */}
          <div className="max-h-72 overflow-y-auto">
            {alertas.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                <Bell size={24} className="mx-auto mb-2 opacity-30"/>
                Sin alertas pendientes
              </div>
            ) : alertas.map(a => (
              <div key={a.id} onClick={() => !a.leida && marcarUna(a.id)}
                className={`flex items-start gap-3 px-4 py-3 border-b border-gray-50 cursor-pointer hover:bg-gray-50 transition-colors ${!a.leida ? 'bg-red-50/50' : ''}`}>
                {tipoIcon(a.tipo)}
                <div className="flex-1 min-w-0">
                  <p className={`text-xs leading-tight ${!a.leida ? 'font-semibold text-gray-800' : 'text-gray-500'}`}>{a.mensaje}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{new Date(a.created_at).toLocaleString('es-ES')}</p>
                </div>
                {!a.leida 
                  ? <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0 mt-1"/>
                  : <button onClick={async (e) => { e.stopPropagation(); await api.delete('/push/alertas', { data: { ids: [a.id] } }); setAlertas(prev => prev.filter(x => x.id !== a.id)) }} className="p-0.5 text-gray-300 hover:text-red-400 rounded flex-shrink-0"><X size={11}/></button>
                }
              </div>
            ))}
          </div>

          {/* Footer: activar notificaciones */}
          <div className="px-4 py-2.5 border-t bg-gray-50">
            {!pushEnabled ? (
              <button onClick={requestPermission} className="w-full text-xs text-center text-symbio-red hover:underline flex items-center justify-center gap-1">
                <Bell size={11}/>Activar notificaciones del navegador
              </button>
            ) : (
              <p className="text-xs text-center text-green-600">🔔 Notificaciones activadas</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
