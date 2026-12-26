const C="goalmap-v27-fix1",F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","title.woff2"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("goalmap-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request.url,{cache:"no-cache"}).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))))});

// Morning nudge. The signal carries no text; the step comes from this phone.
self.addEventListener("push",e=>e.waitUntil((async()=>{
 const d=new Date(),today=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
 let steps=[];
 try{const r=await(await caches.open("nudge-data")).match("nudge.json");steps=(await r.json()).filter(g=>g.step&&!(g.pause>today)&&g.done!==today)}catch{}
 const pick=steps.length?steps[Math.floor(d.getTime()/864e5)%steps.length].step:"Open your map and pick one small step.";
 let joke="";
 try{const j=await(await(await caches.open("nudge-data")).match("jokes.json")).json();joke="\n😄 "+j[Math.floor(new Date(today+"T12:00").getTime()/864e5)%j.length]}catch{}
 await self.registration.showNotification(d.getHours()<12?"Good morning 🌱":"Your small step 🌱",{body:pick+joke,icon:"icon-192.png",badge:"icon-192.png",tag:"nudge"});
})()));
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window"}).then(l=>l[0]?l[0].focus().then(c=>c.postMessage("today")):self.clients.openWindow("./#today")))});
