'use strict';
const CACHE='qamoosi-pwa-v25-ios-reminders';
const PREFIX='qamoosi-pwa-';
const scope=self.registration.scope;
const ASSETS=['./explapp-reminders.css','./explapp-reminders.js','./explapp-base.v1.css','./explapp-ios.v1.css','./explapp-ui.v1.mjs','./','./index.html','./styles.css?v=17','./excel-import.css?v=16',
 './backup-tools.css?v=16','./qamoosi-v340-crossplatform.css?v=340','./dictionary-search.js?v=1','./app.js?v=19',
 './v2-learning.js?v=16','./excel-import-v14.js?v=16','./backup-tools.js?v=18',
 './import-refresh.js?v=16','./ios-fixes.js?v=16','./sentence-display-v15.js?v=16',
 './qamoosi-v340-crossplatform.js?v=340','./manifest.webmanifest','./assets/data/words.json',
 './icons/icon-192.svg','./icons/icon-512.svg'];
const known=new Set(ASSETS.map(path=>new URL(path,scope).href));
const content=new URL('assets/data/words.json',scope).href;
const index=new URL('index.html',scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll([...known].map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);
 if(url.origin!==new URL(scope).origin||!url.href.startsWith(scope))return;
 const navigation=e.request.mode==='navigate'&&[new URL(scope).pathname,new URL(index).pathname].includes(url.pathname);
 const data=url.pathname===new URL(content).pathname;
 if(!navigation&&!data&&!known.has(url.href))return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(data){
   try{
    const fresh=await fetch(e.request);
    if(fresh.ok && /json/i.test(fresh.headers.get('content-type')||'')){
     try{await cache.put(content,fresh.clone());}catch{}
     return fresh;
    }
   }catch{}
   return await cache.match(content)||new Response('',{status:503});
  }
  // A complete shell is precached atomically. Do not respond with HTML to script requests.
  return await cache.match(navigation?index:url.href)||fetch(e.request);
 })());
});
