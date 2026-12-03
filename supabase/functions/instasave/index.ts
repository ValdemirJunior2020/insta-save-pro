const env=(k:string)=>{const v=Deno.env.get(k);if(!v)throw Error("Server configuration missing");return v;};
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
async function checked(r:Response){const data=await r.json();if(!r.ok)throw Error("Provider request failed");return data;}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
 const url=env("SUPABASE_URL"), key=env("SUPABASE_SERVICE_ROLE_KEY");
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"Sign in required"},401);
 const userRes=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:auth}});
 if(!userRes.ok)return reply({error:"Invalid session"},401);
 const user=await userRes.json();const uid=user.id;
 const db=async(path:string,method="GET",body?:unknown)=>checked(await fetch(url+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation,resolution=merge-duplicates"},body:body===undefined?undefined:JSON.stringify(body)}));
 const {action,count,id}=await req.json();
 const ent=await db("insta_entitlements?user_id=eq."+uid+"&active=eq.true&select=user_id");
 if(action==="status")return reply({pro:ent.length>0});
 if(action==="reserve"){if(!Number.isInteger(count)||count<1||count>100)return reply({error:"Invalid count"},400);return reply({allowed:await db("rpc/insta_reserve","POST",{p_user:uid,p_count:count})});}
 if(!["create","capture"].includes(action))return reply({error:"Unknown action"},400);
 if(action==="create"&&ent.length)return reply({error:"Already Pro"},409);
 const base=Deno.env.get("PAYPAL_MODE")==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";
 const token=await checked(await fetch(base+"/v1/oauth2/token",{method:"POST",headers:{Authorization:"Basic "+btoa(env("PAYPAL_CLIENT_ID")+":"+env("PAYPAL_CLIENT_SECRET")),"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"}));
 const pp=async(path:string,method="GET",body?:unknown,requestId?:string)=>checked(await fetch(base+path,{method,headers:{Authorization:"Bearer "+token.access_token,"Content-Type":"application/json",...(requestId?{"PayPal-Request-Id":requestId}:{})},body:body===undefined?undefined:JSON.stringify(body)}));
 if(action==="create"){
 const order=await pp("/v2/checkout/orders","POST",{intent:"CAPTURE",purchase_units:[{custom_id:uid,amount:{currency_code:"USD",value:"9.99"}}],payment_source:{paypal:{experience_context:{user_action:"PAY_NOW",return_url:env("CHECKOUT_RETURN_URL"),cancel_url:env("CHECKOUT_RETURN_URL")}}}},crypto.randomUUID());
 const approval=order.links?.find((l:{rel:string})=>["approve","payer-action"].includes(l.rel))?.href;if(!approval)throw Error("No approval link");
 await db("insta_orders","POST",{id:order.id,user_id:uid});return reply({id:order.id,approval});
 }
 if(typeof id!=="string"||!/^[A-Z0-9]{10,32}$/.test(id))return reply({error:"Invalid order"},400);
 const rows=await db("insta_orders?id=eq."+id+"&user_id=eq."+uid);if(!rows.length)return reply({error:"Order not found"},404);
 let order=await pp("/v2/checkout/orders/"+id);if(order.status==="APPROVED")order=await pp("/v2/checkout/orders/"+id+"/capture","POST",{},id+"-capture");
 const unit=order.purchase_units?.[0],cap=unit?.payments?.captures?.[0];
 if(order.status!=="COMPLETED"||unit?.custom_id!==uid||cap?.status!=="COMPLETED"||cap?.amount?.currency_code!=="USD"||cap?.amount?.value!=="9.99")return reply({error:"Payment not verified; approve the order first"},409);
 await db("insta_orders?id=eq."+id+"&user_id=eq."+uid,"PATCH",{capture_id:cap.id});
 await db("insta_entitlements","POST",{user_id:uid,capture_id:cap.id,active:true});
 return reply({pro:true});
 }catch{return reply({error:"Request failed; check server configuration or retry"},500);}
});