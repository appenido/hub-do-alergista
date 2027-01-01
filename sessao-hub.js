(() => {
  'use strict';
  const html=document.documentElement;
  const lock=()=>html.classList.remove('hub-auth-ok');
  const enter=()=>location.replace('/acesso');
  const request=action=>fetch('/hub-conta',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action}),signal:AbortSignal.timeout(25000)});
  if(/(?:access_token|token_hash|error_description)=/.test(location.hash+location.search)){
    location.replace('/acesso'+location.search+location.hash);
    return;
  }
  let leaving=false,checking=false;
  try{
    localStorage.removeItem('hub_session');
    localStorage.removeItem('hub_users');
    sessionStorage.removeItem('hub_secure_auth');
    sessionStorage.removeItem('hub_users');
  }catch{}
  function clearTab(){
    try{
      for(const key of Object.keys(sessionStorage)){
        if(/^hub_(?:aikey_|snot22_hist|uct_hist|uas7_hist)/.test(key))sessionStorage.removeItem(key);
      }
    }catch{}
  }
  async function verify(){
    if(leaving||checking)return;
    checking=true;
    try{
      const res=await request('estado');
      if(!res.ok)throw Error();
      const state=await res.json();
      if(!state.completo||!state.id)throw Error();
      if(state.assinaturaNecessaria){lock();location.replace('/assinatura');return;}
      if(window.hubContaId&&window.hubContaId!==state.id){clearTab();location.reload();return;}
      window.hubContaId=state.id;
      if(!leaving){html.classList.add('hub-auth-ok');
      const logoutButton=document.querySelector('button[onclick="fazerLogout()"]');
      if(logoutButton&&!document.getElementById('hub-plan-link')){const link=document.createElement('a');link.id='hub-plan-link';link.href='/assinatura';link.textContent='Minha assinatura';link.style.cssText='display:block;color:#115568;text-decoration:underline;margin-bottom:6px';logoutButton.before(link);}
      }
    }catch{lock();enter();}
    finally{checking=false;}
  }
  window.fazerLogout=async()=>{
    if(leaving)return;
    leaving=true;lock();clearTab();
    try{
      const response=await request('sair');
      if(!response.ok||!(await response.json()).ok)throw Error();
      try{localStorage.setItem('hub_logout',String(Date.now()));}catch{}
      enter();
    }catch{
      alert('Não foi possível encerrar a sessão. Confira sua conexão e tente sair novamente.');
      leaving=false;verify();
    }
  };
  window.addEventListener('storage',e=>{
    if(e.key==='hub_logout'){leaving=true;lock();clearTab();enter();}
  });
  window.addEventListener('pagehide',lock);
  window.addEventListener('pageshow',e=>{if(e.persisted){lock();verify();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)verify();});
  setInterval(()=>{if(!document.hidden)verify();},180000);
  verify();
})();
