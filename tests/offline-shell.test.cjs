const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const worker=fs.readFileSync('sw.js','utf8');
function start(){
 const scope='https://unit.test/Dictforiphone/';
 const registered={};let precached=[];
 const ctx=vm.createContext({
  self:{registration:{scope},addEventListener:(k,f)=>registered[k]=f,skipWaiting(){},clients:{claim(){}}},
  URL,Request,Response,
  caches:{open:async()=>({addAll:async x=>{precached=x.map(p=>new URL(p.url||p,scope).href);},match:async key=>precached.includes(key)?new Response('cached'):undefined}),match:async()=>undefined},
  fetch:async()=>{throw Error('offline');}
 });
 vm.runInContext(worker,ctx);
 return {registered,scope,assets:()=>precached};
}
test('preloads the exact JS and CSS URLs used by the main dictionary',async()=>{
 const {registered,scope,assets}=start(); let p;
 registered.install({waitUntil(x){p=x;}});await p;
 const linked=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(x=>new URL(x[1],scope).href);
 assert.ok(linked.length>9);
 for(const url of linked)assert.ok(assets().includes(url),url);
});
test('leaves other apps, Jordan subdirectory and external services untouched',()=>{
 const {registered,scope}=start();
 for(const url of ['https://example.org/asset.js','https://unit.test/repetdic/app.js',scope+'jordan/app.js']){
  registered.fetch({request:{url,method:'GET',mode:'cors'},respondWith(){assert.fail(url);}});
 }
});
