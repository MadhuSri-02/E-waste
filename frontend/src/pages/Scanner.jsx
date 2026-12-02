import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { UploadCloud, Camera, Trash2, ScanLine, CircleCheck, ShieldAlert, Plus } from 'lucide-react'
import { api, apiUrl } from '../services/api'
import { useNavigate } from 'react-router-dom'

export default function Scanner() {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const input = useRef()
  const navigate = useNavigate()

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])
  function choose(f) {
    if (!f) return
    if (!['image/jpeg','image/png','image/webp'].includes(f.type)) return setError('Choose a JPEG, PNG or WebP image.')
    if (f.size > 10*1024*1024) return setError('Image exceeds the 10 MB limit.')
    setError(''); setResult(null); setFile(f); setPreview(URL.createObjectURL(f))
  }
  async function analyse(e) {
    e.preventDefault()
    if (!file) return setError('Upload or capture an image first.')
    setBusy(true); setError('')
    const fd = new FormData(e.currentTarget)
    const body = new FormData()
    body.append('image', file)
    for (const [k,v] of fd.entries()) body.append(k, v)
    try { setResult(await api('/api/scan/classify', {method:'POST', body})) }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  async function saveItem() {
    try {
      await api('/api/items', {method:'POST',body:JSON.stringify({item_name:result.item_name,category:result.category,status:'Identified',result_json:result,image_reference:result.image_reference})})
      navigate('/items')
    } catch (err) { setError(err.message) }
  }
  return <div className="page scanner-page">
    <div className="page-heading"><div><span className="eyebrow">VISION ANALYSIS</span><h1>AI E-Waste Scanner</h1></div></div>
    {!result ? <form onSubmit={analyse} className="scanner-layout">
      <section className="panel upload-panel">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={e=>choose(e.target.files[0])}/>
        {preview ? <div className="preview-wrap"><img src={preview} alt="Selected e-waste"/>{busy && <div className="scan-beam"/>}<button type="button" className="remove-image" onClick={()=>{setFile(null);setPreview('')}}><Trash2 size={16}/>Remove</button></div> :
          <button type="button" className="dropzone" onClick={()=>input.current.click()}><motion.span whileHover={{scale:1.08}}><UploadCloud size={30}/></motion.span><h3>Drop an image or browse</h3><p>JPEG, PNG or WebP · 10 MB maximum</p><div><Camera size={16}/>Use camera</div></button>}
      </section>
      <section className="panel details-panel">
        <h3>Item details <small>Optional</small></h3>
        <div className="form-grid"><label>Product name<input name="product_name" placeholder="e.g. Old smartphone"/></label><label>Brand<input name="brand" placeholder="Manufacturer"/></label><label>Age<select name="age"><option value="">Unknown</option><option>Under 1 year</option><option>1–3 years</option><option>3–5 years</option><option>Over 5 years</option></select></label><label>Condition<select name="condition"><option value="">Unknown</option><option>Working</option><option>Damaged</option><option>Not sure</option></select></label></div>
        <label className="checkbox-line"><input type="checkbox" name="damaged"/>The item is damaged or has a swollen battery</label>
        <label>Additional observations<textarea name="observations" placeholder="Describe visible damage or markings"/></label>
        {error && <div className="inline-error">{error}</div>}
        <button className="primary wide" disabled={busy}>{busy ? <><ScanLine className="spin" size={18}/>Analysing image...</> : <>Analyse item<ScanLine size={18}/></>}</button>
      </section>
    </form> : <motion.div className="result-layout" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}}>
      <section className="result-hero panel"><img src={result.image_reference ? apiUrl(result.image_reference) : preview} alt={result.item_name}/><div><span className="status-chip"><CircleCheck size={14}/>Analysis complete</span><h1>{result.item_name}</h1><p>{result.category} · {result.subcategory}</p><div className="score-row"><div><small>Confidence</small><strong>{result.confidence_score}%</strong></div><div><small>Recyclability</small><strong>{result.recyclability}</strong></div><div><small>Priority</small><strong>{result.recycling_priority}/100</strong></div></div></div></section>
      <section className="panel"><h3>Detected materials</h3><div className="material-grid">{result.estimated_recoverable_materials?.map((m,i)=><article key={i}><b>{m.material}</b><p>{m.description}</p></article>)}</div></section>
      <section className="panel">
        <h3>Local classification</h3>
        <p className="muted">{result.caveat}</p>
        {result.correction_required && <label>Correct the detected category
          <select value={result.item_name} onChange={async (e) => {
            try {
              const body = new FormData()
              body.append('category', e.target.value)
              setResult(await api(`/api/scan/${result.scan_id}/correct`, { method: 'POST', body }))
            } catch (err) { setError(err.message) }
          }}>
            {result.available_categories?.map(category => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>}
      </section>
      {result.safety_warnings?.length > 0 && <section className="warning-panel"><ShieldAlert/><div><h3>Safety warnings</h3>{result.safety_warnings.map((w,i)=><p key={i}>{typeof w==='string'?w:w.warning||w.details}</p>)}</div></section>}
      <section className="panel"><h3>Recommended disposal</h3><ol className="instruction-list">{result.disposal_instructions?.map((x,i)=><li key={i}><b>{x.title||`Step ${i+1}`}</b><p>{typeof x==='string'?x:x.details}</p></li>)}</ol></section>
      {error && <div className="inline-error">{error}</div>}
      <div className="result-actions"><button className="secondary" onClick={()=>{setResult(null);setFile(null);setPreview('')}}>Scan another</button><button className="primary" onClick={saveItem}>Add to My E-Waste</button></div>
    </motion.div>}
  </div>
}
