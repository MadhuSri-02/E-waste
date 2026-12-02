import { useEffect, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from 'recharts'
import { Send, Bot, User, BarChart3, ShieldCheck } from 'lucide-react'
import { api } from '../services/api'

const colors = ['#28bd78','#88d45d','#0f7652','#b7e874','#4d9f82']

export default function AssistantAndAnalytics({ view }) {
  const [history, setHistory] = useState([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (view === 'assistant') {
      api('/api/chat/history').then(setHistory).catch(e => setError(e.message))
    }
  }, [view])

  async function submit(e) {
    e.preventDefault()
    if (!message.trim()) return
    const text = message
    setMessage('')
    setBusy(true)
    setError('')
    setHistory(values => [...values, { role: 'user', message: text }])
    try {
      const response = await api('/api/chat/message', {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      })
      setHistory(values => [...values, {
        role: 'assistant',
        message: response.message,
        source_status: response.source_status,
      }])
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (view === 'assistant') {
    return (
      <div className="page">
        <div className="page-heading"><div><span className="eyebrow">SOURCE-AWARE GUIDANCE</span><h1>AI Recycling Assistant</h1></div></div>
        <div className="chat-layout">
          <section className="chat-main panel">
            <div className="chat-messages">
              {history.length ? history.map((item, index) => (
                <div className={`chat-message ${item.role}`} key={index}>
                  <span>{item.role === 'assistant' ? <Bot/> : <User/>}</span>
                  <div><p>{item.message}</p>{item.source_status && <small><ShieldCheck size={12}/>{item.source_status}</small>}</div>
                </div>
              )) : (
                <div className="chat-welcome"><Bot/><h3>How can I help you recycle safely?</h3><p>Ask about preparation, battery risks, data safety or collection options.</p></div>
              )}
              {busy && <div className="chat-message assistant"><span><Bot/></span><div className="typing"><i/><i/><i/></div></div>}
            </div>
            <form className="chat-input" onSubmit={submit}>
              <input value={message} onChange={e => setMessage(e.target.value)} placeholder="Ask about e-waste recycling..." disabled={busy}/>
              <button aria-label="Send message" disabled={busy}><Send size={18}/></button>
            </form>
            {error && <div className="inline-error">{error}</div>}
          </section>
          <aside className="panel suggestions">
            <h3>Suggested questions</h3>
            {['How should I dispose of an old laptop?','Is a swollen phone battery dangerous?','Can a broken charger be recycled?','How do I prepare a phone for recycling?'].map(question => (
              <button key={question} onClick={() => setMessage(question)}>{question}</button>
            ))}
          </aside>
        </div>
      </div>
    )
  }
  return <Analytics />
}

function Analytics() {
  const [overview, setOverview] = useState(null)
  const [monthly, setMonthly] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/api/analytics/overview'), api('/api/analytics/monthly')])
      .then(([overviewData, monthlyData]) => { setOverview(overviewData); setMonthly(monthlyData) })
      .catch(err => setError(err.message))
  }, [])

  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">DATABASE-BACKED RESULTS</span><h1>Environmental Impact</h1></div></div>
      {error && <div className="inline-error">{error}</div>}
      <div className="analytics-grid">
        <section className="panel chart-panel wide">
          <div className="panel-heading"><div><span className="eyebrow">ACTIVITY</span><h3>Monthly recycling activity</h3></div></div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly}>
                <defs><linearGradient id="green" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#28bd78" stopOpacity=".35"/><stop offset="95%" stopColor="#28bd78" stopOpacity="0"/></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="month"/><YAxis allowDecimals={false}/><Tooltip/>
                <Area type="monotone" dataKey="identified" stroke="#28bd78" fill="url(#green)"/><Area type="monotone" dataKey="recycled" stroke="#88d45d" fill="transparent"/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel chart-panel">
          <div className="panel-heading"><div><span className="eyebrow">CATEGORIES</span><h3>E-waste distribution</h3></div></div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={overview?.category_distribution || []} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85}>
                {(overview?.category_distribution || []).map((_, index) => <Cell key={index} fill={colors[index % colors.length]}/>)}
              </Pie><Tooltip/></PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <section className="panel estimate-note"><BarChart3/><div><h3>Estimation transparency</h3><p>{overview?.estimate_label || 'No unsupported environmental estimates are displayed.'}</p></div></section>
    </div>
  )
}
