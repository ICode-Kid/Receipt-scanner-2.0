import { useEffect, useState } from 'react';
import { Apple, Smartphone, Share, PlusSquare, MoreVertical, Download, X, ArrowDownToLine, CheckCircle2 } from 'lucide-react';

function platformGuess(){
  const ua=navigator.userAgent||'';
  if(/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)) return 'ios';
  if(/Android/i.test(ua)) return 'android';
  return 'ios';
}

export default function InstallGuide({onClose}){
  const [platform,setPlatform]=useState(platformGuess);
  const [step,setStep]=useState(0);
  const ios=platform==='ios';
  const steps=ios?[
    {title:'Open the Share menu',body:'In Safari, tap the Share button at the bottom of the screen.',icon:Share,tag:'SHARE'},
    {title:'Add to Home Screen',body:'Scroll the share sheet and tap “Add to Home Screen”.',icon:PlusSquare,tag:'ADD'},
    {title:'Make it yours',body:'Keep the suggested name, then tap “Add” in the top-right corner.',icon:CheckCircle2,tag:'DONE'}
  ]:[
    {title:'Open the browser menu',body:'In Chrome, tap the three dots in the top-right corner.',icon:MoreVertical,tag:'MENU'},
    {title:'Install the app',body:'Choose “Install app” or “Add to Home screen” from the menu.',icon:Download,tag:'INSTALL'},
    {title:'You’re all set',body:'Confirm the install. Receipt Scanner will appear with your other apps.',icon:CheckCircle2,tag:'DONE'}
  ];
  const Current=steps[step].icon;
  useEffect(()=>{const id=setInterval(()=>setStep(s=>(s+1)%steps.length),3200);return()=>clearInterval(id)},[platform]);
  return <div className="install-backdrop" role="dialog" aria-modal="true" aria-labelledby="install-title">
    <section className="install-modal">
      <button className="install-close" onClick={onClose} aria-label="Close install guide"><X size={19}/></button>
      <div className="install-kicker"><span className="install-pulse"/> QUICK SETUP · ABOUT 20 SECONDS</div>
      <h2 id="install-title">Make it feel like an app.</h2>
      <p className="install-intro">Add Receipt Scanner to your Home Screen for one-tap access.</p>
      <div className="platform-picker">
        <button className={ios?'selected':''} onClick={()=>{setPlatform('ios');setStep(0)}}><Apple size={17}/> iPhone / iPad</button>
        <button className={!ios?'selected':''} onClick={()=>{setPlatform('android');setStep(0)}}><Smartphone size={17}/> Android</button>
      </div>
      <div className="install-demo">
        <div className="demo-orbit orbit-one"/><div className="demo-orbit orbit-two"/>
        <div className="demo-phone"><div className="demo-notch"/><div className="demo-screen">
          <div className="demo-app-icon"><span>R</span></div><b>Receipt Scanner</b><small>Scan · Organize · Find</small>
          <div className="demo-screen-card"><span/><span/><span/></div>
          <div className="demo-dock"><i/><i/><i/><i/></div>
        </div></div>
        <div className="demo-float"><Current size={24}/></div>
        <div className="demo-arrow"><ArrowDownToLine size={20}/></div>
      </div>
      <div className="install-step"><div className="step-count">STEP {step+1} / 3</div><div className="step-heading"><span className="step-icon"><Current size={19}/></span><div><h3>{steps[step].title}</h3><p>{steps[step].body}</p></div></div>
        <div className="step-dots">{steps.map((s,i)=><button key={s.tag} aria-label={'Show step '+(i+1)} className={i===step?'on':''} onClick={()=>setStep(i)}/>)}</div>
      </div>
      <p className="install-tip">{ios?'Tip: use Safari for the most reliable iPhone/iPad install.':'Tip: if “Install app” isn’t shown, try “Add to Home screen”.'}</p>
      <button className="install-done" onClick={onClose}>Got it — let’s go <span>↗</span></button>
    </section>
  </div>;
}
