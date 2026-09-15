import { useEffect, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import SemielaboradosTab from './SemielaboradosTab'
import useAuthStore from '../../hooks/useAuthStore'
import api from '../../utils/api'

export default function InventarioPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [restaurantId, setRestaurantId] = useState(user?.restaurantId || null)
  const [restaurants, setRestaurants] = useState([])

  useEffect(() => {
    if (!user?.restaurantId) {
      api.get('/restaurants', { params: { limit: 50 } })
        .then(r => {
          const rests = r.data.restaurants || []
          setRestaurants(rests)
          if (rests.length > 0 && !restaurantId) setRestaurantId(rests[0].id)
        })
        .catch(() => {})
    }
  }, [])

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-3 flex-wrap">
        <button onClick={() => navigate('/dashboard/operativas')} className="p-1.5 text-gray-400 hover:text-symbio-black rounded-lg">
          <ChevronLeft size={18}/>
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-symbio-black">Inventario de Semielaborados</h1>
          <p className="text-gray-500 text-sm mt-0.5">Stock, producciones y agenda de elaboración</p>
        </div>
        {restaurants.length > 1 && (
          <select value={restaurantId || ''} onChange={e => setRestaurantId(parseInt(e.target.value))} className="input-field w-48 text-sm">
            {restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
      </div>
      <SemielaboradosTab restaurantId={restaurantId} cartaId={null} />
    </div>
  )
}
