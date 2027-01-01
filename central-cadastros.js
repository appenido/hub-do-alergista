(()=>{'use strict';
const d=document, el=id=>d.getElementById(id), root=el('panel-cadastros');
if(!root)return;
let offset=0, total=0, query='', busy=false, version=0, queued=false, timer;
const size=50, n=v=>Number(v||0).toLocaleString('pt-BR');
const financial=el('regFinancial');
function clearFinancial(){if(financial)financial.textContent='Aguardando consulta financeira.';}
async function finance(){if(!financial||!window.hubCentralRequest)return;try{const b=await window.hubCentralRequest('/rest/v1/rpc/hub_billing_overview','POST',{});if(!b)return;financial.textContent='Ativas: '+n(b.ativos)+' · Aguardando: '+n(b.pendentes)+' · Vencidas: '+n(b.vencidos)+' · Canceladas: '+n(b.cancelados)+' · Receita mensal estimada: '+Number(b.receita_mensal_estimada||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}catch{financial.textContent='Consulta financeira indisponível.';}}
const setup=el('regBillingSetup');if(setup)setup.onclick=async()=>{if(!window.hubBillingSetup)return;setup.disabled=true;try{const d=await window.hubBillingSetup();el('regBillingStatus').textContent=d.enabled?'Webhook configurado; assinaturas habilitadas.':'Webhook configurado; cobrança ainda não habilitada no servidor.';}catch(e){el('regBillingStatus').textContent=e.message;}finally{setup.disabled=false;}};
const value=v=>v===null||v===undefined||v===''?'Não informado':typeof v==='boolean'?(v?'Sim':'Não'):String(v);
const date=v=>v?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(v)):'—';
function node(tag,txt,cls){const x=d.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x}
function clear(){clearFinancial();if(el('regBillingStatus'))el('regBillingStatus').textContent='';version++;busy=false;queued=false;offset=0;total=0;query='';clearTimeout(timer);el('regSearch').value='';el('regList').replaceChildren();for(const k of ['regTotal','regComplete','regConfirmed','regPending'])el(k).textContent='—';el('regStatus').textContent='Aguardando acesso administrativo';el('regPage').textContent='';el('regPrev').disabled=true;el('regNext').disabled=true;}
function field(dl,label,val){const div=node('div',undefined,'reg-field');div.append(node('dt',label),node('dd',value(val)));dl.append(div)}
function card(r){
const item=node('details',undefined,'reg-card'), summary=node('summary',undefined,'reg-summary'), left=node('div'), name=node('strong',r.nome||r.email||'Cadastro sem nome'), sub=node('span',[r.area,r.especialidade,[r.cidade,r.uf].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')||r.email||'Perfil pendente','reg-sub');
left.append(name,sub);const right=node('span',r.perfil_completo&&r.email_confirmed_at?'Completo':!r.email_confirmed_at?'E-mail pendente':'Perfil pendente','reg-state '+(r.perfil_completo&&r.email_confirmed_at?'reg-ok':''));
summary.append(left,right);item.append(summary);const dl=node('dl',undefined,'reg-details');
for(const [label,val] of [['Nome completo',r.nome],['E-mail',r.email],['Telefone',r.telefone],['Estudante',r.estudante],['Profissão ou curso',r.area],['Outra área',r.outra_area],['CRM',r.crm],['UF do CRM',r.uf_crm],['Especialista',r.especialista],['Especialidade',r.especialidade],['Possui RQE',r.possui_rqe],['RQE',r.rqe],['CEP',r.cep],['Logradouro',r.logradouro],['Número',r.numero],['Complemento',r.complemento],['Bairro',r.bairro],['Cidade',r.cidade],['Estado',r.uf],['Criado em',date(r.created_at)],['E-mail confirmado em',date(r.email_confirmed_at)],['Último acesso à conta',date(r.last_sign_in_at)],['Plano',r.plan_code],['Status da assinatura',r.assinatura_status]])field(dl,label,val);
item.append(dl);return item;
}
async function load(){
if(!window.hubCentralRequest||!root.classList.contains('active'))return;
if(busy){queued=true;return;}
busy=true;queued=false;const current=++version;
el('regStatus').textContent='Consultando cadastros reais…';el('regList').replaceChildren();el('regPrev').disabled=true;el('regNext').disabled=true;
try{
const data=await window.hubCentralRequest('/rest/v1/rpc/hub_admin_cadastros','POST',{p_offset:offset,p_limit:size,p_search:query});
if(current!==version||!window.hubCentralRequest)return;
if(!data||!Array.isArray(data.registros))throw Error('Resposta inválida.');
await finance();if(current!==version)return;
total=Number(data.filtrados||0);el('regTotal').textContent=n(data.total);el('regComplete').textContent=n(data.completos);el('regConfirmed').textContent=n(data.confirmados);el('regPending').textContent=n(data.total-data.completos);
for(const r of data.registros)el('regList').append(card(r));
if(!data.registros.length)el('regList').append(node('p','Nenhum cadastro encontrado.','muted'));
el('regPage').textContent=total?n(offset+1)+'–'+n(Math.min(offset+size,total))+' de '+n(total):'0 registros';
el('regPrev').disabled=offset===0;el('regNext').disabled=offset+size>=total;
el('regStatus').textContent='Atualizado em '+date(new Date())+' · Todos os períodos';
}catch(e){if(current===version){el('regStatus').textContent='Não foi possível consultar os cadastros. Verifique a sessão e tente atualizar.';el('regPage').textContent='';}}
finally{if(current===version){busy=false;if(queued)load();}}
}
el('regRefresh').addEventListener('click',()=>{offset=0;load()});
el('regSearch').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{query=el('regSearch').value.trim();offset=0;load()},300)});
el('regPrev').addEventListener('click',()=>{offset=Math.max(0,offset-size);load()});
el('regNext').addEventListener('click',()=>{if(offset+size<total){offset+=size;load()}});
d.querySelectorAll('[data-tab="cadastros"],[data-home-go="cadastros"]').forEach(b=>b.addEventListener('click',()=>setTimeout(load,0)));
window.addEventListener('hub:central-logout',clear);
new MutationObserver(()=>{if(root.classList.contains('active')&&!el('dashboard').hidden)load()}).observe(el('dashboard'),{attributes:true,attributeFilter:['hidden']});
clear();
})();