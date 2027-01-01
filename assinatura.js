(()=>{'use strict';
const $=id=>document.getElementById(id);let busy=false;
async function api(action,consent){const res=await fetch('/hub-conta',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,consent})});
 if(res.status===401){location.replace('/acesso');throw Error('Entre novamente.');}const data=await res.json();if(!res.ok)throw Error(data.erro||'Serviço temporariamente indisponível.');return data;}
function show(s){$('billingState').textContent=!s.ready||!s.enabled?'Contratação ainda não disponível.':s.paid?'Acesso pago até '+new Date(s.until).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})+(s.status==='cancelado'?' · Renovação cancelada.':''):s.pending?'Checkout pendente. Atualize a situação após pagar.':s.hasSubscription?'Pagamento pendente ou vencido. Verifique sua assinatura.':'Nenhuma assinatura ativa.';
 $('acceptLabel').hidden=!s.ready||!s.enabled||s.paid||s.hasSubscription;$('start').hidden=$('acceptLabel').hidden;$('start').disabled=!$('accept').checked;$('cancel').hidden=!s.hasSubscription;$('back').hidden=s.enabled&&!s.paid;}
async function run(fn){if(busy)return;busy=true;$('message').textContent='';for(const b of document.querySelectorAll('button'))b.disabled=true;try{await fn();}catch(e){$('message').textContent=e.message;}finally{busy=false;for(const b of document.querySelectorAll('button'))b.disabled=false;$('start').disabled=!$('accept').checked;}}
$('accept').onchange=()=>$('start').disabled=!$('accept').checked;
$('start').onclick=()=>run(async()=>{if(!$('accept').checked)return;const d=await api('billing-start',true);const u=new URL(d.url);if(u.protocol!=='https:'||!['asaas.com','www.asaas.com'].includes(u.hostname))throw Error('Link de pagamento inválido.');location.assign(u.href);});
$('sync').onclick=()=>run(async()=>show(await api('billing-sync')));
$('cancel').onclick=()=>{if(confirm('Cancelar a renovação automática? O acesso permanece até o fim do período já pago.'))run(async()=>show(await api('billing-cancel',true)));};
$('exit').onclick=()=>run(async()=>{await api('sair');location.replace('/acesso');});
run(async()=>{show(await api('billing-status'));if(new URLSearchParams(location.search).get('retorno')==='sucesso'){try{show(await api('billing-sync'));}catch{$('message').textContent='Aguardando confirmação financeira. Use Atualizar situação.';}}});
})();