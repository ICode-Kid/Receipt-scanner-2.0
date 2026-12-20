import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { register, signIn, sendPasswordReset, signOut } from './lib/auth';

const inputStyle = { width:'100%', boxSizing:'border-box', padding:'13px 14px', borderRadius:12, border:'1px solid var(--border, #333)', background:'var(--panel, #151515)', color:'inherit', fontSize:15 };
const buttonStyle = { width:'100%', padding:14, border:0, borderRadius:12, fontWeight:700, cursor:'pointer', background:'var(--accent, #7c6cff)', color:'white', fontSize:15 };

export default function AuthGate({ children }) {
  const [session,setSession] = useState(undefined);
  const [mode,setMode] = useState('login');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [username,setUsername] = useState('');
  const [displayName,setDisplayName] = useState('');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  useEffect(() => {
    if (!supabase) { setSession(null); return; }
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
    return ()=>subscription.unsubscribe();
  },[]);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      if (mode==='register') {
        const result = await register({email,password,username,displayName});
        setMessage(result.session ? 'Account created.' : 'Check your email to confirm your account, then sign in.');
        if (!result.session) setMode('login');
      } else if (mode==='login') {
        await signIn({email,password});
      } else {
        await sendPasswordReset(email,window.location.origin);
        setMessage('Password reset email sent. Check your inbox.');
      }
    } catch(err) { setMessage(err.message || 'Authentication failed.'); }
    finally { setBusy(false); }
  }
  if (session===undefined) return <div style={{minHeight:'100vh',display:'grid',placeItems:'center'}}>Loading secure session…</div>;
  if (session) return <>{children}<button onClick={()=>signOut().catch(e=>setMessage(e.message))} style={{position:'fixed',right:16,bottom:16,zIndex:1000,padding:'10px 14px',borderRadius:12,border:'1px solid var(--border, #444)',background:'var(--panel, #171717)',color:'inherit'}}>Sign out</button></>;
  const title = mode==='register'?'Create your account':mode==='reset'?'Reset your password':'Welcome back';
  return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:20,background:'var(--bg, #0c0c10)',color:'var(--text, #f5f5f7)'}}>
    <section style={{width:'min(100%,420px)',padding:26,borderRadius:22,border:'1px solid var(--border, #30303a)',background:'var(--panel, #15151c)',boxShadow:'0 20px 70px #0005'}}>
      <div style={{fontSize:13,letterSpacing:2,opacity:.7,fontWeight:800}}>RECEIPT SCANNER FINANCE</div>
      <h1 style={{fontSize:30,margin:'12px 0 6px'}}>{title}</h1>
      <p style={{opacity:.7,marginTop:0}}>Your receipts and finance workspace, securely synced.</p>
      {!isSupabaseConfigured && <p role="alert">Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.</p>}
      <form onSubmit={submit} style={{display:'grid',gap:12,marginTop:22}}>
        {mode==='register' && <>
          <input style={inputStyle} placeholder="Display name (optional)" value={displayName} onChange={e=>setDisplayName(e.target.value)} />
          <input style={inputStyle} placeholder="Username (3–24 letters, numbers or _)" value={username} onChange={e=>setUsername(e.target.value)} required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" />
        </>}
        <input style={inputStyle} type="email" placeholder="Email address" value={email} onChange={e=>setEmail(e.target.value)} required />
        {mode!=='reset' && <input style={inputStyle} type="password" placeholder="Password (at least 8 characters)" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} />}
        <button style={buttonStyle} disabled={busy||!isSupabaseConfigured}>{busy?'Please wait…':mode==='register'?'Create account':mode==='reset'?'Send reset email':'Sign in'}</button>
      </form>
      {message&&<p role="status" style={{fontSize:14,marginTop:14}}>{message}</p>}
      <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',marginTop:18,fontSize:13}}>
        {mode==='login'?<><button onClick={()=>setMode('register')} style={{background:'none',border:0,color:'inherit',textDecoration:'underline'}}>Create account</button><button onClick={()=>setMode('reset')} style={{background:'none',border:0,color:'inherit',textDecoration:'underline'}}>Forgot password?</button></>:<button onClick={()=>{setMode('login');setMessage('')}} style={{background:'none',border:0,color:'inherit',textDecoration:'underline'}}>Back to sign in</button>}
      </div>
      <p style={{fontSize:11,opacity:.55,marginTop:22}}>Sign in with your email and password. Your username is your public profile name. Biometric unlock can be enabled separately on supported devices.</p>
    </section>
  </main>;
}
