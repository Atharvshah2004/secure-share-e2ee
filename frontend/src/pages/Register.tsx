import React, { useState } from 'react';
import API from '../api';
import { useNavigate, Link } from 'react-router-dom';

export default function Register() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState('');
  const [loading, setLoading]   = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const navigate = useNavigate();

  const steps = [
    'Generating RSA-2048 key pair...',
    'Exporting public key...',
    'Saving private key securely...',
    'Registering on server...',
  ];

  const handleRegister = async () => {
    if (!username || !password) { setError('Please fill all fields'); return; }
    setLoading(true); setError(''); setCurrentStep(0);
    const trimmedUsername = username.trim().toLowerCase();
    try {
      const keyPair = await window.crypto.subtle.generateKey(
        { name:'RSA-OAEP', modulusLength:2048, publicExponent:new Uint8Array([1,0,1]), hash:'SHA-256' },
        true, ['encrypt','decrypt']
      );
      setCurrentStep(1);
      const exported  = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
      const pubKeyPem = `-----BEGIN PUBLIC KEY-----\n${btoa(Array.from(new Uint8Array(exported)).map(b=>String.fromCharCode(b)).join(''))}\n-----END PUBLIC KEY-----`;
      setCurrentStep(2);
      const privExported = await window.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
      const privB64 = btoa(Array.from(new Uint8Array(privExported)).map(b=>String.fromCharCode(b)).join(''));
      localStorage.setItem(`privkey_${trimmedUsername}`, privB64);
      setCurrentStep(3);
      await API.post('/auth/register', { username: trimmedUsername, password, public_key: pubKeyPem });
      setSuccess('Account created successfully!');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed');
      setCurrentStep(-1);
    }
    setLoading(false);
  };

  return (
    <div style={s.page}>
      <div style={{...s.blob, top:'-20%', right:'-10%', background:'radial-gradient(circle, #f093fb44, transparent 70%)'}}/>
      <div style={{...s.blob, bottom:'-20%', left:'-10%', background:'radial-gradient(circle, #4facfe44, transparent 70%)'}}/>

      <div style={s.container}>
        <div style={s.leftPanel}>
          <div style={s.glowOrb}/>
          <div style={s.lockIcon}>🔑</div>
          <h1 style={s.brandName}>Create Account</h1>
          <p style={s.brandTagline}>Your keys are generated locally.<br/>We never see your private key.</p>
          <div style={s.stepsList}>
            {steps.map((step, i) => (
              <div key={i} style={{...s.stepItem,
                ...(currentStep > i ? s.stepDone : {}),
                ...(currentStep === i ? s.stepActive : {}),
              }}>
                <div style={{...s.stepDot,
                  ...(currentStep > i ? s.stepDotDone : {}),
                  ...(currentStep === i ? s.stepDotActive : {}),
                }}>
                  {currentStep > i ? '✓' : i+1}
                </div>
                <span style={s.stepText}>{step}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={s.rightPanel}>
          <div style={s.formCard}>
            <div style={s.formHeader}>
              <h2 style={s.formTitle}>Register</h2>
              <p style={s.formSub}>Join the encrypted network</p>
            </div>

            <div style={s.inputGroup}>
              <label style={s.label}>Username</label>
              <div style={s.inputWrap}>
                <span style={s.inputIcon}>👤</span>
                <input style={s.input} placeholder="Choose a username"
                  value={username} onChange={e => setUsername(e.target.value)} />
              </div>
            </div>

            <div style={s.inputGroup}>
              <label style={s.label}>Password</label>
              <div style={s.inputWrap}>
                <span style={s.inputIcon}>🔒</span>
                <input style={s.input} placeholder="Choose a strong password" type="password"
                  value={password} onChange={e => setPassword(e.target.value)} />
              </div>
            </div>

            {error   && <div style={s.errorBox}><span>⚠️</span> {error}</div>}
            {success && <div style={s.successBox}><span>✅</span> {success}</div>}

            <button style={{...s.btn, ...(loading ? s.btnLoading : {})}}
              onClick={handleRegister} disabled={loading}>
              {loading
                ? <span style={s.btnInner}><span style={s.spinner}/> {steps[currentStep]}</span>
                : <span style={s.btnInner}>Create Account <span>→</span></span>
              }
            </button>

            <p style={s.switchText}>
              Already have an account?{' '}
              <Link to="/login" style={s.switchLink}>Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const s: { [k: string]: React.CSSProperties } = {
  page: { minHeight:'100vh', background:'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 50%, #16213e 100%)',
          display:'flex', alignItems:'center', justifyContent:'center',
          position:'relative', overflow:'hidden', fontFamily:'Segoe UI, sans-serif' },
  blob: { position:'absolute', width:'60vw', height:'60vw', borderRadius:'50%',
          pointerEvents:'none', filter:'blur(60px)', zIndex:0 },
  container: { display:'flex', width:'100%', maxWidth:1000, minHeight:600, borderRadius:24,
               overflow:'hidden', boxShadow:'0 40px 120px rgba(0,0,0,0.6)', zIndex:1, position:'relative' },
  leftPanel: { flex:1, background:'linear-gradient(135deg, #f093fb11, #4facfe11)',
               backdropFilter:'blur(20px)', borderRight:'1px solid rgba(255,255,255,0.05)',
               padding:'60px 48px', display:'flex', flexDirection:'column',
               justifyContent:'center', position:'relative', overflow:'hidden' },
  glowOrb: { position:'absolute', top:-100, left:-100, width:300, height:300,
             background:'radial-gradient(circle, #f093fb33, transparent 70%)', borderRadius:'50%' },
  lockIcon: { fontSize:56, marginBottom:16, filter:'drop-shadow(0 0 20px #f093fb)' },
  brandName: { fontSize:32, fontWeight:800, marginBottom:8,
               background:'linear-gradient(135deg, #fff, #f9a8d4)', WebkitBackgroundClip:'text',
               WebkitTextFillColor:'transparent' },
  brandTagline: { fontSize:15, color:'rgba(255,255,255,0.5)', lineHeight:1.7, marginBottom:40 },
  stepsList: { display:'flex', flexDirection:'column', gap:16 },
  stepItem:  { display:'flex', alignItems:'center', gap:14, opacity:0.4, transition:'opacity 0.3s' },
  stepActive:{ opacity:1 },
  stepDone:  { opacity:0.8 },
  stepDot:   { width:32, height:32, borderRadius:'50%', background:'rgba(255,255,255,0.1)',
               border:'2px solid rgba(255,255,255,0.2)', display:'flex', alignItems:'center',
               justifyContent:'center', color:'rgba(255,255,255,0.5)', fontSize:13,
               fontWeight:700, flexShrink:0, transition:'all 0.3s' },
  stepDotActive:{ background:'linear-gradient(135deg, #f093fb, #4facfe)',
                  border:'none', color:'#fff', boxShadow:'0 0 16px #f093fb88' },
  stepDotDone:  { background:'#10b981', border:'none', color:'#fff' },
  stepText:  { color:'rgba(255,255,255,0.7)', fontSize:14 },
  rightPanel:{ width:440, background:'rgba(255,255,255,0.03)', backdropFilter:'blur(20px)',
               padding:'60px 48px', display:'flex', alignItems:'center', justifyContent:'center' },
  formCard:  { width:'100%' },
  formHeader:{ marginBottom:36 },
  formTitle: { fontSize:28, fontWeight:800, color:'#fff', marginBottom:8 },
  formSub:   { color:'rgba(255,255,255,0.4)', fontSize:14 },
  inputGroup:{ marginBottom:20 },
  label:     { display:'block', color:'rgba(255,255,255,0.6)', fontSize:13,
               fontWeight:600, marginBottom:8 },
  inputWrap: { display:'flex', alignItems:'center', background:'rgba(255,255,255,0.06)',
               border:'1px solid rgba(255,255,255,0.1)', borderRadius:12, padding:'0 16px', gap:10 },
  inputIcon: { fontSize:16, opacity:0.6 },
  input:     { flex:1, background:'transparent', border:'none', outline:'none',
               color:'#fff', fontSize:15, padding:'14px 0' },
  errorBox:  { background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.3)',
               color:'#fca5a5', borderRadius:10, padding:'12px 16px',
               fontSize:13, marginBottom:16, display:'flex', alignItems:'center', gap:8 },
  successBox:{ background:'rgba(16,185,129,0.15)', border:'1px solid rgba(16,185,129,0.3)',
               color:'#6ee7b7', borderRadius:10, padding:'12px 16px',
               fontSize:13, marginBottom:16, display:'flex', alignItems:'center', gap:8 },
  btn:       { width:'100%', padding:'15px', borderRadius:12, fontSize:15, fontWeight:700,
               background:'linear-gradient(135deg, #f093fb, #4facfe)',
               color:'#fff', border:'none', cursor:'pointer',
               boxShadow:'0 8px 32px rgba(240,147,251,0.4)', marginBottom:20 },
  btnLoading:{ opacity:0.7, cursor:'not-allowed' },
  btnInner:  { display:'flex', alignItems:'center', justifyContent:'center', gap:8 },
  spinner:   { width:16, height:16, border:'2px solid rgba(255,255,255,0.3)',
               borderTop:'2px solid #fff', borderRadius:'50%', display:'inline-block' },
  switchText:{ textAlign:'center', color:'rgba(255,255,255,0.4)', fontSize:14 },
  switchLink:{ color:'#f9a8d4', fontWeight:700, textDecoration:'none' },
};