import React, { useState } from 'react';
import API from '../api';
import { useNavigate, Link } from 'react-router-dom';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const navigate = useNavigate();

  const handleLogin = async () => {
    setLoading(true); setError('');
    try {
      const res = await API.post('/auth/login', { username, password });
      const privKeys: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)!;
        if (key.startsWith('privkey_')) privKeys[key] = localStorage.getItem(key)!;
      }
      localStorage.setItem('token',    res.data.token);
      localStorage.setItem('username', res.data.username);
      localStorage.setItem('user_id',  String(res.data.user_id));
      Object.entries(privKeys).forEach(([k, v]) => localStorage.setItem(k, v));
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed');
    }
    setLoading(false);
  };

  return (
    <div style={s.page}>
      {/* Background orbs */}
      <div style={{...s.orb, width:500, height:500, top:'-15%', left:'-10%',
        background:'radial-gradient(circle, #4B2D6F55, transparent 70%)'}}/>
      <div style={{...s.orb, width:400, height:400, bottom:'-10%', right:'-8%',
        background:'radial-gradient(circle, #B76E7944, transparent 70%)'}}/>
      <div style={{...s.orb, width:300, height:300, top:'40%', left:'40%',
        background:'radial-gradient(circle, #C9A96E22, transparent 70%)'}}/>

      <div style={s.wrapper}>
        {/* Left */}
        <div style={s.left}>
          <div style={s.leftInner}>
            <div style={s.brandMark}>
              <span style={s.brandIcon}>✦</span>
            </div>
            <h1 style={s.brand}>SecureShare</h1>
            <p style={s.tagline}>Privacy is not a feature.<br/>It is the foundation.</p>

            <div style={s.divLine}/>

            <div style={s.pillsGrid}>
              {[
                { icon:'🛡', text:'AES-256-GCM',     sub:'File encryption' },
                { icon:'🗝', text:'RSA-2048',         sub:'Key exchange' },
                { icon:'◈',  text:'SHA-256',          sub:'Tamper proof' },
                { icon:'◉',  text:'Zero Knowledge',  sub:'Server blind' },
              ].map((p,i) => (
                <div key={i} style={s.pill}>
                  <span style={s.pillIcon}>{p.icon}</span>
                  <div>
                    <p style={s.pillText}>{p.text}</p>
                    <p style={s.pillSub}>{p.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            <div style={s.quoteBox}>
              <p style={s.quote}>"The server stores ciphertext it can never read."</p>
            </div>
          </div>
        </div>

        {/* Right */}
        <div style={s.right}>
          <div style={s.card}>
            <div style={s.cardTop}>
              <div style={s.cardAccent}/>
              <h2 style={s.cardTitle}>Sign In</h2>
              <p style={s.cardSub}>Access your encrypted vault</p>
            </div>

            <div style={s.field}>
              <label style={s.label}>Username</label>
              <input style={s.input} placeholder="Enter your username"
                value={username} onChange={e => setUsername(e.target.value)}
                onKeyDown={e => e.key==='Enter' && handleLogin()} />
            </div>

            <div style={s.field}>
              <label style={s.label}>Password</label>
              <input style={s.input} type="password" placeholder="Enter your password"
                value={password} onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key==='Enter' && handleLogin()} />
            </div>

            {error && <div style={s.errorBox}>⚠ {error}</div>}

            <button style={{...s.btn, ...(loading?s.btnBusy:{})}}
              onClick={handleLogin} disabled={loading}>
              {loading ? '◌  Authenticating...' : 'Sign In  →'}
            </button>

            <p style={s.foot}>
              No account?{' '}
              <Link to="/register" style={s.footLink}>Create one</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const s: {[k:string]: React.CSSProperties} = {
  page: { minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center',
          background:'linear-gradient(160deg, #0D0A14 0%, #160D24 40%, #1A1019 100%)',
          fontFamily:'"Segoe UI", system-ui, sans-serif', position:'relative', overflow:'hidden' },
  orb:  { position:'absolute', borderRadius:'50%', filter:'blur(80px)', pointerEvents:'none' },
  wrapper: { display:'flex', width:'100%', maxWidth:1020, minHeight:620,
             borderRadius:28, overflow:'hidden', position:'relative', zIndex:1,
             boxShadow:'0 48px 140px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.05)' },
  left: { flex:1, background:'linear-gradient(160deg, #1E1130, #2A1640)',
          borderRight:'1px solid rgba(201,169,110,0.12)', padding:'56px 52px',
          display:'flex', flexDirection:'column', justifyContent:'center' },
  leftInner: { maxWidth:380 },
  brandMark: { width:52, height:52, borderRadius:14,
               background:'linear-gradient(135deg, #C9A96E, #B76E79)',
               display:'flex', alignItems:'center', justifyContent:'center',
               marginBottom:20, boxShadow:'0 8px 24px rgba(201,169,110,0.35)' },
  brandIcon: { fontSize:24, color:'#fff', fontWeight:700 },
  brand:    { fontSize:34, fontWeight:800, margin:'0 0 10px',
              background:'linear-gradient(135deg, #EDE0C8, #C9A96E)',
              WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' },
  tagline:  { color:'rgba(237,224,200,0.45)', fontSize:15, lineHeight:1.8,
              margin:'0 0 28px' },
  divLine:  { height:1, background:'linear-gradient(90deg, rgba(201,169,110,0.3), transparent)',
              margin:'0 0 28px' },
  pillsGrid:{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:28 },
  pill:     { background:'rgba(255,255,255,0.04)', border:'1px solid rgba(201,169,110,0.12)',
              borderRadius:14, padding:'12px 14px', display:'flex', alignItems:'center', gap:10 },
  pillIcon: { fontSize:20, opacity:0.85 },
  pillText: { color:'rgba(237,224,200,0.9)', fontWeight:700, fontSize:12, margin:0 },
  pillSub:  { color:'rgba(237,224,200,0.35)', fontSize:11, margin:'2px 0 0' },
  quoteBox: { background:'rgba(201,169,110,0.07)', border:'1px solid rgba(201,169,110,0.15)',
              borderLeft:'3px solid #C9A96E', borderRadius:'0 10px 10px 0',
              padding:'14px 18px' },
  quote:    { color:'rgba(237,224,200,0.6)', fontSize:13, fontStyle:'italic',
              lineHeight:1.7, margin:0 },
  right:    { width:440, background:'rgba(13,10,20,0.85)', backdropFilter:'blur(24px)',
              padding:'56px 52px', display:'flex', alignItems:'center', justifyContent:'center' },
  card:     { width:'100%' },
  cardTop:  { marginBottom:36, position:'relative' },
  cardAccent:{ width:40, height:3, borderRadius:4,
               background:'linear-gradient(90deg, #C9A96E, #B76E79)',
               marginBottom:20 },
  cardTitle:{ fontSize:28, fontWeight:800, color:'#EDE0C8', margin:'0 0 6px' },
  cardSub:  { color:'rgba(237,224,200,0.4)', fontSize:14, margin:0 },
  field:    { marginBottom:20 },
  label:    { display:'block', color:'rgba(237,224,200,0.5)', fontSize:12,
              fontWeight:700, letterSpacing:'0.8px', textTransform:'uppercase',
              marginBottom:8 },
  input:    { width:'100%', padding:'13px 16px', borderRadius:12, fontSize:15,
              border:'1px solid rgba(201,169,110,0.18)',
              background:'rgba(255,255,255,0.05)', color:'#EDE0C8',
              outline:'none', boxSizing:'border-box',
              transition:'border 0.2s' },
  errorBox: { background:'rgba(183,110,121,0.15)', border:'1px solid rgba(183,110,121,0.35)',
              color:'#f0a0aa', borderRadius:10, padding:'11px 16px',
              fontSize:13, marginBottom:18 },
  btn:      { width:'100%', padding:'14px', borderRadius:12, fontSize:15, fontWeight:700,
              background:'linear-gradient(135deg, #C9A96E, #B76E79)',
              color:'#fff', border:'none', cursor:'pointer', letterSpacing:'0.3px',
              boxShadow:'0 8px 28px rgba(201,169,110,0.35)', marginBottom:20,
              transition:'opacity 0.2s' },
  btnBusy:  { opacity:0.65, cursor:'not-allowed' },
  foot:     { textAlign:'center', color:'rgba(237,224,200,0.35)', fontSize:14, margin:0 },
  footLink: { color:'#C9A96E', fontWeight:700, textDecoration:'none' },
};