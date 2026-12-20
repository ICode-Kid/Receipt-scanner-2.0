import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function HeroScene(){
  const host=useRef(null);
  useEffect(()=>{
    const root=host.current;if(!root)return;
    let renderer,frame=0,observer;
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,0,7.4);
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});}catch{return}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));renderer.setSize(root.clientWidth,root.clientHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x000000,0);root.appendChild(renderer.domElement);renderer.domElement.className='hero-scene-canvas';
    scene.add(new THREE.AmbientLight(0xaacaff,2.1));
    const key=new THREE.PointLight(0x83baff,34,18);key.position.set(3,3,5);scene.add(key);
    const violet=new THREE.PointLight(0xb18aff,24,15);violet.position.set(-3,-2,3);scene.add(violet);
    const group=new THREE.Group();scene.add(group);
    const card=new THREE.Mesh(new THREE.BoxGeometry(2.05,2.75,.13),new THREE.MeshPhysicalMaterial({color:0xdceaff,metalness:.12,roughness:.24,clearcoat:1,clearcoatRoughness:.16}));group.add(card);
    const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.08,2.78,.15)),new THREE.LineBasicMaterial({color:0x9ccaff,transparent:true,opacity:.75}));group.add(edge);
    const paper=new THREE.Mesh(new THREE.PlaneGeometry(1.7,2.4),new THREE.MeshBasicMaterial({color:0xf0f5ff}));paper.position.z=.081;group.add(paper);
    const ink=new THREE.Group();ink.position.z=.09;group.add(ink);
    const lineMat=new THREE.MeshBasicMaterial({color:0x7189ad});
    for(let i=0;i<5;i++){const line=new THREE.Mesh(new THREE.PlaneGeometry(i===0?1.05:.72+(i%2)*.18,.045),lineMat);line.position.set(-.05,.72-i*.24,0);ink.add(line)}
    const total=new THREE.Mesh(new THREE.PlaneGeometry(.95,.12),new THREE.MeshBasicMaterial({color:0x3f6ea8}));total.position.set(-.02,-.68,0);ink.add(total);
    const coin=new THREE.Mesh(new THREE.TorusGeometry(.38,.075,12,64),new THREE.MeshStandardMaterial({color:0x9ec7ff,metalness:.8,roughness:.2,emissive:0x183b68,emissiveIntensity:.6}));coin.position.set(1.15,.82,.2);coin.rotation.set(.7,.3,.4);group.add(coin);
    const orbit=new THREE.Mesh(new THREE.TorusGeometry(1.85,.012,8,120),new THREE.MeshBasicMaterial({color:0x9cc8ff,transparent:true,opacity:.45}));orbit.rotation.set(1.1,.2,.25);group.add(orbit);
    const dotsGeo=new THREE.BufferGeometry();const pts=[];for(let i=0;i<42;i++){const a=Math.random()*Math.PI*2,r=2.1+Math.random()*.7;pts.push(Math.cos(a)*r,Math.sin(a)*r,(Math.random()-.5)*1.4)}dotsGeo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));const dots=new THREE.Points(dotsGeo,new THREE.PointsMaterial({color:0xb8d5ff,size:.035,transparent:true,opacity:.8}));group.add(dots);
    const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const resize=()=>{const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)};
    observer=new ResizeObserver(resize);observer.observe(root);resize();
    const start=performance.now();
    const animate=now=>{if(!root.isConnected)return;const t=(now-start)*.001;if(!reduce){group.rotation.y=Math.sin(t*.65)*.19;group.rotation.x=Math.sin(t*.48)*.07;group.position.y=Math.sin(t*1.15)*.07;coin.rotation.y=t*.75;coin.rotation.x=.7+Math.sin(t*.8)*.12;orbit.rotation.z=t*.12;dots.rotation.z=-t*.045;}renderer.render(scene,camera);if(!reduce)frame=requestAnimationFrame(animate)};
    if(reduce)renderer.render(scene,camera);else frame=requestAnimationFrame(animate);
    return()=>{cancelAnimationFrame(frame);observer?.disconnect();scene.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of(Array.isArray(o.material)?o.material:[o.material]))m.dispose()}});renderer.dispose();renderer.domElement.remove()};
  },[]);
  return <div ref={host} aria-hidden="true" style={{width:'100%',height:'100%'}}/>;
}
