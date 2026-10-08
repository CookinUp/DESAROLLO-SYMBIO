import { useState, useRef, useEffect } from 'react'
import { Search, X } from 'lucide-react'

/**
 * ProductSearch — selector con búsqueda en tiempo real
 * Props:
 *   products: array de { id, name, unit, real_unit_cost, is_semi_processed, family_id }
 *   value: id seleccionado actualmente
 *   onChange: (id, product) => void
 *   placeholder: string
 *   className: string
 *   nonFoodFamilyIds: array de legacy_id de familias non-food (ej: [44, 47])
 */
export default function ProductSearch({ products = [], value, onChange, placeholder = 'Buscar producto...', className = '', nonFoodFamilyIds = [], initialName = '', onCreateProduct = null, onRemove = null }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  // Nombre del producto seleccionado
  const selected = products.find(p => p.id == value) || (value && initialName ? { id: value, name: initialName, real_unit_cost: 0 } : null)

  // Filtrar productos por query
  const filtered = query.length >= 1
    ? products.filter(p => p.name.toLowerCase().includes(query.toLowerCase())).slice(0, 50)
    : []

  // Al seleccionar un producto
  const select = (p) => {
    onChange(p.id, p)
    setQuery('')
    setOpen(false)
  }

  // Limpiar selección
  const clear = () => {
    onChange('', null)
    setQuery('')
    setOpen(false)
    inputRef.current?.focus()
  }

  // Teclado
  const onKeyDown = (e) => {
    if (!open || filtered.length === 0) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlighted(h => Math.min(h + 1, filtered.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)) }
    if (e.key === 'Enter') { e.preventDefault(); if (filtered[highlighted]) select(filtered[highlighted]) }
    if (e.key === 'Escape') { setOpen(false); setQuery('') }
  }

  // Cerrar al hacer click fuera
  useEffect(() => {
    const handler = (e) => { if (!inputRef.current?.closest('.product-search-wrap')?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Scroll al item destacado
  useEffect(() => {
    if (listRef.current) {
      const item = listRef.current.children[highlighted]
      item?.scrollIntoView({ block: 'nearest' })
    }
  }, [highlighted])

  return (
    <div className={`product-search-wrap relative w-full ${className}`} style={{minWidth:0}}>
      {selected && !open ? (
        // Mostrar producto seleccionado
        <div className="flex items-center gap-1 input-field cursor-pointer w-full" style={{minWidth:0}} onClick={() => { setOpen(true); setQuery(''); setTimeout(() => inputRef.current?.focus(), 50) }}>
          <span className="flex-1 min-w-0" style={{wordBreak:'break-word',overflowWrap:'break-word',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{selected.name}</span>
          {selected.real_unit_cost > 0 && <span className="text-green-700 whitespace-nowrap flex-shrink-0" style={{fontSize:'inherit'}}>{parseFloat(selected.real_unit_cost).toFixed(2)}€</span>}
          <button type="button" onClick={e => { e.stopPropagation(); clear() }} className="text-gray-400 hover:text-red-500 flex-shrink-0"><X size={12} /></button>
        </div>
      ) : (
        // Input de búsqueda
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => { setQuery(e.target.value); setOpen(true); setHighlighted(0) }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className="input-field pl-9"
            autoComplete="off"
          />
        </div>
      )}

      {/* Dropdown con resultados */}
      {open && filtered.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-symbio-lg max-h-52 overflow-y-auto" ref={listRef}>
          {filtered.map((p, i) => (
            <div
              key={p.id}
              onMouseDown={() => select(p)}
              className={`px-2 py-1.5 cursor-pointer text-xs flex items-center justify-between gap-1 ${i === highlighted ? 'bg-symbio-red text-white' : 'hover:bg-symbio-beige'}`}
            >
              <span className="truncate flex-1">{p.name}</span>
              <div className="flex items-center gap-2 flex-shrink-0">
                {p.unit && <span className={`text-xs ${i === highlighted ? 'text-red-100' : 'text-gray-400'}`}>{p.unit}</span>}
                {p.real_unit_cost > 0 && <span className={`font-medium ${i === highlighted ? 'text-white' : 'text-green-700'}`}>{parseFloat(p.real_unit_cost).toFixed(2)} €</span>}
                {nonFoodFamilyIds.includes(p.family_legacy_id) && <span className={`text-xs px-1 rounded ${i === highlighted ? 'bg-red-700 text-white' : 'bg-orange-100 text-orange-700'}`}>NF</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      {/* Sin resultados - prompt crear */}
      {open && query.length >= 1 && filtered.length === 0 && (
        <div className="absolute z-[9999] w-full mt-1 bg-white border-2 border-symbio-red rounded-xl shadow-symbio-lg px-4 py-3 text-xs" style={{minWidth:'260px'}}>
          <p className="font-semibold text-symbio-black mb-1">🔍 "{query}"</p>
          <p className="text-gray-500 mb-3">Este producto no está en tu catálogo.</p>
          {onCreateProduct ? (
            <div className="flex items-center gap-2">
              <span className="text-gray-600 font-medium">¿Deseas crearlo?</span>
              <button type="button" onMouseDown={() => { setOpen(false); setQuery(''); onCreateProduct(query) }}
                className="px-3 py-1.5 bg-symbio-red text-white rounded-lg text-xs font-bold hover:bg-symbio-red-dark transition-colors">
                Sí, crear
              </button>
              <button type="button" onMouseDown={() => { setOpen(false); setQuery(''); if(onRemove) onRemove() }}
                className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors">
                No
              </button>
            </div>
          ) : (
            <p className="text-gray-400">Sin resultados para "{query}"</p>
          )}
        </div>
      )}
      {open && query.length === 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-symbio p-2 text-xs text-gray-400">
          Escribe para buscar...
        </div>
      )}
    </div>
  )
}
