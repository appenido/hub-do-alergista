/* Hub account adapter. Only initialize with a dedicated project's publishable key.
 * No credentials or patient data are logged. UI is separate from authorization.
 */
export function createHubAccount(sdk, config) {
 if (!config || config.enabled !== true || !config.url || !config.key || !config.termsVersion) throw new Error('Autenticação ainda não configurada.');
 const url = new URL(config.url);
 if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co') || !config.key.startsWith('sb_publishable_')) throw new Error('Configuração inválida.');
 if (url.hostname === 'jpdtqtenlivxgjkyizcg.supabase.co' || url.hostname === 'axplorqnujnoligqhisg.supabase.co') throw new Error('Use o projeto dedicado do Hub.');
 const client = sdk.createClient(url.origin, config.key, {auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'hub-account-v1'}});
 const redirect = new URL('/conta-preview.html', location.origin).href;
 const unwrap = ({data,error})=>{if(error)throw error;return data;};
 async function user(){return unwrap(await client.auth.getUser()).user;}
 async function profile(){const u=await user();return unwrap(await client.from('hub_profiles').select('*').eq('user_id',u.id).maybeSingle());}
 function clean(p){const text=x=>String(x||'').trim();const profession=text(p.profession);const full_name=text(p.full_name);
 if(full_name.length<2 || full_name.length>120 || !['medico','residente','estudante'].includes(profession))throw new Error('Confira o nome e o perfil profissional.');
 const medical=profession!=='estudante',crm=medical?text(p.crm):null,uf=medical?text(p.uf):null,specialty=medical?text(p.specialty):null,rqe=medical?text(p.rqe)||null:null;
 if(medical && (!/^[0-9]{1,10}$/.test(crm)||!uf||!specialty||specialty.length>100))throw new Error('Confira CRM, UF e especialidade.');
 if(rqe&&!/^[0-9]{1,12}$/.test(rqe))throw new Error('Confira o RQE.');
 if(p.accepted!==true)throw new Error('Aceite os termos vigentes antes de continuar.');
 return {full_name,profession,crm,uf,specialty,rqe};}
 return {
 async signUp(email,password){if(password.length<12)throw new Error('Use uma senha com pelo menos 12 caracteres.');return unwrap(await client.auth.signUp({email,password,options:{emailRedirectTo:redirect}}));},
 async signIn(email,password){return unwrap(await client.auth.signInWithPassword({email,password}));},
 async google(){if(!config.googleEnabled)throw new Error('Google ainda não configurado.');return unwrap(await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirect}}));},
 async requestReset(email){return unwrap(await client.auth.resetPasswordForEmail(email,{redirectTo:redirect+'?mode=recovery'}));},
 async updatePassword(password){if(password.length<12)throw new Error('Use uma senha com pelo menos 12 caracteres.');return unwrap(await client.auth.updateUser({password}));},
 async signOut(){const {error}=await client.auth.signOut();if(error)throw error;},
 onChange(callback){return client.auth.onAuthStateChange(callback).data.subscription;},
 user,profile,
 async saveProfile(p){const u=await user(),record=clean(p),existing=await profile();if(existing){return unwrap(await client.from('hub_profiles').update(record).eq('user_id',u.id).select().single());}return unwrap(await client.from('hub_profiles').insert({...record,user_id:u.id,terms_version:config.termsVersion}).select().single());},
 async favorites(){const u=await user();return unwrap(await client.from('hub_favorites').select('item_key,created_at').eq('user_id',u.id));},
 async addFavorite(key){const u=await user();const {error}=await client.from('hub_favorites').insert({user_id:u.id,item_key:key});if(error&&error.code!=='23505')throw error;},
 async removeFavorite(key){const u=await user();const {error}=await client.from('hub_favorites').delete().eq('user_id',u.id).eq('item_key',key);if(error)throw error;}
 };
}
