import { useState, useEffect } from 'react'

export default function CookieBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const accepted = localStorage.getItem('symbio_cookies_accepted')
    if (!accepted) setVisible(true)
  }, [])

  const accept = () => {
    localStorage.setItem('symbio_cookies_accepted', '1')
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[200] bg-symbio-black text-white shadow-2xl border-t-2 border-symbio-red">
      <div className="max-w-5xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="flex items-start gap-3 flex-1">
          <span className="text-2xl flex-shrink-0">🍪</span>
          <div>
            <p className="font-bold text-white text-sm mb-1">Uso de cookies técnicas</p>
            <p className="text-gray-300 text-sm leading-relaxed">
              SYMBIO utiliza únicamente cookies técnicas esenciales para el funcionamiento de la aplicación (autenticación y sesión). No utilizamos cookies de seguimiento ni publicidad.{' '}
              <a href="/privacidad" target="_blank" rel="noopener noreferrer" className="text-symbio-red hover:underline font-semibold">
                Política de privacidad
              </a>
            </p>
          </div>
        </div>
        <button
          onClick={accept}
          className="flex-shrink-0 bg-symbio-red text-white px-6 py-3 rounded-xl text-sm font-bold hover:bg-symbio-red-dark transition-colors whitespace-nowrap"
        >
          Entendido ✓
        </button>
      </div>
    </div>
  )
}