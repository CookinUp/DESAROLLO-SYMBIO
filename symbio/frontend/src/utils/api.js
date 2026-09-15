import axios from 'axios'
const api = axios.create({ baseURL: '/api', withCredentials: true, timeout: 30000 })
api.interceptors.request.use(cfg => { const token = localStorage.getItem('accessToken'); if (token) cfg.headers.Authorization = `Bearer ${token}`; return cfg })
let isRefreshing = false; let failedQueue = []
const processQueue = (error, token = null) => { failedQueue.forEach(p => { if (error) p.reject(error); else p.resolve(token) }); failedQueue = [] }
api.interceptors.response.use(r => r, async err => {
  const orig = err.config
  if (err.response?.status === 401 && !orig._retry) {
    if (isRefreshing) return new Promise((resolve, reject) => { failedQueue.push({ resolve, reject }) }).then(token => { orig.headers.Authorization = `Bearer ${token}`; return api(orig) }).catch(e => Promise.reject(e))
    orig._retry = true; isRefreshing = true
    const rt = localStorage.getItem('refreshToken')
    if (!rt) { isRefreshing = false; localStorage.clear(); window.location.href = '/login'; return Promise.reject(err) }
    try {
      const { data } = await axios.post('/api/auth/refresh-token', { refreshToken: rt })
      localStorage.setItem('accessToken', data.accessToken)
      api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`
      processQueue(null, data.accessToken)
      orig.headers.Authorization = `Bearer ${data.accessToken}`
      // Preserve method explicitly to avoid GET conversion
      const retryConfig = { ...orig, method: orig.method || 'GET' }
      return api(retryConfig)
    } catch (refreshErr) { processQueue(refreshErr, null); localStorage.clear(); window.location.href = '/login'; return Promise.reject(refreshErr) }
    finally { isRefreshing = false }
  }
  return Promise.reject(err)
})
export default api
