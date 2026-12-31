// Verificação operacional externa da versão publicada, executada no GitHub Actions.
// Não acessa informações de pacientes, nem requer credenciais.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const local = path => readFileSync(new URL('..'+path, import.meta.url), 'utf8');

const BASE = (process.env.HUB_URL || 'https://hubdoalergista.pages.dev').replace(/\/$/, '');
const TIMEOUT = 18000;
const WAIT = 15000;
const TENTATIVAS = 8;
async function get(path) {
  const response = await fetch(BASE + path, {
    method: 'GET',
    headers: { 'Accept': path === '/' ? 'text/html' : 'application/json,*/*' },
    signal: AbortSignal.timeout(TIMEOUT),
    cache: 'no-store', redirect: 'manual'
  });
  return response;
}
async function verificar() {
  const root = await get('/');
  assert.equal(root.status,302,'A raiz deve exigir autenticação');
  assert.equal(new URL(root.headers.get('Location'), BASE).pathname,'/acesso');
  assert.match(root.headers.get('Cache-Control')||'',/no-store/);
  const login = await get('/acesso');
  assert.equal(login.status,200);
  assert.match(await login.text(),/id="login"/);
  for(const path of ['/termos','/privacidade'])assert.equal((await get(path)).status,200,path);
  for(const path of ['/medicamentos-catalogo.js','/medicamentos-catalogo.css','/asma-dispositivos.js','/asma-dispositivos.css']){
    const denied=await get(path);
    assert.equal(denied.status,401,path+' deve exigir autenticação');
    assert.match(denied.headers.get('Cache-Control')||'',/no-store/);
  }
  // Verificações de conteúdo protegido são estáticas no checkout; não simulam acesso autenticado à produção.
  const home = local('/index.html');
  assert.match(home, /<title>Hub do Alergista<\/title>/i);
  assert.match(home, /id=["']page-guidelines["']/i);
  assert.match(home, /id=["']page-medicamentos["']/i, 'A aba Medicamentos não está publicada');
  assert.match(home, /data-nav=["']medicamentos["']/i, 'Atalho Medicamentos ausente da Home');
  assert.doesNotMatch(home, /<div class="qcard" data-nav="antihistaminicos">/i, 'Antigo atalho permanece na Home');
  const medsJS = local('/medicamentos-catalogo.js');
  assert.match(medsJS, /data-med-budget/, 'Filtro de preço não está publicado');
  const medsCSS = local('/medicamentos-catalogo.css');
  assert.match(medsCSS, /#medApp/, 'Estilos de Medicamentos não publicados');
  const asmaJS = local('/asma-dispositivos.js');
  assert.match(asmaJS, /Symbicort Turbuhaler 6\/200/, 'MART por apresentação não publicado');
  assert.match(asmaJS, /Fostair DPI 100\/6 Next/, 'Dispositivo Next e doses ausentes');
  assert.match(asmaJS, /Jet — spray com espaçador integrado/, 'Desenho específico do dispositivo Jet ausente');
  const asmaCSS = local('/asma-dispositivos.css');
  assert.match(asmaCSS, /asma-inhaler-card/, 'Fichas de asma sem CSS publicado');
  // A instalação deve abrir diretamente na aba atual: evitar disparar a PWA já instalada
  // (que pode exibir uma tela de abertura antiga armazenada no dispositivo).
  const installLink = home.match(/<a[^>]+id=["']hubInstallBtn["'][^>]+>/i)?.[0];
  assert.ok(installLink, 'Atalho de instalação ausente na Home');
  assert.match(installLink, /href=["']\.\/instalar\.html\?v=/i);
  assert.doesNotMatch(installLink, /target=["']_blank["']/i, 'Instalação não deve abrir nova aba');
  const guideResponse=await get('/instalar');
  assert.equal(guideResponse.status,200);
  const guide=await guideResponse.text();
  assert.match(guide, /class=["']brand-icon brand-android["']/);
  assert.match(guide, /class=["']brand-icon brand-apple["']/);
  assert.doesNotMatch(guide, /Apple \(iPhone\/iPad\)/i);
  assert.doesNotMatch(guide, /CEAI/i, 'A página de instalação não pode exibir marca CEAI');
  const manifestResponse=await get('/manifest.json');
  assert.equal(manifestResponse.status,200);
  const manifest=await manifestResponse.json();
  assert.ok(manifest.name || manifest.short_name, 'Manifesto do aplicativo inválido');
  const worker=await get('/sw.js');
  assert.equal(worker.status,200);
  const script=await worker.text();
  assert.match(script,/caches\.delete/);
  assert.doesNotMatch(script,/cache\.put|caches\.open|addAll\s*\(/);
  // Rotas dinâmicas protegidas não devem entregar dados a um visitante sem sessão.
  const artigosInvalidos=await fetch(BASE+'/artigos?tema=tema-inexistente',{
    method:'GET',signal:AbortSignal.timeout(TIMEOUT),cache:'no-store',redirect:'manual'
  });
  assert.equal(artigosInvalidos.status,302,'Rota /artigos deve exigir login');
  assert.equal(new URL(artigosInvalidos.headers.get('Location'),BASE).pathname,'/acesso');
  const newsResponse=await get('/news');
  assert.equal(newsResponse.status,302,'Rota /news deve exigir login');
  assert.equal(new URL(newsResponse.headers.get('Location'),BASE).pathname,'/acesso');
  // Executa o endpoint localmente com o JSON do checkout; sem credenciais ou dados clínicos.
  const {onRequestGet}=await import('../functions/news.js');
  const noticias=await (await onRequestGet({request:new Request(BASE+'/news'),env:{ASSETS:{fetch:async()=>new Response(local('/jornal/radar.json'))}}})).json();
  assert.ok(Array.isArray(noticias.itens), '/news não tem lista de itens');
  assert.ok(noticias.itens.length <= 10, 'Limite de notícias verificado excedido');
  for (const item of noticias.itens) {
    assert.ok(item.titulo && item.fonte && item.data && /^https:\/\//i.test(item.url), 'Matéria verificada inválida');
    const idade = Date.now() - Date.parse(item.data);
    assert.ok(idade >= -5 * 60 * 1000 && idade <= 7 * 86400000, 'Matéria fora da janela editorial');
  }
  console.log('Smoke OK — rotas públicas e bloqueio sem login em produção; conteúdo e radar verificados no checkout. Pós-login não testado.');
}
let erro;
for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
  try { await verificar(); process.exit(0); }
  catch (e) {
    erro = e;
    console.warn('Tentativa ' + tentativa + '/' + TENTATIVAS + ': ' + e.message);
    if (tentativa < TENTATIVAS) await new Promise(resolve => setTimeout(resolve, WAIT));
  }
}
console.error('Falha operacional: ' + erro.message);
process.exitCode = 1;
