import { useState, useEffect, useCallback } from 'react'
import api from '../../utils/api'

export function useBusinessClients() {
  const [clients, setClients] = useState([])
  useEffect(() => {
    api.get('/business-clients?limit=200').then(r => setClients(r.data.clients || [])).catch(() => {})
  }, [])
  return clients
}

export function useRestaurants() {
  const [restaurants, setRestaurants] = useState([])
  useEffect(() => {
    api.get('/restaurants?limit=200').then(r => setRestaurants(r.data.restaurants || [])).catch(() => {})
  }, [])
  return restaurants
}

export function useServicios() {
  const [servicios, setServicios] = useState([])
  useEffect(() => {
    api.get('/consultoria/servicios').then(r => setServicios(r.data.servicios || [])).catch(() => {})
  }, [])
  return servicios
}

export function fmt2(v) { return parseFloat(v || 0).toFixed(2) }
export function fmtDate(d) { if (!d) return '—'; return new Date(d).toLocaleDateString('es-ES') }
export function fmtMoney(v) { return parseFloat(v || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' }
