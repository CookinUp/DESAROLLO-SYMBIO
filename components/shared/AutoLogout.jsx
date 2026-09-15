import { useEffect, useRef, useState, useCallback } from 'react'
import useAuthStore from '../../hooks/useAuthStore'
import toast from 'react-hot-toast'

const INACTIVITY_TIMEOUT = 2 * 60 * 60 * 1000  // 2 horas en ms
const WARNING_BEFORE = 5 * 60 * 1000             // Aviso 5 min antes

export default function AutoLogout() {
  const { isAuthenticated, logout } = useAuthStore()
  const [showWarning, setShowWarning] = useState(false)
  const [countdown, setCountdown] = useState(300) // 5 min en segundos
  const timerRef = useRef(null)
  const warningTimerRef = useRef(null)
  const countdownRef = useRef(null)

  const resetTimer = useCallback(() => {
    if (!isAuthenticated) return
    setShowWarning(false)
    setCountdown(300)
    clearTimeout(timerRef.current)
    clearTimeout(warningTimerRef.current)
    clearInterval(countdownRef.current)

    // Timer de aviso (5 min antes del logout)
    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true)
      setCountdown(300)
      // Countdown cada segundo
      countdownRef.current = setInterval(() => {
        setCountdown(c => {
          if (c <= 1) {
            clearInterval(countdownRef.current)
            return 0
          }
          return c - 1
        })
      }, 1000)
    }, INACTIVITY_TIMEOUT - WARNING_BEFORE)

    // Timer de logout
    timerRef.current = setTimeout(() => {
      setShowWarning(false)
      toast.error('Sesión cerrada por inactividad', { duration: 5000 })
      logout()
    }, INACTIVITY_TIMEOUT)
  }, [isAuthenticated, logout])

  const stayConnected = () => {
    resetTimer()
    toast.success('Sesión renovada')
  }

  useEffect(() => {
    if (!isAuthenticated) return

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click']
    
    // Throttle para no resetear en cada movimiento
    let lastReset = 0
    const handleActivity = () => {
      const now = Date.now()
      if (now - lastReset > 30000) { // Reset máximo cada 30 segundos
        lastReset = now
        if (!showWarning) resetTimer()
      }
    }

    events.forEach(e => window.addEventListener(e, handleActivity, { passive: true }))
    resetTimer()

    return () => {
      events.forEach(e => window.removeEventListener(e, handleActivity))
      clearTimeout(timerRef.current)
      clearTimeout(warningTimerRef.current)
      clearInterval(countdownRef.current)
    }
  }, [isAuthenticated, resetTimer, showWarning])

  if (!isAuthenticated || !showWarning) return null

  const minutes = Math.floor(countdown / 60)
  const seconds = countdown % 60

  return (
    <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-sm p-6 text-center animate-slide-up">
        <div className="w-16 h-16 rounded-full bg-yellow-100 flex items-center justify-center mx-auto mb-4">
          <span className="text-3xl">⏰</span>
        </div>
        <h3 className="font-bold text-lg text-symbio-black mb-2">
          Sesión a punto de expirar
        </h3>
        <p className="text-gray-500 text-sm mb-4">
          Tu sesión se cerrará automáticamente por inactividad en:
        </p>
        <div className="text-4xl font-bold text-symbio-red mb-6 font-mono">
          {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => { logout(); setShowWarning(false) }}
            className="btn-secondary flex-1"
          >
            Cerrar sesión
          </button>
          <button
            onClick={stayConnected}
            className="btn-primary flex-1"
          >
            Seguir conectado
          </button>
        </div>
      </div>
    </div>
  )
}
