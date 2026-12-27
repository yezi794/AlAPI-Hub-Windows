const fs=require('node:fs'),vm=require('node:vm'),check=require('node:assert/strict');
const requests=[],replies={};
let saved='',answer=()=>[404,{}];
function fake(id,url,models=['*']){
 return {id,name:id,key:'mock-key-'+id,url,models,uid:'',account:'',map:{},timeout:20,priority:1,weight:20,enabled:true}
}
global.window=global;
const legacy={channels:[
 {...fake('one','https://9527.codes'),quota:765432,synced:1020,account:'private-1',uid:'123'},
 {...fake('two','https://back.example/v1',['mini']),map:{fast:'real'}},
 {...fake('three','https://aigcbest.top'),account:'private-3',uid:'123'},
 fake('lan','https://localhost/v1')
],active:false,logs:[],keys:[],policy:{mode:'smart',retries:2,threshold:2,cool:30,rules:[]}};
global.Hub={load:()=>JSON.stringify(legacy),save:x=>(saved=x,true),startHub:()=>true,send:(id,s)=>(replies[id]=(replies[id]||'')+s,true),
 fetch:s=>{
  const r=JSON.parse(s);requests.push(r);const u=new URL(r.url),id=r.id;
  let [code,body,mime='application/json']=answer(u.pathname,r,u);
  queueMicrotask(()=>{
   receive({type:'status',id,code,mime});
   const data=Buffer.from(typeof body==='string'?body:JSON.stringify(body));
   for(let i=0;i<data.length;i+=3)receive({type:'data',id,data:data.subarray(i,i+3).toString('base64')});
   receive({type:'end',id})
  })
 }};
global.refreshUI=()=>{};global.toast=()=>{};
vm.runInThisContext(['directory.js','gateway.js','pool.js','sync.js','daily.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n'));
async function regression(){
 const eq=check.equal;
 boot();check(!locked);
 const [a,b,x,lan]=state.channels;
 eq(a.wallet.n,765432);eq(a.modelMode,'auto');eq(a.account,'private-1');eq(b.modelMode,'manual');eq(b.map.fast,'real');eq(x.account,'');eq(lan.enabled,false);
 await run(lan);eq(requests.length,0);
 eq(new Set(catalog.map(x=>x.id)).size,46);eq(new Set(catalog.map(x=>x.base)).size,46);
 for(const s of catalog){eq(cleanURL(s.base),s.base);eq(byURL(s.base).id,s.id);if(s.score)check(s.count>=2&&s.score>=4&&(s.uptime===null||s.uptime>=90));for(const t of [s.web,s.join,s.base,s.source])eq(new URL(t).protocol,'https:')}
 for(const u of ['http://a.co','https://evil@a.co','https://a.co?key=xyz','https://a.co#test','https://169.254.1.2'])check.throws(()=>cleanURL(u));
 eq(cleanURL('a.co/v1/chat/completions'),'https://a.co/v1');
 console.log('PASS 46 profiles and destinations, URL handling, legacy channels and binding');
 const cFor=id=>{const c=fake(id,siteBy(id).base,[]);c.modelMode='auto';c.days={};state.channels.push(c);return c};
 let fail=false,signs=0,signed=false,restricted=false,period=false,mode='normal',spent=125000;
 const ok=x=>[200,{data:x,success:true}];
 answer=(p,r,u)=>{
  if(fail)return [503,{}];
  if(p==='/v1/models')return ok([{id:'fast'},{id:'fast'},{id:'mini'},'mock-key-one',{id:'*'}]);
  if(p==='/api/status')return ok({checkin_enabled:true,quota_display_type:'USD',quota_per_unit:500000,turnstile_check:restricted});
  if(p==='/api/user/self')return ok({id:123,quota:3250000,used_quota:125000});
  if(p==='/api/log/self/stat'){period=u.searchParams.get('start_timestamp')==dateRange().from;return ok({quota:50000})}
  if(p==='/api/user/checkin'){
   if(r.method==='POST'){signed=true;signs++}
   return ok({stats:{checked_in_today:signed}})
  }
  if(p==='/api/usage/token/')return [200,{code:true,message:'ok',data:{total_used:spent,total_available:2650000,unlimited_quota:mode==='unlimited'||mode==='infinity'}}];
  if(p==='/dashboard/billing/subscription')return [200,{hard_limit_usd:mode==='infinity'?1e8:10}];
  if(p==='/dashboard/billing/usage')return [200,{total_usage:335}];
  if(p==='/api/log/token'&&mode.startsWith('entries')){
   const arr=[{type:2,created_at:dateRange().now,quota:20000,prompt_tokens:12,completion_tokens:7},{type:1,created_at:dateRange().now,quota:90000}];
   if(mode==='entriesOlder')arr.push({type:2,created_at:dateRange().from-1,quota:40000});
   return ok(arr)
  }
  return [404,{}]
 };
 await Promise.all([run(a),run(a)]);eq(requests.filter(r=>r.url.endsWith('/v1/models')).length,1);
 eq(a.models.join(','),'fast,mini');eq(a.wallet.n,6.5);eq(a.days[day()].spend.n,.1);check(period);
 for(const r of requests)eq(r.auth,r.url.endsWith('status')?'':r.url.endsWith('models')||r.url.endsWith('/usage/token/')?'Bearer mock-key-one':'Bearer private-1');
 eq(signs,0);await run(a);eq(a.days[day()].spend.n,.1);eq(signs,0);
 const savedAt=a.wallet.at;fail=true;await run(a);eq(a.wallet.at,savedAt);eq(a.models.length,2);check(a.billError);fail=false;
 restricted=true;await run(a);await run(a,'checkin');eq(signs,0);check(a.signError.includes('验证'));
 restricted=false;await run(a);await Promise.all([run(a,'checkin'),run(a,'checkin')]);eq(signs,1);eq(a.checked,day());
 a.checked='2001-02-03';await run(a,'checkin');eq(signs,1);eq(a.checked,day());
 signed=false;a.checked='2001-02-03';await run(a,'checkin');eq(signs,2);
 console.log('PASS account balance, daily spending, stale results, read-only refresh, verification, rollover, sign deduplication');
 const d=cFor('wk');await run(d);eq(d.wallet.n,5.3);eq(d.wallet.scope,'密钥');check(!digestDay(d).delta);
 await new Promise(r=>setTimeout(r,3));spent+=250000;await run(d);await run(d);eq(digestDay(d).delta.n,.5);
 spent=120;await run(d);check(!digestDay(d).delta);
 mode='entries';await run(d);eq(digestDay(d).spend.partial,true);eq(digestDay(d).calls,1);eq(digestDay(d).remote,19);eq(digestDay(d).spend.n,.04);
 mode='entriesOlder';await run(d);eq(digestDay(d).spend.partial,false);eq(digestDay(d).spend.n,.04);
 mode='unlimited';await run(d);eq(d.wallet.n,6.65);eq(d.wallet.scope,'兼容计费');
 mode='infinity';await run(d);check(d.wallet.unlimited);check(!d.wallet.n);
 console.log('PASS key quotas, billing fallback, incremental use and counter reset, partial and daily logs');

 const yesterday=day(new Date(Date.now()-86400000));
 answer=(p,r,u)=>{
  if(p==='/api/user/self')return ok({id:44,quota:3100000,used_quota:9900});
  if(p==='/api/log/self/stat')return ok({quota:100000});
  if(p==='/api/user/self/stats')return ok({balance:15.4});
  if(p==='/v1/user/balance')return [200,{remain_balance:43.65,used_balance:6,balance:13,used:1}];
  if(p==='/v1/usage'&&u.hostname==='api.apimart.ai')return [200,{scope:'account',total:{amount_usd:.3,total_tokens:300,requests:5}}];
  if(p==='/v1/usage')return [200,{mode:'quota_limited',quota:{remaining:12},usage:{today:{actual_cost:2,total_tokens:13,requests:4}},daily_usage:[{date:yesterday,actual_cost:11}]}];
  if(p==='/v1/query/balance'&&r.method==='POST')return [200,{balanceTotal:54,balanceUsed:8}];
  if(p==='/api/v1/credits')return ok({total_credits:32,total_usage:12});
  if(p==='/api/v1/key')return ok({usage_daily:5.6});
  if(p==='/credits/balance')return ok({balance_usd:18.1});
  if(p==='/dashboard/balance')return [200,{balance:3}];
  if(p==='/v2/billing')return ok({current_balance:54});
  if(p.endsWith('/v1/models'))return ok(['gpt-5','deepseek-chat']);
  if(['/api/v1/user/checkin','/api/v1/redeem/checkin','/api/v1/engagement/checkin','/api/v1/engagement/checkin/status'].includes(p))return ok({checked_in_today:r.method==='POST'});
  return [404,{}]
 };
 for(const [id,left,used,acct] of [['or',20,5.6],['chat',46],['mart',43.65,.3],['to',12,2],['hao',13],['302',3],['feather',18.1],['aiml',54],['comet',15.4,null,true],['dmx',6.2,.2,true],['yi',6.2,.2,true]]){
  const c=cFor(id);
  if(acct){c.uid='44';c.account='private-'+id}
  await run(c);eq(c.wallet?.n,left,id);eq(c.models[1],'deepseek-chat');
  if(used!=null)eq(digestDay(c).spend?.n,used);
  if(id==='to')eq(c.days[yesterday].spend.n,11);
  if(id==='mart'){eq(digestDay(c).remote,300);eq(digestDay(c).calls,5)}
  if(id==='dmx'){eq(c.wallet.unit,'CNY');eq(requests.find(r=>r.url.includes('dmxapi.cn/api/user/self')).uidType,'dmx')}
 }
 for(const id of ['xc','tool','fuli','casa']){
  const c=cFor(id);c.account='private-'+id;await run(c,'checkin');eq(c.checked,day(),id)
 }
 check(requests.every(r=>!r.url.includes('mock-key')&&!r.url.includes('private-')));
 console.log('PASS 11 site-specific billing cases, 4 check-in routes, no credentials in query strings');
 const first=fake('first','https://first.example/v1',['fast','mini']),backup=fake('backup','https://backup.example/v1',['fast','mini']);
 first.priority=1;backup.priority=2;backup.map={fast:'real-model'};state.channels=[first,backup];state.policy.mode='priority';
 const clientToken='test-gw-random';state.keys=[{enabled:true,hash:await hash(clientToken),rpm:100,count:0}];online=true;
 let broken=false;
 answer=(p,r,u)=>{
  if(broken)return [200,'data: {"text":"partial"}\n\n','text/event-stream'];
  if(u.hostname==='first.example')return [503,{}];
  if(JSON.parse(r.body).stream)return [200,'data: {"text":"测中文"}\n\ndata: {"usage":{"total_tokens":123}}\n\ndata: [DONE]\n\n','text/event-stream'];
  return [200,{usage:{input_tokens:21,output_tokens:5}}]
 };
 async function forward(id,path,body,token=clientToken){
  await handle({id,head:(body?'POST':'GET')+' /v1/'+path+' HTTP/1.1\r\nAuthorization: Bearer '+token+'\r\n\r\n',body:JSON.stringify(body)});return replies[id]
 }
 check((await forward('a','models',null,'bad')).includes('401'));
 check((await forward('b','models')).includes('mini'));
 check((await forward('c','chat/completions',{model:'fast'})).includes('200 OK'));
 eq(state.logs[0].attempts.length,2);eq(state.logs[0].tokens,26);check(requests.at(-1).body.includes('real-model'));
 check((await forward('d','responses',{model:'fast',stream:true})).includes('测中文'));
 eq(state.logs[0].tokens,123);eq(rank('fast').list.length,1);eq(digestDay(backup).local,149);eq(digestDay(backup).hits,2);
 check(!saved.includes(clientToken));
 first.until=0;broken=true;const n=requests.length;
 await forward('e','responses',{model:'fast',stream:true});eq(n+1,requests.length);eq(state.logs[0].code,502);eq(digestDay(first).hits,0);
 state.keys[0].rpm=1;check((await forward('f','models')).includes('429'));
 for(const mode of Object.keys(modes)){state.policy.mode=mode;first.until=0;eq(rank('fast').list.length,2)}
 console.log('PASS local gateway authorization, model list, routing and retry, SSE UTF-8, accounting and rate limit');
}
regression().catch(e=>{console.error(e);process.exitCode=1});
