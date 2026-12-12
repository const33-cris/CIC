const CACHE_PREFIX = 'cic:' + self.registration.scope + ':';
const CACHE = CACHE_PREFIX + 'v3';
const HOME = new URL('./', self.registration.scope).href;
const SHELL = new URL('index.html', HOME).href;
const DATA = new URL('data/libro1.json', HOME).href;
const MANIFEST = new URL('manifest.json', HOME).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([HOME, SHELL, DATA, MANIFEST].map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  const key = url.href;
  if (![HOME, SHELL, DATA, MANIFEST].includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request);
      if (response.ok) {
        await cache.put(key, response.clone()).catch(() => {});
        return response;
      }
      return (await cache.match(key)) || response;
    } catch (error) {
      const fallback = await cache.match(key);
      if (fallback) return fallback;
      throw error;
    }
  })());
});

self.addEventListener('message', event => {
 const port=event.ports[0];
 if (!port || event.data?.type!=='CIC_OFFLINE' || !['status','download'].includes(event.data.action)) return;
 if (!event.source?.url?.startsWith(HOME)) return;
 event.waitUntil((async () => {
   try {
     const cache=await caches.open(CACHE);
     if(event.data.action==='download') await cache.addAll([HOME,SHELL,DATA,MANIFEST].map(url=>new Request(url,{cache:'reload'})));
     const entries=await Promise.all([HOME,SHELL,DATA,MANIFEST].map(url=>cache.match(url)));
     let languages=[];
     if(entries.every(Boolean)){
       const book=await entries[2].json();
       if(Array.isArray(book)&&book.length===203&&new Set(book.map(row=>Number(row.num))).size===203&&book.every(row=>Number.isInteger(Number(row.num))&&Number(row.num)>=1&&Number(row.num)<=203)){
         languages=['uk','pl','it','la','ru'].filter(k=>book.every(r=>typeof r[k]==='string'&&r[k].trim()));
       }
     }
     port.postMessage({ok:true,languages});
   } catch { port.postMessage({ok:false}); }
 })());
});
