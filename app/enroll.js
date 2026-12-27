'use strict';
// Keep the verifier in memory only. No browser cookies or account passwords.
let authSession=null;
const callbackPath='/oauth/openrouter',callbackURI='http://localhost:4174'+callbackPath;
function closeAuth(){
 if(!authSession)return;
 clearTimeout(authSession.timer);authSession=null;
 if(!online)native.stopHub()
}
async function routerLogin(){
 if(!native)return toast('需要 Windows 客户端');
 const verifier=rnd()+rnd(),csrf=rnd(),challenge=(await hash(verifier)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 closeAuth();
 if(!online&&!native.startHub())return toast('回调端口 4174 不可用，请改用 Key 接入');
 const target=new URL('https://openrouter.ai/auth');
 for(const [k,v] of Object.entries({callback_url:callbackURI,state:csrf,code_challenge:challenge,code_challenge_method:'S256',key_label:'AlAPI Hub'}))target.searchParams.set(k,v);
 authSession={verifier,csrf,until:Date.now()+600000,timer:setTimeout(closeAuth,600000)};
 if(!native.browse(target.href)){closeAuth();return toast('请在下方使用 Key 接入')}
 toast('请在官网确认授权，完成后返回即可')
}
async function acceptRouter(path,head,send){
 function browser(ok,msg){
  const body='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AlAPI Hub</title><body style="font:16px system-ui;color:#25284a;margin:14vh 8%"><h2 style="color:#6745f1">AlAPI Hub</h2><h3>'+msg+'</h3><p>请返回桌面应用。</p></body></html>';
  send('HTTP/1.1 '+(ok?'200 OK':'400 Bad Request')+'\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src \'none\'; style-src \'unsafe-inline\'\r\nContent-Type: text/html; charset=utf-8\r\nConnection: close\r\n\r\n'+body,true)
 }
 const u=new URL(path,callbackURI),session=authSession;
 if(!session||Date.now()>session.until||u.pathname!==callbackPath||!/^Host:[ \t]*localhost:4174[ \t]*\r?$/im.test(head)||u.searchParams.get('state')!==session.csrf)return browser(false,'本次授权无效或已过期');
 const code=u.searchParams.get('code');if(!code||code.length>2048||session.used)return browser(false,'未收到有效授权码');
 session.used=true;
 let item;
 try{
  const c={url:siteBy('or').base,timeout:12};
  const result=await request(c,'/v1/auth/keys',{code,code_verifier:session.verifier,code_challenge_method:'S256'},false,null,{public:true});
  if(!good(result.code)||session!==authSession||locked)throw Error();
  const key=JSON.parse(result.text).key;
  if(typeof key!=='string'||key.length<8)throw Error();
  item=channelFrom({url:c.url,key});
  state.channels.unshift(item);
  if(!save()){state.channels.shift();item=null;throw Error()}
 }catch{item=null}
 try{browser(!!item,item?'授权完成，已加入账号池':'授权未完成，请重新接入')}
 finally{
  if(authSession===session)closeAuth();
  if(item){myQuery='';go(1);await run(item,'manual');toast('已加入 OpenRouter · '+(poolReason(item)||'可以使用'))}
  else toast('授权未完成，请重试或用 Key 接入')
 }
}
