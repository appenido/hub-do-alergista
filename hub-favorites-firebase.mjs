/* Homologação: sincroniza somente hashes de identificadores de cards públicos.
 * Não envia conteúdo dos cards, resultados, formulários, buscas ou dados clínicos.
 * Não migra os favoritos locais automaticamente. Sem cache persistente por conta.
 */
const legacy=window.HUBFAV;
if(legacy){
 const original={list:legacy.list,has:legacy.has};
 const allowed=new Set(['Artigo','Score','Imunobiológico','Notícia','Guideline']);
 let mode='pending',uid=null,epoch=0,remote=new Set(),catalog=new Map(),busy=false,api,observer,timer;
 const status=()=>document.getElementById('hubFavoriteSyncStatus');
 function tell(s){const n=status();if(n&&n.textContent!==s)n.textContent=s;}
 const active=()=>mode==='account';
 function valid(item){return item&&allowed.has(item.tipo)&&typeof item.id==='string'&&item.id.startsWith(item.tipo+'::')&&typeof item.titulo==='string'&&!/^(ICPE)/i.test(item.titulo);}
 async function hash(id){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
 function paint(){
   const ids=new Set(legacy.list().map(i=>i.id));
   for(const b of document.querySelectorAll('.fav-star[data-fav-for]')){
     const on=ids.has(b.dataset.favFor);
     if(b.getAttribute('aria-pressed')!==String(on))b.setAttribute('aria-pressed',String(on));
     b.classList.toggle('on',on);
   }
   if(typeof window.renderFav==='function')window.renderFav();
 }
 async function scan(){
   const n=epoch;if(!active())return;
   const cards=[...document.querySelectorAll('[data-fav-id]')].map(el=>el.__fav).filter(valid);
   for(const item of cards){if(n!==epoch||!active())return;if([...catalog.values()].some(i=>i.id===item.id))continue;const k=await hash(item.id);if(n!==epoch||!active())return;catalog.set(k,item);}
   paint();
   const missing=[...remote].filter(k=>!catalog.has(k)).length;
   tell(missing?'Favoritos sincronizados. '+missing+' item(ns) aguardando abertura do catálogo correspondente.':'Favoritos sincronizados com sua conta.');
 }
 legacy.list=()=>mode==='guest'?original.list():active()?[...remote].map(k=>catalog.get(k)).filter(Boolean):[];
 legacy.has=id=>mode==='guest'?original.has(id):legacy.list().some(i=>i.id===id);
 function schedule(){if(!active())return;clearTimeout(timer);timer=setTimeout(()=>scan().catch(()=>tell('Não foi possível atualizar os favoritos.')),150);}
 async function state(user){
   const n=++epoch;uid=null;remote.clear();catalog.clear();mode='pending';paint();
   if(!user){mode='guest';tell('Favoritos locais. Entre na conta para sincronizar novos itens.');paint();return;}
   if(!user.emailVerified){tell('Confirme seu e-mail para acessar os favoritos da conta.');return;}
   try{const p=await api.profile();if(n!==epoch)return;if(!p){tell('Conclua o cadastro profissional para sincronizar favoritos.');return;}const keys=await api.favorites(user.uid);if(n!==epoch)return;uid=user.uid;remote=new Set(keys);mode='account';await scan();}
   catch(e){if(n!==epoch)return;tell('Sincronização indisponível. Verifique a conexão e reabra o Hub.');}
 }
 window.addEventListener('click',async ev=>{
   const button=ev.target.closest?.('.fav-star,.btn-remfav');
   if(!button||mode==='guest')return;
   ev.preventDefault();ev.stopImmediatePropagation();
   if(!active()||busy){tell('Aguarde a sincronização ou conclua o cadastro.');return;}
   const item=button.matches('.fav-star')?button.closest('[data-fav-id]')?.__fav:legacy.list().find(x=>x.id===button.dataset.favId);
   if(!valid(item)){tell('Este item ainda não está habilitado para sincronização.');return;}
   busy=true;const n=epoch,account=uid;
   try{const k=await hash(item.id);if(n!==epoch)return;const on=remote.has(k);
     if(on)await api.removeFavorite(k,account);else await api.addFavorite(k,account);
     if(n!==epoch)return;catalog.set(k,item);if(on)remote.delete(k);else remote.add(k);paint();tell(on?'Favorito removido da conta.':'Favorito salvo na conta.');
   }catch(e){if(n===epoch)tell('Não foi possível salvar. Nenhum sucesso foi confirmado.');}finally{busy=false;}
 },true);
 try{api=await import('./firebase-hub-account.mjs');api.watch(state);observer=new MutationObserver(schedule);observer.observe(document.body,{childList:true,subtree:true});window.addEventListener('pageshow',()=>schedule());}
 catch(e){mode='guest';paint();tell('Conta indisponível; favoritos locais preservados.');}
}
