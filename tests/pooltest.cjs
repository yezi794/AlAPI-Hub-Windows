const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),eq=assert.equal;
global.window=global;
let reply='',saved='',answer,called=[],posted=0,jobs=[];
global.Hub={load:()=>saved,save:s=>(saved=s,true),schedule:enabled=>(jobs.push(enabled),true),startHub:()=>true,send:(i,s)=>(reply+=s,true),fetch:s=>{
 const {id,url,method,auth,body}=JSON.parse(s),u=new URL(url);called.push(u.hostname[0]);
 const [code,text,mime='application/json',retryAfter]=answer(u.pathname,method,auth,u);
 queueMicrotask(()=>{
  if(!code)return receive({type:'error',id});
  receive({id,type:'status',code,mime,retryAfter});
  const b=Buffer.from(typeof text==='string'?text:JSON.stringify(text));
  for(let i=0;i<b.length;i+=3)receive({id,type:'data',data:b.subarray(i,i+3).toString('base64')});
  receive({id,type:'end'})
 })
}};
global.refreshUI=()=>{};global.toast=()=>{};
const src=['directory.js','gateway.js','pool.js','sync.js','daily.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
vm.runInThisContext(src);
const ch=(name,priority=1)=>({id:name,name,priority,url:'https://'+name+'.example/v1',key:'test-'+name,enabled:true,models:['test'],modelMode:'auto',timeout:10,weight:10,map:{},days:{}});
const success=[200,{usage:{total_tokens:5},choices:[{message:{content:'ok'}}]}];
async function call(){
 reply='';called=[];
 await handle({id:'z',head:'POST /v1/chat/completions HTTP/1.1\r\nAuthorization: Bearer demo-key\r\n\r\n',body:JSON.stringify({model:'test',stream:true})});
 return called.join('')
}
async function reset(){
 state=initial();state.channels=['a','b','c','d','e'].map((n,i)=>ch(n,i+1));state.policy.mode='priority';online=true;upgrade();
 state.keys=[{enabled:true,hash:await hash('demo-key'),rpm:1000,count:0}];return state.channels
}
async function tests(){
 const stream='text/event-stream';
 for(const [label,response,want,reason] of [
  ['payment',[402,{}],'ab','额度不足'],
  ['403 quota',[403,{error:{message:'用户额度不足，要充值'}}],'ab','额度不足'],
  ['200 key quota',[200,{error:{code:'insufficient_quota'}}],'ab','额度不足'],
  ['body points',[200,{success:false,message:'积分已用尽'}],'ab','额度不足'],
  ['429 quota',[429,{error:{message:'Out of credits'}}],'ab','额度不足'],
  ['SSE quota',[200,'data: {"error":{"message":"积分不足"}}\n\n',stream],'ab','额度不足'],
  ['bad auth',[401,{}],'ab','密钥待验证'],
  ['upstream denied',[403,{error:{message:'permission denied'}}],'a',''],
  ['content error',[400,{error:{message:'content policy violation'}}],'a',''],
  ['rate',[429,{},'application/json','120'],'ab','限流冷却'],
  ['network',[0],'ab',''],['timeout',[408,{}],'ab',''],['down',[503,{}],'ab',''],
  ['stream partial',[200,'data: {"text":"partial"}\n\n',stream],'a','']
 ]){
  const [a,b]=await reset();answer=(p,m,h)=>h==='Bearer test-a'?response:success;
  eq(await call(),want,label);eq(poolReason(a),reason,label);
  if(want==='ab'){eq(digestDay(b).local,5);eq(digestDay(a).hits,0);assert(!reply.includes('insufficient_quota'))}
  if(reason)eq(await call(),'b',label);
  if(label==='rate')assert(a.until>Date.now()+110000)
 }
 console.log('PASS 14 status and body cases, partial-stream guard, retry-after and correct charging');
 let [a,b,c,d,e]=await reset();answer=()=>success;a.wallet={n:0,scope:'账户'};b.wallet={n:-1,scope:'密钥'};c.models=['unmatched'];d.enabled=false;
 eq(await call(),'e');stampWallet(a,money(0));stampWallet(a,money(0.5));eq(await call(),'a');
 [a,b,c,d,e]=await reset();answer=(p,m,h)=>h==='Bearer test-e'?success:[402,{}];
 eq(await call(),'abcde');eq(await call(),'e');eq(state.logs[0].code,200);
 const snapshot=JSON.parse(saved);boot();eq(await call(),'e');eq(snapshot.channels[0].hold.scope,'any');
 [a,b]=await reset();answer=()=>[500,{}];eq(await call(),'abc');eq(await call(),'abc');eq(await call(),'de');
 [a,b]=await reset();state.policy.retries=0;eq(await call(),'a');a.enabled=false;
 stampWallet(a,money(0));stampWallet(a,money(100));eq(poolReason(a),'已暂停');
 c=ch('f');stampWallet(c,money(0,'USD','密钥'));stampWallet(c,money(9,'USD','账户'));eq(poolReason(c),'额度不足');
 stampWallet(c,money(3,'USD','密钥'));assert(poolReady(c));
 console.log('PASS 5-account chain, refresh, independent key and user, manual pause, skip zero, restore after restart');
 [a,b]=await reset();state.channels=[a,b];a.account=b.account='auth-demo';a.uid=b.uid='66';a.url=b.url=siteBy('km').base;
 stampWallet(a,money(0));stampWallet(b,money(0));let signed=false,challenge=false;
 const ok=data=>[200,{success:true,data}];
 answer=(p,m,h)=>{
  if(p==='/v1/models')return ok([{id:'test'}]);
  if(p==='/api/status')return ok({checkin_enabled:true,quota_per_unit:500000,quota_display_type:'USD',turnstile_check:challenge});
  if(p==='/api/user/checkin'){if(m==='POST'){posted++;signed=true}return ok({checked_in_today:signed})}
  if(p==='/api/user/self')return ok({id:66,quota:signed?500000:0});
  if(p==='/api/usage/token/')return ok({unlimited_quota:true});
  return [404,{}]
 };
 await Promise.all([dailySweep(),dailySweep(),dailySweep()]);eq(posted,1);eq(a.checked,day());eq(b.checked,day());assert(poolReady(a));assert(poolReady(b));assert(jobs.at(-1));await dailySweep();eq(posted,1);
 const now=Date.now();const RealDate=Date;let shift=86400000;global.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[now+shift]))}static now(){return now+shift}};
 signed=false;challenge=true;await dailySweep();eq(posted,1);checkBlocked();
 function checkBlocked(){assert(a.signError.includes('官网')||b.signError.includes('官网'))}
 shift+=86400000;challenge=false;state.autoSign=false;save();eq(jobs.at(-1),false);await dailySweep();eq(posted,1);
 state.autoSign=true;a.daily=false;b.enabled=false;await dailySweep();eq(posted,1);
 a.daily=true;await dailySweep();eq(posted,2);eq(a.checked,day());
 signed=false;shift+=86400000;
 const last=answer;answer=(p,m,h)=>{if(p==='/api/user/checkin'&&m==='POST'){posted++;return [503,{}]}return last(p,m,h)};
 await dailySweep();eq(posted,3);shift+=7200000;await dailySweep();eq(posted,3);
 global.Date=RealDate;
 console.log('PASS duplicate accounts, auto-checkin, both balances restored, challenge handling, opt-out, rollover and uncertain receipt');
}
tests().catch(e=>{console.error(e);process.exitCode=1});
