'use strict';
let sweepPromise=null,scheduleAvailable=null,scheduled=null;
function related(a,b){
 return a===b||!!(a.account&&b.account&&accountOrigin(a)===accountOrigin(b)&&
  (a.account===b.account||a.uid&&a.uid===b.uid))
}
function authorizedDaily(c){
 return !!(state.autoSign&&c.enabled&&!c.oldURL&&c.account&&!profile(c).manualClaim&&c.daily!==false&&
  (signPlan(c)||c.status?.sign===false&&c.status.at<Date.now()-21600000))
}
function updateSchedule(){
 if(locked||!native?.schedule)return;
 const enabled=state.channels.some(authorizedDaily);
 if(enabled===scheduled)return;
 try{scheduleAvailable=!!native.schedule(enabled);scheduled=scheduleAvailable?enabled:null}
 catch{scheduleAvailable=false}
}
function autoDue(c,today=day()){
 return authorizedDaily(c)&&c.checked!==today&&(!c.autoCheck||day(new Date(c.autoCheck))!==today||c.autoCheck<=Date.now()-3600000)
}
function markSigned(c){
 const stamp=day();
 for(const a of state.channels.filter(x=>related(x,c))){
  a.checked=stamp;a.signError='';
  if(a!==c)a.refreshed=0
 }
}
async function withSignLock(c,fn){
 const twin=signing.find(x=>related(x.c,c));
 if(twin){
  try{await twin.task}catch{}
  if(c.checked===day())return '今日已签到';
  throw Error('相同账号已请求签到，请稍后同步')
 }
 const item={c,task:Promise.resolve().then(fn)};
 signing.push(item);
 try{const result=await item.task;if(c.checked===day())markSigned(c);return result}
 finally{signing.splice(signing.indexOf(item),1)}
}
const signing=[];
async function dailySweep(){
 if(locked||!native||!state.autoSign)return;
 if(sweepPromise)return sweepPromise;
 sweepPromise=(async()=>{
  const today=day(),items=[];
  for(const c of state.channels){
   if(!autoDue(c,today)||items.some(x=>related(x,c)))continue;
   const done=state.channels.some(x=>x.checked===today&&related(x,c));
   if(done){markSigned(c);continue}
   items.push(c)
  }
  if(!items.length)return;
  await Promise.all(items.map(c=>run(c,'daily')));
  const refresh=state.channels.filter(c=>c.enabled&&c.checked===today&&!items.includes(c)&&items.some(x=>related(x,c))&&(!c.refreshed||poolReason(c)==='额度不足'));
  await Promise.all(refresh.map(c=>run(c,'auto')));
  state.sweepAt=Date.now();save();refreshUI()
 })();
 try{await sweepPromise}finally{sweepPromise=null}
}
window.jobSweep=async ticket=>{
 try{await dailySweep()}
 finally{native?.endJob?.(ticket)}
};
