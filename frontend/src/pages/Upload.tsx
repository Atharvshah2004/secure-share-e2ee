import React, { useState, useRef } from 'react';
import API from '../api';
import { useNavigate, Link } from 'react-router-dom';

export default function Upload() {
  const [file, setFile]       = useState<File|null>(null);
  const [recipient, setRecipient] = useState('');
  const [step, setStep]       = useState(-1);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const steps = [
    { icon:'◈', label:'Generating AES-256 key' },
    { icon:'🔒', label:'Encrypting file locally' },
    { icon:'◉', label:'Wrapping key with RSA-2048' },
    { icon:'⬆', label:'Uploading ciphertext' },
    { icon:'✦', label:'Complete!' },
  ];

  const handleUpload = async () => {
    if(!file||!recipient){setError('Please select a file and enter recipient');return;}
    setLoading(true); setError(''); setStep(0);
    try {
      const aesKey=await window.crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
      setStep(1);
      const buf=await file.arrayBuffer();
      const hBuf=await window.crypto.subtle.digest('SHA-256',buf);
      const hash=Array.from(new Uint8Array(hBuf)).map(b=>b.toString(16).padStart(2,'0')).join('');
      const iv=window.crypto.getRandomValues(new Uint8Array(12));
      const ct=await window.crypto.subtle.encrypt({name:'AES-GCM',iv},aesKey,buf);
      setStep(2);
      const rr=await API.get(`/users/find/${recipient}`);
      const pem=rr.data.public_key;
      const pb=Uint8Array.from(atob(pem.replace(/-----.*-----/g,'').replace(/\s/g,'')),c=>c.charCodeAt(0));
      const rk=await window.crypto.subtle.importKey('spki',pb,{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
      const raw=await window.crypto.subtle.exportKey('raw',aesKey);
      const wk=await window.crypto.subtle.encrypt({name:'RSA-OAEP'},rk,raw);
      setStep(3);
      const fd=new FormData();
      fd.append('file',new Blob([ct]),file.name);
      fd.append('encrypted_aes_key',btoa(Array.from(new Uint8Array(wk)).map(b=>String.fromCharCode(b)).join('')));
      fd.append('nonce',btoa(Array.from(iv).map(b=>String.fromCharCode(b)).join('')));
      fd.append('file_hash',hash);
      fd.append('original_filename',file.name);
      fd.append('recipient_username',recipient);
      await API.post('/files/upload',fd,{headers:{'Content-Type':'multipart/form-data'}});
      setStep(4);
      setTimeout(()=>navigate('/dashboard'),1500);
    } catch(err:any){
      setError(err.response?.data?.error||'Upload failed'); setStep(-1);
    }
    setLoading(false);
  };

  return (
    <div style={s.page}>
      <div style={{...s.orb,width:500,height:500,top:'-15%',left:'-10%',
        background:'radial-gradient(circle,#4B2D6F33,transparent 70%)'}}/>
      <div style={{...s.orb,width:400,height:400,bottom:'-15%',right:'-8%',
        background:'radial-gradient(circle,#B76E7933,transparent 70%)'}}/>

      <div style={s.container}>
        {/* Header */}
        <div style={s.header}>
          <Link to="/dashboard" style={s.back}>← Dashboard</Link>
          <div style={s.titleRow}>
            <div style={s.titleIcon}>✦</div>
            <div>
              <h2 style={s.title}>Send Encrypted File</h2>
              <p style={s.sub}>Encrypted in your browser — server sees only ciphertext</p>
            </div>
          </div>
        </div>

        <div style={s.divLine}/>

        {/* Steps */}
        <div style={s.stepsRow}>
          {steps.map((st,i)=>(
            <React.Fragment key={i}>
              <div style={{...s.stepBox,
                ...(step===i?s.stepBoxActive:{}),
                ...(step>i?s.stepBoxDone:{}),
              }}>
                <span style={s.stepIcon}>{step>i?'✓':st.icon}</span>
                <span style={s.stepLbl}>{st.label}</span>
              </div>
              {i<steps.length-1&&(
                <div style={{...s.arrow,...(step>i?s.arrowDone:{})}}>→</div>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Drop zone */}
        <div style={{...s.drop,
          ...(dragOver?s.dropOver:{}),
          ...(file?s.dropDone:{}),
        }}
          onDragOver={e=>{e.preventDefault();setDragOver(true);}}
          onDragLeave={()=>setDragOver(false)}
          onDrop={e=>{e.preventDefault();setDragOver(false);setFile(e.dataTransfer.files[0]);}}
          onClick={()=>fileRef.current?.click()}
        >
          <input ref={fileRef} type="file" style={{display:'none'}}
            onChange={e=>setFile(e.target.files?.[0]||null)}/>
          {file?(
            <>
              <p style={s.dropMainIcon}>📄</p>
              <p style={s.dropFileName}>{file.name}</p>
              <p style={s.dropFileSub}>{(file.size/1024).toFixed(1)} KB · click to change</p>
              <span style={s.dropTag}>◈ Will be AES-256-GCM encrypted</span>
            </>
          ):(
            <>
              <p style={s.dropMainIcon}>◈</p>
              <p style={s.dropTitle}>Drop your file here</p>
              <p style={s.dropHint}>or click to browse · Max 10 MB</p>
            </>
          )}
        </div>

        {/* Recipient */}
        <div style={s.field}>
          <label style={s.label}>Recipient Username</label>
          <input style={s.input} placeholder="Who are you sending this to?"
            value={recipient} onChange={e=>setRecipient(e.target.value)}/>
        </div>

        {error&&<div style={s.errorBox}>⚠ {error}</div>}

        <button style={{...s.btn,...(loading?s.btnBusy:{})}}
          onClick={handleUpload} disabled={loading}>
          {loading?`${steps[step]?.icon}  ${steps[step]?.label}...`:'✦  Encrypt & Send File'}
        </button>

        <p style={s.note}>
          ◉ Your file is encrypted with AES-256-GCM before leaving your device.
          The server stores encrypted bytes it cannot decode.
        </p>
      </div>
    </div>
  );
}

const s: {[k:string]:React.CSSProperties} = {
  page: { minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center',
          background:'linear-gradient(160deg,#0D0A14 0%,#160D24 50%,#1A1019 100%)',
          fontFamily:'"Segoe UI",system-ui,sans-serif', padding:24,
          position:'relative', overflow:'hidden' },
  orb:  { position:'absolute', borderRadius:'50%', filter:'blur(80px)', pointerEvents:'none' },
  container:{ background:'rgba(255,255,255,0.03)',
              backdropFilter:'blur(24px)',
              border:'1px solid rgba(201,169,110,0.12)',
              borderRadius:24, padding:48, width:'100%', maxWidth:680,
              boxShadow:'0 48px 120px rgba(0,0,0,0.6)',
              position:'relative', zIndex:1 },
  header:   { marginBottom:24 },
  back:     { color:'rgba(201,169,110,0.5)', textDecoration:'none',
              fontSize:13, fontWeight:600, letterSpacing:'0.5px' },
  titleRow: { display:'flex', alignItems:'center', gap:16, marginTop:16 },
  titleIcon:{ width:44, height:44, borderRadius:12,
              background:'linear-gradient(135deg,#C9A96E,#B76E79)',
              display:'flex', alignItems:'center', justifyContent:'center',
              color:'#fff', fontSize:20, fontWeight:800, flexShrink:0,
              boxShadow:'0 4px 16px rgba(201,169,110,0.3)' },
  title:    { fontSize:24, fontWeight:800, margin:0,
              background:'linear-gradient(135deg,#EDE0C8,#C9A96E)',
              WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' },
  sub:      { color:'rgba(237,224,200,0.4)', fontSize:13, margin:'4px 0 0' },
  divLine:  { height:1, background:'rgba(201,169,110,0.1)', margin:'24px 0' },
  stepsRow: { display:'flex', alignItems:'center', gap:4,
              background:'rgba(255,255,255,0.02)',
              border:'1px solid rgba(201,169,110,0.08)',
              borderRadius:14, padding:'14px 18px', marginBottom:28,
              flexWrap:'wrap' },
  stepBox:  { display:'flex', flexDirection:'column', alignItems:'center',
              gap:4, padding:'8px 10px', borderRadius:10,
              opacity:0.35, transition:'all 0.3s', flex:1, minWidth:80 },
  stepBoxActive:{ opacity:1,
                  background:'rgba(201,169,110,0.1)',
                  border:'1px solid rgba(201,169,110,0.25)' },
  stepBoxDone:  { opacity:0.7 },
  stepIcon: { fontSize:18, color:'#C9A96E' },
  stepLbl:  { fontSize:10, color:'rgba(237,224,200,0.6)',
              textAlign:'center', fontWeight:600 },
  arrow:    { color:'rgba(201,169,110,0.2)', fontSize:14, flexShrink:0 },
  arrowDone:{ color:'#5E9E7E' },
  drop:     { border:'2px dashed rgba(201,169,110,0.15)',
              borderRadius:18, padding:'44px 24px', textAlign:'center',
              cursor:'pointer', marginBottom:24, transition:'all 0.2s',
              background:'rgba(255,255,255,0.02)' },
  dropOver: { borderColor:'#C9A96E', background:'rgba(201,169,110,0.06)' },
  dropDone: { borderColor:'#5E9E7E', background:'rgba(94,158,126,0.05)' },
  dropMainIcon:{ fontSize:44, color:'rgba(201,169,110,0.5)', margin:'0 0 12px' },
  dropTitle:   { color:'rgba(237,224,200,0.6)', fontWeight:700, fontSize:16, margin:'0 0 6px' },
  dropHint:    { color:'rgba(237,224,200,0.3)', fontSize:13, margin:0 },
  dropFileName:{ color:'#5E9E7E', fontWeight:700, fontSize:16, margin:'0 0 6px' },
  dropFileSub: { color:'rgba(237,224,200,0.35)', fontSize:13, margin:'0 0 12px' },
  dropTag:     { display:'inline-flex', alignItems:'center', gap:6,
                 background:'rgba(201,169,110,0.1)',
                 border:'1px solid rgba(201,169,110,0.2)',
                 color:'#C9A96E', padding:'4px 14px',
                 borderRadius:20, fontSize:11, fontWeight:700 },
  field:    { marginBottom:22 },
  label:    { display:'block', color:'rgba(237,224,200,0.5)', fontSize:12,
              fontWeight:700, letterSpacing:'0.8px',
              textTransform:'uppercase', marginBottom:8 },
  input:    { width:'100%', padding:'13px 16px', borderRadius:12, fontSize:15,
              border:'1px solid rgba(201,169,110,0.18)',
              background:'rgba(255,255,255,0.05)', color:'#EDE0C8',
              outline:'none', boxSizing:'border-box' },
  errorBox: { background:'rgba(183,110,121,0.12)',
              border:'1px solid rgba(183,110,121,0.3)',
              color:'#f0a0aa', borderRadius:10, padding:'11px 16px',
              fontSize:13, marginBottom:18 },
  btn:      { width:'100%', padding:'14px', borderRadius:12, fontSize:15, fontWeight:700,
              background:'linear-gradient(135deg,#C9A96E,#B76E79)',
              color:'#fff', border:'none', cursor:'pointer', marginBottom:16,
              boxShadow:'0 8px 28px rgba(201,169,110,0.3)',
              letterSpacing:'0.3px' },
  btnBusy:  { opacity:0.6, cursor:'not-allowed' },
  note:     { textAlign:'center', color:'rgba(237,224,200,0.25)',
              fontSize:12, lineHeight:1.7, margin:0 },
};