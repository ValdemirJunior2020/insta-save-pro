const config=globalThis.INSTASAVE_CONFIG;
let session=null;
const by=id=>document.getElementById(id);
async function request(path,body,auth=true){
 if(!config.url||!config.key)throw Error('Configure Supabase first.');
 const headers={'Content-Type':'application/json',apikey:config.key};if(auth){if(!session)throw Error('Sign in first.');headers.Authorization='Bearer '+session.access_token;}
 const r=await fetch(config.url+path,{method:'POST',headers,body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error_description||d.msg||d.error||'Request failed');return d;
}
async function api(action,extra={}){return request('/functions/v1/instasave',{action,...extra});}
async function login(signup){const email=by('email').value.trim(),password=by('password').value;if(!email||!password)throw Error('Enter email and password');if(signup){await request('/auth/v1/signup',{email,password},false);throw Error('Check your email to confirm, then sign in.');}session=await request('/auth/v1/token?grant_type=password',{email,password},false);await chrome.storage.session.set({billingSession:session});by('password').value='';await status();}
async function status(){const d=await api('status');by('plan').textContent=d.pro?'Pro active':'Free · 5 photos per UTC day';}
function run(fn){return async()=>{try{await fn()}catch(e){by('plan').textContent=e.message}};}
by('login').onclick=run(()=>login(false));by('signup').onclick=run(()=>login(true));by('logout').onclick=run(async()=>{session=null;await chrome.storage.session.remove('billingSession');by('plan').textContent='Signed out';});
by('upgrade').onclick=run(async()=>{const d=await api('create');await chrome.storage.local.set({pendingOrder:d.id});await chrome.tabs.create({url:d.approval});});
by('confirm').onclick=run(async()=>{const {pendingOrder}=await chrome.storage.local.get('pendingOrder');if(!pendingOrder)throw Error('Start a purchase first.');await api('capture',{id:pendingOrder});await chrome.storage.local.remove('pendingOrder');await status();});
globalThis.reservePhotos=async count=>(await api('reserve',{count})).allowed;
chrome.storage.session.get('billingSession').then(async d=>{session=d.billingSession||null;if(session){try{session=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token},false);await chrome.storage.session.set({billingSession:session});await status();}catch{session=null;by('plan').textContent='Please sign in again';}}});
