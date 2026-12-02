import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  LayoutDashboard, ScanLine, PackageCheck, MapPin, MessageCircle,
  BarChart3, Settings, Bell, Search, Sun, Moon, Menu, LogOut,
  Recycle, ChevronRight, UploadCloud, Camera, ShieldAlert,
  CircleCheck, Clock3, ArrowRight, Leaf, BatteryCharging
} from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { api, apiUrl } from './services/api'
import Landing from './pages/Landing'
import Scanner from './pages/Scanner'
import Dashboard from './pages/Dashboard'
import ItemsAndMap from './pages/ItemsAndMap'
import AssistantAndAnalytics from './pages/AssistantAndAnalytics'
import './App.css'

const nav = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/scanner', label: 'AI Scanner', icon: ScanLine },
  { to: '/items', label: 'My E-Waste', icon: PackageCheck },
  { to: '/centres', label: 'Recycling Centres', icon: MapPin },
  { to: '/assistant', label: 'AI Assistant', icon: MessageCircle },
  { to: '/analytics', label: 'Impact Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading-page">Loading ECOINTEL...</div>
  return user ? children : <Navigate to="/login" replace />
}

function AuthPage({ mode }) {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setError(''); setBusy(true)
    const fd = new FormData(e.currentTarget)
    try {
      if (mode === 'register') await register(fd.get('name'), fd.get('email'), fd.get('password'))
      else await login(fd.get('email'), fd.get('password'))
      navigate('/dashboard')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <main className="auth-page">
      <motion.form className="auth-card" onSubmit={submit} initial={{opacity:0,y:20}} animate={{opacity:1,y:0}}>
        <button type="button" className="brand brand-button" onClick={() => navigate('/')}>
          <span className="brand-mark"><Recycle size={20}/></span> ECOINTEL
        </button>
        <h1>{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
        <p>{mode === 'register' ? 'Start tracking responsible e-waste disposal.' : 'Continue to your e-waste intelligence dashboard.'}</p>
        {mode === 'register' && <label>Full name<input name="name" required minLength="2" /></label>}
        <label>Email address<input name="email" type="email" required /></label>
        <label>Password<input name="password" type="password" required minLength="8" /></label>
        {error && <div className="inline-error">{error}</div>}
        <button className="primary wide" disabled={busy}>{busy ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Sign in'}<ArrowRight size={17}/></button>
        <button type="button" className="text-button" onClick={() => navigate(mode === 'register' ? '/login' : '/register')}>
          {mode === 'register' ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>
      </motion.form>
    </main>
  )
}

function Shell({ children }) {
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('ecointel_theme') !== 'light')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  function toggleTheme() {
    setDark(v => { localStorage.setItem('ecointel_theme', v ? 'light' : 'dark'); return !v })
  }
  const title = nav.find(n => n.to === location.pathname)?.label || 'ECOINTEL'
  return (
    <div className={dark ? 'app dark' : 'app'}>
      <aside className={open ? 'sidebar open' : 'sidebar'}>
        <button className="brand" onClick={() => navigate('/dashboard')}><span className="brand-mark"><Recycle size={20}/></span>ECOINTEL</button>
        <nav>
          {nav.map(({to,label,icon:Icon}) =>
            <button key={to} className={location.pathname === to ? 'nav-item active' : 'nav-item'} onClick={() => {navigate(to); setOpen(false)}}>
              <Icon size={18}/><span>{label}</span>
            </button>)}
        </nav>
        <div className="sidebar-impact"><Leaf size={18}/><div><strong>Responsible recycling</strong><span>Protect people and the planet</span></div></div>
        <button className="nav-item logout" onClick={() => {logout(); navigate('/')}}><LogOut size={18}/><span>Sign out</span></button>
      </aside>
      {open && <button className="backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <div className="workspace">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setOpen(true)}><Menu size={20}/></button>
          <h2>{title}</h2>
          <div className="top-actions">
            <div className="search-box"><Search size={16}/><input aria-label="Search" placeholder="Search..." /></div>
            <button className="icon-button" onClick={toggleTheme} aria-label="Toggle theme">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
            <button className="icon-button"><Bell size={18}/></button>
            <button className="profile" onClick={() => navigate('/settings')}><span>{user?.name?.[0] || 'U'}</span><div><strong>{user?.name}</strong><small>{user?.role}</small></div></button>
          </div>
        </header>
        <main className="content"><AnimatePresence mode="wait"><motion.div key={location.pathname} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:.18}}>{children}</motion.div></AnimatePresence></main>
      </div>
    </div>
  )
}

function AppRoutes() {
  const shell = (page) => <Shell>{page}</Shell>
  return (
    <Routes>
      <Route path="/" element={<Landing/>}/>
      <Route path="/login" element={<AuthPage mode="login"/>}/>
      <Route path="/register" element={<AuthPage mode="register"/>}/>
      <Route path="/dashboard" element={<Protected>{shell(<Dashboard/>)}</Protected>}/>
      <Route path="/scanner" element={<Protected>{shell(<Scanner/>)}</Protected>}/>
      <Route path="/items" element={<Protected>{shell(<ItemsAndMap view="items"/>)}</Protected>}/>
      <Route path="/centres" element={<Protected>{shell(<ItemsAndMap view="centres"/>)}</Protected>}/>
      <Route path="/assistant" element={<Protected>{shell(<AssistantAndAnalytics view="assistant"/>)}</Protected>}/>
      <Route path="/analytics" element={<Protected>{shell(<AssistantAndAnalytics view="analytics"/>)}</Protected>}/>
      <Route path="/admin" element={<Protected>{shell(<Dashboard admin/>)}</Protected>}/>
      <Route path="/settings" element={<Protected>{shell(<SettingsPage/>)}</Protected>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  )
}

function SettingsPage() {
  const { user } = useAuth()
  return <div className="page"><div className="page-heading"><div><span className="eyebrow">ACCOUNT</span><h1>Profile & settings</h1></div></div>
    <section className="panel settings-panel"><div className="profile-avatar">{user?.name?.[0]}</div><div><h3>{user?.name}</h3><p>{user?.email}</p><span className="status-chip">{user?.role}</span></div></section>
    <section className="panel"><h3>Privacy and responsible use</h3><p className="muted">Uploaded images are stored as scan references. Classification data is validated by the backend and never presented as a confirmed internal-component inspection.</p></section>
  </div>
}

export default function App() {
  return <BrowserRouter><AuthProvider><AppRoutes/></AuthProvider></BrowserRouter>
}
