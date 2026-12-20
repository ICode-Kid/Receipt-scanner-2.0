const CACHE='receipt-finance-shell-v4';
const SHELL=['/','/manifest.webmanifest','/app-icon.svg'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('receipt-finance-shell-')&&key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;

  if(request.mode==='navigate'){
    event.respondWith(
      fetch(request).then(response=>{
        if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('/',copy));}
        return response;
      }).catch(()=>caches.match('/'))
    );
    return;
  }

  const cacheable=request.destination==='script'||request.destination==='style'||request.destination==='image'||request.destination==='font'||request.destination==='worker'||url.pathname.endsWith('.wasm')||url.pathname==='/manifest.webmanifest';
  if(!cacheable)return;

  event.respondWith(
    caches.open(CACHE).then(async cache=>{
      const cached=await cache.match(request);
      if(cached)return cached;
      try{
        const response=await fetch(request);
        if(response.ok&&response.type==='basic')await cache.put(request,response.clone());
        return response;
      }catch(error){
        const fallback=await cache.match(request);
        if(fallback)return fallback;
        throw error;
      }
    })
  );
});
