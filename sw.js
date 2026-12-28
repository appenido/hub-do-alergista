// Nenhum conteúdo da conta deve ficar disponível offline.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('hub-alergista-'))await caches.delete(name);
  await self.clients.claim();
})()));