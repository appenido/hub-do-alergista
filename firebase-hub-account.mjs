import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js';
import { getAuth, setPersistence, browserLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, sendEmailVerification, sendPasswordResetEmail, reload, signOut } from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, getDocs, deleteDoc } from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js';

const app=initializeApp({apiKey:"AIzaSyC2vTL_WxSnDgTErZnCYy7p93W6fUQEX-U",authDomain:"hub-central-56cc9.firebaseapp.com",projectId:"hub-central-56cc9",storageBucket:"hub-central-56cc9.firebasestorage.app",messagingSenderId:"1013039604578",appId:"1:1013039604578:web:dc6322f4b1877eb350823b"},'hub-account');
const auth=getAuth(app), db=getFirestore(app);
auth.languageCode='pt-BR';
await setPersistence(auth,browserLocalPersistence);
const states='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
function verified(){const u=auth.currentUser;if(!u||!u.emailVerified)throw Error('Confirme seu e-mail primeiro.');return u;}
const profileRef=u=>doc(db,'hub_accounts',u.uid);
function clean(p){const name=String(p.name||'').trim(), profession=p.profession, medical=profession!=='estudante';const specialty=medical?String(p.specialty||'').trim():'',crm=medical?String(p.crm||'').trim():'',uf=medical?String(p.uf||''):'',rqe=medical?String(p.rqe||'').trim():'';
 if(name.length<2||name.length>120||!['medico','residente','estudante'].includes(profession))throw Error('Confira nome e categoria.');
 if(medical&&(!specialty||specialty.length>100||!/^[0-9]{1,10}$/.test(crm)||!states.includes(uf)||(rqe&&!/^[0-9]{1,12}$/.test(rqe))))throw Error('Confira especialidade, CRM, UF e RQE.');
 return {name,profession,specialty,crm,uf,rqe};}
export function watch(callback){return onAuthStateChanged(auth,callback);}
export async function login(email,password){return signInWithEmailAndPassword(auth,email,password);}
export async function google(){return signInWithPopup(auth,new GoogleAuthProvider());}
export async function register(email,password){if(password.length<12)throw Error('A senha deve ter 12 caracteres ou mais.');const r=await createUserWithEmailAndPassword(auth,email,password);return r.user;}
export async function resend(){if(!auth.currentUser)throw Error('Entre na sua conta.');await sendEmailVerification(auth.currentUser,{url:'https://hubdoalergista.pages.dev/conta-preview.html'});}
export async function refresh(){if(!auth.currentUser)return null;await reload(auth.currentUser);await auth.currentUser.getIdToken(true);return auth.currentUser;}
export async function reset(email){try{await sendPasswordResetEmail(auth,email);}catch(e){if(e.code!=='auth/user-not-found')throw e;}}
export async function logout(){await signOut(auth);}
export async function profile(){const p=await getDoc(profileRef(verified()));return p.exists()?p.data():null;}
export async function saveProfile(p,termsVersion){const u=verified(),ref=profileRef(u),record=clean(p),existing=await getDoc(ref);if(existing.exists()){await updateDoc(ref,record);}else{if(!p.accepted||termsVersion!=='pilot-2026-12-01')throw Error('Leia e aceite os termos do piloto.');await setDoc(ref,{...record,termsVersion,acceptedAt:serverTimestamp(),createdAt:serverTimestamp()});}}
function favoriteCollection(){return collection(db,'hub_accounts',verified().uid,'hubs','alergista','favorites');}
async function favoriteRef(key){if(typeof key!=='string'||!key.length||key.length>200)throw Error('Identificador inválido.');const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));return doc(favoriteCollection(),Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join(''));}
export async function favorites(){return (await getDocs(favoriteCollection())).docs.map(d=>d.data().itemKey);}
export async function addFavorite(key){const ref=await favoriteRef(key);if((await getDoc(ref)).exists())return;await setDoc(ref,{itemKey:key,createdAt:serverTimestamp()});}
export async function removeFavorite(key){await deleteDoc(await favoriteRef(key));}
