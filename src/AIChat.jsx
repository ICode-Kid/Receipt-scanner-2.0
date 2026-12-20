import { useEffect, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, LoaderCircle, Trash2, SlidersHorizontal, CheckCircle2, WandSparkles, ArrowUpRight } from 'lucide-react';

const suggestions = ['Summarize my spending','Build a monthly budget','Create a savings tracker','Make me a checklist'];

function money(value) {
  return Number(value || 0).toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0});
}

function FinnyCanvas({ canvas, onSubmit, disabled = false }) {
  const [amount,setAmount]=useState(Number(canvas?.initialAmount) || 500);
  const [target,setTarget]=useState(Number(canvas?.target) || 1000);
  const [saved,setSaved]=useState(Number(canvas?.saved) || 250);
  const [checked,setChecked]=useState([]);
  const [choice,setChoice]=useState('');
  const [monthly,setMonthly]=useState(50);
  if (!canvas || !['budget','savings','checklist','calculator','choice'].includes(canvas.type)) return null;
  const title=String(canvas.title || 'Your interactive workspace').slice(0,80);
  const items=Array.isArray(canvas.items)?canvas.items.slice(0,8).map(x=>String(x).slice(0,80)):[];
  const options=Array.isArray(canvas.options)?canvas.options.slice(0,6).map(x=>String(x).slice(0,60)):[];
  function submit(e) {
    e.preventDefault();
    const values = canvas.type==='budget' ? {monthlyBudget:amount,weeklyGuide:Math.round(amount/4.33),dailyGuide:Math.round(amount/30)}
      : canvas.type==='savings' ? {goal:target,alreadySaved:saved,monthlyContribution:monthly,estimatedMonths:Math.max(0,Math.ceil((target-saved)/monthly))}
      : canvas.type==='checklist' ? {completed:checked.map(i=>items[i]),remaining:items.filter((_,i)=>!checked.includes(i))}
      : canvas.type==='calculator' ? {amount,monthlyAmount:monthly,total:amount+monthly}
      : {selectedOption:choice};
    onSubmit({title,type:canvas.type,...values});
  }
  return <form className="finny-canvas" onSubmit={submit}>
    <div className="finny-canvas-top"><span><WandSparkles size={15}/> FINNY WORKSPACE</span><span>LIVE PREVIEW</span></div>
    <h3>{title}</h3>
    <fieldset className="finny-canvas-body finny-canvas-controls" disabled={disabled}>
      {canvas.type==='budget'&&<>
        <label className="finny-canvas-label" htmlFor="finny-budget">Monthly budget</label>
        <strong className="finny-canvas-number">{money(amount)}</strong>
        <input id="finny-budget" aria-label="Monthly budget" className="finny-range" type="range" min="100" max="5000" step="25" value={amount} onChange={e=>setAmount(Number(e.target.value))}/>
        <div className="finny-range-labels"><span>$100</span><span>$5,000</span></div>
        <div className="finny-canvas-stat"><span>Weekly guide</span><b>{money(amount/4.33)}</b></div>
        <div className="finny-canvas-stat"><span>Daily guide</span><b>{money(amount/30)}</b></div>
      </>}
      {canvas.type==='savings'&&<>
        <p className="finny-canvas-label">Goal progress</p>
        <strong className="finny-canvas-number">{money(saved)} <small>of {money(target)}</small></strong>
        <div className="finny-progress"><span style={{width:Math.min(100,target>0?saved/target*100:0)+'%'}}/></div>
        <label className="finny-canvas-label">Goal amount<input type="number" min="1" max="100000" value={target} onChange={e=>setTarget(Math.min(100000,Math.max(1,Number(e.target.value)||1)))}/></label>
        <label className="finny-canvas-label">Already saved<input type="number" min="0" max="100000" value={saved} onChange={e=>setSaved(Math.min(100000,Math.max(0,Number(e.target.value)||0)))}/></label>
        <label className="finny-canvas-label">Monthly contribution<input type="range" min="5" max="1000" step="5" value={monthly} onChange={e=>setMonthly(Number(e.target.value))}/><b>{money(monthly)}</b></label>
        <p className="finny-canvas-hint">{Math.max(0,Math.ceil((target-saved)/monthly))} months at this contribution (estimate only).</p>
      </>}
      {canvas.type==='checklist'&&<>
        {items.length?items.map((item,i)=><label className="finny-check" key={i}><input type="checkbox" checked={checked.includes(i)} onChange={e=>setChecked(old=>e.target.checked?[...old,i]:old.filter(x=>x!==i))}/><span>{item}</span><CheckCircle2 size={16}/></label>):<p className="finny-canvas-hint">No checklist items were provided. Ask Finny to add some.</p>}
        <p className="finny-canvas-hint">{checked.length} of {items.length} completed</p>
      </>}
      {canvas.type==='calculator'&&<>
        <label className="finny-canvas-label">Amount<input type="number" min="0" max="1000000" value={amount} onChange={e=>setAmount(Math.min(1000000,Math.max(0,Number(e.target.value)||0)))}/></label>
        <label className="finny-canvas-label">Monthly amount<input type="range" min="0" max="1000" step="5" value={monthly} onChange={e=>setMonthly(Number(e.target.value))}/><b>{money(monthly)}</b></label>
        <div className="finny-canvas-stat"><span>Combined total</span><b>{money(amount+monthly)}</b></div>
      </>}
      {canvas.type==='choice'&&<>
        <p className="finny-canvas-label">Choose an option</p>
        {options.map(option=><button type="button" className={'finny-choice '+(choice===option?'selected':'')} key={option} onClick={()=>setChoice(option)}>{option}</button>)}
        {choice&&<p className="finny-canvas-hint">Selected: {choice}</p>}
      </>}
    </fieldset>
    <div className="finny-canvas-actions"><span>Ready? Send your completed workspace to Finny.</span><button className="finny-submit" type="submit" disabled={disabled||(canvas.type==='choice'&&!choice)}><span>Submit to Finny</span><ArrowUpRight size={16}/></button></div>
    <div className="finny-canvas-foot"><SlidersHorizontal size={13}/> Your entries stay in this chat; nothing moves or transfers money.</div>
  </form>;
}

export default function AIChat({ receipts = [], onClose }) {
  const [messages,setMessages]=useState([{role:'assistant',content:"Hi! I'm Finny. I can explain your saved receipt summaries and build interactive planners. Fill in a workspace and press Submit to send your choices back to me."}]);
  const [input,setInput]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const endRef=useRef(null);
  useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth',block:'end'})},[messages,busy]);
  async function send(text=input) {
    const question=String(text||'').trim();
    if(!question||busy)return;
    setInput('');
    setError('');
    const next=[...messages,{role:'user',content:question}];
    setMessages(next);
    setBusy(true);
    try {
      const safeReceipts=receipts.slice(0,500).map(r=>({
        merchant:String(r.merchant||'Unknown store').slice(0,100),
        date:String(r.date||'').slice(0,20),
        category:String(r.category||'Other').slice(0,40),
        total:Number.isFinite(Number(r.aiTotal))?Number(r.aiTotal):Math.round(((Number(r.subtotal)||0)+(Number(r.tax)||0)+(Number(r.tip)||0))*100)/100,
        currency:String(r.currency||'USD').slice(0,5)
      }));
      const response=await fetch('/api/finance-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:next.slice(-12),receipts:safeReceipts})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Finny is unavailable right now.');
      setMessages(current=>[...current,{role:'assistant',content:data.reply||'I could not create a response. Please try again.',canvas:data.canvas||null}]);
    } catch(err) { setError(err.message||'Could not reach Finny. Please try again.'); }
    finally { setBusy(false); }
  }
  function submitCanvas(values) {
    send('I completed the "'+values.title+'" workspace. Here are my entries: '+JSON.stringify(values)+'. Please review them and help me with the next step.');
  }
  return <div className="ai-overlay" role="dialog" aria-modal="true" aria-label="Finny AI finance assistant">
    <button className="ai-scrim" onClick={onClose} aria-label="Close assistant"/>
    <section className="ai-panel">
      <header className="ai-header"><div className="ai-avatar"><Bot size={21}/></div><div className="ai-heading"><b>Finny</b><small>Your receipt & planning assistant</small></div>
        <button className="ai-clear" title="Clear chat" onClick={()=>{setMessages([{role:'assistant',content:'Chat cleared. What would you like to work on?'}]);setError('')}}><Trash2 size={16}/></button>
        <button className="ai-close" onClick={onClose} aria-label="Close"><X size={19}/></button></header>
      <div className="ai-context"><Sparkles size={14}/> Receipt summaries are shared with Finny when you send a message · {receipts.length} saved {receipts.length===1?'receipt':'receipts'}</div>
      <div className="ai-messages">{messages.map((m,i)=><div className={'ai-message '+m.role} key={i}><div className="ai-message-icon">{m.role==='assistant'?<Bot size={15}/>: 'You'}</div><div className="ai-message-content"><div className="ai-bubble">{m.content}</div>{m.canvas&&<FinnyCanvas canvas={m.canvas} onSubmit={submitCanvas} disabled={busy}/>}</div></div>)}
        {busy&&<div className="ai-message assistant"><div className="ai-message-icon"><Bot size={15}/></div><div className="ai-bubble ai-thinking"><LoaderCircle size={15}/> Finny is thinking…</div></div>}<div ref={endRef}/></div>
      {messages.length===1&&!busy&&<div className="ai-suggestions">{suggestions.map(s=><button key={s} onClick={()=>send(s)}>{s}</button>)}</div>}
      {error&&<p className="ai-error" role="alert">{error}</p>}
      <form className="ai-composer" onSubmit={e=>{e.preventDefault();send()}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask Finny to build or explain something…" maxLength={1200} disabled={busy}/><button type="submit" disabled={busy||!input.trim()} aria-label="Send message"><Send size={17}/></button></form>
      <p className="ai-disclaimer">Finny uses receipt summaries, not bank-account data. Planning tools are educational and don't move money or make investments.</p>
    </section>
  </div>;
}