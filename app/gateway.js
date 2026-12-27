'use strict';
const native=window.Hub, $=s=>document.querySelector(s), day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const modes={smart:'智能调度',priority:'优先级',weighted:'加权分配',lowest_latency:'最低延迟',round_robin:'轮询'};
const initial=()=>({channels:[],policy:{mode:'smart',retries:2,threshold:2,cool:30,rules:[]},keys:[],logs:[],active:false});
let state=initial(),online=false,locked=false,revision=0;
const pending=new Map(),limits=new Map(),cursors=new Map(),weights=new Map(),checking=new Set();
const rnd=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
const hash=async s=>native?.digest?native.digest(s):btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))));
function save(){
 if(locked)throw Error('加密配置未解锁');
 if(native&&!native.save(JSON.stringify(state))){toast('保存失败，请检查可用存储空间');return false}
 revision++;if(typeof updateSchedule==='function')updateSchedule();return true
}
function boot(){
 if(!native)return;
 try{
  const s=native.load();if(s===null)throw Error();
  if(s)state=JSON.parse(s);
  upgrade();
  if(state.active&&native.startHub)online=native.startHub();
 }catch(e){locked=true}
}
function toggle(){
 if(online){if(typeof closeAuth==='function')closeAuth();native.stopHub();online=false}
 else if(native){online=native.startHub();if(!online)return toast('端口 4174 不可用，请关闭占用它的服务')}
 else return toast('请在桌面应用中启动网关');
 state.active=online;save();render()
}
// Only allow generic network categories across the JS boundary. No raw exception text or upstream body.
function transportError(kind,stage){
 const category=kind==='UnknownHostException'?'dns':
  /SSL|Certificate|CertPath|CertVerification/.test(kind||'')?'tls':
  /SocketTimeout|TimeoutException|InterruptedIOException/.test(kind||'')?'timeout':
  /NoRouteToHost|ConnectException|PortUnreachable/.test(kind||'')?'connect':
  /EOFException|SocketException|StreamReset|ConnectionShutdown/.test(kind||'')?'reset':
  /ProtocolException|ZipException/.test(kind||'')?'protocol':
  stage==='setup'?'setup':'network';
 const messages={dns:'域名解析失败，请检查网络或 DNS',tls:'TLS 连接或证书验证失败',timeout:stage==='read'?'读取响应超时':'连接或等待响应超时',
 connect:'无法连接到站点',reset:'连接被中断',protocol:'响应格式或压缩异常',setup:'请求参数异常，请检查地址和密钥',network:'网络连接失败'};
 return Object.assign(Error(messages[category]),{network:category,transient:!['tls','setup','protocol'].includes(category)})
}

function request(c,path,body,account=false,chunk,options={}){
 if(c.oldURL)throw Error('请先更新站点地址');
 const base=cleanURL(c.url).replace(/\/v1$/i,''),id=rnd(),token=account?c.account:c.key;
 if(!token&&!options.public)throw Error(account?'请填写账户访问令牌':'请填写 API Key');
 if(!native)throw Error('需要桌面客户端');
 return new Promise((resolve,reject)=>{
  const job={resolve,reject,decoder:new TextDecoder(),text:'',code:0,chunk};
  pending.set(id,job);
  const auth=options.public?'':(options.raw?'':'Bearer ')+token;
  const url=options.url||base+path;
  if(new URL(url).origin!==(account?accountOrigin(c):new URL(base).origin)&&!options.public){pending.delete(id);reject(Error('目标域名与凭据不匹配'));return}
  const limit=Math.max(3,Math.min(180,Number(c.timeout)||30));
  const timeout=Math.round((chunk?limit:options.fresh?Math.min(limit,45):Math.min(limit,15))*1000);
  function arm(){
   clearTimeout(job.timer);
   job.timer=setTimeout(()=>{pending.delete(id);reject(transportError('SocketTimeoutException','connect'))},timeout*2+3500)
  }
  job.arm=arm;arm();
  try{native.fetch(JSON.stringify({id,url,auth,fresh:!!options.fresh,uid:account&&!options.public&&c.uid?c.uid:'',uidType:options.uidType||'',method:options.method||(body?'POST':'GET'),body:body?JSON.stringify(body):'',timeout}))}
  catch(e){clearTimeout(job.timer);pending.delete(id);reject(Error('无法发起连接'))}
 })
}
window.receive=e=>{
 if(e.type==='request'){handle(e);return}
 const p=pending.get(e.id);if(!p)return;p.arm();
 try{
  if(e.type==='status'){p.code=e.code;p.retryAfter=e.retryAfter||'';p.mime=(e.mime||'').toLowerCase();return}
  if(e.type==='error'){
   if(p.code>=400){clearTimeout(p.timer);pending.delete(e.id);p.resolve(p);return}
   throw transportError(e.kind,e.stage)
  }
  const s=e.type==='end'?p.decoder.decode():p.decoder.decode(Uint8Array.from(atob(e.data),v=>v.charCodeAt(0)),{stream:true});
  if(p.code>=400)p.text=(p.text+s).slice(0,32768);
  else if(p.chunk&&p.code>=200&&p.code<300&&p.mime.includes('event-stream')){if(s)p.chunk(s,p.code)}
  else if((p.text+=s).length>12000000)throw Error('响应过大');
  if(e.type==='end'){clearTimeout(p.timer);pending.delete(e.id);p.resolve(p)}
 }catch(err){clearTimeout(p.timer);pending.delete(e.id);p.reject(err)}
};
const active=c=>poolReady(c);
const match=(pattern,s)=>pattern.split('*').reduce((prev,t,i,all)=>{
 if(prev<0)return -1;
 const index=i===all.length-1&&i>0?s.length-t.length:s.indexOf(t,prev);
 return index<prev||!i&&index!==0||!s.startsWith(t,index)?-1:index+t.length
},0)===s.length;
function rank(model,preview=false){
 const rule=state.policy.rules.find(r=>match(r.model,model)),mode=rule?.mode||state.policy.mode;
 const list=state.channels.filter(c=>active(c)&&canServe(c,model));
 const score=c=>mode==='lowest_latency'?(c.latency??1e6):mode==='smart'?c.priority*1000+(c.latency??500)*.8-c.weight*8+(c.fail||0)*600:c.priority;
 list.sort((a,b)=>score(a)-score(b));
 const k=rule?.model||'';
 if(mode==='round_robin'&&list.length){
  const i=cursors.get(k)||0;list.push(...list.splice(0,i%list.length));if(!preview)cursors.set(k,i+1)
 }
 if(mode==='weighted'&&list.length){
  const same=list.filter(c=>c.priority===list[0].priority),w=c=>(weights.get(k+':'+c.id)||0)+c.weight;
  const chosen=same.reduce((a,b)=>w(a)>=w(b)?a:b),sum=same.reduce((n,c)=>n+c.weight,0);
  if(!preview)for(const c of same)weights.set(k+':'+c.id,w(c)-(c===chosen?sum:0));
  list.unshift(...list.splice(list.indexOf(chosen),1))
 }
 if(rule?.first)list.sort((a,b)=>Number(b.id===rule.first)-Number(a.id===rule.first));
 return {list,mode}
}
function record(log){
 state.logs.unshift({time:Date.now(),...log});state.logs.length=Math.min(300,state.logs.length);
 save();if(typeof refreshUI==='function')refreshUI()
}
function health(c,ok,ms){
 if(ok){c.latency=Math.round(c.latency?c.latency*.7+ms*.3:ms);c.fail=0;if(c.coolReason!=='限流冷却'||!(c.until>Date.now())){c.until=0;delete c.coolReason}}
 else{c.fail=(c.fail||0)+1;if(c.fail>=state.policy.threshold)c.until=Date.now()+1000*state.policy.cool}
}
const good=code=>code>=200&&code<300;
function usage(data){
 const u=data?.usage||data?.response?.usage;
 if(!u||[u.total_tokens,u.input_tokens,u.prompt_tokens,u.output_tokens,u.completion_tokens].every(v=>v==null))return null;
 const n=u.total_tokens??((u.input_tokens??u.prompt_tokens??0)+(u.output_tokens??u.completion_tokens??0));
 return Number.isSafeInteger(n)&&n>=0?n:null
}
async function handle({id,head,body}){
 let started=false,done=false;
 function send(s,last){if(done)return;done=last;if(!native.send(id,s,last))throw Error('客户端已断开')}
 function header(code,type){return 'HTTP/1.1 '+code+(good(code)?' OK':' Error')+'\r\nContent-Type: '+type+'; charset=utf-8\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n'}
 function reply(code,data){send(header(code,'application/json')+(typeof data==='string'?data:JSON.stringify(data)),true)}
 function error(code,message){reply(code,{error:{message,type:'gateway_error'}})}
 try{
  const lines=head.split('\r\n'),[method,path]=lines.shift().split(' ');
  if(method==='GET'&&path?.startsWith('/oauth/openrouter?')&&typeof acceptRouter==='function')return await acceptRouter(path,head,send);
  if(!online)return error(503,'网关已暂停');
  if(lines.some(l=>/^transfer-encoding:/i.test(l)))return error(400,'请使用 Content-Length');
  const token=lines.find(l=>/^authorization:\s*Bearer\s+/i.test(l))?.replace(/^authorization:\s*Bearer\s+/i,'').trim();
  const digest=token?await hash(token):'',key=state.keys.find(k=>k.enabled&&k.hash===digest);
  if(!key)return error(401,'无效的网关密钥');
  const now=Date.now(),hist=(limits.get(key.hash)||[]).filter(t=>now-t<60000);
  if(hist.length>=key.rpm)return error(429,'超过每分钟请求限制');
  limits.set(key.hash,[...hist,now]);key.count++;key.last=now;
  if(method==='GET'&&path==='/v1/models'){
   save();const names=new Set(state.channels.filter(c=>active(c)&&!c.demo).flatMap(c=>[...c.models,...Object.keys(c.map)]).filter(m=>!m.includes('*')));
   return reply(200,{object:'list',data:Array.from(names,id=>({id,object:'model',owned_by:'alapi-hub'}))})
  }
  if(method!=='POST'||!['/v1/chat/completions','/v1/responses'].includes(path))return error(404,'未知接口');
  let input;try{input=JSON.parse(body)}catch{return error(400,'请发送 JSON 请求体')}
  const model=input?.model;if(typeof model!=='string'||!model.trim()||model.length>180)return error(400,'缺少有效的模型名称');
  const {list,mode}=rank(model),attempts=[];
  let code=503,note=reasonUnavailable(model),retries=0;
  for(const c of list){
   if(!active(c)||!state.channels.includes(c))continue;
   if(attempts.length&&(!state.policy.retries||retries>state.policy.retries))break;
   const start=Date.now();let r,err=null,tokens=null;
   const sse=upstreamStream((s,status)=>{
    if(!started){started=true;send(header(status,'text/event-stream'),false)}
    send(s,false)
   });
   try{
    r=await request(c,path,{...input,model:Object.prototype.hasOwnProperty.call(c.map,model)?c.map[model]:model},false,sse.feed);
    code=r.code;
    if(good(code)&&r.mime.includes('event-stream')){
     const result=sse.finish(code);tokens=result.tokens;err=result.problem
    }else{
     let data;
     try{data=JSON.parse(r.text)}catch{}
     if(!good(code)||responseFailure(data))err=failInfo(code,data??(r.text.trimStart().startsWith('<')?'':r.text.slice(0,900)));
     else if(!data||typeof data!=='object')err={status:502,reason:'响应无效',retry:true};
     else tokens=usage(data)
    }
   }catch(e){
    err={status:502,reason:started?'流式响应中断':'连接失败或超时',retry:true}
   }
   const ms=Date.now()-start;
   if(err){
    code=err.status;note=err.reason;blockAttempt(c,err,r,ms);
    if(err.kind!=='quota'&&err.kind!=='auth')retries++
   }else{
    note='';health(c,true,ms);bookLocal(c,tokens)
   }
   attempts.push({name:c.name,code,ms,why:note,source:r?.code||0});
   if(!err||started||!err.retry){
    record({model,path,mode,attempts,ms:Date.now()-now,tokens,code,note,stream:started,channelId:c.id});
    if(started)return send('',true);
    if(!err)return reply(code,r.text);
    return error(code,note)
   }
  }
  record({model,path,mode,attempts,ms:Date.now()-now,tokens:null,code,note});error(code,note)
 }catch(e){if(!done)try{if(started)send('',true);else error(500,'处理请求失败')}catch{}}
}
