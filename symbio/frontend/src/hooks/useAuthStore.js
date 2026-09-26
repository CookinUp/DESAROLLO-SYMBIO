import { create } from 'zustand'
import api from '../utils/api'
import { getDeviceFingerprint } from '../utils/deviceFingerprint'

const useAuthStore = create((set, get) => ({
  user: null, isAuthenticated: false, isLoading: true,
  init: async () => {
    const token = localStorage.getItem('accessToken')
    if (!token) { set({ isLoading: false }); return }
    // Timeout de seguridad: si init tarda más de 5s, forzar isLoading=false y redirigir
    const safetyTimeout = setTimeout(() => {
      set({ isLoading: false })
      if (window.location.pathname !== '/login') window.location.href = '/login'
    }, 5000)
    try {
      const { data } = await api.get('/auth/me')
      const u = data.user
      if (u.avatar_url && !u.avatarUrl) u.avatarUrl = u.avatar_url
      clearTimeout(safetyTimeout)
      set({ user: u, isAuthenticated: true, isLoading: false })
    } catch (err) {
      // Si es error de red (offline/SW), no limpiar sesión
      if (!err.response) {
        // Sin respuesta del servidor - puede ser offline
        set({ isLoading: false })
        return
      }
      const rt = localStorage.getItem('refreshToken')
      if (rt) {
        try {
          const { data } = await api.post('/auth/refresh-token', { refreshToken: rt })
          localStorage.setItem('accessToken', data.accessToken)
          const { data: me } = await api.get('/auth/me')
          const mu = me.user
          if (mu.avatar_url && !mu.avatarUrl) mu.avatarUrl = mu.avatar_url
          clearTimeout(safetyTimeout)
          set({ user: mu, isAuthenticated: true, isLoading: false })
          return
        } catch {}
      }
      // Token inválido - limpiar y redirigir al login
      clearTimeout(safetyTimeout)
      localStorage.clear()
      set({ isLoading: false })
      // Forzar recarga para limpiar caché del SW
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
  },
  login: async (email, password) => {
    const deviceFingerprint = await getDeviceFingerprint()
    const { data } = await api.post('/auth/login', { email, password, deviceFingerprint })
    localStorage.setItem('accessToken', data.accessToken)
    localStorage.setItem('refreshToken', data.refreshToken)
    set({ user: data.user, isAuthenticated: true })
    return data.user
  },
  logout: async () => {
    try { await api.post('/auth/logout', { refreshToken: localStorage.getItem('refreshToken') }) } catch {}
    localStorage.clear()
    set({ user: null, isAuthenticated: false })
  },
  updateUser: (updates) => set(s => ({ user: { ...s.user, ...updates } })),
}))
export default useAuthStore