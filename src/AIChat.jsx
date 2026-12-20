import { useEffect, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, LoaderCircle, Trash2, SlidersHorizontal, Target, CheckCircle2, Calculator, WandSparkles } from 'lucide-react';

const suggestions = ['Summarize my spending','Build me a monthly budget planner','Make a savings goal tracker','What are my biggest purchases?'];

function FinnyCanvas({ canvas }) {
  const [amount, setAmount] = useState(Number(canvas?.initialAmount) || 500);
  const [target, setTarget] = useState(Number(canvas?.target) || 1000);
  const [saved, setSaved] = useState(Number(canvas?.saved) || 250);
  const [checked, setChecked] = useState([]);
  const [choice, setChoice] = useState('');
  const [monthly, setMonthly] = useState(50);
  if (!canvas || !['budget','savings','checklist','calculator','choice'].includes(canvas.type)) return null;
  const title = String(canvas.title || 'Your interactive workspace').slice(0, 80);
  const items = Array.isArray(canvas.items) ? canvas.items.slice(0, 8).map(x => String(x).slice(0, 80)) : [];
  const options = Array.isArray(canvas.options) ? canvas.options.slice(0, 6).map(x => String(x).slice(0, 60)) : [];
  return <section className="finny-canvas">
    <div className="finny-canvas-top"><span><WandSparkles size={15}/> FINNY CANVAS</span><span>INTERACTIVE</span></div>
    <h3>{title}</h3>
    {canvas.type === 'budget' && <div className="finny-canvas-body">
      <p className="finny-canvas-label">Monthly budget</p><strong className="finny-canvas-number">{amount.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0})}</strong>
      <input aria-label="Monthly budget" className="finny-range" type="range" min="100" max="5000" step="25" value={amount} onChange={e=>setAmount(Number(e.target.value))}/>
      <div className="finny-range-labels"><span>$100</span><span>$5,000</span></div>
      <div className="finny-canvas-stat"><span>Weekly guide</span><b>{(amount/4.33).toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0})}</b></div>
      <div className="finny-canvas-stat"><span>Daily guide</span><b>{(amount/30).toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0})}</b></div>
    </div>}
    {canvas.type === 'savings' && <div className="finny-canvas-body">
      <p className="finny-canvas-label">Goal progress</p><strong className="finny-canvas-number">{saved.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0})} <small>of {target.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0})}</small></strong>
      <div className="finny-progress"><span style={{width:Math.min(100,target>0?saved/target*100:0)+'%'}}/></div>
      <label className="finny-canvas-label">Goal amount <input type="number" min="1" max="100000" value={target} onChange={e=>setTarget(Math.max(1,Number(e.target.value)||1))}/></label>
      <label className="finny-canvas-label">Already saved <input type="number" min="0" max="100000" value={saved} onChange={e=>setSaved(Math.max(0,Number(e.target.value)||0))}/></label>
      <label className="finny-canvas-label">Monthly contribution <input type="range" min="5" max="1000" step="5" value={monthly} onChange={e=>setMonthly(Number(e.target.value))}/><b>{monthly.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0})}</b></label>
      <p className="finny-canvas-hint">{Math.max(0,Math.ceil((target-saved)/monthly))} months at this contribution (illustrative estimate).</p>
    </div>}
    {canvas.type === 'checklist' && <div className="finny-canvas-body">{items.map((item,i)=><label className="finny-check" key={i}><input type="checkbox" checked={checked.includes(i)} onChange={e=>setChecked(old=>e.target.checked?[...old,i]:old.filter(x=>x!==i))}/><span>{item}</span><CheckCircle2 size={16}/></label>)}<p className="finny-canvas-hint">{checked.length} of {items.length} completed</p></div>}
    {canvas.type === 'calculator' && <div className="finny-canvas-body"><label className="finny-canvas-label">Amount <input type="number" min="0" max="1000000" value={amount} onChange={e=>setAmount(Math.max(0,Number(e.target.value)||0))}/></label><label className="finny-canvas-label">Monthly amount <input type="range" min="0" max="1000" step="5" value={monthly} onChange={e=>setMonthly(Number(e.target.value))}/><b>{monthly.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:0})}</b></label><div className="finny-canvas-stat"><span>Combined total</span><b>{(amount+monthly).toLocaleString(undefined,{style:'currency',currency:'USD'})}</b></div></div>}
    {canvas.type === 'choice' && <div className="finny-canvas-body"><p className="finny-canvas-label">Choose an option</p>{options.map(option=><button className={'finny-choice '+(choice===option?'selected':'')} key={option} onClick={()=>setChoice(option)}>{option}</button>)}{choice&&<p className="finny-canvas-hint">Selected: {choice}</p>}</div>}
    <div className="finny-canvas-foot"><SlidersHorizontal size={13}/> Adjust the controls to explore your options. Nothing moves or transfers money.</div>
  </section>;
}

export default function AIChat({ receipts = [], onClose }) {
  const [messages, setMessages] = useState([{ role: 'assistant', content: "Hi! I'm Finny, your receipt and spending assistant. Ask me a question or ask me to build an interactive planner, calculator, or checklist." }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages, busy]);
  async function send(text = input) {
    const question = text.trim();
    if (!question || busy) return;
    setInput(''); setError('');
    const next = [...messages, { role: 'user', content: question }];
    setMessages(next); setBusy(true);
    try {
      const safeReceipts = receipts.slice(0, 500).map(r => ({ merchant:String(r.merchant||'Unknown store').slice(0,100),date:String(r.date||'').slice(0,20),category:String(r.category||'Other').slice(0,40),total:Math.round(((Number(r.subtotal)||0)+(Number(r.tax)||0)+(Number(r.tip)||0))*100)/100,currency:String(r.currency||'USD').slice(0,5) }));
      const response = await fetch('/api/finance-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:next.slice(-12),receipts:safeReceipts})});
      const data = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(data.error || 'The AI assistant is unavailable right now.');
      setMessages(current=>[...current,{role:'assistant',content:data.reply||'I could not create a response. Please try again.',canvas:data.canvas||null}]);
    } catch(err) { setError(err.message||'Could not reach Finny. Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="ai-overlay" role="dialog" aria-modal="true" aria-label="Finny AI finance assistant">
    <button className="ai-scrim" onClick={onClose} aria-label="Close assistant"/>
    <section className="ai-panel">
      <header className="ai-header"><div className="ai-avatar"><Bot size={21}/></div><div className="ai-heading"><b>Finny AI</b><small>Receipt & spending assistant · Canvas enabled</small></div>
        <button className="ai-clear" title="Clear chat" onClick={()=>{setMessages([{role:'assistant',content:"Chat cleared. What would you like to build?"}]);setError('')}}><Trash2 size={16}/></button>
        <button className="ai-close" onClick={onClose} aria-label="Close"><X size={19}/></button></header>
      <div className="ai-context"><Sparkles size={14}/> Analyzing {receipts.length} saved {receipts.length===1?'receipt':'receipts'} on this device</div>
      <div className="ai-messages">{messages.map((m,i)=><div className={'ai-message '+m.role} key={i}><div className="ai-message-icon">{m.role==='assistant'?<Bot size={15}/>: 'You'}</div><div className="ai-message-content"><div className="ai-bubble">{m.content}</div>{m.canvas&&<FinnyCanvas canvas={m.canvas}/>}</div></div>)}
        {busy&&<div className="ai-message assistant"><div className="ai-message-icon"><Bot size={15}/></div><div className="ai-bubble ai-thinking"><LoaderCircle size={15}/> Finny is thinking…</div></div>}<div ref={endRef}/></div>
      {messages.length===1&&!busy&&<div className="ai-suggestions">{suggestions.map(s=><button key={s} onClick={()=>send(s)}>{s}</button>)}</div>}
      {error&&<p className="ai-error" role="alert">{error}</p>}
      <form className="ai-composer" onSubmit={e=>{e.preventDefault();send()}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask Finny to build something…" maxLength={1200} disabled={busy}/><button type="submit" disabled={busy||!input.trim()} aria-label="Send message"><Send size={17}/></button></form>
      <p className="ai-disclaimer">Finny uses saved receipt summaries, not bank-account data. Canvas tools are educational and do not move money or make investments.</p>
    </section>
  </div>;
}
