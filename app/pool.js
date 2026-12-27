'use strict';
// Per-credential routing. Never store the upstream error document or prompt.
function scopeId(scope){
 return ({'账户':'account','密钥':'key','订阅':'plan','兼容计费':'panel'})[scope]||'other'
}
const emptyCredit=w=>!!w&&!w.unlimited&&w.n!=null&&Number.isFinite(+w.n)&&+w.n<=0;
function poolReason(c){
 if(!c.enabled)return '已暂停';
 if(!c.key||c.oldURL||c.demo)return '待接入';
 if(c.authBlock)return '密钥待验证';
 if(c.hold||emptyCredit(c.wallet)||Object.values(c.funds||{}).some(emptyCredit))return '额度不足';
 if(c.until>Date.now())return c.coolReason||'故障冷却';
 if(!c.models?.length&&!Object.keys(c.map||{}).length)return '待获取模型';
 return ''
}
const poolReady=c=>!poolReason(c);
function funding(c,m,started=Date.now()){
 const k=scopeId(m.scope);
 c.funds??={};
 if(k!=='other')c.funds[k]={n:m.n,unlimited:!!m.unlimited,at:Date.now()};
 if(emptyCredit(m)){
  if(!c.hold)c.hold={scope:k,at:Date.now(),origin:'sync'};
  return
 }
 const block=c.hold;
 if(!block||started<block.at)return;
 const right=block.scope===k||block.scope==='any'||(k==='panel'&&block.scope==='account');
 if(!right||!(m.n>0||m.unlimited&&block.scope===k&&['plan','key'].includes(k)))return;
 delete c.hold;
 if(!Object.values(c.funds).some(emptyCredit))c.restored=Date.now()
}
function failInfo(code,p){
 const err=p?.error??p?.response?.error??p;
 const info=[typeof err==='string'?err:'',err?.type,err?.code,err?.message,p?.message,p?.msg,p?.code].filter(t=>typeof t==='string').map(t=>t.slice(0,850)).join(' ').toLowerCase().replace(/[_-]+/g,' ');
 const denied=/content (?:policy|filter)|safety|moderation|policy violation|region (?:blocked|unsupported)|unsupported country|permission denied|违规|内容审核|风控|敏感词|地区限制/.test(info);
 if(denied)return {status:code>=400?code:403,reason:'请求被拒绝'};
 const exhausted=/(?:insufficient|exhausted|depleted|not enough|out of|low) (?:user |account |api key |token |remaining )?(?:credit|balance|quota|fund|point)|(?:quota|credit|balance|fund|point)s?(?: is| has been)? (?:exhausted|exceeded|insufficient|depleted|too low|used up|not enough)|billing hard limit|payment required|(?:余额|积分|额度|配额|点数|余量).{0,8}(?:用完|不足|用尽|耗尽|为零|透支|超限|不够|已满)|无可用(?:积分|额度|余额)|请先充值/.test(info);
 if(code===402||exhausted&&!/rate limit|tokens? per min|requests? per min/.test(info)){
  const scope=/api key|token quota|key quota|令牌|密钥/.test(info)?'key':/user quota|account balance|用户额度|账户余额|账号余额/.test(info)?'account':'any';
  return {status:402,reason:'额度不足',scope,kind:'quota',retry:true}
 }
 if(code===401||/\binvalid api key\b|incorrect api key|expired api key|无效的令牌|密钥无效|令牌已过期/.test(info))return {status:401,kind:'auth',reason:'密钥失效',retry:true};
 if(code===429||/rate limit|too many requests|请求过于频繁|请求频率过高/.test(info))return {status:429,kind:'rate',reason:'上游限流',retry:true};
 if(code===408||code>=500||code===0||/server error|service unavailable|overloaded|no available channel|上游异常|无可用渠道/.test(info))return {status:code>=400?code:502,reason:code===408?'请求超时':'上游故障',retry:true};
 return {status:code>=400?code:400,reason:code===403?'权限不足':'请求未获接受'}
}
function retryDelay(v){
 if(!v)return 0;
 const amount=/^\s*\d+\s*$/.test(v)?Number(v)*1000:Date.parse(v)-Date.now();
 return Number.isFinite(amount)&&amount>0?amount:0
}
function blockAttempt(c,f,r,ms){
 if(!state.channels.includes(c))return;
 const now=Date.now();
 if(f.kind==='quota'){
  c.hold={at:now,scope:f.scope,origin:'gateway'};
  c.lastBlocked=now
 }else if(f.kind==='auth')c.authBlock=now;
 else if(f.kind==='rate'){
  c.until=Math.max(c.until||0,now+Math.max(1000*state.policy.cool,retryDelay(r?.retryAfter)));
  c.coolReason='限流冷却'
 }else if(f.retry){
  health(c,false,ms);
  if(c.until>now)c.coolReason='故障冷却'
 }
}
function canServe(c,model){
 return Object.prototype.hasOwnProperty.call(c.map,model)||(c.modelMode==='manual'?c.models.some(m=>match(m,model)):c.models.includes(model))
}
function reasonUnavailable(model){
 const all=state.channels.filter(c=>c.enabled&&canServe(c,model));
 if(!all.length)return '账号池中没有启用且支持此模型的账号';
 return '匹配账号暂不可用 · '+[...new Set(all.map(poolReason).filter(Boolean))].join('、')
}
function responseFailure(data){
 return !!(data?.error||data?.response?.error||data?.success===false||data?.status==='failed'||['response.failed','error','response.incomplete'].includes(data?.type)||
  (data?.code!=null&&data.code!==true&&!['0','200','success'].includes(String(data.code).toLowerCase())&&!data.choices&&!data.output))
}
function upstreamStream(push){
 let buffer='',prelude='',problem=null,terminal=false,tokens=null,committed=false;
 function event(raw){
  const payload=raw.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('\n');
  if(!payload)return;
  if(payload==='[DONE]'){terminal=true;return}
  let obj;try{obj=JSON.parse(payload)}catch{return}
  if(responseFailure(obj)||/^event:\s*error\s*$/m.test(raw)){problem=failInfo(200,obj);return}
  tokens=usage(obj)??tokens;
  if(obj.type==='response.completed')terminal=true
 }
 function feed(s,status,end=false){
  if(problem&&!committed)return;
  buffer+=s;
  if(!committed)prelude+=s;else if(s)push(s,status);
  let sent=false;
  for(;;){
   const i=buffer.search(/\r?\n\r?\n/);
   if(i===-1)break;
   const raw=buffer.slice(0,i);buffer=buffer.slice(i+(buffer[i]==='\r'?4:2));
   event(raw);
   if(problem&&!committed)return;
   if(/^data:\s*\S/m.test(raw))sent=true
  }
  if(end&&buffer){event(buffer);sent=sent||/^data:\s*\S/m.test(buffer);buffer=''}
  if(!committed&&!problem&&(sent||prelude.length>262144)){committed=true;push(prelude,status);prelude=''}
  if(buffer.length>1048576)buffer=buffer.slice(-262144)
 }
 return {feed,finish(status){feed('',status,true);return {tokens,problem:problem||(!terminal||!committed?{status:502,reason:'流式响应中断',retry:true}:null)}}}
}
