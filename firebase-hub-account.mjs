import {projectId, webApiKey, termsVersion as pilotTerms} from './lib/hub-config.mjs';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js';
import { initializeAuth, browserLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, reload, signOut } from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, getDocs, deleteDoc } from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js';

const app=initializeApp({apiKey:webApiKey,authDomain:"hub-central-56cc9.firebaseapp.com",projectId,storageBucket:"hub-central-56cc9.firebasestorage.app",messagingSenderId:"1013039604578",appId:"1:1013039604578:web:dc6322f4b1877eb350823b"},'hub-account');
const auth=initializeAuth(app,{persistence:browserLocalPersistence}), db=getFirestore(app);
auth.languageCode='pt-BR';
const states='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
function verified(){const u=auth.currentUser;if(!u||!u.emailVerified)throw Error('Confirme seu e-mail primeiro.');return u;}
const profileRef=u=>doc(db,'hub_accounts',u.uid);
function clean(p){const name=String(p.name||'').trim(), profession=p.profession, medical=profession!=='estudante';const specialty=medical?String(p.specialty||'').trim():'',crm=medical?String(p.crm||'').trim():'',uf=medical?String(p.uf||''):'',rqe=medical?String(p.rqe||'').trim():'';
 if(name.length<2||name.length>120||!['medico','residente','estudante'].includes(profession))throw Error('Confira nome e categoria.');
 if(medical&&(!specialty||specialty.length>100||!/^[0-9]{1,10}$/.test(crm)||!states.includes(uf)||(rqe&&!/^[0-9]{1,12}$/.test(rqe))))throw Error('Confira especialidade, CRM, UF e RQE.');
 return {name,profession,specialty,crm,uf,rqe};}
export function watch(callback){
 return onAuthStateChanged(auth,async user=>{
   if(!user){callback(null);return;}
   let isEmailLogin=false;
   try{isEmailLogin=(await user.getIdTokenResult()).signInProvider==='password';}
   catch{ /* A tela de login permite tentar novamente se o token estiver indisponível. */ }
   if(auth.currentUser===user)callback(isEmailLogin?user:null);
 });
}
export async function login(email,password){return signInWithEmailAndPassword(auth,email,password);}
export async function register(email,password){if(password.length<12)throw Error('A senha deve ter 12 caracteres ou mais.');const r=await createUserWithEmailAndPassword(auth,email,password);return r.user;}
export async function resend(){
 const user=auth.currentUser;
 if(!user)throw Error('Entre na sua conta.');
 const origin=location.origin;
 const publicOrigins=['https://feature-login-premium-hub.hubdoalergista.pages.dev','https://hubdoalergista.pages.dev'];
 const settings=publicOrigins.includes(origin)?{url:origin+'/conta-preview?entrar=1'}:undefined;
 await sendEmailVerification(user,settings);
}
export async function refresh(user){
 if(!user || auth.currentUser!==user)return null;
 await reload(user);
 if(auth.currentUser!==user || !user.emailVerified)return null;
 const token=await user.getIdTokenResult(true);
 return auth.currentUser===user && token.claims.email_verified===true && token.signInProvider==='password'?user:null;
}
export async function reset(email){try{await sendPasswordResetEmail(auth,email);}catch(e){if(e.code!=='auth/user-not-found')throw e;}}
export async function openSession(user){
 if(!user || auth.currentUser!==user || !user.emailVerified)throw Error('Entre novamente.');
 const token=await user.getIdToken();
 if(auth.currentUser!==user)throw Error('A conta mudou.');
 const r=await fetch('/hub-session',{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store'});
 if(!r.ok)throw Error(r.status===403?'Confirme o e-mail e conclua o perfil para abrir o Hub.':'A área profissional está temporariamente indisponível.');
}
export async function closeSession(){
 const r=await fetch('/hub-session',{method:'DELETE',cache:'no-store'});
 if(!r.ok)throw Error('Não foi possível encerrar a sessão. Verifique sua conexão e tente novamente.');
}
export async function logout(){await closeSession();await signOut(auth);}
export async function profile(){const p=await getDoc(profileRef(verified()));return p.exists()?p.data():null;}
export async function saveProfile(p,termsVersion){const u=verified(),ref=profileRef(u),record=clean(p),existing=await getDoc(ref);if(existing.exists()){await updateDoc(ref,record);}else{if(!p.accepted||termsVersion!==pilotTerms)throw Error('Leia e aceite os termos do piloto.');await setDoc(ref,{...record,termsVersion,acceptedAt:serverTimestamp(),createdAt:serverTimestamp()});}}
function favoriteCollection(uid=verified().uid){if(verified().uid!==uid)throw Error('A conta mudou.');return collection(db,'hub_accounts',uid,'hubs','alergista','favorites');}
function favoriteRef(key,uid){if(typeof key!=='string'||!(/^[a-f0-9]{64}$/.test(key)))throw Error('Identificador inválido.');return doc(favoriteCollection(uid),key);}
export async function favorites(uid){return (await getDocs(favoriteCollection(uid))).docs.map(d=>d.data().itemKey).filter(k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k));}
export async function addFavorite(key,uid){const ref=favoriteRef(key,uid);if((await getDoc(ref)).exists())return;if(verified().uid!==uid)throw Error('A conta mudou.');await setDoc(ref,{itemKey:key,createdAt:serverTimestamp()});}
export async function removeFavorite(key,uid){await deleteDoc(favoriteRef(key,uid));}
