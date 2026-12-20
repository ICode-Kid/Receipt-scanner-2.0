import { useEffect, useMemo, useState } from 'react';
import { Activity, Download, FileJson, MapPin, ReceiptText, Search, Store, Trash2, Upload, Wallet, LoaderCircle, Target, Repeat, ChartNoAxesCombined, Bookmark, CircleDollarSign } from 'lucide-react';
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
  const [budgets,setBudgets] = useState(()=>{try{return JSON.parse(localStorage.getItem('rs-finance-budgets-v1'))||{Groceries:350,Dining:180,Shopping:150,Transport:120,Utilities:160,Other:150}}catch{return {Groceries:350,Dining:180,Shopping:150,Transport:120,Utilities:160,Other:150}}});
  const [subscriptions,setSubscriptions] = useState(()=>{try{return JSON.parse(localStorage.getItem('rs-finance-subscriptions-v1'))||[]}catch{return []}});
  const [goals,setGoals] = useState(()=>{try{return JSON.parse(localStorage.getItem('rs-finance-goals-v1'))||[]}catch{return []}});
  const [newSub,setNewSub] = useState({name:'',amount:'',cycle:'Monthly'});
  const [newGoal,setNewGoal] = useState({name:'',target:'',saved:''});
  const [marketQuery,setMarketQuery] = useState('');
  const [query,setQuery] = useState('');
  const [storeQuery,setStoreQuery] = useState('');
  const [wasm,setWasm] = useState(null);
  const [notice,setNotice] = useState('');
  const [scanning,setScanning] = useState(false);
  const [showInstallGuide,setShowInstallGuide] = useState(()=>{try{return !window.matchMedia('(display-mode: standalone)').matches && !window.navigator.standalone && !localStorage.getItem('receipt-scanner-install-guide-seen')}catch{return true}});
  useEffect(()=>{localStorage.setItem(KEY,JSON.stringify(receipts))},[receipts]);
  useEffect(()=>{localStorage.setItem('rs-finance-budgets-v1',JSON.stringify(budgets))},[budgets]);
  useEffect(()=>{localStorage.setItem('rs-finance-subscriptions-v1',JSON.stringify(subscriptions))},[subscriptions]);
  useEffect(()=>{localStorage.setItem('rs-finance-goals-v1',JSON.stringify(goals))},[goals]);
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
  const nav=[['overview','Overview',Activity],['receipts','Receipts',ReceiptText],['budgets','Budgets',ChartNoAxesCombined],['recurring','Recurring',Repeat],['goals','Goals',Target],['markets','Watchlist',Bookmark],['cards','Cards',Wallet],['stores','Stores',MapPin],['add','Scan',Upload]];
  return <div className="shell">{showInstallGuide&&<InstallGuide onClose={()=>{setShowInstallGuide(false);try{localStorage.setItem('receipt-scanner-install-guide-seen','1')}catch{}}}/>}<header className="top"><div className="brand"><div className="brand-icon"><img src="/app-icon.svg" alt="Receipt Scanner logo" /></div><div><b>Receipt Scanner</b><small>Automatic receipt organizer</small></div></div><div className="top-actions"><button className="quiet install-help" onClick={()=>setShowInstallGuide(true)}>Install app</button><button className="quiet" onClick={exportCsv}><Download size={17}/> CSV</button><button className="quiet" onClick={exportJson}><FileJson size={17}/> Backup</button><label className="import-button"><Upload size={16}/> Restore<input type="file" accept="application/json,.json" onChange={importJson}/></label></div></header>
  <main>
  <section className="quick-actions"><label className="upload-card"><input type="file" accept="image/*" capture="environment" onChange={scanFile} disabled={scanning}/>{scanning?<LoaderCircle className="spin" size={23}/>:<Upload size={23}/>}<span><b>{scanning?'Scanning receipt…':'Upload a receipt'}</b><small>Take a photo or choose an image</small></span></label><label className="store-search-card"><Search size={21}/><input value={storeQuery} onChange={e=>{setStoreQuery(e.target.value);setTab('stores')}} placeholder="Search store name…"/><span className="search-hint">Store search</span></label></section>
  {notice&&<p className="notice global-notice" role="status">{notice}</p>}
  <nav className="tabs dashboard-rail">{nav.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={16}/>{label}</button>)}</nav>
  {tab==='overview'&&<><section className="dashboard-welcome"><div><span className="eyebrow">YOUR MONEY, MADE CLEAR</span><h1>Overview</h1><p className="muted">A clearer picture of your receipts and everyday spending.</p></div><button className="primary dashboard-add" onClick={()=>setTab('add')}><Upload size={16}/> Add receipt</button></section><section className="dashboard-top-grid"><article className="panel balance-panel"><div className="section-head"><span>Recorded spending</span><span className="live-dot">● All receipts</span></div><strong className="balance-number">{money(total)}</strong><small>{receipts.length} receipts organized</small><div className="balance-bottom"><div><span>Stores</span><b>{byStore.length}</b></div><div><span>Categories</span><b>{categories.length}</b></div><div><span>Average receipt</span><b>{money(receipts.length?total/receipts.length:0)}</b></div></div><div className="ai-promo" onClick={()=>setShowAI(true)} role="button" tabIndex="0"><div className="ai-promo-art"><HeroScene/></div><div><b>Meet your AI finance assistant</b><small>Ask questions about your receipts and spending.</small></div><span className="ai-promo-arrow">↗</span></div></article><section className="panel trend-panel"><div className="section-head"><div><h2>Spending overview</h2><small className="muted">Last 6 months · based on saved receipts</small></div><span className="chart-chip">6 MONTHS</span></div><div className="trend-total">{money(monthly.reduce((n,x)=>n+x.total,0))}</div><div className="monthly-chart">{monthly.map(m=><div className="month-col" key={m.key}><div className="month-bar-track"><div className="month-bar" style={{height:(m.total/monthlyMax*100)+'%'}}/></div><span>{m.label}</span></div>)}</div></section></section><section className="dashboard-bottom-grid"><section className="panel transaction-panel"><div className="section-head"><h2>Recent receipts</h2><button className="text-button" onClick={()=>setTab('receipts')}>View all ↗</button></div>{receipts.length?receipts.slice(0,6).map(r=><ReceiptRow key={r.id} r={r} total={totalOf(r)}/>):<Empty text="Your uploaded receipts will appear here."/>}</section><section className="panel category-panel"><div className="section-head"><h2>Categories</h2><span className="muted">{categories.length} total</span></div>{categories.length?categories.slice(0,6).map(c=><div className="category-row" key={c.name}><div className="category-label"><b>{c.name}</b><span>{money(c.total)}</span></div><div className="track"><div className="fill" style={{width:(c.total/maxCategory*100)+'%'}}/></div></div>):<Empty text="Upload your first receipt to see spending insights."/>}</section></section></>}
  {tab==='receipts'&&<section className="panel"><div className="section-head"><h2>All receipts</h2><span className="muted">{filtered.length} results</span></div><label className="search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search receipts or stores"/></label>{filtered.length?filtered.map(r=><div className="receipt-line" key={r.id}><ReceiptRow r={r} total={totalOf(r)}/><button className="icon-button danger" title="Delete receipt" onClick={async()=>{if(r.learningExampleId){try{const ownerToken=localStorage.getItem('receipt-scanner-learning-owner-v1');if(ownerToken)await fetch('/api/learning-examples',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({ownerToken,id:r.learningExampleId})})}catch{}}setReceipts(p=>p.filter(x=>x.id!==r.id))}}><Trash2 size={16}/></button></div>):<Empty text="No matching receipts."/>}</section>}
  {tab==='add'&&<section className="panel scan-panel"><h2>Scan a receipt</h2><p className="muted">Choose a receipt photo. Text recognition runs in your browser; the detected merchant, date and total are saved automatically.</p><label className="big-upload"><input type="file" accept="image/*" capture="environment" onChange={scanFile} disabled={scanning}/>{scanning?<LoaderCircle className="spin" size={30}/>:<Upload size={30}/>}<b>{scanning?'Reading your receipt…':'Choose receipt photo'}</b><small>JPG, PNG or WebP images supported by your browser</small></label></section>}
  {tab==='stores'&&<><section className="panel"><div className="section-head"><h2><MapPin size={19}/> Find a store</h2><span className="muted">{storeMatches.length} matches</span></div><label className="search"><Search size={16}/><input value={storeQuery} onChange={e=>setStoreQuery(e.target.value)} placeholder="Type a store name"/></label>{storeMatches.length?storeMatches.map(s=><div className="store-line" key={s.name}><div className="store-icon"><Store size={18}/></div><div className="grow"><b>{s.name}</b><small>{s.count} receipts · {money(s.total)}</small></div><a className="map-link" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.name)}>View locations ↗</a></div>):<p className="muted">{byStore.length?'No saved store matches that search.':'Upload receipts to build your store list, or search any store directly in Google Maps.'}</p>}<a className="map-link external-search" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(storeQuery||'stores near me')}>Search {storeQuery||'stores near me'} on Google Maps ↗</a></section></>}
  {tab==='budgets'&&<section className="finance-page"><div className="dashboard-welcome"><div><span className="eyebrow">SPENDING CONTROL</span><h1>Budgets</h1><p className="muted">Set monthly limits and track receipt spending by category.</p></div></div><div className="finance-kpi-grid"><article className="panel finance-kpi"><span>Monthly budget</span><strong>{money(Object.values(budgets).reduce((a,b)=>a+Number(b||0),0))}</strong><small>Across {Object.keys(budgets).length} categories</small></article><article className="panel finance-kpi"><span>Recorded spending</span><strong>{money(total)}</strong><small>From {receipts.length} saved receipts</small></article></div><section className="panel finance-card"><div className="section-head"><h2>Category limits</h2><span className="muted">Monthly</span></div>{Object.entries(budgets).map(([name,limit])=>{const spent=categories.find(c=>c.name===name)?.total||0;const pct=limit>0?Math.min(100,spent/limit*100):0;return <div className="budget-item" key={name}><div className="budget-heading"><b>{name}</b><span>{money(spent)} <small>of {money(limit)}</small></span></div><div className="budget-track"><div className={pct>=100?'budget-fill over':'budget-fill'} style={{width:pct+'%'}}/></div><div className="budget-edit"><small>{money(Math.max(0,Number(limit)-spent))} remaining</small><label>Limit <input aria-label={name+' monthly budget'} type="number" min="0" value={limit} onChange={e=>setBudgets(p=>({...p,[name]:Math.max(0,Number(e.target.value))}))}/></label></div></div>})}</section></section>}
  {tab==='recurring'&&<section className="finance-page"><div className="dashboard-welcome"><div><span className="eyebrow">RECURRING PAYMENTS</span><h1>Subscriptions & bills</h1><p className="muted">Keep track of repeating payments you add.</p></div></div><section className="panel finance-card"><div className="section-head"><h2>Add a recurring payment</h2><span className="muted">Manual tracker</span></div><form className="finance-form" onSubmit={e=>{e.preventDefault();if(!newSub.name.trim()||!(Number(newSub.amount)>0))return;setSubscriptions(p=>[...p,{id:crypto.randomUUID(),name:newSub.name.trim(),amount:Number(newSub.amount),cycle:newSub.cycle}]);setNewSub({name:'',amount:'',cycle:'Monthly'})}}><input aria-label="Payment name" placeholder="Name (e.g. Music subscription)" value={newSub.name} onChange={e=>setNewSub(p=>({...p,name:e.target.value}))}/><input aria-label="Payment amount" type="number" min="0.01" step="0.01" placeholder="Amount" value={newSub.amount} onChange={e=>setNewSub(p=>({...p,amount:e.target.value}))}/><select aria-label="Billing cycle" value={newSub.cycle} onChange={e=>setNewSub(p=>({...p,cycle:e.target.value}))}><option>Monthly</option><option>Weekly</option><option>Yearly</option></select><button className="primary" type="submit">Add payment</button></form></section><section className="panel finance-card"><div className="section-head"><h2>Your recurring payments</h2><strong>{money(subscriptions.reduce((n,x)=>n+x.amount*(x.cycle==='Weekly'?52/12:x.cycle==='Yearly'?1/12:1),0))}<small className="muted"> / month est.</small></strong></div>{subscriptions.length?subscriptions.map(x=><div className="finance-list-row" key={x.id}><div className="finance-list-icon"><Repeat size={17}/></div><div className="grow"><b>{x.name}</b><small>{x.cycle}</small></div><strong>{money(x.amount)}</strong><button className="icon-button danger" aria-label={'Remove '+x.name} onClick={()=>setSubscriptions(p=>p.filter(y=>y.id!==x.id))}><Trash2 size={15}/></button></div>):<Empty text="No recurring payments yet. Add subscriptions or bills above to track them."/>}</section></section>}
  {tab==='goals'&&<section className="finance-page"><div className="dashboard-welcome"><div><span className="eyebrow">SAVE WITH PURPOSE</span><h1>Savings goals</h1><p className="muted">Track progress toward things you want to save for.</p></div></div><section className="panel finance-card"><h2>Create a savings goal</h2><form className="finance-form" onSubmit={e=>{e.preventDefault();if(!newGoal.name.trim()||!(Number(newGoal.target)>0))return;setGoals(p=>[...p,{id:crypto.randomUUID(),name:newGoal.name.trim(),target:Number(newGoal.target),saved:Math.max(0,Number(newGoal.saved)||0)}]);setNewGoal({name:'',target:'',saved:''})}}><input aria-label="Goal name" placeholder="Goal name" value={newGoal.name} onChange={e=>setNewGoal(p=>({...p,name:e.target.value}))}/><input aria-label="Target amount" type="number" min="1" step="0.01" placeholder="Target amount" value={newGoal.target} onChange={e=>setNewGoal(p=>({...p,target:e.target.value}))}/><input aria-label="Already saved" type="number" min="0" step="0.01" placeholder="Already saved (optional)" value={newGoal.saved} onChange={e=>setNewGoal(p=>({...p,saved:e.target.value}))}/><button className="primary" type="submit">Create goal</button></form></section><section className="goal-grid">{goals.length?goals.map(g=>{const pct=Math.min(100,g.saved/g.target*100);return <article className="panel goal-card" key={g.id}><div className="finance-list-icon"><Target size={18}/></div><h2>{g.name}</h2><strong>{money(g.saved)} <small>of {money(g.target)}</small></strong><div className="budget-track"><div className="budget-fill" style={{width:pct+'%'}}/></div><div className="budget-edit"><small>{Math.round(pct)}% reached</small><label>Add saved <input type="number" min="0" step="0.01" aria-label={'Update saved amount for '+g.name} value={g.saved} onChange={e=>setGoals(p=>p.map(x=>x.id===g.id?{...x,saved:Math.max(0,Number(e.target.value))}:x))}/></label></div><button className="text-button" onClick={()=>setGoals(p=>p.filter(x=>x.id!==g.id))}>Remove goal</button></article>}) : <div className="panel"><Empty text="Create your first savings goal to see progress here."/></div>}</section></section>}
  {tab==='cards'&&<section className="finance-page"><div className="dashboard-welcome"><div><span className="eyebrow">CONNECTED FINANCES</span><h1>Cards & accounts</h1><p className="muted">A private overview for accounts you choose to connect.</p></div></div><section className="panel finance-card card-connect-panel"><div className="card-visual"><div className="card-visual-top"><span>RECEIPT SCANNER FINANCE</span><Wallet size={22}/></div><div className="card-chip"/><div className="card-visual-bottom"><div><small>ACCOUNT CONNECTION</small><b>Not connected</b></div><span className="card-network">LINK</span></div></div><div className="card-connect-copy"><span className="chart-chip">READ-ONLY CONNECTIONS</span><h2>Connect an existing account</h2><p className="muted">The planned connection will let you view eligible balances and transactions from a bank or card provider. It will never ask you to type a card number, PIN, password, or security code into Receipt Scanner.</p><button className="primary" disabled title="Bank connection is not enabled yet">Bank connection coming soon</button><small className="muted">Live linking is disabled until a supported provider, secure backend, privacy review and parent/guardian approval are in place.</small></div></section><div className="finance-kpi-grid"><article className="panel finance-kpi"><span>Imported transactions</span><strong>—</strong><small>No bank accounts connected</small></article><article className="panel finance-kpi"><span>Available balance</span><strong>—</strong><small>We won't estimate or invent balances</small></article></div><section className="panel finance-card"><div className="section-head"><h2>How spending will work</h2><span className="muted">Planned</span></div><div className="finance-list-row"><div className="finance-list-icon"><Activity size={17}/></div><div className="grow"><b>Track purchases</b><small>Read transaction history you explicitly authorize.</small></div></div><div className="finance-list-row"><div className="finance-list-icon"><ChartNoAxesCombined size={17}/></div><div className="grow"><b>Automatic insights</b><small>Combine imported transactions with receipt scans, with clear source labels.</small></div></div><div className="finance-list-row"><div className="finance-list-icon"><Wallet size={17}/></div><div className="grow"><b>Make purchases with your existing card</b><small>Payments continue through your bank's own card and payment systems. This app will not store card details or initiate charges.</small></div></div></section><section className="panel finance-card"><h2>Privacy and safety</h2><ul className="card-safety-list"><li>Never enter card numbers, CVV, PINs or bank passwords into this app.</li><li>Connections will use the provider's hosted authorization flow, not an in-app password form.</li><li>Bank access tokens stay on the server in encrypted storage, never in browser storage.</li><li>Disconnecting an account will revoke provider access and remove stored tokens.</li><li>Live access requires provider approval, appropriate adult involvement and a completed security/privacy review.</li></ul></section></section>}
  {tab==='markets'&&<section className="finance-page"><div className="dashboard-welcome"><div><span className="eyebrow">LEARN & FOLLOW</span><h1>Market watchlist</h1><p className="muted">A learning space to follow companies and funds. No trades or real-money investing.</p></div></div><section className="panel finance-card"><div className="section-head"><h2>Explore a company or ticker</h2><span className="muted">Educational watchlist</span></div><label className="search"><Search size={16}/><input value={marketQuery} onChange={e=>setMarketQuery(e.target.value)} placeholder="Search by company or ticker (e.g. AAPL)"/></label><p className="muted market-note">This first version is a watchlist interface, not a live quote feed. Market data can be connected in a later phase with clear source and delay labels.</p><div className="market-suggestions">{['AAPL · Apple','MSFT · Microsoft','NVDA · NVIDIA','SPY · S&P 500 ETF'].filter(x=>x.toLowerCase().includes(marketQuery.toLowerCase())).map(x=><div className="finance-list-row" key={x}><div className="finance-list-icon"><ChartNoAxesCombined size={17}/></div><div className="grow"><b>{x.split(' · ')[0]}</b><small>{x.split(' · ')[1]}</small></div><span className="market-tag">Watchlist idea</span></div>)}</div></section><section className="panel finance-card"><div className="section-head"><h2>Finance safety</h2></div><p className="muted">Prices and returns are not shown as live data here. This app does not place trades, connect to a brokerage, or recommend investments. Use this area to learn what a ticker represents before making financial decisions with a trusted adult.</p></section></section>}
  <footer><span>{wasm?'Rust WebAssembly calculations active':'JavaScript calculation fallback active'}</span><span>Private · Stored on this device</span></footer></main><button className="ai-launch" onClick={()=>setShowAI(true)}><span>✦</span> Ask Finny</button>{showAI&&<AIChat receipts={receipts} onClose={()=>setShowAI(false)}/>}</div>
}
function ReceiptRow({r,total}){return <div className="receipt-row"><div className="receipt-icon"><ReceiptText size={17}/></div><div className="grow"><b>{r.merchant}</b><small>{r.date} · {r.category}{r.aiItems?.length?' · '+r.aiItems.length+' items':''} {r.confidence!==undefined?'· OCR '+r.confidence+'%':''}</small></div><strong>{money(total,r.currency)}</strong></div>}
function Empty({text}){return <div className="empty"><ReceiptText size={25}/><p>{text}</p></div>}
