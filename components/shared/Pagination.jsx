import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Pagination component with editable page input
 * Props: page, total, limit, onPageChange
 */
export default function Pagination({ page, total, limit, onPageChange }) {
  const totalPages = Math.ceil(total / limit)
  const [inputVal, setInputVal] = useState('')
  const [editing, setEditing] = useState(false)

  if (total <= limit) return null

  const handleInputChange = (e) => {
    setInputVal(e.target.value)
  }

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      commitInput()
    } else if (e.key === 'Escape') {
      setEditing(false)
      setInputVal('')
    }
  }

  const commitInput = () => {
    const n = parseInt(inputVal, 10)
    if (!isNaN(n) && n >= 1 && n <= totalPages) {
      onPageChange(n)
    }
    setEditing(false)
    setInputVal('')
  }

  const handleSpanClick = () => {
    setInputVal(String(page))
    setEditing(true)
  }

  return (
    <div className="flex items-center justify-between mt-4">
      <p className="text-sm text-gray-500">
        Total: <span className="font-medium">{total}</span> registros
      </p>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page === 1}
          className="btn-secondary btn-sm disabled:opacity-40"
          title="Página anterior"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="flex items-center gap-1 text-sm text-gray-600">
          {editing ? (
            <input
              autoFocus
              type="number"
              min={1}
              max={totalPages}
              value={inputVal}
              onChange={handleInputChange}
              onKeyDown={handleInputKeyDown}
              onBlur={commitInput}
              className="w-14 text-center border border-symbio-red rounded px-1 py-0.5 text-sm focus:outline-none focus:ring-1 focus:ring-symbio-red"
            />
          ) : (
            <button
              onClick={handleSpanClick}
              title="Haz clic para ir a una página"
              className="min-w-[2rem] text-center px-2 py-0.5 rounded hover:bg-symbio-beige-dark transition-colors font-semibold text-symbio-black cursor-pointer"
            >
              {page}
            </button>
          )}
          <span className="text-gray-400">/ {totalPages}</span>
        </div>

        <button
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="btn-secondary btn-sm disabled:opacity-40"
          title="Página siguiente"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}