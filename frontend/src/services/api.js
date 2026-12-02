const API_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

export async function api(path, options = {}) {
  const token = localStorage.getItem('ecointel_token')
  const headers = { ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  if (!(options.body instanceof FormData) && options.body) {
    headers['Content-Type'] = 'application/json'
  }
  let response
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch {
    throw new Error(`Cannot connect to FastAPI at ${API_URL}. Verify the backend is running.`)
  }
  let data = null
  try { data = await response.json() } catch { data = null }
  if (!response.ok) {
    throw new Error(data?.detail || `Request failed (${response.status})`)
  }
  return data
}

export function apiUrl(path) {
  return `${API_URL}${path}`
}
