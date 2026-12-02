import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('ecointel_token')
    if (!token) return setLoading(false)
    api('/api/auth/me').then(setUser).catch(() => localStorage.removeItem('ecointel_token')).finally(() => setLoading(false))
  }, [])

  async function login(email, password) {
    const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    localStorage.setItem('ecointel_token', data.access_token)
    setUser(data.user)
  }

  async function register(name, email, password) {
    const data = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) })
    localStorage.setItem('ecointel_token', data.access_token)
    setUser(data.user)
  }

  async function logout() {
    try { await api('/api/auth/logout', { method: 'POST' }) } catch {}
    localStorage.removeItem('ecointel_token')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
