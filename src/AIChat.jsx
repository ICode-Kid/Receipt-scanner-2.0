import { useEffect, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, LoaderCircle, Trash2 } from 'lucide-react';

const suggestions = [
  'Summarize my spending',
  'What are my biggest purchases?',
  'Find possible recurring expenses',
  'Explain my spending categories'
];

export default function AIChat({ receipts = [], onClose }) {
  const [messages, setMessages] = useState([{ role: 'assistant', content: "Hi! I'm Finny, your receipt and spending assistant. Ask me about the receipts you've saved, and I'll help make sense of them." }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages, busy]);
  async function send(text = input) {
    const question = text.trim();
    if (!question || busy) return;
    setInput('');
    setError('');
    const next = [...messages, { role: 'user', content: question }];
    setMessages(next);
    setBusy(true);
    try {
      const safeReceipts = receipts.slice(0, 500).map(r => ({
        merchant: String(r.merchant || 'Unknown store').slice(0, 100),
        date: String(r.date || '').slice(0, 20),
        category: String(r.category || 'Other').slice(0, 40),
        total: Math.round(((Number(r.subtotal)||0)+(Number(r.tax)||0)+(Number(r.tip)||0))*100)/100,
        currency: String(r.currency || 'USD').slice(0, 5)
      }));
      const response = await fetch('/api/finance-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(-12), receipts: safeReceipts })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The AI assistant is unavailable right now.');
      setMessages(current => [...current, { role: 'assistant', content: data.reply || 'I could not create a response. Please try again.' }]);
    } catch (err) {
      setError(err.message || 'Could not reach Finny. Please try again.');
    } finally { setBusy(false); }
  }
  return <div className="ai-overlay" role="dialog" aria-modal="true" aria-label="Finny AI finance assistant">
    <button className="ai-scrim" onClick={onClose} aria-label="Close assistant"/>
    <section className="ai-panel">
      <header className="ai-header">
        <div className="ai-avatar"><Bot size={21}/></div>
        <div className="ai-heading"><b>Finny AI</b><small>Receipt & spending assistant</small></div>
        <button className="ai-clear" title="Clear chat" onClick={()=>{setMessages([{role:'assistant',content:"Chat cleared. What would you like to understand about your receipts?"}]);setError('')}}><Trash2 size={16}/></button>
        <button className="ai-close" onClick={onClose} aria-label="Close"><X size={19}/></button>
      </header>
      <div className="ai-context"><Sparkles size={14}/> Analyzing {receipts.length} saved {receipts.length===1?'receipt':'receipts'} on this device</div>
      <div className="ai-messages">
        {messages.map((m,i)=><div className={'ai-message '+m.role} key={i}><div className="ai-message-icon">{m.role==='assistant'?<Bot size={15}/>: 'You'}</div><div className="ai-bubble">{m.content}</div></div>)}
        {busy&&<div className="ai-message assistant"><div className="ai-message-icon"><Bot size={15}/></div><div className="ai-bubble ai-thinking"><LoaderCircle size={15}/> Finny is thinking…</div></div>}
        <div ref={endRef}/>
      </div>
      {messages.length===1&&!busy&&<div className="ai-suggestions">{suggestions.map(s=><button key={s} onClick={()=>send(s)}>{s}</button>)}</div>}
      {error&&<p className="ai-error" role="alert">{error}</p>}
      <form className="ai-composer" onSubmit={e=>{e.preventDefault();send()}}>
        <input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about your spending…" maxLength={1200} disabled={busy}/>
        <button type="submit" disabled={busy||!input.trim()} aria-label="Send message"><Send size={17}/></button>
      </form>
      <p className="ai-disclaimer">Finny uses your saved receipt summaries, not bank-account data. Check receipt totals before relying on an insight.</p>
    </section>
  </div>;
}
