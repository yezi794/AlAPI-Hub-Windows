'use strict';
// No credentials or session tokens in command-line arguments, URLs or browser storage.
(()=>{
 const host=window.chrome?.webview?.hostObjects?.sync?.desktop;
 if(!host)return;
 const call=(op,data='')=>host.Call(op,data);
 const mode=call('mode');
 window.Hub=Object.freeze({
  mode,load:()=>{const s=call('load');return s==='!'?null:s},save:s=>call('save',s)==='1',
  startHub:()=>call('start')==='1',stopHub:()=>call('stop'),
  fetch:s=>call('fetch',s),send:(id,text,last)=>call('send',JSON.stringify({id,text,last}))==='1',
  browse:url=>call('open',url)==='1',clip:s=>call('clip',String(s))==='1',
  digest:s=>call('hash',s),minimize:()=>call('minimize'),install:()=>call('install')
 });
 chrome.webview.addEventListener('message',ev=>{
  const m=ev.data;
  if(m.type==='resume'||m.type==='focus'){
   if(m.type==='focus'&&typeof returnFromClaim!=='undefined'&&returnFromClaim&&!document.hidden)document.dispatchEvent(new Event('visibilitychange'));
   else window.resumeHub?.();
   return
  }
  if(m.type==='smoke'&&mode==='test'){
   let stage='catalog';
   try{
    if(locked||state.channels.length||catalog.length!==46||document.querySelectorAll('#directory .site').length!==46)throw Error();
    stage='save';if(!native.save(JSON.stringify(state)))throw Error();
    stage='load';if(JSON.parse(native.load()).channels.length)throw Error();
    stage='digest';if(native.digest('test').length!==44||rnd().length!==48)throw Error();
    for(let i=0;i<5;i++){stage="tab-"+i;go(i);if(!document.querySelector('main').textContent.trim())throw Error()}
    stage='openminds';go(0);connect(siteBy('openminds'));if(document.querySelector('#connect [name=url]').value!=='https://openminds.one/v1')throw Error();
    closeSheet();stage='bulk';importForm();if(!document.querySelector('#import textarea'))throw Error();
    closeSheet();call('test','ok')
   }catch(e){call('test',stage+' '+e.name+' '+e.message.slice(0,80))}
   return
  }
  receive(m)
 });
 window.addEventListener('DOMContentLoaded',()=>{
  if(!document.querySelector('main').textContent.trim())return;
  call('ready')
 });
})();
