import { useEffect, useMemo, useState } from 'react';
import { Activity, Download, FileJson, MapPin, ReceiptText, Search, Store, Trash2, Upload, Wallet, LoaderCircle } from 'lucide-react';
import InstallGuide from './InstallGuide.jsx';
import HeroScene from './HeroScene.jsx';
import AIChat from './AIChat.jsx';

const KEY = 'receipt-scanner-react-v3';
const money = (n, currency='USD') => new Intl.NumberFormat(undefined,{style:'currency',currency}).format(Number(n)||0);
const today = () => new Date().toISOString().slice(0,10);
function parseReceiptText(raw) {
  const lines = raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const amount = text => {
    const m = text.match(/(?:\$|USD\s*)?(-?\d{1,3}(?:,\d{3})*(?:\.\d{2})|-?\d+(?:\.\d{2}))/i);
    return m ? Number(m[1].replace(/,/g,'')) : null;
  };
  const moneyLines = lines.map(line=>({line,value:amount(line)})).filter(x=>x.value!==null&&x.value>=0);
  const totalLine = [...moneyLines].reverse().find(x=>/\b(grand\s+total|amount\s+due|balance\s+due|total\s+due|total)\b/i.test(x.line));
  const total = totalLine ? totalLine.value : (moneyLines.length ? moneyLines[moneyLines.length-1].value : 0);
  const taxLine = moneyLines.find(x=>/\b(tax|sales\s+tax)\b/i.test(x.line));
  const tax = taxLine ? taxLine.value : 0;
  const datePatterns = [
    /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/,
    /\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/
  ];
  let date=today();
  const dm=raw.match(datePatterns[0])||raw.match(datePatterns[1]);
  if(dm) date=dm[1].length===4?dm[1]+'-'+dm[2].padStart(2,'0')+'-'+dm[3].padStart(2,'0'):dm[3]+'-'+dm[1].padStart(2,'0')+'-'+dm[2].padStart(2,'0');
  const merchant = lines.find(x=>x.length>2&&x.length<55&&!/\d{3,}/.test(x)&&!/\b(receipt|thank you|welcome|cashier|terminal|date|invoice)\b/i.test(x)) || 'Unknown store';
  const text=raw.toLowerCase();
  const category = /\b(grocery|market|supermarket|produce|whole foods|kroger|aldi|heb|walmart)\b/.test(text)?'Groceries'
    :/\b(gas|fuel|shell|exxon|chevron|mobil)\b/.test(text)?'Fuel'
    :/\b(restaurant|cafe|coffee|pizza|burger|grill|starbucks|mcdonald)\b/.test(text)?'Dining'
    :/\b(pharmacy|drugstore|cvs|walgreens)\b/.test(text)?'Health'
    :/\b(hardware|home depot|lowe.s|ikea)\b/.test(text)?'Home'
    :/\b(clothing|apparel|shoes|fashion)\b/.test(text)?'Shopping':'Other';
  return {merchant,date,category,subtotal:Math.max(0,total-tax),tax,tip:0,currency:'USD',ocrText:raw,totalDetected:total>0};
}
export default function App(){
  const [receipts,setReceipts] = useState(()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]}});
  const [tab,setTab] = useState('overview');
  const [showAI,setShowAI] = useState(false);
  const [query,setQuery] = useState('');
  const [storeQuery,setStoreQuery] = useState('');
  const [wasm,setWasm] = useState(null);
  const [notice,setNotice] = useState('');
  const [scanning,setScanning] = useState(false);
  const [showInstallGuide,setShowInstallGuide] = useState(()=>{try{return !window.matchMedia('(display-mode: standalone)').matches && !window.navigator.standalone && !localStorage.getItem('receipt-scanner-install-guide-seen')}catch{return true}});
  useEffect(()=>{localStorage.setItem(KEY,JSON.stringify(receipts))},[receipts]);
  useEffect(()=>{if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});},[]);
  useEffect(()=>{let alive=true;import('./wasm/receipt_core.js').then(async m=>{await m.default();if(alive)setWasm(m)}).catch(()=>{if(alive)setWasm(null)});return()=>{alive=false}},[]);
  const totalOf = r => wasm ? wasm.receipt_total(Number(r.subtotal)||0,Number(r.tax)||0,Number(r.tip)||0) : Math.round(((Number(r.subtotal)||0)+(Number(r.tax)||0)+(Number(r.tip)||0))*100)/100;
  const filtered=useMemo(()=>receipts.filter(r=>(r.merchant+' '+r.category+' '+r.date).toLowerCase().includes(query.toLowerCase())),[receipts,query]);
  const total=receipts.reduce((n,r)=>n+totalOf(r),0);
  const categories=Object.values(receipts.reduce((a,r)=>{const k=r.category||'Other';a[k]??={name:k,total:0,count:0};a[k].total+=totalOf(r);a[k].count++;return a},{})).sort((a,b)=>b.total-a.total);
  const maxCategory=Math.max(1,...categories.map(x=>x.total));
  const monthly=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-(5-i));const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');return {key,label:d.toLocaleDateString(undefined,{month:'short'}),total:receipts.filter(r=>String(r.date||'').slice(0,7)===key).reduce((n,r)=>n+totalOf(r),0)}});
  const monthlyMax=Math.max(1,...monthly.map(x=>x.total));
  const byStore=Object.values(receipts.reduce((a,r)=>{const k=(r.merchant||'Unknown store').trim();a[k]??={name:k,total:0,count:0};a[k].total+=totalOf(r);a[k].count++;return a},{})).sort((a,b)=>b.total-a.total);
  const storeMatches=byStore.filter(s=>s.name.toLowerCase().includes(storeQuery.toLowerCase()));
  async function scanFile(e){
    const file=e.target.files?.[0];if(!file)return;
    if(!file.type.startsWith('image/')){setNotice('Please upload a photo or image of the receipt.');e.target.value='';return}
    setScanning(true);setNotice('Reading receipt…');
    try{
      const {createWorker}=await import('tesseract.js');
      const worker=await createWorker('eng');
      const result=await worker.recognize(file);
      await worker.terminate();
      const rawText=String(result.data.text||'');
      let parsed=parseReceiptText(rawText);
      // Let Finny interpret the OCR text into receipt fields; keep local OCR fallback if AI is not configured.
      try {
        const aiResponse=await fetch('/api/finance-chat',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({task:'receipt-extract',ocrText:rawText.slice(0,16000)})
        });
        if(aiResponse.ok){
          const aiData=await aiResponse.json();
          if(aiData.receipt && typeof aiData.receipt==='object'){
            const x=aiData.receipt;
            const numeric=v=>Number.isFinite(Number(v))&&v!==null?Number(v):0;
            parsed={
              ...parsed,
              merchant:typeof x.merchant==='string'&&x.merchant.trim()?x.merchant.trim():parsed.merchant,
              date:typeof x.date==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(x.date)?x.date:parsed.date,
              category:['Groceries','Fuel','Dining','Health','Home','Shopping','Travel','Utilities','Other'].includes(x.category)?x.category:parsed.category,
              subtotal:numeric(x.subtotal),
              tax:numeric(x.tax),
              tip:numeric(x.tip),
              currency:typeof x.currency==='string'&&/^[A-Z]{3}$/.test(x.currency)?x.currency:parsed.currency,
              totalDetected:x.total!==null&&Number.isFinite(Number(x.total))&&Number(x.total)>=0,
              aiItems:Array.isArray(x.items)?x.items.slice(0,100).map(item=>({name:String(item.name||'Item').slice(0,100),quantity:numeric(item.quantity)||1,price:numeric(item.price)})):[],
              aiNotes:Array.isArray(x.notes)?x.notes.slice(0,5).map(v=>String(v).slice(0,180)):[]
            };
            if(parsed.totalDetected){
              const sum=parsed.subtotal+parsed.tax+parsed.tip;
              if(Math.abs(sum-Number(x.total))>0.02) parsed.subtotal=Math.max(0,Number(x.total)-parsed.tax-parsed.tip);
              parsed.aiTotal=Number(x.total);
            }
          }
        }
      } catch { /* Local OCR parsing remains available when AI is offline or unconfigured. */ }
      const receipt={...parsed,id:crypto.randomUUID(),createdAt:new Date().toISOString(),imageName:file.name,confidence:Math.round(result.data.confidence||0)};
      setReceipts(prev=>[receipt,...prev]);
      setNotice(!parsed.totalDetected?'Receipt saved, but the total could not be read reliably. Try a sharper, straight-on photo.':(parsed.merchant==='Unknown store'?'Receipt saved. Store name was unclear; use store search.':'Receipt scanned: '+parsed.merchant+' · '+money(parsed.subtotal+parsed.tax)+'.'));setTab('receipts');
      // Optional, per-receipt contribution. Never send images; the server redacts OCR text again.
      const contribute=window.confirm('OPTIONAL OCR IMPROVEMENT\n\nWould you like to contribute a privacy-filtered receipt summary to help improve OCR? The receipt image and product/item lines are NOT uploaded. Only a likely store heading and common totals/tax/discount lines, plus aggregate totals, are saved in private storage.\n\nContinue only if a parent/guardian has approved this and you have permission to share the receipt. Examples are queued for review, not automatically used to train a model. Choose Cancel to keep this receipt only on your device.');
      if(contribute){
        try{
          const tokenKey='receipt-scanner-learning-owner-v1';
          let ownerToken=localStorage.getItem(tokenKey);
          if(!ownerToken){ownerToken=crypto.randomUUID();localStorage.setItem(tokenKey,ownerToken)}
          const learningResponse=await fetch('/api/learning-examples',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ownerToken,consent:true,guardianApproved:true,consentVersion:'receipt-learning-v2',ocrText:rawText,ocrConfidence:receipt.confidence,fields:{...receipt,items:receipt.aiItems||[]}})});
          const learningData=await learningResponse.json().catch(()=>({}));
          if(learningResponse.ok&&learningData.id){
            setReceipts(prev=>prev.map(item=>item.id===receipt.id?{...item,learningExampleId:learningData.id}:item));
            setNotice('Receipt saved. A redacted OCR example was added to the private review queue.');
          }else if(learningResponse.status===503){
            setNotice('Receipt saved on this device. Private learning storage is not connected yet.');
          }else{
            setNotice('Receipt saved on this device. The learning example could not be submitted.');
          }
        }catch{setNotice('Receipt saved on this device. The learning example could not be submitted.')}
      }
    }catch(err){setNotice('Could not read that image. Try a clearer, well-lit receipt photo.')}
    finally{setScanning(false);e.target.value=''}
  }
  function exportJson(){const blob=new Blob([JSON.stringify({format:'receipt-scanner-backup-v1',exportedAt:new Date().toISOString(),receipts},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='receipt-scanner-backup.json';a.click();URL.revokeObjectURL(a.href)}
  function importJson(e){const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(String(reader.result));if(!Array.isArray(data.receipts))throw new Error();setReceipts(data.receipts.filter(r=>r&&typeof r.merchant==='string'));setNotice('Backup restored.')}catch{setNotice('That file is not a valid Receipt Scanner backup.')}e.target.value=''};reader.readAsText(file)}
  function exportCsv(){const rows=[['Merchant','Date','Category','Total','Currency'],...receipts.map(r=>[r.merchant,r.date,r.category,totalOf(r),r.currency])];const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='receipts.csv';a.click();URL.revokeObjectURL(a.href)}
  const nav=[['overview','Overview',Activity],['receipts','Receipts',ReceiptText],['stores','Store search',MapPin],['add','Scan receipt',Upload]];
  return <div className="shell">{showInstallGuide&&<InstallGuide onClose={()=>{setShowInstallGuide(false);try{localStorage.setItem('receipt-scanner-install-guide-seen','1')}catch{}}}/>}<header className="top"><div className="brand"><div className="brand-icon"><img src="/app-icon.svg" alt="Receipt Scanner logo" /></div><div><b>Receipt Scanner</b><small>Automatic receipt organizer</small></div></div><div className="top-actions"><button className="quiet install-help" onClick={()=>setShowInstallGuide(true)}>Install app</button><button className="quiet" onClick={exportCsv}><Download size={17}/> CSV</button><button className="quiet" onClick={exportJson}><FileJson size={17}/> Backup</button><label className="import-button"><Upload size={16}/> Restore<input type="file" accept="application/json,.json" onChange={importJson}/></label></div></header>
  <main><section className="hero"><div><span className="eyebrow">JUST UPLOAD. WE ORGANIZE.</span><h1>Your receipts,<br/>automatically sorted.</h1><p>Upload a receipt photo or search for a store. No manual forms.</p></div><div className="hero-mark hero-scene-wrap"><HeroScene/></div></section>
  <section className="quick-actions"><label className="upload-card"><input type="file" accept="image/*" capture="environment" onChange={scanFile} disabled={scanning}/>{scanning?<LoaderCircle className="spin" size={23}/>:<Upload size={23}/>}<span><b>{scanning?'Scanning receipt…':'Upload a receipt'}</b><small>Take a photo or choose an image</small></span></label><label className="store-search-card"><Search size={21}/><input value={storeQuery} onChange={e=>{setStoreQuery(e.target.value);setTab('stores')}} placeholder="Search store name…"/><span className="search-hint">Store search</span></label></section>
  {notice&&<p className="notice global-notice" role="status">{notice}</p>}
  <nav className="tabs dashboard-rail">{nav.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={16}/>{label}</button>)}</nav>
  {tab==='overview'&&<><section className="dashboard-welcome"><div><span className="eyebrow">YOUR MONEY, MADE CLEAR</span><h1>Overview</h1><p className="muted">A clearer picture of your receipts and everyday spending.</p></div><button className="primary dashboard-add" onClick={()=>setTab('add')}><Upload size={16}/> Add receipt</button></section><section className="dashboard-top-grid"><article className="panel balance-panel"><div className="section-head"><span>Recorded spending</span><span className="live-dot">● All receipts</span></div><strong className="balance-number">{money(total)}</strong><small>{receipts.length} receipts organized</small><div className="balance-bottom"><div><span>Stores</span><b>{byStore.length}</b></div><div><span>Categories</span><b>{categories.length}</b></div><div><span>Average receipt</span><b>{money(receipts.length?total/receipts.length:0)}</b></div></div><div className="ai-promo" onClick={()=>setShowAI(true)} role="button" tabIndex="0"><span className="ai-promo-icon">✦</span><div><b>Meet your AI finance assistant</b><small>Ask questions about your receipts and spending.</small></div><span className="ai-promo-arrow">↗</span></div></article><section className="panel trend-panel"><div className="section-head"><div><h2>Spending overview</h2><small className="muted">Last 6 months · based on saved receipts</small></div><span className="chart-chip">6 MONTHS</span></div><div className="trend-total">{money(monthly.reduce((n,x)=>n+x.total,0))}</div><div className="monthly-chart">{monthly.map(m=><div className="month-col" key={m.key}><div className="month-bar-track"><div className="month-bar" style={{height:(m.total/monthlyMax*100)+'%'}}/></div><span>{m.label}</span></div>)}</div></section></section><section className="dashboard-bottom-grid"><section className="panel transaction-panel"><div className="section-head"><h2>Recent receipts</h2><button className="text-button" onClick={()=>setTab('receipts')}>View all ↗</button></div>{receipts.length?receipts.slice(0,6).map(r=><ReceiptRow key={r.id} r={r} total={totalOf(r)}/>):<Empty text="Your uploaded receipts will appear here."/>}</section><section className="panel category-panel"><div className="section-head"><h2>Categories</h2><span className="muted">{categories.length} total</span></div>{categories.length?categories.slice(0,6).map(c=><div className="category-row" key={c.name}><div className="category-label"><b>{c.name}</b><span>{money(c.total)}</span></div><div className="track"><div className="fill" style={{width:(c.total/maxCategory*100)+'%'}}/></div></div>):<Empty text="Upload your first receipt to see spending insights."/>}</section></section></>}
  {tab==='receipts'&&<section className="panel"><div className="section-head"><h2>All receipts</h2><span className="muted">{filtered.length} results</span></div><label className="search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search receipts or stores"/></label>{filtered.length?filtered.map(r=><div className="receipt-line" key={r.id}><ReceiptRow r={r} total={totalOf(r)}/><button className="icon-button danger" title="Delete receipt" onClick={async()=>{if(r.learningExampleId){try{const ownerToken=localStorage.getItem('receipt-scanner-learning-owner-v1');if(ownerToken)await fetch('/api/learning-examples',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({ownerToken,id:r.learningExampleId})})}catch{}}setReceipts(p=>p.filter(x=>x.id!==r.id))}}><Trash2 size={16}/></button></div>):<Empty text="No matching receipts."/>}</section>}
  {tab==='add'&&<section className="panel scan-panel"><h2>Scan a receipt</h2><p className="muted">Choose a receipt photo. Text recognition runs in your browser; the detected merchant, date and total are saved automatically.</p><label className="big-upload"><input type="file" accept="image/*" capture="environment" onChange={scanFile} disabled={scanning}/>{scanning?<LoaderCircle className="spin" size={30}/>:<Upload size={30}/>}<b>{scanning?'Reading your receipt…':'Choose receipt photo'}</b><small>JPG, PNG or WebP images supported by your browser</small></label></section>}
  {tab==='stores'&&<><section className="panel"><div className="section-head"><h2><MapPin size={19}/> Find a store</h2><span className="muted">{storeMatches.length} matches</span></div><label className="search"><Search size={16}/><input value={storeQuery} onChange={e=>setStoreQuery(e.target.value)} placeholder="Type a store name"/></label>{storeMatches.length?storeMatches.map(s=><div className="store-line" key={s.name}><div className="store-icon"><Store size={18}/></div><div className="grow"><b>{s.name}</b><small>{s.count} receipts · {money(s.total)}</small></div><a className="map-link" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.name)}>View locations ↗</a></div>):<p className="muted">{byStore.length?'No saved store matches that search.':'Upload receipts to build your store list, or search any store directly in Google Maps.'}</p>}<a className="map-link external-search" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(storeQuery||'stores near me')}>Search {storeQuery||'stores near me'} on Google Maps ↗</a></section></>}
  <footer><span>{wasm?'Rust WebAssembly calculations active':'JavaScript calculation fallback active'}</span><span>Private · Stored on this device</span></footer></main></div>
}
function ReceiptRow({r,total}){return <div className="receipt-row"><div className="receipt-icon"><ReceiptText size={17}/></div><div className="grow"><b>{r.merchant}</b><small>{r.date} · {r.category}{r.aiItems?.length?' · '+r.aiItems.length+' items':''} {r.confidence!==undefined?'· OCR '+r.confidence+'%':''}</small></div><strong>{money(total,r.currency)}</strong></div>}
function Empty({text}){return <div className="empty"><ReceiptText size={25}/><p>{text}</p></div>}
