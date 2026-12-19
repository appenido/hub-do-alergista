// Gera a tradução das páginas de acesso livre sem distribuir o catálogo profissional.
import {readFileSync,writeFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const pages=['instalar','conheca','termos','privacidade','score-paciente','snot22-paciente','uct-paciente','uas7-paciente'];
const scripts=['uas7-paciente','scores-qr-data','scores-qr-paciente','scores-qr-common'];
const source=[...pages.map(x=>read(x+'.html')),...scripts.map(x=>read(x+'.js'))].join('\n')
  .replaceAll('&nbsp;',' ').replaceAll('&amp;','&').replace(/\s+/g,' ');
for(const lang of ['en','es']){
  const catalog=JSON.parse(read('data/hub-i18n-'+lang+'.json'));
  const subset=Object.fromEntries(Object.entries(catalog).filter(([key])=>key && source.includes(key)));
  const target=new URL('../data/public-'+lang+'.json',import.meta.url);
  const json=JSON.stringify(subset,null,2)+'\n';
  if(process.argv.includes('--check')){
    if(readFileSync(target,'utf8')!==json)throw Error('Atualize '+target.pathname.split('/').pop());
  }else writeFileSync(target,json);
}
