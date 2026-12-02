import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Recycle, ScanLine, MapPin, ShieldCheck, Leaf, Cpu } from 'lucide-react'

export default function Landing() {
  const navigate = useNavigate()
  return (
    <div className="landing">
      <header className="landing-nav">
        <button className="brand" onClick={() => navigate('/')}><span className="brand-mark"><Recycle size={20}/></span>ECOINTEL</button>
        <div><button className="text-button" onClick={() => navigate('/login')}>Sign in</button><button className="primary" onClick={() => navigate('/register')}>Get started</button></div>
      </header>
      <section className="hero-section">
        <motion.div initial={{opacity:0,x:-24}} animate={{opacity:1,x:0}} transition={{duration:.6}}>
          <span className="eyebrow"><span/>AI-POWERED E-WASTE INTELLIGENCE</span>
          <h1>Turn electronic waste into <em>environmental impact.</em></h1>
          <p>Identify, understand and recycle electronic waste responsibly with an AI-powered intelligence platform built for India.</p>
          <div className="hero-actions"><button className="primary" onClick={() => navigate('/scanner')}>Start scanning <ScanLine size={18}/></button><button className="secondary" onClick={() => navigate('/centres')}>Explore recycling <ArrowRight size={18}/></button></div>
        </motion.div>
        <motion.div className="hero-visual" initial={{opacity:0,scale:.94}} animate={{opacity:1,scale:1}}>
          <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
          <div className="device-card"><div className="phone-screen"><span/><Cpu size={48}/><b>94%</b></div><small>AI DEVICE SCAN</small></div>
          <div className="float-chip chip-one"><ShieldCheck size={18}/><div><b>Safety check</b><small>Verified guidance</small></div></div>
          <div className="float-chip chip-two"><Leaf size={18}/><div><b>Recovery</b><small>Materials identified</small></div></div>
        </motion.div>
      </section>
      <section className="feature-strip">
        {[['01','AI Classification','Understand device category and risk'],['02','Safe Guidance','Follow responsible preparation steps'],['03','Recycle Locally','Find and evaluate collection points']].map(([n,t,d]) =>
          <motion.article whileHover={{y:-5}} key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p></motion.article>)}
      </section>
      <section className="landing-section"><div className="section-heading"><span className="eyebrow">HOW IT WORKS</span><h2>From discarded to responsibly recycled</h2></div>
        <div className="process-grid">{[
          [ScanLine,'Scan','Upload a clear photograph of the device.'],
          [Recycle,'Analyse','Receive transparent material and hazard insights.'],
          [MapPin,'Recycle','Locate collection options and record handover.']
        ].map(([Icon,t,d]) => <article key={t}><div className="process-icon"><Icon/></div><h3>{t}</h3><p>{d}</p></article>)}</div>
      </section>
    </div>
  )
}
