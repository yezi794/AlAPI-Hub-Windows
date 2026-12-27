const fs=require('node:fs'),vm=require('node:vm'),check=require('node:assert/strict');
const eq=check.equal,wait=ms=>new Promise(r=>setTimeout(r,ms));
const src=['directory','gateway','pool','sync','daily'].map(f=>fs.readFileSync((process.argv[2]||'.')+'/'+f+'.js','utf8')).join('\n');
global.window=global;
let requests=[],answer,saved='',saves=0;
global.Hub={load:()=>saved,save:x=>(saved=x,saves++,true),fetch:s=>{
 const r=JSON.parse(s),{id}=r,u=new URL(r.url);
 requests.push(r);
 const [code,body,delay=0,kind,stage]=answer(u.pathname,r,u);
 setTimeout(()=>{
  if(code)receive({type:'status',id,code,mime:'application/json'});
  if(kind)return receive({type:'error',id,kind,stage});
  receive({type:'data',id,data:Buffer.from(typeof body==='string'?body:JSON.stringify(body)).toString('base64')});
  receive({type:'end',id})
 },delay)
}};
global.refreshUI=()=>{};global.toast=()=>{};
vm.runInThisContext(src);
const ok=data=>[200,{data}],fail=(kind,stage='connect')=>[0,null,0,kind,stage],bad=code=>[code,{}];
const preset=(id='om',url='https://openminds.one/v1')=>({id,name:id,key:'mock-key-'+id,url,enabled:true,timeout:30,account:'',modelMode:'auto',models:[],map:{},days:{}});
const prep=url=>{requests=[];saves=0;state=initial();state.channels=[preset('om',url)];return state.channels[0]};
const paths=()=>requests.map(x=>new URL(x.url).pathname);
async function test(){
 boot();let c;
 for(const url of ['https://mock.invalid','https://mock.invalid/v1','https://openminds.one/v1']){
  c=prep(url);answer=p=>p==='/v1/models'?ok([{id:'demo-gpt'}]):bad(403);
  await syncJob(c,'manual');eq(c.models[0],'demo-gpt');eq(JSON.parse(saved).channels[0].models[0],'demo-gpt');eq(paths().filter(x=>x==='/v1/models').length,1);check(c.billError.includes('权限'));
  check(!paths().some(x=>x.includes('/v1/v1')))
 }
 c=prep('https://mock.invalid/v1');
 answer=p=>p==='/v1/models'?ok(['demo']):p==='/api/usage/token/'?ok({total_available:42}):bad(p==='/v1/usage'?401:404);
 await run(c);eq(c.wallet.n,42);eq(c.wallet.unit,'额度');check(!paths().includes('/v1/usage'));
 c=prep('https://mock.invalid/v1');c.balanceMode='sub';answer=p=>p==='/v1/usage'?ok({remaining:11}):bad(403);
 await run(c);eq(c.wallet.n,11);check(!paths().includes('/api/usage/token/'));
 console.log('PASS normalized URLs, 403 balance isolation and independent New API and Sub2API billing');
 c=prep();answer=p=>p==='/v1/models'?[200,{data:[{id:'demo'}]},5]:[200,{balance:0},260];
 const task=syncJob(c,'manual');await wait(55);check(saves>0);eq(JSON.parse(saved).channels[0].models[0],'demo');eq(c.wallet,undefined);
 await task;eq(c.wallet.n,0);eq(poolReason(c),'额度不足');eq(rank('demo').list.length,0);
 boot();c=state.channels[0];eq(c.models[0],'demo');eq(c.wallet.n,0);
 answer=p=>p==='/v1/models'?[200,{models:{data:[{model_id:'one'},'one',{modelId:'two'},{id:'*'},c.key]}},240]:ok({remaining:32});
 const reverse=run(c);await wait(55);eq(JSON.parse(saved).channels[0].wallet.n,32);eq(c.models[0],'demo');await reverse;
 check.deepEqual(c.models,['one','two']);check(poolReady(c));
 console.log('PASS independent early persistence in both directions, restart, explicit zero, nested and filtered model IDs');
 let trials=0;requests=[];answer=p=>p==='/v1/models'?++trials===1?fail('SocketTimeoutException','read'):ok({items:[{id:13,name:'test-id'}]}):fail('SSLHandshakeException');
 await run(c);eq(c.models[0],'test-id');eq(c.wallet.n,32);check(c.billError.includes('TLS'));eq(requests.length,3);
 const tried=requests.filter(r=>r.url.endsWith('/v1/models'));eq(tried[0].timeout,15000);eq(tried[1].timeout,30000);eq(tried[1].fresh,true);
 requests=[];answer=p=>p==='/v1/models'?fail('UnknownHostException'):fail('SocketTimeoutException','read');
 await run(c);eq(requests.length,4);check(c.modelError.includes('DNS'));check(c.billError.includes('读取响应超时'));eq(c.models[0],'test-id');eq(c.wallet.n,32);
 answer=p=>p==='/v1/models'?ok([]):ok({remaining:8});await run(c);eq(c.available[0],'test-id');eq(c.models.length,0);eq(rank('test-id').list.length,0);check(c.modelError.includes('空列表'));
 requests=[];answer=p=>p==='/v1/models'?[401,null,0,'SocketException']:bad(429);await run(c);eq(requests.length,2);check(c.modelError.includes('认证'));check(c.billError.includes('频繁'));check(c.authBlock);
 requests=[];answer=()=>fail('SocketException');await check.rejects(()=>json(c,'/claim/api/daily',{method:'POST'}));eq(requests.length,1);
 console.log('PASS TLS, DNS, 401, 429, read timeout, one retry, stale cache and empty-list routing, no duplicate POST');
 c=prep();answer=(p,r,u)=>p.endsWith('models')?bad(404):p.endsWith('models/')?[200,'\ufeff{"result":{"models":{"alpha":{"type":"model"}}}}']:u.search?bad(422):ok({subscription:{daily_limit_usd:18,daily_usage_usd:3,weekly_limit_usd:40,weekly_usage_usd:39}});
 await run(c);eq(c.wallet.n,1);eq(c.wallet.scope,'订阅');eq(c.models[0],'alpha');eq(digestDay(c).spend.n,3);eq(requests.length,4);check(requests.every(x=>new URL(x.url).origin==='https://openminds.one'));
 stampWallet(c,money(-1,'USD','订阅'));check(c.hold);
 answer=p=>p.endsWith('models')?ok(['x']):ok({subscription:{},remaining:-1});await run(c);check(c.wallet.unlimited);check(poolReady(c));check(!c.hold);
 answer=p=>p.endsWith('models')?bad(403):ok({balance:{available:'18.99',currency:'CNY'}});await run(c);eq(c.wallet.n,18.99);eq(c.wallet.unit,'CNY');
 c=prep('https://wukong.support/v1');answer=p=>p==='/api/usage/token/'?bad(308):p==='/api/usage/token'?ok({total_granted:22,total_used:5}):bad(404);
 await run(c);eq(c.wallet.n,17);eq(c.wallet.unit,'额度');
 console.log('PASS same-origin path variants, BOM, quota arithmetic, subscription limits and unlimited reset');
 c=prep();c.account='account-only';answer=(p,r)=>p==='/claim/api/status'?ok({claimed_today:true,balance:15,available:52,claimed_amount:11}):bad(403);
 await run(c);eq(c.wallet.n,15);eq(c.wallet.scope,'账户');eq(c.billError,undefined);check(requests.every(r=>r.auth==='Bearer '+(new URL(r.url).pathname.startsWith('/v1/')?c.key:c.account)));check(!JSON.stringify(state.logs).includes(c.key));
 c=prep();answer=p=>p.endsWith('models')?bad(404):ok({mode:'quota_limited',quota:{limit:15,used:5,unit:'USD'},model_stats:[{model:'historic'}]});
 await run(c);eq(c.wallet.n,10);eq(c.wallet.scope,'密钥');check(suggestedModels(c).includes('historic'));eq(c.models.length,0);eq(rank('historic').list.length,0);eq(rank('gpt-6.1-sol').list.length,0);
 c.models=['manual'];c.modelMode='manual';answer=p=>p.endsWith('models')?ok(['cloud']):bad(403);await run(c);eq(c.models[0],'manual');eq(c.available[0],'cloud');eq(rank('cloud').list.length,0);
 c=prep();let b=preset('jarvis',siteBy('jarvis').base);state.channels.push(b);
 answer=(p,r,u)=>[200,p==='/v1/models'?{data:[{id:'m-'+u.hostname}]}:{remaining:u.hostname==='openminds.one'?14:12},35];
 const both=Promise.all([run(c),run(b)]);const repl=preset();repl.key='new-key';state.channels[0]=repl;await both;eq(repl.models.length,0);eq(repl.wallet,undefined);eq(b.wallet.n,12);eq(b.models[0],'m-jarvisai.to');eq(JSON.parse(saved).channels[0].wallet,undefined);
 c=prep();const edit=run(c);c.key='changed-key';await edit;eq(c.wallet,undefined);eq(c.models.length,0);eq(saves,0);
 console.log('PASS authorized balance, hints excluded from routing, manual overrides, isolation on concurrent refresh and credential replacement');
}
test().catch(e=>{console.error(e);process.exitCode=1});
