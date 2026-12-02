import {readFileSync} from 'node:fs';
import {test,before,after} from 'node:test';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc,deleteDoc,getDocs,collection,serverTimestamp} from 'firebase/firestore';
let env;
const projectId='demo-hub-accounts';
const profile=(extra={})=>({name:'Profissional Teste',profession:'medico',specialty:'Alergia',crm:'12345',uf:'MG',rqe:'',termsVersion:'pilot-2026-12-01',acceptedAt:serverTimestamp(),createdAt:serverTimestamp(),...extra});
const db=(uid,verified=true)=>env.authenticatedContext(uid,{email_verified:verified}).firestore();
const ref=(d,uid)=>doc(d,'hub_accounts',uid);
const itemKey='a'.repeat(64);
const fav=(d,uid,hub='alergista')=>doc(d,'hub_accounts',uid,'hubs',hub,'favorites',itemKey);
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('../firestore-hub-auth.review.rules',import.meta.url),'utf8')}});await env.clearFirestore();});
after(async()=>{await env?.cleanup();});
test('acesso anônimo e e-mail não verificado negados',async()=>{await assertFails(getDoc(ref(env.unauthenticatedContext().firestore(),'alice')));await assertFails(setDoc(ref(db('unverified',false),'unverified'),profile()));});
test('perfil próprio válido permitido; outro usuário negado',async()=>{const a=db('alice'),b=db('bob');await assertSucceeds(setDoc(ref(a,'alice'),profile()));await assertSucceeds(getDoc(ref(a,'alice')));await assertFails(getDoc(ref(b,'alice')));await assertFails(updateDoc(ref(b,'alice'),{name:'Outro'}));await assertFails(getDocs(collection(a,'hub_accounts')));});
test('campos administrativos e CRM inválido negados',async()=>{const a=db('carol');await assertFails(setDoc(ref(a,'carol'),profile({admin:true})));await assertFails(setDoc(ref(a,'carol'),profile({crm:'abc'})));await assertSucceeds(setDoc(ref(a,'carol'),profile()));await assertFails(updateDoc(ref(a,'carol'),{role:'admin'}));await assertFails(updateDoc(ref(a,'carol'),{termsVersion:'alterado'}));await assertSucceeds(updateDoc(ref(a,'carol'),{name:'Nome atualizado'}));});
test('favoritos segregados por proprietário, Hub e campos permitidos',async()=>{const a=db('dora'),b=db('eve');await assertSucceeds(setDoc(ref(a,'dora'),profile()));await assertSucceeds(setDoc(fav(a,'dora'),{itemKey,createdAt:serverTimestamp()}));await assertSucceeds(getDoc(fav(a,'dora')));await assertFails(getDoc(fav(b,'dora')));await assertFails(deleteDoc(fav(b,'dora')));await assertFails(setDoc(fav(a,'dora','invalido'),{itemKey:'x',createdAt:serverTimestamp()}));await assertFails(setDoc(doc(a,'hub_accounts','dora','hubs','alergista','favorites','bad'),{itemKey:'x',createdAt:serverTimestamp(),patient:'proibido'}));await assertSucceeds(deleteDoc(fav(a,'dora')));});
test('coleções não previstas e administração negadas',async()=>{const a=db('alice');await assertFails(getDoc(doc(a,'admin','alice')));await assertFails(setDoc(doc(a,'patients','x'),{name:'Teste'}));});

test('aceite e identificador do favorito correspondem ao contrato do aplicativo',async()=>{
 const a=db('termos');
 await assertFails(setDoc(ref(a,'termos'),profile({termsVersion:'sem-aceite'})));
 await assertSucceeds(setDoc(ref(a,'termos'),profile()));
 await assertFails(setDoc(fav(a,'termos'),{itemKey:'texto livre',createdAt:serverTimestamp()}));
 await assertFails(setDoc(fav(a,'termos'),{itemKey:'b'.repeat(64),createdAt:serverTimestamp()}));
});
