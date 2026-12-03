import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const load=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
const js=load('asma-dispositivos.js');
const html=load('index.html');
const catalog=load('medicamentos-catalogo.js');
const scope={window:{}};
vm.runInNewContext(js,scope,{timeout:2000});
const {products,devices}=scope.window.hubAsmaDataset;

function product(name) {
 const found=products.find(item=>item.brand.replaceAll('®','')===name);
 assert.ok(found, 'Apresentação ausente: '+name);
 return found;
}

test('Desenhos SVG de todos os dispositivos são vinculados às apresentações',()=>{
 const slot={};
 scope.window.hubAsmaRender(slot,'');
 assert.ok(Object.keys(devices).length>=8);
 for(const [device,label] of Object.entries(devices)){
   const icon=slot.innerHTML.match(new RegExp('<svg role="img" aria-label="'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"[^>]*>([\\s\\S]*?)</svg>'));
   assert.ok(icon,label);
   assert.ok(icon[1].includes('asma-device-'+device+'-'),device);
   assert.match(icon[1].split('</defs>')[1], /<(path|rect|circle)\b/);
 }
 for(const item of products)assert.ok(devices[item.device],item.brand);
});

test('Busca de inalador por marca e apresentação funciona com e sem ®',()=>{
 const slot={};
 for(const name of ['Symbicort Turbuhaler 6/200','Alenia 6/200']){
   const item=product(name);
   for(const query of [name,item.brand]){
     scope.window.hubAsmaRender(slot,query);
     assert.ok(slot.innerHTML.includes('>'+item.brand+'</span>'));
     assert.match(slot.innerHTML,/1 apresentações/);
   }
 }
});
test('Todas as apresentações de asma têm dose, limite, idade, origem e MART informados',()=>{
 assert.ok(products.length>=30);
 for(const x of products){
   assert.ok(x.name && x.brand && x.device && x.strength && x.age,x.brand);
   assert.ok(x.dose && x.max && x.mart && x.source,x.brand);
   assert.match(x.source,/^https:\/\//,x.brand);
 }
});
test('MART exclusivo para formulações aplicáveis, sem extrapolar marca ou dose alta',()=>{
 assert.equal(product('Symbicort Turbuhaler 6/200').mart,'sim');
 assert.equal(product('Fostair 100/6 spray').mart,'sim');
 assert.equal(product('Fostair DPI 100/6 Next').mart,'sim');
 for(const name of ['Fostair 200/6 spray','Fostair DPI 200/6 Next','Symbicort Turbuhaler 12/400','Alenia 12/400','Vannair 6/200','Seretide Diskus','Relvar Ellipta','Foraseq 12 + 200 / 400','Trimbow spray'])
   assert.equal(product(name).mart,'nao',name);
 for(const name of ['Alenia 6/100','Alenia 6/200'])
   assert.equal(product(name).mart,'adicional');
});
test('Limites MART estão vinculados a cada produto e diferenciam GINA de bula',()=>{
 assert.match(product('Symbicort Turbuhaler 6/200').max,/12/);
 assert.match(product('Symbicort Turbuhaler 6/100').max,/8/);
 assert.match(product('Fostair 100\/6 spray').max,/8/);
 assert.match(js,/GINA 2026/);
 assert.match(js,/Tabelas 6 e 7/);
});
test('A seção de terapia inalatória usa conteúdo dinâmico e recursos locais',()=>{
 assert.match(catalog,/hubAsmaRender\(slot,q\)/);
 assert.match(html,/src="\/asma-dispositivos\.js\?v=/);
 assert.match(html,/href="\/asma-dispositivos\.css\?v=/);
 assert.match(load('sw.js'),/asma-dispositivos\.js/);
});
