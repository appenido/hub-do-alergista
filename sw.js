// Nenhum conteúdo da conta deve ficar disponível offline.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('hub-alergista-'))await caches.delete(name);
  await self.clients.claim();
})()));
let checkInProgress = null;

async function notifyVersionChanged(excludeClientId) {
  const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for (const client of windows) {
    if (!excludeClientId || client.id !== excludeClientId) {
      client.postMessage({type:'HUB_VERSION_CHANGED'});
    }
  }
}

// Compara somente o identificador da versão. O painel nunca entra no cache offline.
let version;
async function checkRemoteVersion(){
  try {
    const res=await fetch('/',{method:'HEAD',credentials:'same-origin',cache:'no-store',redirect:'manual'});
    if(!res.ok)return;
    const next=res.headers.get('etag')||res.headers.get('last-modified');
    if(version&&next&&version!==next)await notifyVersionChanged(null);
    version=next;
  } catch {}
}

self.addEventListener('message', event => {
  if(!event.data || event.data.type !== 'HUB_CHECK_VERSION') return;
  if(!checkInProgress) {
    checkInProgress = checkRemoteVersion().finally(() => { checkInProgress=null; });
  }
  event.waitUntil(checkInProgress);
});
