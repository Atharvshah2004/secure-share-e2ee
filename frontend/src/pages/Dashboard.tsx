import React, { useState, useEffect } from 'react';
import API from '../api';
import { useNavigate, Link } from 'react-router-dom';

interface FileItem {
  file_id: number;
  original_filename: string;
  file_size: number;
  sender?: string;
  recipient?: string;
  uploaded_at: string;
}

export default function Dashboard() {
  const [inbox, setInbox]   = useState<FileItem[]>([]);
  const [sent, setSent]     = useState<FileItem[]>([]);
  const [tab, setTab]       = useState<'inbox'|'sent'>('inbox');
  const [loading, setLoading]     = useState(true);
  const [decrypting, setDecrypting] = useState<number|null>(null);
  const [toast, setToast]   = useState<{msg:string,type:'success'|'error'|'warn'}|null>(null);
  const navigate  = useNavigate();
  const username  = localStorage.getItem('username');

  useEffect(() => { fetchFiles(); }, []);

  const showToast = (msg:string, type:'success'|'error'|'warn'='success') => {
    setToast({msg,type});
    setTimeout(()=>setToast(null),4000);
  };

  const fetchFiles = async () => {
    try {
      const [a,b] = await Promise.all([API.get('/files/inbox'),API.get('/files/sent')]);
      setInbox(a.data.inbox); setSent(b.data.sent);
    } catch { navigate('/login'); }
    setLoading(false);
  };

  const handleLogout = () => {
    const pk: Record<string,string> = {};
    for (let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)!;
      if(k.startsWith('privkey_')) pk[k]=localStorage.getItem(k)!;
    }
    localStorage.clear();
    Object.entries(pk).forEach(([k,v])=>localStorage.setItem(k,v));
    navigate('/login');
  };

  const handleDownload = async (fileId:number, filename:string) => {
    setDecrypting(fileId);
    try {
      const res = await API.get(`/files/${fileId}/download`,{responseType:'arraybuffer'});
      const encKey  = res.headers['x-encrypted-aes-key'];
      const nonce   = res.headers['x-nonce'];
      const hash    = res.headers['x-file-hash'];
      const privB64 = localStorage.getItem(`privkey_${username?.trim().toLowerCase()}`);
      if(!privB64){showToast('Private key not found! Please re-register.','error');setDecrypting(null);return;}
      const privBuf  = Uint8Array.from(atob(privB64),c=>c.charCodeAt(0));
      const privKey  = await window.crypto.subtle.importKey('pkcs8',privBuf,{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt']);
      const encKeyBuf= Uint8Array.from(atob(encKey),c=>c.charCodeAt(0));
      const rawAes   = await window.crypto.subtle.decrypt({name:'RSA-OAEP'},privKey,encKeyBuf);
      const aesKey   = await window.crypto.subtle.importKey('raw',rawAes,{name:'AES-GCM'},false,['decrypt']);
      const iv       = Uint8Array.from(atob(nonce),c=>c.charCodeAt(0));
      const dec      = await window.crypto.subtle.decrypt({name:'AES-GCM',iv},aesKey,res.data);
      const hBuf     = await window.crypto.subtle.digest('SHA-256',dec);
      const comp     = Array.from(new Uint8Array(hBuf)).map(b=>b.toString(16).padStart(2,'0')).join('');
      if(comp!==hash){showToast('⚠ Hash mismatch — file may be tampered!','warn');setDecrypting(null);return;}
      const url=window.URL.createObjectURL(new Blob([dec]));
      const a=document.createElement('a');
      a.href=url; a.setAttribute('download',filename);
      document.body.appendChild(a); a.click(); a.remove();
      showToast('✦ Decrypted & downloaded — hash verified','success');
    } catch(e){
      console.error(e);
      showToast('Decryption failed','error');
    }
    setDecrypting(null);
  };

  const fmtSize=(b:number)=>b<1024?b+' B':(b/1024).toFixed(1)+' KB';
  const fmtDate=(d:string)=>new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  const fmtIcon=(n:string)=>{
    const e=n.split('.').pop()?.toLowerCase();
    if(['jpg','jpeg','png','gif','webp'].includes(e||'')) return '🖼';
    if(e==='pdf') return '📕'; if(['zip','rar'].includes(e||'')) return '📦';
    if(['mp4','mov'].includes(e||'')) return '🎬'; if(['mp3','wav'].includes(e||'')) return '🎵';
    return '📄';
  };
  const files=tab==='inbox'?inbox:sent;

  return (
    <div style={s.page}>
      {/* Background */}
      <div style={{...s.orb,width:600,height:600,top:'-20%',left:'-15%',
        background:'radial-gradient(circle,#4B2D6F33,transparent 70%)'}}/>
      <div style={{...s.orb,width:500,height:500,bottom:'-20%',right:'-10%',
        background:'radial-gradient(circle,#B76E7922,transparent 70%)'}}/>

      {/* Toast */}
      {toast && (
        <div style={{...s.toast,
          background:toast.type==='success'
            ?'linear-gradient(135deg,#5E9E7E,#3D7A5E)'
            :toast.type==='warn'
            ?'linear-gradient(135deg,#C9A96E,#A07840)'
            :'linear-gradient(135deg,#B76E79,#8A4050)'
        }}>{toast.msg}</div>
      )}

      {/* Sidebar */}
      <div style={s.sidebar}>
        <div style={s.sideTop}>
          <div style={s.sideLogo}>✦</div>
          <div>
            <p style={s.sideLogoText}>SecureShare</p>
            <p style={s.sideLogoSub}>E2EE Platform</p>
          </div>
        </div>

        <div style={s.sideDivider}/>

        <nav style={s.nav}>
          {[
            {id:'inbox' as const, icon:'⬇', label:'Inbox',     count:inbox.length},
            {id:'sent'  as const, icon:'⬆', label:'Sent Files', count:sent.length},
          ].map(item=>(
            <button key={item.id}
              style={{...s.navItem,...(tab===item.id?s.navItemActive:{})}}
              onClick={()=>setTab(item.id)}>
              <span style={s.navIcon}>{item.icon}</span>
              <span style={s.navLabel}>{item.label}</span>
              {item.count>0 &&
                <span style={{...s.navCount,...(tab===item.id?s.navCountActive:{})}}>
                  {item.count}
                </span>
              }
            </button>
          ))}
        </nav>

        <div style={{flex:1}}/>

        <div style={s.sideBottom}>
          <div style={s.userCard}>
            <div style={s.avatar}>{username?.[0]?.toUpperCase()}</div>
            <div>
              <p style={s.userName}>{username}</p>
              <p style={s.userRole}>Encrypted User</p>
            </div>
          </div>
          <Link to="/upload" style={s.newBtn}>✦ New File</Link>
          <button style={s.outBtn} onClick={handleLogout}>Sign Out</button>
        </div>
      </div>

      {/* Main content */}
      <div style={s.main}>
        {/* Top */}
        <div style={s.topRow}>
          <div>
            <h1 style={s.pageTitle}>{tab==='inbox'?'Inbox':'Sent Files'}</h1>
            <p style={s.pageSub}>
              {tab==='inbox'
                ?'Files shared with you — decrypted locally in your browser'
                :'Files you have encrypted and sent securely'}
            </p>
          </div>
          <Link to="/upload" style={s.topUploadBtn}>✦ Encrypt & Send</Link>
        </div>

        {/* Stat cards */}
        <div style={s.stats}>
          {[
            {label:'Files Received', value:inbox.length, icon:'⬇',
             grad:'linear-gradient(135deg,#4B2D6F,#6B3D9F)'},
            {label:'Files Sent',     value:sent.length,  icon:'⬆',
             grad:'linear-gradient(135deg,#7A3D4A,#B76E79)'},
            {label:'Encryption',     value:'AES-256',    icon:'◈',
             grad:'linear-gradient(135deg,#7A5C2A,#C9A96E)'},
            {label:'Key Exchange',   value:'RSA-2048',   icon:'◉',
             grad:'linear-gradient(135deg,#2A5A4A,#5E9E7E)'},
          ].map((st,i)=>(
            <div key={i} style={s.statCard}>
              <div style={{...s.statIcon, background:st.grad}}>{st.icon}</div>
              <div>
                <p style={s.statVal}>{st.value}</p>
                <p style={s.statLbl}>{st.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Section header */}
        <div style={s.sectionHead}>
          <div style={s.sectionAccent}/>
          <h3 style={s.sectionTitle}>
            {tab==='inbox'?`${inbox.length} File${inbox.length!==1?'s':''} Received`
                          :`${sent.length} File${sent.length!==1?'s':''} Sent`}
          </h3>
        </div>

        {/* Files */}
        <div style={s.fileList}>
          {loading ? (
            <div style={s.empty}>
              <p style={s.emptyIcon}>◌</p>
              <p style={s.emptyTxt}>Loading your encrypted files...</p>
            </div>
          ) : files.length===0 ? (
            <div style={s.empty}>
              <p style={s.emptyIcon}>{tab==='inbox'?'⬇':'⬆'}</p>
              <p style={s.emptyTxt}>{tab==='inbox'?'No files received yet.':'No files sent yet.'}</p>
              {tab==='sent'&&<Link to="/upload" style={s.emptyBtn}>Send your first file</Link>}
            </div>
          ) : files.map(f=>(
            <div key={f.file_id} style={s.fileCard}>
              <div style={s.fileIconBox}>{fmtIcon(f.original_filename)}</div>
              <div style={s.fileBody}>
                <p style={s.fileName}>{f.original_filename}</p>
                <p style={s.fileMeta}>
                  {tab==='inbox'?`From: ${f.sender}`:`To: ${f.recipient}`}
                  <span style={s.dot}>·</span>{fmtSize(f.file_size)}
                  <span style={s.dot}>·</span>{fmtDate(f.uploaded_at)}
                </p>
                <span style={s.encTag}>◈ AES-256-GCM Encrypted</span>
              </div>
              {tab==='inbox'&&(
                <button
                  style={{...s.dlBtn,...(decrypting===f.file_id?s.dlBusy:{})}}
                  onClick={()=>handleDownload(f.file_id,f.original_filename)}
                  disabled={decrypting===f.file_id}>
                  {decrypting===f.file_id?'◌  Decrypting...':'⬇  Decrypt & Save'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const s: {[k:string]:React.CSSProperties} = {
  page:  { display:'flex', minHeight:'100vh',
           background:'linear-gradient(160deg,#0D0A14 0%,#160D24 50%,#1A1019 100%)',
           fontFamily:'"Segoe UI",system-ui,sans-serif', color:'#EDE0C8',
           position:'relative', overflow:'hidden' },
  orb:   { position:'absolute', borderRadius:'50%', filter:'blur(100px)', pointerEvents:'none', zIndex:0 },
  toast: { position:'fixed', top:24, right:24, color:'#fff', padding:'14px 24px',
           borderRadius:14, fontWeight:700, fontSize:14, zIndex:9999,
           boxShadow:'0 8px 32px rgba(0,0,0,0.5)' },
  sidebar:{ width:248, background:'rgba(255,255,255,0.025)',
            borderRight:'1px solid rgba(201,169,110,0.1)',
            backdropFilter:'blur(24px)', display:'flex', flexDirection:'column',
            padding:'28px 16px', minHeight:'100vh', position:'relative', zIndex:1 },
  sideTop:{ display:'flex', alignItems:'center', gap:12, padding:'0 8px', marginBottom:8 },
  sideLogo:{ width:38, height:38, borderRadius:10,
             background:'linear-gradient(135deg,#C9A96E,#B76E79)',
             display:'flex', alignItems:'center', justifyContent:'center',
             color:'#fff', fontSize:18, fontWeight:800,
             boxShadow:'0 4px 16px rgba(201,169,110,0.3)', flexShrink:0 },
  sideLogoText:{ color:'#EDE0C8', fontWeight:800, fontSize:15, margin:0 },
  sideLogoSub: { color:'rgba(237,224,200,0.35)', fontSize:11, margin:0 },
  sideDivider: { height:1, background:'rgba(201,169,110,0.1)', margin:'16px 0' },
  nav:    { display:'flex', flexDirection:'column', gap:4 },
  navItem:{ display:'flex', alignItems:'center', gap:10, padding:'11px 14px',
            borderRadius:12, border:'none', background:'transparent',
            color:'rgba(237,224,200,0.45)', fontSize:14, cursor:'pointer',
            fontWeight:600, textAlign:'left', transition:'all 0.2s' },
  navItemActive:{ background:'rgba(201,169,110,0.12)',
                  border:'1px solid rgba(201,169,110,0.2)',
                  color:'#EDE0C8' },
  navIcon:{ fontSize:14, width:20, textAlign:'center' },
  navLabel:{ flex:1 },
  navCount:{ background:'rgba(255,255,255,0.1)', color:'rgba(237,224,200,0.6)',
             borderRadius:20, padding:'2px 8px', fontSize:11, fontWeight:700 },
  navCountActive:{ background:'linear-gradient(135deg,#C9A96E,#B76E79)', color:'#fff' },
  sideBottom:{ display:'flex', flexDirection:'column', gap:8 },
  userCard:  { display:'flex', alignItems:'center', gap:10,
               background:'rgba(255,255,255,0.04)',
               border:'1px solid rgba(201,169,110,0.1)',
               borderRadius:12, padding:'12px 14px' },
  avatar:    { width:34, height:34, borderRadius:'50%',
               background:'linear-gradient(135deg,#C9A96E,#B76E79)',
               display:'flex', alignItems:'center', justifyContent:'center',
               fontWeight:800, fontSize:15, flexShrink:0 },
  userName:  { color:'#EDE0C8', fontWeight:700, fontSize:13, margin:0 },
  userRole:  { color:'rgba(237,224,200,0.35)', fontSize:11, margin:'2px 0 0' },
  newBtn:    { padding:'11px 16px', borderRadius:12,
               background:'linear-gradient(135deg,#C9A96E,#B76E79)',
               color:'#fff', textDecoration:'none', textAlign:'center',
               fontWeight:700, fontSize:13,
               boxShadow:'0 4px 16px rgba(201,169,110,0.3)' },
  outBtn:    { padding:'11px 16px', borderRadius:12, background:'transparent',
               color:'rgba(237,224,200,0.3)',
               border:'1px solid rgba(201,169,110,0.1)',
               cursor:'pointer', fontSize:13, fontWeight:600 },
  main:      { flex:1, padding:'40px 48px', overflowY:'auto', position:'relative', zIndex:1 },
  topRow:    { display:'flex', justifyContent:'space-between',
               alignItems:'flex-start', marginBottom:36 },
  pageTitle: { fontSize:32, fontWeight:800, margin:'0 0 6px',
               background:'linear-gradient(135deg,#EDE0C8,#C9A96E)',
               WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' },
  pageSub:   { color:'rgba(237,224,200,0.35)', fontSize:14, margin:0 },
  topUploadBtn:{ padding:'12px 24px', borderRadius:12,
                 background:'linear-gradient(135deg,#C9A96E,#B76E79)',
                 color:'#fff', textDecoration:'none', fontWeight:700, fontSize:14,
                 boxShadow:'0 4px 20px rgba(201,169,110,0.35)',
                 display:'flex', alignItems:'center', gap:8 },
  stats:     { display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:36 },
  statCard:  { background:'rgba(255,255,255,0.03)',
               border:'1px solid rgba(201,169,110,0.1)',
               borderRadius:16, padding:'20px 22px',
               display:'flex', alignItems:'center', gap:14,
               backdropFilter:'blur(10px)' },
  statIcon:  { width:46, height:46, borderRadius:12,
               display:'flex', alignItems:'center', justifyContent:'center',
               fontSize:20, flexShrink:0 },
  statVal:   { color:'#EDE0C8', fontWeight:800, fontSize:22, margin:0 },
  statLbl:   { color:'rgba(237,224,200,0.4)', fontSize:12, margin:'2px 0 0' },
  sectionHead:{ display:'flex', alignItems:'center', gap:12, marginBottom:16 },
  sectionAccent:{ width:4, height:20, borderRadius:4,
                  background:'linear-gradient(180deg,#C9A96E,#B76E79)' },
  sectionTitle: { color:'rgba(237,224,200,0.6)', fontSize:13,
                  fontWeight:700, letterSpacing:'0.5px',
                  textTransform:'uppercase', margin:0 },
  fileList:  { display:'flex', flexDirection:'column', gap:10 },
  empty:     { textAlign:'center', padding:'80px 20px' },
  emptyIcon: { fontSize:52, margin:'0 0 16px',
               color:'rgba(201,169,110,0.3)' },
  emptyTxt:  { color:'rgba(237,224,200,0.3)', fontSize:15, margin:0 },
  emptyBtn:  { display:'inline-block', marginTop:20, padding:'12px 28px',
               background:'linear-gradient(135deg,#C9A96E,#B76E79)',
               color:'#fff', borderRadius:12, textDecoration:'none', fontWeight:700 },
  fileCard:  { background:'rgba(255,255,255,0.03)',
               border:'1px solid rgba(201,169,110,0.09)',
               borderRadius:16, padding:'18px 22px',
               display:'flex', alignItems:'center', gap:18,
               backdropFilter:'blur(10px)', transition:'border 0.2s' },
  fileIconBox:{ width:50, height:50, borderRadius:12,
                background:'rgba(201,169,110,0.08)',
                border:'1px solid rgba(201,169,110,0.12)',
                display:'flex', alignItems:'center',
                justifyContent:'center', fontSize:24, flexShrink:0 },
  fileBody:  { flex:1 },
  fileName:  { color:'#EDE0C8', fontWeight:700, fontSize:15, margin:'0 0 4px' },
  fileMeta:  { color:'rgba(237,224,200,0.4)', fontSize:13, margin:'0 0 8px' },
  dot:       { margin:'0 8px', color:'rgba(201,169,110,0.3)' },
  encTag:    { display:'inline-flex', alignItems:'center', gap:6,
               background:'rgba(201,169,110,0.1)',
               border:'1px solid rgba(201,169,110,0.2)',
               color:'#C9A96E', padding:'3px 12px',
               borderRadius:20, fontSize:11, fontWeight:700 },
  dlBtn:     { padding:'11px 20px', borderRadius:12, border:'none',
               background:'linear-gradient(135deg,#5E9E7E,#3D7A5E)',
               color:'#fff', cursor:'pointer', fontSize:13, fontWeight:700,
               whiteSpace:'nowrap',
               boxShadow:'0 4px 16px rgba(94,158,126,0.3)' },
  dlBusy:    { opacity:0.6, cursor:'not-allowed' },
};