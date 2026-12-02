import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Package, CheckCircle2, Clock3, ScanLine, ArrowUpRight, Recycle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'

export default function Dashboard({ admin=false }) {
  const [data,setData] = useState(null)
  const [items,setItems] = useState([])
  const [error,setError] = useState('')
  useEffect(()=>{Promise.all(admin?[api('/api/admin/overview')]:[api('/api/analytics/overview'),api('/api/items')]).then(v=>admin?setData(v[0]):(setData(v[0]),setItems(v[1]))).catch(e=>setError(e.message))},[admin])
  const cards = admin ? [
    ['Registered users',data?.users||0,Package],['Scanned items',data?.scans||0,ScanLine],
    ['Tracked items',data?.items||0,Recycle],['Verified completions',data?.recycling_completions||0,CheckCircle2]
  ] : [
    ['Items identified',data?.total_identified||0,Package],['Items collected',data?.items_collected||0,CheckCircle2],
    ['Recycled',data?.items_recycled||0,Recycle],['Pending',data?.items_pending||0,Clock3]
  ]
  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">{admin?'ADMIN CONTROL':'MY WORKSPACE'}</span><h1>{admin?'Administration overview':'Good to see you'}</h1></div>{!admin&&<Link className="primary" to="/scanner"><ScanLine size={18}/>Scan e-waste</Link>}</div>
    {error&&<div className="inline-error">{error}</div>}
    <div className="metric-grid">{cards.map(([label,value,Icon],i)=><motion.section className="metric-card" key={label} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{delay:i*.06}}><div className="metric-icon"><Icon/></div><div><p>{label}</p><h2>{value}</h2></div><ArrowUpRight size={16}/></motion.section>)}</div>
    {!admin&&<div className="dashboard-grid"><section className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow">RECENT ACTIVITY</span><h3>My e-waste</h3></div><Link to="/items">View all</Link></div>{items.length?<div className="item-list">{items.slice(0,5).map(i=><div className="item-row" key={i.id}><span className="item-icon"><Recycle size={18}/></span><div><strong>{i.item_name}</strong><small>{i.category||'Electronic item'} · {new Date(i.created_at).toLocaleDateString()}</small></div><span className="status-chip">{i.status}</span></div>)}</div>:<div className="empty-state"><Recycle/><h3>No tracked items yet</h3><p>Scan an item to start your responsible disposal record.</p><Link className="primary" to="/scanner">Start scanning</Link></div>}</section><section className="panel impact-panel"><span className="eyebrow">TRANSPARENT ANALYTICS</span><h3>Your impact</h3><div className="impact-ring"><div><b>{data?.items_recycled||0}</b><small>completed</small></div></div><p>Database-backed progress only. Material weights and carbon savings are not estimated.</p></section></div>}
  </div>
}
