import { useEffect, useState } from 'react'
import { MapPin, Navigation, Recycle, Search, ExternalLink, Trash2 } from 'lucide-react'
import { api } from '../services/api'

const statuses = [
  'Identified',
  'Pending Collection',
  'Ready for Recycling',
  'Handed Over',
  'Recycling Completed',
]

export default function ItemsAndMap({ view }) {
  const [items, setItems] = useState([])
  const [centres, setCentres] = useState([])
  const [meta, setMeta] = useState(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (view === 'items') {
      api('/api/items').then(setItems).catch(e => setError(e.message))
    } else {
      api('/api/recycling-centres').then(setCentres).catch(() => {})
    }
  }, [view])

  async function search(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ query, radius })
      const data = await api('/api/recycling-centres/nearby?' + params)
      setCentres(data.results)
      setMeta(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function updateStatus(id, status) {
    try {
      await api(`/api/items/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setItems(values => values.map(item => item.id === id ? { ...item, status } : item))
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove(id) {
    if (!window.confirm('Remove this item from your tracking records?')) return
    try {
      await api(`/api/items/${id}`, { method: 'DELETE' })
      setItems(values => values.filter(item => item.id !== id))
    } catch (err) {
      setError(err.message)
    }
  }

  if (view === 'items') {
    return (
      <div className="page">
        <div className="page-heading">
          <div><span className="eyebrow">COLLECTION JOURNEY</span><h1>My E-Waste</h1></div>
        </div>
        {error && <div className="inline-error">{error}</div>}
        <div className="tracking-grid">
          {items.length ? items.map(item => (
            <section className="panel tracking-card" key={item.id}>
              <div className="tracking-top">
                <span className="item-icon"><Recycle /></span>
                <div><h3>{item.item_name}</h3><p>{item.category || 'Electronic item'}</p></div>
                <button className="icon-button" onClick={() => remove(item.id)} aria-label="Delete item"><Trash2 size={16}/></button>
              </div>
              <div className="timeline">
                {statuses.map((status, index) => (
                  <div className={statuses.indexOf(item.status) >= index ? 'done' : ''} key={status}>
                    <span>{index + 1}</span><small>{status}</small>
                  </div>
                ))}
              </div>
              <label>Status
                <select value={item.status} onChange={e => updateStatus(item.id, e.target.value)}>
                  {statuses.map(status => <option key={status}>{status}</option>)}
                </select>
              </label>
            </section>
          )) : (
            <section className="panel empty-state full">
              <Recycle /><h3>No items in your collection</h3>
              <p>Completed scans can be saved here and tracked by status.</p>
            </section>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div><span className="eyebrow">INDIA COLLECTION OPTIONS</span><h1>Recycling centres</h1></div>
      </div>
      <form className="locator-bar" onSubmit={search}>
        <div className="search-location"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="City or PIN code" required/></div>
        <button className="primary" disabled={loading}>{loading ? 'Searching...' : 'Search area'}</button>
      </form>
      {error && <div className="inline-error">{error}</div>}
      <div className="map-layout">
        <section className="map-panel" style={{display:'grid',placeItems:'center',background:'linear-gradient(135deg,#edf6ef,#d9ede1)',color:'#397257'}}>
          <div style={{textAlign:'center',padding:'24px'}}>
            <MapPin size={44}/>
            <h3>Local SQLite centre search</h3>
            <p>Search records by city or PIN code. External map and geolocation services are disabled.</p>
          </div>
        </section>
        <section className="panel centre-list">
          <div className="panel-heading"><div><span className="eyebrow">SEARCH RESULTS</span><h3>{centres.length} listed points</h3></div></div>
          {meta && <p className="source-note">{meta.note}</p>}
          {centres.length ? centres.map((c, i) => (
            <article key={c.id || i}>
              <div className="centre-icon"><MapPin/></div>
              <div>
                <h3>{c.name}</h3><p>{c.address}</p>
                <small>{c.distance_m ? `${Math.round(c.distance_m / 100) / 10} km · ` : ''}{c.verification_status}</small>
                <div className="centre-actions">
                  {c.latitude && <a href={`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`} target="_blank" rel="noreferrer">Directions <Navigation size={14}/></a>}
                  {c.website && <a href={c.website} target="_blank" rel="noreferrer">Website <ExternalLink size={14}/></a>}
                </div>
              </div>
            </article>
          )) : (
            <div className="empty-state"><MapPin/><h3>No results loaded</h3><p>Enter a location to search OpenStreetMap-listed recycling points. Authorization is not assumed.</p></div>
          )}
        </section>
      </div>
    </div>
  )
}
