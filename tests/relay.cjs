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
async function extraTests(){
 const j={...ch('j'),url:siteBy('jarvis').base,account:'account-j'},o={...ch('o'),url:siteBy('openminds').base,account:'account-o'};
 await reset();state.channels=[j,o];state.autoSign=true;
 let jarvisDone=false,openDone=false,claim=0,statusCase='normal',posts=[],bad=[];
 answer=(p,m,auth,u)=>{
  const j=u.hostname==='jarvisai.to',id=j?'j':'o';
  if(!['jarvisai.to','openminds.one'].includes(u.hostname))bad.push(p);
  if(auth!=='Bearer '+(p.startsWith('/v1/')?'test-':'account-')+id)bad.push([id,p]);
  if(p==='/v1/models')return [200,{data:[{id:'gpt-6.1-sol'}]}];
  if(p==='/v1/usage')return [200,{remaining:j?38:openDone?26:0,usage:{today:{actual_cost:0.6,total_tokens:70}}}];
  if(p==='/api/v1/auth/me')return [200,{code:0,data:{balance:j?38:openDone?26:0}}];
  if(m==='POST')posts.push([id,p]);
  if(j&&p==='/perks/api/status')return [200,{user:{banned:false},checkin:{done:jarvisDone,amount:jarvisDone?25:0}}];
  if(!j&&p==='/claim/api/status'){
   if(statusCase==='disabled')return [200,{enabled:false,claimed_today:false}];
   if(statusCase==='challenge')return [200,{enabled:true,claimed_today:false,turnstile_required:true}];
   if(statusCase==='unknown')return [200,{enabled:true}];
   if(statusCase==='missing')return [404,{}];
   if(statusCase==='exhausted')return [200,{enabled:true,claimed_today:false,available:0}];
   return [200,{enabled:true,claimed_today:openDone,claimed_amount:openDone?26:0,available:openDone?0:26}];
  }
  if(!j&&m==='POST'&&p==='/claim/api/daily'){claim++;openDone=true;return [200,{amount:26}]}
  bad.push([p,m]);return [404,{}]
 };
 await Promise.all([run(j),run(o)]);
 assert(!pendingSign(j)&&!authorizedDaily(j));assert(pendingSign(o)&&authorizedDaily(o));
 eq(j.wallet.n,38);eq(o.wallet.n,0);eq(poolReason(o),'额度不足');eq(claim,0);
 for(const c of [j,o]){eq(c.models[0],'gpt-6.1-sol');eq(digestDay(c).remote,70);eq(digestDay(c).spend.n,0.6)}
 for(const mode of ['unknown','disabled','missing','challenge','exhausted']){
  statusCase=mode;await run(o,'checkin');eq(claim,0);assert(o.signError)
 }
 statusCase='normal';jarvisDone=true;await run(j);eq(j.checked,day());eq(j.receipt.n,25);eq(j.wallet.n,38);
 await Promise.all([dailySweep(),dailySweep()]);eq(claim,1);eq(o.checked,day());eq(o.receipt.n,26);eq(o.wallet.n,26);assert(poolReady(o));
 await run(o,'checkin');await dailySweep();eq(claim,1);assert.deepEqual(posts,[['o','/claim/api/daily']]);assert.deepEqual(bad,[]);
 eq(rank('gpt-6.1-sol',true).list.length,2);
 console.log('PASS both new sites: models, key and account isolation, amounts, routing, manual Jarvis, OpenMinds status gating and one claim')
}
extraTests().catch(e=>{console.error(e);process.exitCode=1});
