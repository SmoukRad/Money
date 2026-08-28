const CACHE='mizanplas-v2';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(
    k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));
});

// Документ берём из сети (чтобы обновление на GitHub доезжало сразу),
// но не ждём дольше 2 секунд — иначе отдаём кэш. Офлайн работает как раньше.
function docFirst(req){
  return new Promise(resolve=>{
    let done=false;
    const fallback=()=>caches.match('./index.html').then(h=>h||caches.match('./'))
      .then(h=>resolve(h||new Response('Нет сети',{status:503})));
    const timer=setTimeout(()=>{ if(!done){ done=true; fallback(); } },2000);
    fetch(req).then(res=>{
      const copy=res.clone();
      caches.open(CACHE).then(c=>c.put('./index.html',copy)).catch(()=>{});
      if(done) return;
      done=true; clearTimeout(timer); resolve(res);
    }).catch(()=>{ if(done) return; done=true; clearTimeout(timer); fallback(); });
  });
}

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  if(req.mode==='navigate'||req.destination==='document'){ e.respondWith(docFirst(req)); return; }
  e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{
    const copy=res.clone();
    caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});
    return res;
  }).catch(()=>caches.match('./index.html'))));
});
