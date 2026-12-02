// A Home foi autorizada pelo servidor antes de carregar este módulo.
const account = '/conta-preview?entrar=1';
let timer, revision = 0, current, api, queue = Promise.resolve();
function leave() {
  document.documentElement.style.visibility='hidden';
  location.replace(account + location.hash);
}
function synchronize(user) {
  const n = ++revision;
  clearTimeout(timer);
  queue = queue.then(async () => {
    if(n!==revision)return;
    if(!user?.emailVerified) {
      try { await api.closeSession(); } finally { if(n===revision)leave(); }
      return;
    }
    try {
      await api.openSession(user);
      if(n===revision)timer=setTimeout(()=>synchronize(user),10*60*1000);
    } catch { if(n===revision)leave(); }
  }).catch(()=>{if(n===revision)leave();});
}
try {
  api=await import('./firebase-hub-account.mjs');
  api.watch(user=>{
    if(current && current.uid!==user?.uid) {
      ++revision; clearTimeout(timer); leave(); return;
    }
    current=user;
    synchronize(user);
  });
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  document.addEventListener('visibilitychange',()=>{if(current && !document.hidden)synchronize(current);});
} catch { leave(); }
