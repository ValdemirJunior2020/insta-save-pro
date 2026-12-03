const config=globalThis.INSTASAVE_CONFIG;
let session=null;
const by=id=>document.getElementById(id);
async function request(path,body,auth=true){
 if(!config.url||!config.key)throw Error('Configure Supabase first.');
 const headers={'Content-Type':'application/json',apikey:config.key};if(auth){if(!session)throw Error('Sign in first.');headers.Authorization='Bearer '+session.access_token;}
 const r=await fetch(config.url+path,{method:'POST',headers,body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error_description||d.msg||d.error||'Request failed');return d;
}
async function api(action,extra={}){return request('/functions/v1/instasave',{action,...extra});}
function displayAccount(active){by('auth').hidden=active;by('account').hidden=!active;by('tools').hidden=!active;}
let creating=false;
function switchMode(next){creating=next;by('authTitle').textContent=next?'Create your account':'Welcome back';by('confirmPasswordWrap').hidden=!next;by('login').hidden=next;by('signup').hidden=!next;by('switchAuth').textContent=next?'Already have an account? Sign in':'New here? Create an account';by('password').autocomplete=next?'new-password':'current-password';by('password').value='';by('confirmPassword').value='';}
by('switchAuth').onclick=()=>{by('confirmation').hidden=true;switchMode(!creating);};
async function login(signup){const email=by('email').value.trim(),password=by('password').value;if(!email||!password)throw Error('Enter email and password');if(!by('email').validity.valid)throw Error('Please enter a valid email address.');if(signup){if(password.length<8)throw Error('Choose a password with at least 8 characters.');if(password!==by('confirmPassword').value)throw Error('Passwords do not match.');await request('/auth/v1/signup',{email,password},false);switchMode(false);by('plan').textContent='Almost there!';by('confirmation').hidden=false;by('confirmation').textContent='Check your inbox at '+email+'. If this is a new account, you should receive a confirmation email. Click Confirm my email in that message, then return here and sign in. Check your spam folder if needed.';return;}session=await request('/auth/v1/token?grant_type=password',{email,password},false);await chrome.storage.session.set({billingSession:session});by('password').value='';by('confirmation').hidden=true;await status();}
async function status(){const d=await api('status');displayAccount(true);by('upgrade').hidden=d.pro;by('plan').textContent=d.pro?'Pro active':'Free · 5 photos per UTC day';}
function run(fn){return async()=>{try{await fn()}catch(e){by('plan').textContent=/email not confirmed/i.test(e.message)?'Please confirm your email using the link we sent, then sign in again.':e.message}};}
by('login').onclick=run(()=>login(false));by('signup').onclick=run(()=>login(true));by('logout').onclick=run(async()=>{session=null;await chrome.storage.session.remove('billingSession');displayAccount(false);switchMode(false);by('plan').textContent='Signed out';});
by('upgrade').onclick=run(async()=>{const d=await api('create');await chrome.storage.local.set({pendingOrder:d.id});await chrome.tabs.create({url:d.approval});});
by('confirm').onclick=run(async()=>{const {pendingOrder}=await chrome.storage.local.get('pendingOrder');if(!pendingOrder)throw Error('Start a purchase first.');await api('capture',{id:pendingOrder});await chrome.storage.local.remove('pendingOrder');await status();});
globalThis.reservePhotos=async count=>(await api('reserve',{count})).allowed;
chrome.storage.session.get('billingSession').then(async d=>{session=d.billingSession||null;if(session){try{session=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token},false);await chrome.storage.session.set({billingSession:session});await status();}catch{session=null;displayAccount(false);by('plan').textContent='Please sign in again';}}});
