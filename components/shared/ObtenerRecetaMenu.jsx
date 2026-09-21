import { useState, useRef, useEffect } from 'react'
import { ChevronDown, FileText, Shield, BarChart2, Microscope, Printer, X, BookOpen } from 'lucide-react'

const FONT_SIZES = [
  { id: 'small', label: 'Pequeña', css: '9px' },
  { id: 'medium', label: 'Mediana', css: '11px' },
  { id: 'large', label: 'Grande', css: '14px' },
]

const SECTIONS = [
  {
    id: 'ficha', icon: FileText, label: 'Ficha técnica', color: '#1a1a1a',
    items: [
      { id: 'full', label: 'Ficha completa (con costes)' },
      { id: 'simple', label: 'Ficha sin costes (para staff)' },
      { id: 'full_sub', label: 'Ficha + subrecetas (con costes)' },
      { id: 'simple_sub', label: 'Ficha + subrecetas (sin costes)' },
    ]
  },
  {
    id: 'alergenos', icon: Shield, label: 'Alérgenos', color: '#c0392b',
    items: [
      { id: 'alergenos', label: 'Solo alérgenos' },
      { id: 'alergenos_sub', label: 'Alérgenos + subrecetas' },
    ]
  },
  {
    id: 'escandallo', icon: BarChart2, label: 'Escandallo', color: '#2980b9',
    items: [
      { id: 'escandallo', label: 'Solo escandallo' },
      { id: 'escandallo_sub', label: 'Escandallo + subrecetas' },
    ]
  },
  {
    id: 'appcc', icon: Microscope, label: 'APPCC', color: '#27ae60',
    items: [
      { id: 'appcc', label: 'Ficha APPCC completa' },
    ]
  },
  {
    id: 'especiales', icon: Printer, label: 'Formatos especiales', color: '#8e44ad',
    items: [
      { id: 'a5', label: 'Ficha plegada A5' },
      { id: 'foto_alergenos', label: 'Solo foto + alérgenos (para sala)' },
    ]
  },
]

export default function ObtenerRecetaMenu({ onExport, type = 'ficha' }) {
  const [open, setOpen] = useState(false)
  const [fontSize, setFontSize] = useState('medium')
  const [dropdownStyle, setDropdownStyle] = useState({})
  const ref = useRef(null)
  const btnRef = useRef(null)

  useEffect(() => {
    const handleClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleOpen = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect()
      const dropdownWidth = 288 // w-72 = 18rem = 288px
      // Calcular posición: preferir alinear a la derecha del botón
      // pero asegurar que no se salga por la izquierda
      let rightPos = window.innerWidth - rect.right
      // En móvil, si el dropdown se saldría por la izquierda, ajustar
      if (rect.right - dropdownWidth < 8) {
        rightPos = Math.max(8, window.innerWidth - dropdownWidth - 8)
      }
      setDropdownStyle({
        position: 'fixed',
        top: rect.bottom + 4,
        right: rightPos,
        width: Math.min(dropdownWidth, window.innerWidth - 16),
        zIndex: 99999,
      })
    }
    setOpen(o => !o)
  }

  const handleExport = (mode) => {
    onExport(mode, fontSize)
    setOpen(false)
  }

  const sections = type === 'recipe'
    ? SECTIONS.filter(s => ['ficha', 'alergenos', 'escandallo', 'appcc'].includes(s.id))
    : SECTIONS

  return (
    <div className="relative" ref={ref}>
      <button
        ref={btnRef}
        onClick={handleOpen}
        className="btn-primary btn-sm flex items-center gap-1.5"
      >
        <BookOpen size={14} />
        Obtener receta
        <ChevronDown size={12} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className="bg-white rounded-xl shadow-symbio-lg border border-gray-100 overflow-hidden"
          style={dropdownStyle}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-symbio-black text-white">
            <div className="flex items-center gap-2">
              <BookOpen size={14} />
              <span className="font-semibold text-sm">Obtener receta</span>
            </div>
            <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-white">
              <X size={14} />
            </button>
          </div>

          {/* Selector de tamaño de fuente */}
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Tamaño de fuente</p>
            <div className="flex gap-2">
              {FONT_SIZES.map(f => (
                <button
                  key={f.id}
                  onClick={() => setFontSize(f.id)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                    fontSize === f.id
                      ? 'bg-symbio-red text-white border-symbio-red'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-symbio-red hover:text-symbio-red'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Secciones */}
          <div className="max-h-80 overflow-y-auto">
            {sections.map(section => {
              const Icon = section.icon
              return (
                <div key={section.id} className="border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-2 px-4 py-2 bg-gray-50">
                    <Icon size={13} style={{ color: section.color }} />
                    <span className="text-xs font-bold uppercase tracking-wide" style={{ color: section.color }}>
                      {section.label}
                    </span>
                  </div>
                  {section.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => handleExport(item.id)}
                      className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-red-50 hover:text-symbio-red transition-colors flex items-center gap-2 group"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-gray-300 group-hover:bg-symbio-red flex-shrink-0 transition-colors" />
                      {item.label}
                    </button>
                  ))}
                </div>
              )
            })}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 bg-gray-50 border-t border-gray-100">
            <p className="text-xs text-gray-400 text-center">Se abrirá en una nueva pestaña</p>
          </div>
        </div>
      )}
    </div>
  )
}
