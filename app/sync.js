'use strict';
const busy=new Map(),queue=[],MAX_PARALLEL=3;
let workers=0,bulk=null;
function upgrade(){
 state.favorites??=[];state.autoSync??=true;state.autoSign??=true;
 for(const c of state.channels){
  c.days??={};c.models??=[];c.map??={};
  if(!c.sync212){
   if([c.modelError,c.billError].includes('网络异常或超时'))c.refreshed=0;
   c.sync212=true
  }
  if(c.wallet&&emptyCredit(c.wallet)&&!c.hold)funding(c,c.wallet);
  const migrating=!c.modelMode;
  if(!c.modelMode)c.modelMode=c.models.length&&c.models.join(',')!=='*'?'manual':'auto';
  if(c.modelMode==='auto'&&c.models.join(',')==='*')c.models=[];
  if(c.modelMode==='auto'&&!c.available&&c.models.length)c.available=c.models.slice();
  try{c.url=cleanURL(c.url)}catch{
   // Keep unsupported legacy endpoints disabled until the user supplies a new address.
   c.oldURL=c.url;c.url='https://legacy.invalid/v1';c.enabled=false;
   c.modelError='请编辑站点，更新旧地址和密钥'
  }
  if(migrating&&c.account&&accountOrigin(c)!==new URL(c.url).origin){
   c.account=c.uid='';c.authError='账户接口域名已变更，请重新授权'
  }
  if(c.quota!=null&&!c.wallet)c.wallet={n:c.quota,unit:'额度',scope:'旧版缓存',at:c.synced||0};
  delete c.quota
 }
}
function digestDay(c,k=day()){
 c.days??={};
 const d=c.days[k]??={hits:0,local:0,unknown:0};
 for(const key of Object.keys(c.days).sort().reverse().slice(90))delete c.days[key];
 return d
}
function bookLocal(c,tokens){
 if(!state.channels.includes(c))return;
 const d=digestDay(c);d.hits++;if(tokens==null)d.unknown++;else d.local+=tokens;
 c.lastCall=Date.now()
}
const finite=v=>((typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(+v))?+v:null;
const valNum=(...values)=>values.map(finite).find(x=>x!=null)??null;
function money(n,unit='额度',scope='账户'){
 return finite(n)==null?null:{n:+n,unit,scope}
}
function units(c,raw,scope='账户'){
 if(finite(raw)==null)return null;
 const s=c.status||{},kind=profile(c).kind;
 if(kind==='dmx')return money(raw/500000,'CNY',scope);
 if(kind==='yi')return money(raw/500000,'USD',scope);
 if(s.factor>0&&s.currency==='USD')return money(raw/s.factor,'USD',scope);
 if(s.factor>0&&s.currency==='CNY'&&s.rate>0)return money(raw/s.factor*s.rate,'CNY',scope);
 return money(raw,'额度',scope)
}
function stampWallet(c,m,used=null){
 if(!m||currentSync.has(c)&&!stillCurrent(c))return false;
 const at=Date.now();
 c.wallet={...m,at};delete c.billError;
 funding(c,m,billStart.get(c)??at);
 if(used&&used.n>=0){
  const d=digestDay(c),sig=used.unit+'|'+used.scope;
  if(!d.baseline||d.baseline.sig!==sig||used.n<d.baseline.n){d.baseline={sig,n:used.n,at};delete d.delta}
  else if(at>d.baseline.at)d.delta={...used,n:used.n-d.baseline.n,from:d.baseline.at,at}
 }
 if(currentSync.has(c)&&stillCurrent(c)){
  save();if(typeof refreshUI==='function')refreshUI()
 }
 return true
}
function report(c,m,tokens=null,hits=null,stamp=day()){
 const d=digestDay(c,stamp);
 if(m)d.spend={...m,at:Date.now()};
 if(finite(tokens)!=null&&+tokens>=0)d.remote=+tokens;
 if(finite(hits)!=null&&+hits>=0)d.calls=+hits
}
const shortError=e=>e?.status?({301:'站点要求跳转，请核对 API 地址',302:'被重定向，请核对 API 地址',307:'需要重定向，请核对接口',308:'需要重定向，请核对接口',401:'401 认证失败，请检查密钥或授权',403:'403 权限不足或需网页验证',404:'站点未开放此接口',405:'不支持此查询方式',408:'站点响应超时',429:'429 请求过于频繁，请稍后同步'}[e.status]||'HTTP '+e.status):e?.message||'连接失败';
function authError(p){
 const s=String(p?.message||p?.error?.message||p?.msg||'');
 return /turnstile|captcha|人机|验证码/i.test(s)?'请在官网完成验证':/user.id|用户.?ID|new.api.user/i.test(s)?'请补充账户用户 ID':/登录|token|unauthor|权限|令牌/i.test(s)?'请检查账户授权':'站点未接受请求'
}
const altPath=e=>[301,307,308,404,405].includes(e?.status);
const waitSync=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Ignore outstanding GETs if an account was removed, replaced or edited mid-flight.
const currentSync=new WeakMap();
function stillCurrent(c){
 const tick=currentSync.get(c);
 return state.channels.includes(c)&&(!tick||tick.id===c.id&&tick.key===c.key&&tick.url===c.url&&tick.account===c.account)
}
async function json(c,path,options={}){
 const tick=currentSync.get(c);
 const valid=()=>!tick||(currentSync.get(c)===tick&&stillCurrent(c));
 const {account=false,body=null}=options;
 const base=account||options.public?accountOrigin(c):cleanURL(c.url).replace(/\/v1$/i,'');
 const opts={...options,uidType:profile(c).kind,url:base+path};
 // A single extra GET on the original URL only. No retries of sign-in, claims or generation.
 const repeat=!body&&!options.public&&(!options.method||options.method==='GET')&&!options.noRetry&&
  !/\/(?:checkin|check_in|claim|perks|log)(?:\/|\?|$)/.test(path);
 let r;
 for(let n=0;n<2;n++){
  try{
   if(!valid())throw Error('已取消同步');
   r=await request(c,path,body,account,null,{...opts,fresh:n>0});
   if(!valid())throw Error('已取消同步');
   if(!good(r.code))throw Object.assign(Error('HTTP '+r.code),{status:r.code,transient:[408,502,503,504].includes(r.code)&&!r.retryAfter});
   break
  }catch(e){
   if(!repeat||n||!e.transient)throw e;
   await waitSync(e.network==='dns'?850:380);
   if(!valid()||!state.channels.includes(c))throw Error('站点已变更，请重新同步')
  }
 }
 let p;
 try{p=JSON.parse(r.text.replace(/^\uFEFF/,'').trim())}
 catch{throw Error(/^\s*</.test(r.text)?'返回了网页，请检查接口地址或官网验证':'未收到有效 JSON 数据')}
 if(!p||typeof p!=='object')throw Error('缺少有效数据');
 if(p.success===false||p.error||p.code!=null&&p.code!==true&&!['0','200','success','SUCCESS'].includes(String(p.code))&&!Array.isArray(p.data))throw Error(authError(p));
 return p
}
const read=async(...args)=>{const p=await json(...args);return p.data??p};
async function eitherPath(c,path,alt,options={}){
 try{return await read(c,path,options)}
 catch(e){
  if(!altPath(e)&&!(path.includes('?')&&[400,422].includes(e.status)))throw e;
  return read(c,alt,{...options,noRetry:true})
 }
}
function modelRows(p){
 for(let depth=0;p&&depth<5;depth++){
  if(Array.isArray(p))return p;
  if(typeof p!=='object')break;
  const m=p.models??p.items??p.list??p.data??p.result??p.results;
  if(!m)break;
  if(p.models===m&&!Array.isArray(m)&&typeof m==='object'&&!['data','models','items','list'].some(k=>k in m)){
   const entries=Object.entries(m);
   if(entries.length&&entries.every(([,x])=>x&&typeof x==='object'&&!Array.isArray(x)))return entries.map(([name,x])=>({...x,id:x.id||x.model_id||name}))
  }
  p=m
 }
 return null
}
function modelIds(c,rows){
 const ids=rows.map(x=>typeof x==='string'?x:[x?.id,x?.model_id,x?.modelId,x?.model,x?.slug,x?.name].find(v=>typeof v==='string'&&v.trim()));
 const secrets=[c.key,c.account].filter(Boolean);
 return [...new Set(ids.filter(x=>typeof x==='string').map(x=>x.trim())
 .filter(x=>x&&x.length<=300&&!/[\x00-\x1F\x7F<>*]/.test(x)&&!/^sk-[a-z0-9_-]{16,}$/i.test(x)&&!secrets.some(k=>x.includes(k))))]
}
function suggestedModels(c){
 const s=profile(c),examples=s.id==='jarvis'?['gpt-6.1-sol','gpt-6.3-astra','gpt-6-astra']:s.id==='openminds'?['gpt-6.1-sol','gpt-6-astra']:[];
 return modelIds(c,[...(c.recentModels||[]),...examples]).slice(0,12)
}
async function models(c){
 const t=Date.now(),tick=currentSync.get(c);c.modelAttempt=t;
 try{
  const p=await eitherPath(c,'/v1/models','/v1/models/'),rows=modelRows(p);
  if(!stillCurrent(c)||tick!==currentSync.get(c))return false;
  if(!rows)throw Error('响应中没有模型列表');
  const list=modelIds(c,rows);
  if(!list.length){
   if(!rows.length){
    c.emptyModels=true;
    if(c.modelMode!=='manual')c.models=[];
    throw Error('站点返回空列表，请核对密钥分组')
   }
   throw Error('没有可识别的模型 ID')
  }
  c.available=list;delete c.emptyModels;
  if(c.modelMode!=='manual')c.models=list;
  c.modelTime=Date.now();c.ping=Date.now()-t;
  if(c.authBlock&&t>c.authBlock)delete c.authBlock;
  c.modelError='';return true
 }catch(e){
  if(!stillCurrent(c)||tick!==currentSync.get(c))return false;
  c.modelError=shortError(e);
  if(e.status===401&&!c.authBlock)c.authBlock=Date.now();
  return false
 }finally{
  if(stillCurrent(c)&&tick===currentSync.get(c)){
   if(!c.modelError||c.emptyModels||c.authBlock)save();
   if(typeof refreshUI==='function')refreshUI()
  }
 }
}
async function detect(c,force=false){
 const type=profile(c).kind;
 if(!['auto','new','dmx','sub'].includes(type)||profile(c).signType||c.protocol==='sub'&&!force)return;
 if(!force&&c.status?.at>Date.now()-6*3600000)return;
 try{
  const p=await read(c,'/api/status',{public:true});
  if(!['system_name','quota_per_unit','checkin_enabled','check_in_enabled','enable_checkin'].some(k=>k in p))return;
  const flag=p.checkin_enabled??p.enable_checkin??p.check_in_enabled;
  c.status={at:Date.now(),factor:finite(p.quota_per_unit),currency:String(p.quota_display_type||'').toUpperCase().slice(0,10),rate:finite(p.usd_exchange_rate),challenge:p.turnstile_check===true,style:'check_in_enabled' in p&&!('checkin_enabled' in p)?'velo':'new',sign:typeof flag==='boolean'?flag:null}
 }catch{}
}
function dateRange(){
 const d=new Date(),now=Math.floor(d.getTime()/1000),key=day(d);d.setHours(0,0,0,0);
 return {key,from:d.getTime()/1000,now}
}
async function accountBill(c){
 const s=profile(c),type=s.kind;
 if(!c.account)return false;
 const range=dateRange();
 if(type==='comet'){
  const d=await read(c,'/api/user/self/stats',{account:true,raw:true});
  return stampWallet(c,money(d.balance,'USD'))
 }
 if(s.signType||c.protocol==='sub'||type==='sub'&&c.protocol!=='new'){
  const p=await read(c,'/api/v1/auth/me',{account:true});
  return stampWallet(c,accountAmount(p))
 }
 const p=await read(c,'/api/user/self',{account:true});
 if(p.id&&c.uid&&String(p.id)!==c.uid)throw Error('用户 ID 与授权不一致');
 if(!c.uid&&/^\d+$/.test(String(p.id)))c.uid=String(p.id);
 const ok=stampWallet(c,units(c,p.quota),units(c,p.used_quota));
 if(ok){
  try{
   const q=await read(c,'/api/log/self/stat?type=2&start_timestamp='+range.from+'&end_timestamp='+range.now,{account:true});
   if(finite(q.quota)!=null)report(c,units(c,q.quota,'账户'),null,null,range.key)
  }catch{}
 }
 return ok
}
async function tokenLog(c){
 // Only current New API endpoints that accept the read-only Bearer header.
 const r=dateRange(),rows=await read(c,'/api/log/token');
 if(!Array.isArray(rows)||!rows.length)return;
 let tokens=0,quota=0,requests=0,earlier=false,hasTokens=true;
 for(const row of rows){
  const at=finite(row?.created_at);
  if(!at||at>r.now+300)return;
  if(at<r.from){earlier=true;continue}
  if(Number(row.type)!==2)continue;
  if(finite(row.quota)==null||+row.quota<0)return;
  quota+=+row.quota;requests++;
  const n=usage({usage:row});if(n==null)hasTokens=false;else tokens+=n
 }
 if(!requests)return;
 const d=digestDay(c,r.key);
 if(d.spend?.scope==='账户')return;
 const m=units(c,quota,'密钥');m.partial=!earlier;
 report(c,m,hasTokens?tokens:null,requests,r.key)
}
function remainingValue(total,used){
 total=finite(total);used=finite(used);
 return total!=null&&total>=0&&used!=null&&used>=0?total-used:null
}
function keyQuota(c,d){
 if(d?.unlimited_quota===true||d?.unlimited_quota===1||d?.unlimited_quota==='true')return {unlimited:true,scope:'密钥'};
 const left=valNum(d?.total_available,d?.remain_quota,d?.remaining_quota,remainingValue(d?.total_granted,d?.total_used));
 return units(c,left,'密钥')
}
const readQuota=c=>eitherPath(c,'/api/usage/token/','/api/usage/token');
async function tokenBill(c){
 const d=await readQuota(c),m=keyQuota(c,d);
 if(!m)return false;
 c.protocol='new';
 const used=units(c,valNum(d.total_used,d.used_quota),'密钥');
 let ok=false;
 if(m.unlimited){
  funding(c,m,billStart.get(c));
  try{ok=await panelBill(c)}catch{}
 }
 if(!ok)ok=stampWallet(c,m,used);
 if(ok)try{await tokenLog(c)}catch{}
 return ok
}
function walletUnit(raw){
 const unit=String(raw??'').trim().toUpperCase();
 if(!unit||['USD','$','US$'].includes(unit))return 'USD';
 if(['CNY','RMB','¥'].includes(unit))return 'CNY';
 if(['TOKEN','TOKENS'].includes(unit))return 'Token';
 if(['POINTS','POINT'].includes(unit))return '积分';
 return '额度'
}
function accountAmount(p){
 const b=p?.balance;
 return money(valNum(b,b?.available,b?.remaining,p?.balance_usd,p?.user?.balance),walletUnit(b?.currency??b?.unit??p?.currency??p?.unit))
}
function planBalance(p){
 const sub=p.subscription;
 const remaining=valNum(sub.remaining,sub.remaining_usd,p.remaining);
 if(remaining===-1)return {unlimited:true,scope:'订阅'};
 if(remaining!=null)return money(remaining,sub.remaining_usd!=null?'USD':walletUnit(sub.unit??p.unit),'订阅');
 const caps=[];
 for(const k of ['daily','weekly','monthly']){
  const limit=finite(sub[k+'_limit_usd']);
  if(limit==null||limit<=0)continue;
  const n=remainingValue(limit,sub[k+'_usage_usd']);
  if(n==null)return null;
  caps.push(n)
 }
 return caps.length?money(Math.max(0,Math.min(...caps)),'USD','订阅'):null
}
async function subBill(c){
 const p=await eitherPath(c,'/v1/usage?days=7','/v1/usage');
 if(!p||!(p.usage||p.quota||p.subscription||p.mode||finite(p.remaining)!=null||accountAmount(p)))return false;
 c.protocol='sub';
 const sub=p.subscription&&typeof p.subscription==='object'?p.subscription:null,q=p.quota||{};
 const unit=walletUnit(p.unit??p.currency);
 const key=p.mode==='quota_limited'||finite(q.remaining)!=null||(!sub&&finite(q.limit)!=null);
 let m=null;
 if(key)m=money(valNum(q.remaining,p.remaining,remainingValue(q.limit,q.used)),walletUnit(q.unit??p.unit??p.currency),'密钥');
 else if(sub)m=planBalance(p);
 else m=money(p.remaining,unit)||accountAmount(p);
 const today=p.usage?.today??p.today??{};
 const ok=stampWallet(c,m,money(p.usage?.total?.actual_cost,unit,'密钥'));
 const daily=Array.isArray(p.daily_usage)?p.daily_usage.slice(-8):[];
 const row=daily.find(o=>o?.date===day());
 report(c,sub&&finite(sub.daily_usage_usd)!=null?money(sub.daily_usage_usd,'USD','订阅'):money(valNum(today.actual_cost,today.cost,row?.actual_cost),unit,'密钥'),valNum(today.total_tokens,row?.total_tokens),valNum(today.requests,row?.requests));
 for(const item of daily){
  const k=item?.date;if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&k<day())report(c,money(item.actual_cost,unit,'密钥'),item.total_tokens,item.requests,k)
 }
 if(Array.isArray(p.model_stats))c.recentModels=modelIds(c,p.model_stats).slice(0,12);
 return ok
}

async function panelBill(c){
 const d=await read(c,'/dashboard/billing/subscription');
 const limit=finite(d.hard_limit_usd);
 if(limit==null||limit<0||limit>=1e8)return false;
 const u=await read(c,'/dashboard/billing/usage'),spent=finite(u.total_usage);
 if(spent==null||spent<0)return false;
 const unit=c.status?.currency==='CNY'?'CNY':c.status?.currency==='TOKENS'?'额度':'USD';
 return stampWallet(c,money(limit-spent/100,unit,'兼容计费'),money(spent/100,unit,'兼容计费'))
}
async function specialBill(c,type){
 const r=dateRange();
 if(type==='router'){
  let ok=false;
  try{
   const d=await read(c,'/v1/credits');
   if(finite(d.total_credits)!=null&&finite(d.total_usage)!=null)ok=stampWallet(c,money(d.total_credits-d.total_usage,'USD'),money(d.total_usage,'USD'))
  }catch{}
  try{
   const d=await read(c,'/v1/key');
   report(c,money(d.usage_daily,'USD','密钥'),null,null,r.key);
   if(!ok)ok=stampWallet(c,money(d.limit_remaining,'USD','密钥'),money(d.usage,'USD','密钥'))
  }catch(e){if(!ok)throw e}
  return ok
 }
 if(type==='mart'){
  let d,scope='账户';
  try{d=await read(c,'/v1/user/balance')}catch{scope='密钥';d=await read(c,'/v1/balance')}
  const ok=stampWallet(c,d.unlimited_quota?{unlimited:true,scope:'密钥'}:money(d.remain_balance,'USD',scope),money(d.used_balance,'USD',scope));
  try{
   const x=await read(c,'/v1/usage?start='+r.from+'&end='+(r.now+1)+'&group_by=date&scope='+(scope==='账户'?'account':'key'));
   const t=x.total||{};
   report(c,money(t.amount_usd,'USD',x.scope==='key'?'密钥':scope),usage({usage:t}),t.requests,r.key)
  }catch{}
  return ok
 }
 if(type==='chat'){
  const d=await read(c,'/v1/query/balance',{method:'POST',body:{}});
  if(finite(d.balanceTotal)==null||finite(d.balanceUsed)==null)return false;
  return stampWallet(c,money(d.balanceTotal-d.balanceUsed,'CA币'),money(d.balanceUsed,'CA币'))
 }
 if(type==='hao'){
  const d=await read(c,'/v1/user/balance');
  return stampWallet(c,money(d.balance,d.currency==='CNY'?'CNY':'USD'),money(d.used,d.currency==='CNY'?'CNY':'USD'))
 }
 if(type==='302')return stampWallet(c,money((await read(c,'/dashboard/balance')).balance,'USD'));
 if(type==='aiml')return stampWallet(c,money((await read(c,'/v2/billing')).current_balance,'USD'));
 if(type==='feather')return stampWallet(c,money((await read(c,'/credits/balance')).balance_usd,'USD'));
 return false
}
const billStart=new WeakMap();
async function billing(c){
 const start=Date.now();billStart.set(c,start);
 try{
  const ok=await queryBilling(c);
  if(c.account&&c.wallet?.scope==='账户'&&ok&&['new','auto'].includes(profile(c).kind)&&c.protocol!=='sub'){
   try{
    const m=keyQuota(c,await readQuota(c));
    if(m)funding(c,m,start)
   }catch{}
  }
  return ok
 }finally{billStart.delete(c)}
}
async function queryBilling(c){
 const type=profile(c).kind;
 const generic=['new','dmx','yi','auto','sub','comet'].includes(type);
 let ok=false,err='',accountOK=false;
 c.authError='';
 if(generic&&c.account&&(type!=='sub'||c.protocol==='new')&&!profile(c).signType&&c.protocol!=='sub'){
  try{ok=accountOK=await accountBill(c);if(!ok)c.authError='未返回账户余额'}catch(e){c.authError=shortError(e)}
 }
 if(!ok){
  // An explicitly selected API never falls through to a different protocol on denial.
  const preferred=type==='auto'?c.balanceMode:'';
  const tasks=preferred==='new'?[tokenBill]:preferred==='sub'?[subBill]:preferred==='panel'?[panelBill]:
    !generic?[()=>specialBill(c,type)]:type==='comet'||type==='yi'?[]:
    c.protocol==='sub'||profile(c).signType?[subBill]:
    !c.protocol&&!c.status&&type==='sub'?[subBill,tokenBill,panelBill]:
    c.protocol==='new'||type==='dmx'?[tokenBill,panelBill]:[tokenBill,subBill,panelBill];
  for(const task of tasks){
   if(currentSync.has(c)&&!stillCurrent(c))return false;
   try{if(await task(c)){ok=true;break}}catch(e){
    if(currentSync.has(c)&&!stillCurrent(c))return false;
    if(!err||!altPath(e))err=shortError(e);
    if(e.network||[429,401,403,408].includes(e.status)||e.status>=500)break
   }
  }
 }
 if(c.account&&!accountOK&&(c.protocol==='sub'||type==='sub'||profile(c).signType)){
  try{accountOK=await accountBill(c);ok=accountOK||ok}catch(e){c.authError=shortError(e)}
 }
 if(!ok){
  const restricted=!c.account&&generic&&(!err||['站点未开放此接口','不支持此查询方式','请检查账户授权','站点未接受请求'].includes(err));
  c.billError=c.authError||(restricted?'Key 未返回余额，可尝试账户授权':err||'站点未返回余额')
 }
 else delete c.billError;
 return ok
}
function signPlan(c){
 const site=profile(c),tz=encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Shanghai');
 if(site.signType==='jarvis')return ['/perks/api/status',null];
 if(site.signType==='openminds')return ['/claim/api/status','/claim/api/daily'];
 const base='/api/v1/',red=base+'redeem/checkin',us=base+'user/checkin';
 if(site.signType==='star')return [us+'?timezone='+tz,us];
 if(site.signType==='casa')return [red+'?timezone='+tz,red];
 if(site.signType==='fuli')return [red+'?month='+day().slice(0,7),red,{}];
 if(site.signType==='tool')return [base+'engagement/checkin/status',base+'engagement/checkin'];
 if(c.status?.sign===false)return null;
 if(c.status?.style==='velo')return ['/api/user/check_in_status','/api/user/check_in',{}];
 if(site.kind==='sub'&&c.protocol!=='new'||c.protocol==='sub')return [red+'/status',red];
 if(['new','auto','dmx'].includes(site.kind)||c.protocol==='new')return ['/api/user/checkin?month='+day().slice(0,7),'/api/user/checkin',{}];
 return null
}
async function signState(c,checkBalance=false){
 const plan=signPlan(c);if(!plan||!c.account)return null;
 const x=await read(c,plan[0],{account:true});
 if(x.enabled===false||x.checkin_enabled===false||x.admin_disabled===true)throw Error('站点未开放签到');
 const site=profile(c);
 if(site.claimURL){
  if(x.user?.banned===true||x.banned===true)throw Error('此账号不可领取，请到官网查看');
  if(x.turnstile_required===true||x.require_captcha===true)throw Error('请在官网完成验证');
  if(checkBalance&&site.signType==='openminds'&&finite(x.balance)!=null)stampWallet(c,money(x.balance,'USD'));
  const done=site.manualClaim?x.checkin?.done:x.claimed_today;
  if(typeof done!=='boolean')return null;
  if(done){
   c.checked=day();c.signError='';
   const n=finite(site.manualClaim?x.checkin?.amount:x.claimed_amount);
   if(n!=null&&n>=0)c.receipt={n,at:day()};
   return true
  }
  if(x.available===false||finite(x.available)===0||x.can_claim===false||x.eligible===false)throw Error('当前无可领额度，请到官网查看');
  return false
 }
 const already=x.stats?.checked_in_today??x.checked_in_today??x.checked_in??x.claimed_today??x.today_checked_in??x.is_checked_in??x.has_checked_in??x.today?.checked_in;
 if(already===true){c.checked=day();c.signError='';return true}
 if(x.can_checkin===false||x.eligible===false||x.tokens_met===false)throw Error('未满足签到条件');
 if(x.turnstile_required===true||x.require_captcha===true)throw Error('请在官网完成验证');
 return already===false?false:null
}
async function checkIn(c,auto=false){
 if(c.checked===day())return '今日已签到';
 if(!c.account)throw Error('需要账户授权');
 if(c.status?.sign===false&&auto&&c.status.at<Date.now()-21600000)delete c.status;
 await detect(c,auto);
 const plan=signPlan(c);
 if(!plan)throw Error('站点未开放兼容签到');
 if(!plan[1])throw Error('请在官网签到，返回后同步');
 let signed=null;
 try{signed=await signState(c)}catch(e){if(![404,405].includes(e.status))throw e}
 if(signed)return '今日已签到';
 if(profile(c).claimURL&&signed!==false)throw Error('领取状态未确认，请到官网查看');
 if(c.status?.challenge)throw Error('请在官网完成验证');
 if(!state.channels.includes(c)||!c.enabled)throw Error('该账号已暂停或移除');
 if(auto){
  if(!state.channels.includes(c)||!authorizedDaily(c))throw Error('自动签到已暂停');
  if(signed!==false)throw Error('签到状态不明确，请到官网确认');
  if(state.channels.some(a=>related(a,c)&&a.autoPosted===day()))throw Error('今天已提交过自动签到，请核对结果');
  c.autoPosted=day();
  if(!save()){delete c.autoPosted;throw Error('未保存签到记录，稍后重试')}
 }
 if(signed==null&&c.status?.sign!==true&&!profile(c).signType)throw Error('未确认签到接口，请前往官网');
 let reason='';
 try{
  const p=await json(c,plan[1],{account:true,method:'POST',body:plan[2]});
  const d=p.data??p;
  const declined=[d.success,d.checked_in_today,d.claimed_today,d.checked_in,d.stats?.checked_in_today].some(x=>x===false);
  if(profile(c).signType==='openminds'){
   if(!declined&&finite(d.amount)!=null&&+d.amount>0){
    c.checked=day();c.receipt={n:+d.amount,at:day()};c.signError='';
    return '已领取 '+d.amount+' 站内额度'
   }
  }else if(!declined&&(p.success===true||d.checked_in_today===true||d.claimed_today===true||d.checked_in===true||p.code===0&&d.reward!=null||d.checkin_date===day()&&finite(d.quota_awarded)!=null)){
   c.checked=day();c.signError='';return '签到成功'
  }
 }catch(e){reason=shortError(e)}
 try{if(await signState(c))return '今日已签到'}catch{}
 throw Error(reason||'签到待确认，请打开官网查看')
}
const pendingSign=c=>!!(c.enabled&&!c.oldURL&&c.account&&!profile(c).manualClaim&&c.checked!==day()&&signPlan(c)&&!c.status?.challenge&&!c.signError);
const signLabel=c=>c.checked===day()?'已签到':profile(c).manualClaim?'官网签到':profile(c).claimURL&&!c.account?'官网领取':!signPlan(c)?'官网查看':c.status?.challenge?'官网验证':!c.account?(c.status?.sign||profile(c).group==='sign'?'授权签到':'检查签到'):c.signError?'查看原因':'签到';
async function syncJob(c,action){
 if(!state.channels.includes(c))return '站点已移除';
 if(c.oldURL)return '请先编辑站点，更新旧地址和密钥';
 const begin=Date.now(),auto=action==='daily',isSign=action==='checkin'||auto;
 if(auto&&!autoDue(c))return '无需自动签到';
 if(auto)c.autoCheck=begin;
 let result,code=200,tick;
 const current=()=>stillCurrent(c)&&currentSync.get(c)===tick;
 try{
  if(isSign){
   result=await withSignLock(c,()=>checkIn(c,auto));c.signError='';save();
   await billing(c);if(!c.models.length||c.authBlock)await models(c)
  }else{
   tick={id:c.id,url:c.url,key:c.key,account:c.account};currentSync.set(c,tick);
   const modelPromise=models(c);
   await detect(c,action==='manual');
   if(!current())return '已取消同步';
   let [available,billed]=await Promise.all([modelPromise,billing(c).then(ok=>{
    if(!ok&&current()&&typeof refreshUI==='function')refreshUI();
    return ok
   })]);
   if(!current())return '已取消同步';
   c.refreshed=Date.now();
   if(c.account&&signPlan(c)&&(c.checked!==day()||!billed&&profile(c).signType==='openminds')){
    try{
     const known=await signState(c,!billed);if(known)markSigned(c);
     c.signError=known==null&&c.status?.sign!==true&&(!profile(c).signType||profile(c).claimURL)?'未确认签到接口，请前往官网':''
    }catch(e){c.signError=[404,405].includes(e.status)&&(c.status?.sign===true||profile(c).signType)?'':shortError(e)}
   }
   if(!current())return '已取消同步';
   billed=billed||!c.billError&&!!c.wallet;
   result=available?'已读取 '+c.available.length+' 个模型':'模型 · '+c.modelError;
   if(!available&&!billed&&c.modelError===c.billError)result='余额和模型 · '+c.modelError;
   else result+=' · '+(billed?'余额已同步':'余额 · '+c.billError);
   if(!available||!billed)code=available||billed?206:502
  }
 }catch(e){result=shortError(e);if(isSign)c.signError=result;code=e.status||502}
 finally{if(tick&&currentSync.get(c)===tick)currentSync.delete(c)}
 if(state.channels.includes(c))record({model:auto?'自动签到':isSign?'每日签到':'自动同步',action,channelId:c.id,code,ms:Date.now()-begin,note:result,attempts:[{name:c.name,code,ms:Date.now()-begin}]});
 return result
}
function pump(){
 while(workers<MAX_PARALLEL&&queue.length){
  const {c,action,resolve}=queue.shift();workers++;
  function complete(result){workers--;busy.delete(c.id);resolve(result);pump();refreshUI()}
  syncJob(c,action).then(complete,()=>complete('同步失败'))
 }
}
function run(c,action='manual'){
 const prev=busy.get(c.id);
 if(prev)return prev.action===action||!['checkin','daily'].includes(action)?prev.task:prev.task.then(()=>new Promise(resolve=>setTimeout(resolve,0))).then(()=>run(c,action));
 const task=new Promise(resolve=>queue.push({c,action,resolve}));busy.set(c.id,{action,task});pump();return task
}
async function batch(action,items=state.channels,quiet=false){
 if(bulk&&!quiet)return toast('上一次操作仍在进行');
 const sign=action==='checkin',arr=items.filter(c=>c.enabled&&(!sign||pendingSign(c)));
 if(!arr.length){if(!quiet)toast(sign?'暂无可直接签到的账户，请查看签到页':'请先接入或启用站点');return}
 const marker={sign,total:arr.length,done:0};if(!quiet)bulk=marker;
 const tasks=arr.map(c=>run(c,action).then(()=>marker.done++));refreshUI();
 await Promise.all(tasks);if(!quiet){bulk=null;
 const n=arr.filter(c=>sign?c.checked===day():!c.billError&&!c.modelError).length;
 toast((sign?'已签到 ':'完整同步 ')+n+' / '+arr.length+(n<arr.length?'，其余请查看站点详情':''))}
 refreshUI()
}
let seenDate=day();
window.resumeHub=()=>{
 if(locked||!native)return;
 if(seenDate!==day()){seenDate=day();refreshUI()}
 updateSchedule();if(!bulk)dailySweep().catch(()=>{});
 if(!state.autoSync||bulk)return;
 const targets=state.channels.filter(c=>!busy.has(c.id)&&c.enabled&&(Date.now()-(c.refreshed||0)>900000||day(new Date(c.refreshed||0))!==day()||c.lastCall>c.refreshed&&Date.now()-c.refreshed>60000||c.hold&&Date.now()-c.refreshed>300000));
 if(targets.length)batch('auto',targets,true)
};
