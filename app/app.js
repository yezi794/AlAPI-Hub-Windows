'use strict';
const endpoint='http://127.0.0.1:4174/v1';
const html=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const act=(id,label,cls='',ic='')=>`<button type="button" class="${cls}" data-act="${html(id)}">${icons[ic]||''}${label}</button>`;
const icon=(id,ic,label,cls='')=>`<button type="button" aria-label="${label}" class="icon ${cls}" data-act="${html(id)}">${icons[ic]}</button>`;
const tag=(label,cls='')=>`<span class="tag ${cls}">${label}</span>`;
const title=(t,a='')=>`<div class="heading"><h2>${t}</h2>${a}</div>`;
const section=(t,a='')=>`<div class="row section"><h3>${t}</h3>${a}</div>`;
const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:6});
const time=t=>t?day(new Date(t)).slice(5).replace('-','/')+' '+new Date(t).toTimeString().slice(0,5):'未同步';
const when=t=>t?time(t):'暂无记录';
const tabs=['站点广场','账号池','每日签到','用量统计','本机网关'],navIcons=['Compass','Layers','CalendarCheck2','ChartColumn','Network'];
const findChannel=id=>state.channels.find(x=>x.id===id);
const tabGroups={all:'全部',welcome:'注册有礼',rated:'好评',sign:'可签到',platform:'常用',fav:'收藏'};
const host=url=>new URL(url).host.replace(/^www\./,'');
const amount=m=>!m?'—':m.unlimited?'不限额':m.unit==='USD'?'$'+fmt(m.n):m.unit==='CNY'?'¥'+fmt(m.n):fmt(m.n)+' '+html(m.unit);
const labels={new:'New API',sub:'Sub2API',auto:'自动识别',router:'OpenRouter',dmx:'DMXAPI',comet:'CometAPI',yi:'API易'};
const labelSite=c=>labels[c.protocol||profile(c).kind]||profile(c).name;
const spin=(busyNow=false)=>busyNow?'Loader2':'RefreshCw';
let page=0,segment='all',filter='all',gatewayTab=0,searchText='',myQuery='',sheetName='',sheetId='',dirty=false,secret='',timer=null,signFilter='all',histStep=0;
function toast(t){clearTimeout(timer);$('#toast').textContent=t;$('#toast').className='show';timer=setTimeout(()=>$('#toast').className='',3100)}
function copy(s){if(native){if(native.clip(s)===false)return toast("无法访问剪贴板")}else navigator.clipboard?.writeText(s);toast('已复制')}
function openSheet(t,s,kind='',id=''){
 sheetName=kind;sheetId=id;
 $('#sheet').innerHTML=`<div class="grip"></div><div class="row sticky"><h2>${t}</h2>${icon('close','X','关闭')}</div>${s}`;
 $('#shade').hidden=false;document.body.classList.add('modal');$('#sheet').scrollTop=0
}
function closeSheet(){
 secret='';staged=[];sheetName=sheetId='';$('#sheet').innerHTML='';$('#shade').hidden=true;
 document.body.classList.remove('modal');if(dirty)render()
}
function go(n){closeSheet();page=n;render();window.scrollTo(0,0)}
window.goBack=()=>{if(!$('#shade').hidden)closeSheet();else if(page===4&&gatewayTab){gatewayTab=0;render()}else if(page!==(state.channels.length?1:0))go(state.channels.length?1:0);else native?.minimize()};
function render(){
 dirty=false;
 if(locked){$('main').innerHTML='<h2>本机数据未解锁</h2><p>请使用原 Windows 账户重新打开。已停止写入，原有数据不会被覆盖。</p>';return}
 $('#tools').innerHTML=icon('settings','Settings2','设置和使用说明','plain')+icon('quick','Plus','快速接入','solid');
 $('nav').innerHTML=tabs.map((t,i)=>act('go:'+i,`<span>${navIcons[i]&&icons[navIcons[i]]}${i===2&&state.channels.some(pendingSign)?'<i></i>':''}</span>`+t,page===i?'current':'')).join('');
 $('main').innerHTML=[discover,accounts,signatures,usagePage,gatewayPage][page]();
 document.body.dataset.page=String(page);
 $('#sideStatus').innerHTML=act('go:4','<i class="indicator '+(online?'active':'')+'"></i><span>网关'+(online?'运行中':'已暂停')+'</span>'+icons.ChevronRight,'sideGateway')+
 (native?.mode==='portable'?act('install','安装到本机','sideTool','Plus'):'')+act('settings','设置与帮助','sideTool','Settings2')+'<small>Windows · v2.1.2</small>';
 const chosen=$('.strip .on');if(chosen&&chosen.offsetLeft+chosen.clientWidth>chosen.parentElement.clientWidth)chosen.parentElement.scrollLeft=chosen.offsetLeft-40
}
function refreshUI(){
 if(locked)return;
 if($('#shade').hidden&&!document.querySelector('main input:focus'))render();
 else{dirty=true;if(sheetName==='detail'&&findChannel(sheetId)){const y=$('#sheet').scrollTop;details(findChannel(sheetId));$('#sheet').scrollTop=y}else if(sheetName==='models')fillModelSheet()}
}
function logo(s){
 const i=catalog.indexOf(s);
 const txt=({'9527':'97','top':'T','dui':'D','ling':'灵','wk':'悟','cy':'词','inai':'In','to':'T','or':'OR','302':'302','88':'88','xc':'星','share':'SL','aia':'A','km':'萌','chat':'C','casa':'鱼','vs':'维','qd':'钱','yd':'渡'})[s.id]||Array.from(s.name||'A')[0].toUpperCase();
 return `<span class="avatar a${i<0?5:i%9}">${html(txt)}</span>`
}
function illustration(){
 return `<svg aria-hidden="true" class="art" viewBox="0 0 182 154">
 <defs><linearGradient id="top" x1=".1" y1=".07" x2=".78" y2=".89"><stop stop-color="#fff"/><stop offset="1" stop-color="#d4ceff"/></linearGradient>
 <linearGradient id="middle"><stop stop-color="#a998fc"/><stop offset=".5" stop-color="#dfd8ff"/><stop offset="1" stop-color="#9183ee"/></linearGradient>
 <linearGradient id="edge"><stop stop-color="#b6acfb"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#aea1ff"/></linearGradient>
 <linearGradient id="bottom" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8772ff"/><stop offset="1" stop-color="#4e32d5"/></linearGradient>
 <path id="pad" d="M32 49Q24 45 32 40L85 13Q93 9 101 13L154 40Q162 45 154 49L101 78Q93 82 85 78Z"/>
 <path id="rim" d="M28 44v7q0 4 6 7l51 28q8 4 16 0l51-28q6-3 6-7v-7l-65 33z"/>
 <path id="spark" d="M0-11Q1-1 9 0Q1 1 0 11Q-1 1-9 0Q-1-1 0-11"/></defs>
 <g fill="none" stroke="#fafaff" stroke-width=".6" opacity=".27"><ellipse cx="92" cy="84" rx="105" ry="50" transform="rotate(-28 92 84)"/><ellipse cx="92" cy="82" rx="99" ry="45" transform="rotate(28 92 82)"/></g>
 <g transform="translate(0 50)"><use href="#rim" fill="#4933bb"/><use href="#pad" fill="url(#bottom)" stroke="#b3a8ff"/></g>
 <g transform="translate(0 28)"><use href="#rim" fill="#9383ff"/><use href="#pad" fill="url(#middle)" stroke="white"/></g>
 <g transform="translate(0 5)"><use href="#rim" fill="url(#edge)"/><use href="#pad" fill="url(#top)" stroke="white" stroke-width="1.5"/>
 <g transform="matrix(.97 -.50 1 .5 68 46)" fill="none" stroke="#6e55f5" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
 <circle cx="24" cy="10" r="11"/><path d="M16 18 -4 38 M7 27l7 7 M-3 37l6 6"/></g></g>
 <g fill="#fff"><use href="#spark" transform="translate(24 33)"/><use href="#spark" transform="translate(158 107) scale(.85)"/><circle cx="41" cy="116" r="3"/></g>
 <g fill="#c1fc90"><use href="#spark" transform="translate(141 19) scale(.8)"/><circle cx="161" cy="68" r="3"/></g></svg>`
}
const search=(id,v,placeholder)=>`<div class="search">${icons.Search}<input id="${id}" type="search" value="${html(v)}" placeholder="${placeholder}" autocomplete="off"></div>`;
function empty(heading,body='',button=''){return `<div class="box empty">${icons.Layers3}<h3>${heading}</h3><p>${body}</p>${button}</div>`}
function rating(s){
 if(s.claimURL)return tag(s.manualClaim?'官网签到':'每日领取','mint');
 return s.score?`<span class="rating">${icons.Star}${s.score.toFixed(1)} <small>· ${s.count} 评</small></span>`:s.group==='sign'?tag('签到记录','mint'):tag('聚合平台','violet')
}
const giftMark='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="3" y="8.5" width="18" height="4" rx="1.1"/><path d="M5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7M12 8.5V21M12 8.5C6.5 8.5 5 7.4 5 5.4a2.4 2.4 0 0 1 4.2-1.6C10.7 5.5 12 8.5 12 8.5Zm0 0c5.5 0 7-1.1 7-3.1a2.4 2.4 0 0 0-4.2-1.6C13.3 5.5 12 8.5 12 8.5Z"/></svg>';
function inGroup(s,id,fav){
 if(id==='welcome')return isWelcome(s);
 if(id==='fav')return fav.includes(s.id);
 return id==='all'||s.group===id
}
function benefitMatch(s,q){
 if(!q)return true;
 const b=benefitFor(s);
 const fold=v=>v.toLowerCase().replace(/[\s,，]+/g,'').replace(/￥/g,'¥');
 return fold([s.name,s.web,s.base,s.id,b.summary,b.detail,b.origin,isWelcome(s)?'注册有礼':''].join('|')).includes(fold(q))
}
function benefitStrip(s,active=true){
 const b=benefitFor(s);
 const mark=b.type==='unknown'?icons.CircleHelp:b.type==='conflict'?icons.AlertCircle:b.type==='daily'?icons.CalendarCheck:b.type==='off'?icons.Info:giftMark;
 const origin=b.origin==='待核实'?'':'<em>'+html(b.origin)+'</em>';
 const content=mark+'<span class="grow">'+html(b.summary)+'</span>'+origin;
 const cls='benefitStrip perk-'+b.type;
 return active?act('info:'+s.id,content+icons.ChevronRight,cls):'<div class="'+cls+'">'+content+'</div>'
}
function benefitPanel(s){
 const b=benefitFor(s);
 const label=b.origin==='待核实'?'去官网核对':b.origin==='官方'?'查看官方说明':'查看社区记录';
 const alt=b.type==='conflict'?'对照另一份说明':s.id==='xc'?'签到记录':s.id==='jarvis'?'签到页':'领取说明';
 const extra=b.second?act('benefitOther:'+s.id,alt+icons.ExternalLink,'link'):'';
 return '<section class="benefitPanel perk-'+b.type+'"><div class="row"><strong>福利与领取条件</strong><small>'+benefitDate+' 整理</small></div>'+
 benefitStrip(s,false)+'<p>'+html(b.detail)+'</p>'+
 (b.origin==='社区'?'<small>社区记录，活动和金额请向站点核实。</small>':'')+
 '<div class="benefitRefs">'+act('benefitRef:'+s.id,label+icons.ExternalLink,'link')+extra+'</div></section>'
}

function discover(){
 const fav=state.favorites||[];
 return `<div class="hero intro">${illustration()}<div class="overline"><span></span> ${catalog.length} 家中转站</div>
 <h1>接入你的 AI 服务</h1><p>粘贴 API Key，自动获取模型和可查询的额度</p>
 ${act('import','批量接入'+icons.ArrowRight,'white')}</div>
 ${section('站点广场','<div class="actions">'+act('sinan','司南查站','link','Radar')+act('source','收录说明'+icons.CircleHelp,'link')+'</div>')}
 ${search('site-search',searchText,'搜索站名、域名、福利或金额     Ctrl + K')}
 <div class="strip">${Object.entries(tabGroups).map(([id,t])=>act('group:'+id,t+' <span>'+(catalog.filter(s=>inGroup(s,id,fav)).length)+'</span>',id===segment?'on':'')).join('')}</div>
 <div id="directory">${siteList()}</div><p class="foot">收录于 2026.12.26 · 点福利查看领取条件和来源</p>`
}
function siteList(){
 const fav=state.favorites||[],q=searchText.trim().toLowerCase();
 const items=catalog.filter(s=>inGroup(s,segment,fav)&&benefitMatch(s,q));
 if(segment==='all'||segment==='sign')items.sort((a,b)=>Number(!!b.claimURL)-Number(!!a.claimURL));
 if(segment==='welcome')items.sort((a,b)=>benefitRank(a)-benefitRank(b));
 if(!items.length)return empty(segment==='fav'&&!q?'还没有收藏':'未找到匹配站点','你也可以直接粘贴 OpenAI 地址和 Key。',act('quick','添加自定义站点','solid','Plus'));
 const intro=segment==='welcome'?'<p class="welcomeHint">含注册赠额和需另行领取的新人福利。点开查看条件，实际奖励以到账为准。</p>':'';
 return intro+items.map(s=>{
  const linked=state.channels.filter(c=>cleanURL(c.url)===s.base);
  return `<article class="box site">
  <div class="row"><button class="identity" data-act="info:${s.id}">${logo(s)}<span class="grow"><b>${html(s.name)}</b><small>${host(s.web)}</small></span></button>
  ${icon('fav:'+s.id,'Bookmark',fav.includes(s.id)?'取消收藏':'收藏',fav.includes(s.id)?'marked':'mute')}</div>
  ${benefitStrip(s)}
  <div class="row site-actions">${rating(s)}<div class="actions">${act('join:'+s.id,(s.claimURL?'取 Key':'官网')+icons.ArrowUpRight,'bare')}${linked.length?act('detail:'+linked[0].id,'已接入','positive','Check'):act('connect:'+s.id,'接入','tint','Plus')}</div></div>
  </article>`
 }).join('')
}
let returnFromClaim=null;
function showClaimPage(s,c){
 if(!s?.claimURL)return;
 const choices=state.channels.filter(x=>!x.oldURL&&x.enabled&&x.url===s.base);
 const target=c||choices.find(x=>x.id===sheetId)||(choices.length===1?choices[0]:null);
 returnFromClaim=target&&target.enabled&&target.url===s.base?target:null;
 openExternal(s.claimURL)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden||!returnFromClaim)return;
 const target=returnFromClaim;returnFromClaim=null;
 if(state.autoSync&&!locked&&target.enabled&&state.channels.includes(target))run(target,'manual')
});
function publicSiteNotice(s){
 if(!s?.claimURL)return '';
 return '<div class="publicNote"><b>仅用于非敏感内容</b><br>请先核对站点数据条款。授权的请求和结果可能用于训练，勿发送私密代码、个人信息或其他密钥。'+(s.rules?act('rules:'+s.id,'站点数据条款'+icons.ExternalLink,'link'):'')+'</div>'
}
function siteInfo(s){
 openSheet('站点资料',`<div class="row">${logo(s)}<h3 class="grow">${html(s.name)}</h3>${rating(s)}</div>
 ${benefitPanel(s)}
 <p>${html(s.note)}</p>
 ${publicSiteNotice(s)}
 ${s.claimURL?act('claimPage:'+s.id,s.manualClaim?'去官网签到':'打开每日领取页','wide tint','CalendarCheck'):''}
 ${infoLine('官网',host(s.web),'web:'+s.id,'ArrowUpRight')}
 ${infoLine('Base URL',s.base,'base:'+s.id)}
 <p>${s.score?'用户评分 '+s.score+' / 5，共 '+s.count+' 条评价。'+(s.uptime==null?'该来源暂无在线率数据。':'公开监测在线率 '+s.uptime+'%，仅供参考。')+(s.count<10?'样本较少，请谨慎参考。':''):s.claimURL?'请用官网提供的 API Key 接入。':s.group==='sign'?'站点开关可能变化，需账户授权。':'查看公开文档或独立连通性记录。'}收录日期为 2026 年 12 月 26 日。</p>
 ${act('proof:'+s.id,(s.score?'查看评分来源':s.claimURL?'查看使用教程':s.group==='sign'?'查看签到来源':'查看收录来源')+icons.ExternalLink,'link')}
 ${act('join:'+s.id,s.claimURL?'前往官网获取 Key':'去官网注册或登录','wide tint','ArrowUpRight')}${act('connect:'+s.id,'我有 Key，直接接入','wide solid','KeyRound')}`)
}
function infoLine(label,value,action,ic='Copy'){
 return `<div class="line row"><small>${label}</small><b class="grow">${html(value)}</b>${action?icon(action,ic,'打开或复制','mute'):''}</div>`
}
function nameplate(c){
 return `<button class="identity" data-act="detail:${c.id}">${logo(siteBy(c.site)||byURL(c.url)||c)}<span class="grow"><b>${html(c.name)}</b><small>${html(host(c.url))} </small></span></button>`
}
const spend=d=>d?.spend||d?.delta;
function costTitle(d){return d?.spend?.partial?'今日日志小计':d?.spend?'今日'+d.spend.scope+'消耗':d?.delta?'自 '+time(d.delta.from).slice(-5)+' 起':'今日消耗'}
function walletTitle(c){if(c.wallet&&c.billError)return c.wallet.scope==='密钥'?'上次密钥额度':c.wallet.scope==='订阅'?'上次订阅剩余':'上次余额';if(c.hold?.origin==='gateway'&&c.wallet&&!emptyCredit(c.wallet))return c.wallet.scope==='密钥'?'上次密钥额度':'上次余额';return c.wallet?.scope==='密钥'?'密钥额度':c.wallet?.scope==='订阅'?'订阅剩余':c.wallet?.scope==='兼容计费'?'兼容额度':'账户余额'}
function figures(c){
 const d=c.days?.[day()],n=visibleIDs(c).length;
 return `<div class="figs"><div><small>${walletTitle(c)}</small><b>${amount(c.wallet)}</b></div><div><small>${costTitle(d)}</small><b>${amount(spend(d))}</b></div><button data-act="models:${c.id}"><small>模型 ${icons.ChevronRight}</small><b>${n||(busy.has(c.id)?'…':c.modelError?'查看':c.modelTime?0:'—')}</b></button></div>`
}
const todayStat=(d=day(),arr=state.channels)=>{
 let hits=0,local=0,unknown=0;for(const c of arr){const t=c.days?.[d];hits+=t?.hits||0;local+=t?.local||0;unknown+=t?.unknown||0}
 return {hits,local,unknown}
};
function dateBack(step){let d=new Date();d.setDate(d.getDate()-step);return day(d)}
const blankSite=()=>empty('还没有接入站点','去广场选择站点，粘贴密钥后自动同步。',act('go:0','浏览 '+catalog.length+' 家站点','solid','Compass'));
function poolNote(c){
 const why=poolReason(c);
 if(c.oldURL)return '请更新接入地址';
 if(!c.enabled)return '账号已暂停，手动启用后才会参与调度。';
 if(c.authBlock)return '上游未接受密钥。请更新 Key，或同步后重新验证。';
 if(why==='额度不足'){
  if(c.hold?.scope==='key'||emptyCredit(c.funds?.key))return '当前 Key 已无可用额度。恢复密钥额度并同步后，自动入池。';
  return '已跳过此账号。签到或充值后查到可用额度时，自动入池。'
 }
 if(c.until>Date.now())return why+'至 '+time(c.until)+'，到期自动重试。';
 if(why)return c.emptyModels?'本次返回空列表，旧模型仅保留供查看。':'获取到模型后会自动入池。';
 if(c.billError)return '模型可参与路由，本次未确认可用余额。';
 return c.restored?'额度已恢复 · '+time(c.restored):'已加入账号池，自动参与匹配模型的路由。'
}
function autoWidget(){
 const n=state.channels.filter(authorizedDaily).length;
 const desc=state.autoSign?(scheduleAvailable===false?'未能安排后台任务，打开应用时补查':n?n+' 个账号已授权'+(state.sweepAt?' · '+when(state.sweepAt)+' 检查':' · 运行时定时检查'):'在站点详情中授权后自动执行'):'仅在手动点击时签到';
 return `<div class="box autoLine row"><div class="grow"><b>每日自动签到</b><small>${desc}</small></div>${act('autoDaily',state.autoSign?'已开启':'已关闭',state.autoSign?'positive':'pale')}</div>`
}
function poolActivity(){
 const x=state.logs.find(r=>r.path&&r.attempts?.length>1);
 const label=online?'本机网关运行中':'启用网关让客户端自动换号';
 if(!x)return `<div class="box routeInfo">${act('go:4',icons.Network+'<span class="grow">'+label+'</span>'+icons.ChevronRight,'wide')}</div>`;
 return `<div class="box routeInfo">${act('log:'+state.logs.indexOf(x),icons.Network+'<span class="grow"><small>最近切换 · '+time(x.time)+'</small><b>'+x.attempts.map(a=>html(a.name)).join(' → ')+'</b></span>'+tag(good(x.code)?'成功':'失败',good(x.code)?'mint':'red')+icons.ChevronRight,'wide')}</div>`
}
function accountCard(c){
 const processing=busy.has(c.id);
 const label=signLabel(c);
 return `<article class="box site"><div class="row">${nameplate(c)}${tag((c.hold?.scope==='key'&&poolReason(c)==='额度不足'?'Key 额度不足':poolReason(c))||'可用',poolReason(c)?'amber':'mint')}${icon('more:'+c.id,'Ellipsis','更多操作','mute')}</div>
 ${figures(c)}${modelPreview(c)}
 ${c.billError||c.modelError?`<button class="warn" data-act="detail:${c.id}">${icons.AlertCircle}<span>${html(c.billError?'余额 · '+c.billError:'模型 · '+c.modelError)}${c.wallet&&c.billError?'，显示旧值':''}</span>${icons.ChevronRight}</button>`:''}
 <div class="row site-actions"><small>${processing?'同步中…':when(c.refreshed)}</small><div class="actions">${act('sync:'+c.id,'同步','bare',spin(processing))}${act('sign:'+c.id,label,label==='已签到'?'positive':'tint')}</div></div></article>`
}
function progress(label){return bulk?(bulk.sign?'签到 ':'同步 ')+bulk.done+'/'+bulk.total:label}
function accounts(){
 const arr=state.channels,n=arr.length,t=todayStat(),models=new Set(arr.filter(active).flatMap(c=>c.models).filter(m=>!m.includes('*'))).size;
 return title('账号池',act('refresh',progress('全部同步'),'link',spin(!!bulk)))+
 (n?`<div class="hero accountHero"><div class="row"><span>${icons.Layers} ${arr.filter(active).length} / ${n} 个可用</span>${act('go:2',arr.filter(pendingSign).length+' 个待签'+icons.ChevronRight,'glass')}</div>
 <small>今日网关 Token ${t.unknown?'· 部分未返回':''}</small><strong>${t.unknown&&t.unknown===t.hits?'—':fmt(t.local)}</strong>
 <div>${t.hits} 次请求 <i></i> ${models} 个可路由模型</div></div>
 ${poolActivity()}
 <div class="actions shortcuts">${act('batchSign',progress('一键签到'),'tint','CalendarCheck')}${act('allModels','全部模型','tint','Boxes')}${act('go:4','本机网关','tint','Network')}</div>
 ${n>3?search('account-search',myQuery,'搜索已接入的账户、域名或模型'):''}
 <div id="mine">${accountList()}</div>`:blankSite())
}
function accountList(){
 const q=state.channels.length>3?myQuery.toLowerCase().trim():'';
 return state.channels.filter(c=>!q||[c.name,c.url,...visibleIDs(c)].join(' ').toLowerCase().includes(q)).map(accountCard).join('')||empty('未找到符合条件的账户')
}
function signatures(){
 const arr=state.channels.filter(c=>c.enabled),done=arr.filter(c=>c.checked===day()).length,ready=arr.filter(pendingSign).length;
 const entries=arr.filter(c=>signFilter==='all'||(signFilter==='ready'?pendingSign(c):signFilter==='done'?c.checked===day():!pendingSign(c)&&c.checked!==day()));
 return title('每日签到',act('signup','找签到站'+icons.ArrowUpRight,'link'))+
 `<div class="hero signHero"><div class="row"><div><small>${day()} · 今日已签</small><strong>${done}<em> / ${arr.length}</em></strong></div><div class="dateTile">${icons.CalendarCheck2}</div></div>
 ${act('batchSign',progress('一键签到 · '+ready+' 个就绪'),'white wide','Zap')}</div>
 ${autoWidget()}<p>每天先查询再签到，随后刷新额度。标记为官网签到的站点请手动领取。需要验证码时请到官网完成。最小化到托盘后仍会检查，退出后下次打开补查。</p>
 <div class="strip">${Object.entries({all:'全部',ready:'待签到',todo:'待处理',done:'已签'}).map(([k,v])=>act('sgfilter:'+k,v,signFilter===k?'on':'')).join('')}</div>`+
 (entries.map(c=>`<div class="box site"><div class="row">${nameplate(c)}${act('sign:'+c.id,busy.has(c.id)?'处理中':signLabel(c),c.checked===day()?'positive':'tint')}</div>${c.signError&&c.checked!==day()?`<p class="warning">${html(c.signError)}</p>`:''}</div>`).join('')||(arr.length?empty('当前分类没有账户'):blankSite()))
}
function usagePage(){
 const k=dateBack(histStep),a=todayStat(k),num=[...Array(7)].map((_,i)=>todayStat(dateBack(6-i+Math.floor(histStep/7)*7)).local),max=Math.max(1,...num);
 const chart=num.map((n,i)=>{
  const j=6-i+Math.floor(histStep/7)*7;
  return act('date:'+j,`<i style="height:${n?Math.max(5,62*n/max):2}px"></i><small>${j===0?'今天':dateBack(j).slice(5).replace('-','/')}</small>`,histStep===j?'selected':'')
 }).join('');
 return title('每日用量',act('logs','请求日志'+icons.ChevronRight,'link'))+
 `<div class="box"><div class="row">${icon('older','ChevronLeft','前一天','pale')}<b>${k}</b>${icon('newer','ChevronRight','后一天','pale')}</div><div class="stats"><div><small>网关 Token</small><b>${a.unknown&&a.unknown===a.hits?'—':fmt(a.local)}</b></div><div><small>网关请求</small><b>${a.hits}</b></div><div><small>未返回用量</small><b>${a.unknown}</b></div></div>
 <div class="chart">${chart}</div></div>
 ${section('按站点查看',act('usageHelp','统计口径'+icons.CircleHelp,'link'))}`+
 (state.channels.map(c=>{
  const d=c.days?.[k],m=spend(d);
  return `<article class="box"><div class="row">${nameplate(c)}<div class="right"><b>${amount(m)}</b><small>${d?.spend?.partial?'日志小计 · '+d.calls+' 条':d?.spend?d.spend.scope+'消耗':d?.delta?'从 '+time(d.delta.from).slice(-5)+' 起':'无站点账单'}</small></div></div>
  <div class="line row"><small>本机 ${d?.hits||0} 次 · ${d?.unknown&&d.unknown===d.hits?'—':fmt(d?.local||0)} Token</small><small>${d?.remote!=null?(d.spend?.partial?'日志小计 ':'站点 ')+fmt(d.remote)+' Token':d?.spend?'同步于 '+time(d.spend.at).slice(-5):''}</small></div></article>`
 }).join('')||blankSite())
}
function gatewayPage(){
 return `<div class="row"><h2>本机网关</h2>${act('toggle',online?'暂停服务':'启动服务',online?'positive':'solid','Power')}</div>
 <div class="box gateway"><div class="row"><span class="indicator ${online?'active':''}"></span><b class="grow">${endpoint}</b>${icon('url','Copy','复制网关地址','tint')}</div>
 <small>${online?'正在运行':'服务已暂停'} · 仅本机访问 · ${state.channels.filter(active).length} 个可用账户</small></div>
 <div class="strip">${['密钥','路由','日志'].map((s,i)=>act('gateway:'+i,s,gatewayTab===i?'on':'')).join('')}</div>${[access,routes,logs][gatewayTab]()}`
}
function details(c){
 const s=profile(c),d=c.days?.[day()],plan=signPlan(c);
 openSheet(html(c.name),`<div class="row"><small>${html(host(c.url))}</small>${tag(busy.has(c.id)?'同步中…':labelSite(c),'violet')}</div>
 ${figures(c)}${modelPreview(c)}
 ${s.id==='openminds'?'<p>使用 Codex 时，优先选择 Responses 协议。</p>':''}
 ${c.billError&&s.kind==='auto'?act('balanceMode:'+c.id,'选择余额接口','wide soft','Settings2'):''}
 <div class="notice poolNotice">${icons.Network}<span>${html(poolNote(c))}</span></div>
 ${c.wallet?`<p>${html(c.wallet.scope)}余额更新于 ${time(c.wallet.at)}${c.wallet.unlimited?'。当前额度未设上限，其他限制仍可能生效。':''}</p>`:''}
 ${c.billError||c.modelError||c.authError||c.signError?`<div class="notice">${[['余额',c.billError],['模型',c.modelError],['账户',c.authError],['签到',c.signError]].filter(([t,v])=>v).map(([t,v])=>'<div>'+t+' · '+html(v)+'</div>').join('')}</div>`:''}
 ${infoLine('当日网关',`${d?.hits||0} 次 · ${d?.unknown&&d.unknown===d.hits?'—':fmt(d?.local||0)} Token`)}
 ${d?.remote!=null?infoLine(d.spend?.partial?'日志小计':'站点统计',fmt(d.remote)+' Token'):''}
 ${d?.spend?.partial?'<p>站点仅返回近期日志，当前按今日可见的 '+d.calls+' 条密钥调用汇总，可能少于全天消耗。</p>':''}
 ${d?.spend?infoLine('用量更新',when(d.spend.at)):''}
 ${infoLine('上游地址',c.url,'copyBase:'+c.id)}
 ${infoLine(c.modelTime?'模型更新':'模型查询',when(c.modelTime||c.modelAttempt)+(c.modelTime&&c.ping?' · '+c.ping+' ms':''),'models:'+c.id,'ChevronRight')}
 <div class="pair">${act('sync:'+c.id,'立即同步','tint',spin(busy.has(c.id)))}${act('sign:'+c.id,signLabel(c),'tint','CalendarCheck')}</div>
 ${plan&&!s.manualClaim&&c.account?act('oneDaily:'+c.id,'此账号自动签到 · '+(c.daily===false?'已关闭':state.autoSign?'已开启':'总开关已关'),'wide soft','CalendarCheck'):''}
 ${s.claimURL?act('claimPage:'+s.id,(s.manualClaim?'官网签到':'官网领取')+' · '+(c.checked===day()&&c.receipt?.at===day()?'今日已领 '+fmt(c.receipt.n)+' 额度':'查看福利'),'wide soft','ExternalLink'):''}
 ${authAllowed(c)?act('auth:'+c.id,(c.account?'管理账户授权':'授权查询'+(plan&&!s.manualClaim?'与签到':''))+icons.ChevronRight,'wide soft','Shield'):''}
 ${act('official:'+c.id,'打开站点官网','wide soft','Globe')}${act('edit:'+c.id,'编辑接入设置','wide soft','Pencil')}
 `,'detail',c.id)
}
function authAllowed(c){return ['auto','new','sub','yi','comet','dmx'].includes(profile(c).kind)}
function showAuth(c){
 const kind=profile(c).kind,sub=kind==='sub'&&c.protocol!=='new'||c.protocol==='sub',comet=kind==='comet',apiyi=kind==='yi';
 const how=comet?'在官网个人设置中创建带 usage:read 权限的访问令牌。':apiyi?'在个人中心创建以 nap_ 开头的个人访问令牌。':sub?'使用站点向本人提供的账户访问令牌。若只支持网页登录，请到官网完成签到。':'在官网的个人设置或安全设置里生成本人账户访问令牌。旧版站点还需要用户 ID。';
 openSheet('账户授权',`<p>${state.autoSign&&signPlan(c)&&!profile(c).manualClaim&&c.daily!==false?'授权后将每天自动签到，可在签到页关闭。':''}${how} ${signPlan(c)&&!c.status?.sign&&profile(c).group!=='sign'?'本站签到能力待验证。':''}不要输入密码、Cookie 或其他站点的密钥。</p>
 <div class="notice">${icons.LockKeyhole} 令牌只发往 <b>${html(host(accountOrigin(c)))}</b>，保存在本机加密存储中。</div>
 ${act('portal:'+c.id,'去官网获取授权'+icons.ExternalLink,'link padded')}
 <form autocomplete="off" id="auth" data-id="${c.id}">${input('account','账户访问令牌','',c.account?'placeholder="已保存，留空不替换"':'required placeholder="粘贴账户访问令牌"','password')}
 ${sub||comet||apiyi?'':input('uid','用户 ID'+(kind==='dmx'?'':'（按站点要求）'),c.uid||'','inputmode="numeric" pattern="[0-9]*" '+(kind==='dmx'?'required':''))}
 ${submit('保存并验证')}</form>${c.account?act('revoke:'+c.id,'移除本机授权','danger wide'):''}`)
}
function visibleIDs(c){
 return [...new Set([...c.models,...(c.available||[]),...Object.keys(c.map||{})])].filter(m=>!m.includes('*'))
}
function modelPreview(c){
 const ids=visibleIDs(c);
 if(!ids.length&&(!c.modelError||busy.has(c.id)))return '';
 const prefix=c.modelMode==='manual'?'手动':c.modelError&&ids.length?'上次':'';
 const names=ids.length?ids.slice(0,2).map(m=>'<span>'+html(m)+'</span>').join('')+(ids.length>2?'<small>+'+(ids.length-2)+'</small>':''):'<span>未读到模型，查看或手动设置</span>';
 return act('models:'+c.id,icons.Boxes+(prefix?'<small>'+prefix+'</small>':'')+names+icons.ChevronRight,'modelPeek')
}
function modelSheet(c){
 openSheet('模型列表','<div id="modelState"></div>'+search('model-query','','搜索名称或站点，点击复制模型 ID')+'<div id="models"></div><div id="modelActions"></div>','models',c?.id||'');
 $('#model-query').addEventListener('input',fillModelSheet);fillModelSheet()
}
function fillModelSheet(){
 if(sheetName!=='models'||!$('#model-query'))return;
 const c=findChannel(sheetId),items=c?[c]:state.channels,map=new Map();
 const y=$('#sheet').scrollTop;
 for(const a of items){
  const reason=poolReason(a),manual=a.modelMode==='manual',picked=new Set(a.models);
  for(const m of visibleIDs(a)){
   const alias=Object.prototype.hasOwnProperty.call(a.map,m);
   const inUse=picked.has(m)||alias||(manual&&canServe(a,m));
   const scope=alias?'映射':manual&&inUse?'手动':a.modelError?'上次读取':'已读取';
   const route=reason||(!inUse?'未选用':'');
   const label=a.name+' · '+scope+(route?' · '+route:'');
   if(!map.has(m))map.set(m,[]);
   map.get(m).push(label)
  }
 }
 const q=$('#model-query').value.trim().toLowerCase(),rows=[...map].filter(([m,n])=>!q||(m+' '+n.join(' ')).toLowerCase().includes(q)).sort((a,b)=>a[0].localeCompare(b[0]));
 $('#sheet h2').textContent=(c?'模型列表':'全部模型')+' · '+map.size;
 const processing=items.some(a=>busy.has(a.id));
 $('#modelState').innerHTML=c?'<p>'+html(c.name)+' · '+(c.modelMode==='manual'?'手动指定':'自动读取')+(c.modelTime?' · '+when(c.modelTime):'')+(processing?' · 同步中…':'')+'</p>'+(c.modelError?'<div class="notice">'+html(c.modelError)+(c.available?.length?'。保留上次读取结果。':'')+'</div>':''):'<p>包含暂不可调度的账号。点击模型可复制 ID。</p>';
 const emptyText=q?'没有符合条件的模型':processing?'正在读取模型…':c?'暂未读取到模型。可到官网确认该 Key 所在分组，或手动指定模型 ID。':'还没有模型，请在账号池同步站点。';
 $('#models').innerHTML=rows.map(([m,v])=>'<button class="line model" data-act="copyModel"><span class="grow"><b>'+html(m)+'</b><small>'+html(v.join(' / '))+'</small></span>'+icons.Copy+'</button>').join('')||'<p>'+emptyText+'</p>';
 let action='';
 if(c){
  const suggestions=!q&&!map.size&&!processing?suggestedModels(c):[];
  if(suggestions.length)action='<div class="notice">参考模型 · 当前 Key 未验证<br>点选后可编辑，保存后才会加入账号池。<div class="modelHints">'+suggestions.map(m=>act('hintModel:'+c.id,html(m),'hintID')).join('')+'</div></div>';
  action+=act('sync:'+c.id,processing?'同步中…':'重新同步模型','wide tint',spin(processing))+act('manualModels:'+c.id,c.modelMode==='manual'?'编辑手动模型或恢复自动':'手动指定模型','wide soft','Pencil')
 }
 $('#modelActions').innerHTML=action;
 $('#sheet').scrollTop=y
}

function balanceSelector(c){
 if(c&&profile(c).kind!=='auto')return '';
 const labels={auto:'自动识别',new:'New API · 密钥额度',sub:'Sub2API · 用量与余额',panel:'兼容计费 · 订阅与用量'};
 return '<label>Key 余额接口（按站点文档选择）<select name="balanceMode">'+Object.entries(labels).map(([v,t])=>'<option value="'+v+'"'+(c?.balanceMode===v?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'
}
function connect(s,c){
 const id=c?.id||'',url=c?.oldURL||c?.url||s?.base||'',manual=c?.modelMode==='manual',name=c?.name||s?.name||'';
 openSheet(c?'编辑站点':s?'接入 '+html(s.name):'快速接入',`
 ${s&&!c?`<div class="sourceCard"><div class="row">${logo(s)}<div class="grow"><b>${html(s.name)}</b><small>${host(s.web)}</small></div>${act('join:'+s.id,(s.claimURL?'取 Key':'官网注册')+icons.ArrowUpRight,'link')}</div>${benefitStrip(s,false)}</div>`:''}
 ${!c&&s?.claimURL?publicSiteNotice(s)+act('claimPage:'+s.id,s.manualClaim?'先到官网签到':'前往官网领取额度','link','CalendarCheck'):''}
 ${!c&&s?.id==='or'?act('routerAuth','用 OpenRouter 登录并加入账号池','wide tint','ArrowUpRight')+'<p class="small">授权成功后自动接入，也可以在下方填写 API Key。</p>':''}
 <form autocomplete="off" id="connect" data-id="${id}" data-site="${s?.id||''}">
 ${input('url','OpenAI 地址',url,'required placeholder="https://example.com/v1" autocapitalize="none"')}
 ${input('key','API Key','',(c?'placeholder="留空保留原 Key"':'required placeholder="粘贴该站点的 API Key"')+' spellcheck="false" autocapitalize="none"','password')}
 <div class="hint" id="target"></div>
 <details><summary>高级设置 <small>模型默认自动获取</small></summary>
 ${input('name','账户备注',name,'maxlength="40" placeholder="默认使用站名"')}
 <div class="grid">${num('priority','优先级',c?.priority??1,1,999)}${num('weight','权重',c?.weight??10,1,1000)}${num('timeout','超时 / 秒',c?.timeout??30,3,180)}</div>
 ${input('manual','仅使用指定模型（选填）',manual?c.models.join(', '):'','placeholder="留空自动读取，多个名称用逗号分隔"')}
 ${!s||s.kind==='auto'?balanceSelector(c):''}
 <label>模型映射（选填）<textarea name="map" placeholder="每行一条，对外名称=上游模型">${html(Object.entries(c?.map||{}).map(e=>e.join('=')).join('\n'))}</textarea></label></details>
 ${submit(c?'保存并重新同步':'加入账号池并同步')}</form>
 ${c?act('del:'+id,'移除站点','wide danger'):act('import','一次导入多个站点','link wide','ClipboardPaste')}
 <p class="small">接入后，网关可将匹配的请求转给此站点。余额或签到需要额外权限时，可在详情里授权。</p>`);
 function hint(){let el=$('#target');try{const base=cleanURL($('#connect [name=url]').value);
 el.textContent='密钥接收方 · '+host(base);if(url&&new URL(url).origin!==new URL(base).origin)el.textContent+='（已更换域名，请重新输入密钥）'
 }catch{el.textContent='请核对站点提供的 HTTPS 接口地址'}}
 const field=$('#connect [name=url]');let previous=field.value;
 field.addEventListener('input',()=>{if(previous&&previous!==field.value)$('#connect [name=key]').value='';previous=field.value;hint()});hint()
}
function channelFrom(d,c,site){
 const url=cleanURL(d.url),s=byURL(url),changed=c&&(!!c.oldURL||url!==cleanURL(c.url));
 if(new URL(url).hostname==='compute.sinanlab.com')throw Error('司南是查价目录，请填写实际中转站的 API 地址');
 const key=d.key?apiSecret(d.key):changed?'':c?.key;
 if(!key)throw Error('请填写此地址对应的密钥');
 if(state.channels.some(x=>x!==c&&cleanURL(x.url)===url&&x.key===key))throw Error('这个地址和密钥已经接入');
 const reset=changed||c&&c.key!==key;
 let name=d.name&&(!changed||d.name!==c.name)?d.name:s?.name||host(url);
 if(!c&&(!d.name||d.name===s?.name)){
  const baseName=name;let n=1;
  while([...state.channels,...staged].some(x=>x.name===name))name=baseName+' · '+(++n)
 }
 const map=Object.create(null);
 for(const line of (d.map||'').split('\n').filter(l=>l.trim())){const [a,b,...extra]=line.split('=').map(v=>v.trim());if(!a||!b||extra.length||a.includes('*'))throw Error('模型映射应为 对外名称=上游模型');map[a]=b}
 const manual=[...new Set((d.manual||'').split(/[,，\n]/).map(x=>x.trim()).filter(Boolean))];
 const base=reset?{}:c||{};
 const obj={...base,id:c?.id||rnd(),site:s?.id||'',url,key,name,enabled:c?.enabled??true,priority:+d.priority||1,weight:+d.weight||10,timeout:+d.timeout||30,uid:base.uid||'',account:base.account||'',modelMode:manual.length?'manual':'auto',models:manual.length?manual:base.emptyModels?[]:base.available||[],days:base.days||{},map};
 if((!s||s.kind==='auto')&&['new','sub','panel'].includes(d.balanceMode))obj.balanceMode=d.balanceMode;
 else delete obj.balanceMode;
 if(obj.balanceMode!==base.balanceMode)delete obj.protocol;
 if(c&&reset)obj.days=Object.fromEntries(Object.entries(c.days||{}).map(([k,{hits,local,unknown}])=>[k,{hits,local,unknown}]));
 return obj
}
let staged=[];
function importForm(){
 openSheet('批量接入',`<form id="import"><label>每行一个地址和密钥<textarea name="list" class="large" spellcheck="false" autocomplete="off" autocapitalize="none" required placeholder="https://站点A/v1  sk-…&#10;https://站点B/v1  sk-…"></textarea></label>
 <p>也可将地址和密钥分成相邻两行。下一步先核对域名，确认前不会发送请求。</p>${submit('检查并预览')}</form>`,'import')
}
function stage(list){
 const seen=new Set(),arr=[];
 const rows=list.trim().split('\n').map(x=>x.trim()).filter(Boolean);
 for(let i=0;i<rows.length;i++){
  let [url,key,...more]=rows[i].split(/[\s,，|]+/);
  if(!key&&rows[i+1]&&!rows[i+1].includes('://'))key=rows[++i];
  if(!key||more.length||!/^https:\/\//i.test(url))throw Error('第 '+(i+1)+' 行需要一个 HTTPS 地址和 Key');
  const c=channelFrom({url,key});if(arr.some(a=>a.name===c.name))c.name+=' · '+(arr.length+1);if(seen.has(c.key))throw Error('检测到重复 Key，请分别使用各站自己的密钥');
  seen.add(c.key);arr.push(c)
 }
 if(!arr.length||arr.length>60)throw Error('每次可以导入 1–60 个账户');
 staged=arr;openSheet('确认 '+arr.length+' 个账户',`<p>请逐项核对密钥接收方。确认后将分别访问以下地址。</p>`+arr.map(c=>infoLine(c.site?'已识别':'自定义',c.url+' · '+(c.key.length>=12?'••••'+html(c.key.slice(-4)):'••••'))).join('')+act('accept','确认并同步','solid wide'),'stage')
}
function more(c){
 openSheet(html(c.name),[...[[`detail:${c.id}`,'站点详情','Wallet'],[`models:${c.id}`,'可用模型','Boxes'],[`edit:${c.id}`,'编辑接入设置','Pencil'],...(authAllowed(c)?[[`auth:${c.id}`,'账户授权','Shield']]:[]),[`enable:${c.id}`,c.enabled?'暂停账户':'启用账户','Power'],[`official:${c.id}`,'前往官网','ExternalLink'],[`del:${c.id}`,'移除站点','Trash2']]].map(([k,t,i])=>act(k,t,k.startsWith('del')?'line full danger':'line full',i)).join(''))
}
function sitePortal(c){
 const s=profile(c);
 if(s.kind==='yi')return openExternal(s.web+'/account/profile');
 if(c.protocol!=='sub'&&(['new','dmx'].includes(s.kind)||c.status?.style==='new'))return openExternal(accountOrigin(c)+'/console/personal');
 openExternal(s.web)
}
function settings(){
 openSheet('设置与帮助',`<div class="row"><h3>自动同步</h3>${act('autosync',state.autoSync?'已开启':'已关闭',state.autoSync?'positive':'pale')}</div>
 <p>首次接入立即获取模型与余额。开启后，打开应用或回到前台时更新过期数据，运行时每 15 分钟复查。</p>${autoWidget()}<p>每天仅为已授权的账号签到。最小化后仍会检查，退出后任务暂停。可在账号详情中单独关闭。</p>
 ${act('source','广场收录标准'+icons.ChevronRight,'line full','BookOpen')}
 ${act('usageHelp','用量如何统计'+icons.ChevronRight,'line full','ChartColumn')}
 ${act('gatewayHelp','如何使用本机网关'+icons.ChevronRight,'line full','Network')}
 ${act('import','批量导入'+icons.ChevronRight,'line full','ClipboardPaste')}
 <h3 class="spaced">存储与隐私</h3><p>凭据由当前 Windows 用户的 DPAPI 加密保存。官网使用外部浏览器打开，应用不会读取浏览器 Cookie。分享前请遮住密钥和个人信息。删除程序不会清除账号，数据位于 %LOCALAPPDATA%\\AlAPIHub\\Desktop。</p><small>AlAPI Hub 2.1.2 · Windows x64</small>`)
}
function guide(t){
 if(t==='source')openSheet('站点如何收录',`<p>2026 年 12 月 26 日整理。官网链接不含推广码，站点安全与后续服务不由本应用担保。只使用该站自己签发的 Key。</p>
 <h3>注册有礼 · 领取条件</h3><p>收录新账号赠额及需要绑手机、填邀请码或进群申请的试用福利。官方资料排在前面，社区记录需自行核实。仅有签到、首充或长期免费模型的站点不列入此筛选。注册赠额未核实的站点仍可能有活动。</p>
 <p>福利随版本收录，点开福利可查看来源及整理日期。赠额仅供参考，不计入余额，不参与账号切换。不同站点的积分、额度和调用次数分别展示。</p>
 <h3>好评 · 用户评价</h3><p>公开对比页中评分至少 4.0 / 5 且至少有两条评价的 16 家候选，有公开在线率的候选均达到 90%，无数据的单独标注并排在最后。同组优先展示评价多的站。评分和在线率来自同一第三方页面，样本量有限，未独立审计。</p>
 <h3>可签到 · 有公开记录</h3><p>收录有公开签到或领取记录的 18 家站点，贾维斯需前往官网签到，消息可能过时。具体开关、验证要求和注册条件以站点当日返回为准。</p>
 <h3>常用 · 多模型平台</h3><p>按接入文档和公开监测收录 12 家平台，连通记录不等同用户评分。点击站名可查看原始来源和接口。</p>
 ${act('group:sign','查看签到站点','wide solid','CalendarCheck')}`);
 if(t==='usageHelp')openSheet('用量统计口径',`<h3>站点账单</h3><p>优先读取上游当日消费，按账户、订阅或当前 Key 标明范围。站点只返回最近部分记录时，标为“日志小计”，可能少于全天消耗。各平台结算时区可能不同。只有累计消费时，显示从当日首次成功同步起的增量。余额变动不作为消费，充值和签到不会冲减用量。</p>
 <h3>本机网关</h3><p>按电脑本地日期记录通过本应用成功转发的请求和上游返回的 Token。未返回用量的请求单独列出。这里不含直接在其他客户端调用上游的请求。</p>
 <h3>历史数据</h3><p>每个账户保留最近 90 个记录日。站点未提供的数据用横线表示，历史账单只反映当天最后同步时的结果。不同币种、站点额度和 Token 分开显示。</p>`);
 if(t==='gatewayHelp')openSheet('使用本机网关','<p>接入站点后，进入网关页，启动服务并生成网关密钥。在这台电脑的聊天客户端中填写下方地址和新密钥。</p><div class="code">'+endpoint+'</div><p>支持模型列表、Chat Completions、Responses 与 SSE。账号池会跳过已知零额度的账号。额度用尽、网络异常或限流时自动尝试下一个支持相同模型的账号。已开始输出时不重发。请求体需带 Content-Length，最大 4 MiB。最小化后网关仍在运行，关闭程序会停止服务。</p>'+act('go:4','打开网关','wide solid'))
}
async function connectAndRun(obj,old){
 if(old&&busy.has(old.id))return toast('正在同步，请稍后保存');
 const before=state.channels;state.channels=old?before.map(x=>x===old?obj:x):[obj,...before];
 if(!save()){state.channels=before;return}
 myQuery='';go(1);const task=run(obj,'manual');refreshUI();const result=await task;if(page===1&&$('#shade').hidden)toast(result)
}
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),id=f.dataset.id,c=findChannel(id);
 for(const k in d)d[k]=d[k].trim();
 try{
  if('name' in d&&!d.name&&f.id!=='connect')return toast('请输入名称');
  if(f.id==='connect'){
   const item=channelFrom(d,c,siteBy(f.dataset.site));
   if(c&&c.account&&(item.key!==c.key||item.url!==c.url)&&!f.dataset.warn){
    f.dataset.warn='1';return toast('更改密钥或地址会重置旧授权和站点账单，再按一次确认')
   }
   await connectAndRun(item,c)
  }else if(f.id==='import')stage(d.list);
  else if(f.id==='auth'){
   const value=d.account?apiSecret(d.account):c.account;
   if(!value||value===c.key)throw Error('请使用独立的账户访问令牌');
   const uid=d.uid||'';
   const next={...c,account:value,uid,authError:'',signError:''};delete next.autoCheck;
   if(c.account&&(c.account!==value||c.uid!==uid)){
    next.checked=null;delete next.receipt;delete next.wallet;delete next.funds;delete next.hold;delete next.autoPosted;next.days=Object.fromEntries(Object.entries(c.days||{}).map(([k,{hits,local,unknown}])=>[k,{hits,local,unknown}]))
   }
   await connectAndRun(next,c);if(state.channels.includes(next)&&authorizedDaily(next))await dailySweep();
   if(next.authError&&page===1&&$('#shade').hidden)details(next)
  }else await legacyForm(f,d,id)
 }catch(err){toast(err.message||'无法保存，请检查输入')}
});
document.addEventListener('input',e=>{
 if(e.target.id==='site-search'){searchText=e.target.value;$('#directory').innerHTML=siteList()}
 if(e.target.id==='account-search'){myQuery=e.target.value;$('#mine').innerHTML=accountList()}
});
document.addEventListener('click',async e=>{
 if(e.target.id==='shade')return closeSheet();
 const b=e.target.closest('[data-act]');if(!b||b.disabled)return;
 const [a,id]=b.dataset.act.split(':'),c=findChannel(id),s=siteBy(id),k=state.keys.find(x=>x.id===id);
 try{switch(a){
  case 'go':go(+id);break;
  case 'close':closeSheet();break;
  case 'install':native?.install();break;
  case 'settings':settings();break;
  case 'autoDaily':{
   const sheet=!$('#shade').hidden,old=state.autoSign;state.autoSign=!old;
   if(!save()){state.autoSign=old;break}
   if(sheet)settings();else render();
   toast(state.autoSign?'已开启每日自动签到':'已关闭自动签到');
   if(state.autoSign)await dailySweep();break
  }
  case 'oneDaily':c.daily=c.daily===false;if(save()){details(c);if(c.daily&&state.autoSign)await dailySweep()}break;
  case 'autosync':state.autoSync=!state.autoSync;save();settings();break;
  case 'source':case 'usageHelp':case 'gatewayHelp':guide(a);break;
  case 'quick':connect();break;
  case 'connect':connect(s);break;
  case 'edit':connect(siteBy(c.site),c);break;
  case 'signup':segment='sign';searchText='';go(0);break;
  case 'group':closeSheet();segment=id;render();break;
  case 'join':if(!document.querySelector('#connect')&&!state.channels.some(x=>x.url===s.base))connect(s);openExternal(s.join);break;
  case 'routerAuth':await routerLogin();break;
  case 'web':openExternal(s.web);break;
  case 'info':siteInfo(s);break;
  case 'proof':openExternal(s.source);break;
  case 'rules':if(s.rules)openExternal(s.rules);break;
  case 'claimPage':showClaimPage(s);break;
  case 'sinan':sinanSheet();break;
  case 'sinanReload':await sinanLoad();break;
  case 'sinanWeb':openExternal(sinanOrigin+'/sites');break;
  case 'sinanMore':sinanShowMore();break;
  case 'sinanInfo':case 'sinanGo':case 'sinanAdd':sinanAction(a,id);break;
  case 'benefitRef':openExternal(benefitFor(s).link);break;
  case 'benefitOther':if(benefitFor(s).second)openExternal(benefitFor(s).second);break;
  case 'base':copy(s.base);break;
  case 'fav':state.favorites??=[];if(state.favorites.includes(id))state.favorites=state.favorites.filter(x=>x!==id);else state.favorites.push(id);save();$('#directory').innerHTML=siteList();render();break;
  case 'detail':details(c);break;
  case 'more':more(c);break;
  case 'sync':{
   if(busy.has(id))return toast('同步中，请稍候');
   const inModels=sheetName==='models';if(inModels)toast('正在获取模型');
   const task=run(c);refreshUI();const result=await task;
   toast(result);break
  }
  case 'refresh':await batch('manual');break;
  case 'batchSign':if(!state.channels.some(pendingSign)){go(2);toast('暂无可直接签到的站点，请先完成授权或官网验证');break}
   await batch('checkin');break;
  case 'sgfilter':signFilter=id;render();break;
  case 'sign':{
   if(c.checked===day())return toast('今天已签到，无需重复操作');
   const p=profile(c);
   if(p.claimURL&&(p.manualClaim||!c.account||c.signError||c.status?.challenge)){showClaimPage(p,c);break}
   if(!signPlan(c)||c.status?.challenge){openExternal(p.web);break}
   if(!c.account)return showAuth(c);
   if(c.signError){
    openSheet('签到未完成',`<p>${html(c.signError)}</p>`+act('retry:'+id,'重新检查并签到','wide solid')+act('auth:'+id,'更新账户授权','wide soft')+act('official:'+id,'前往官网','wide soft'));break
   }
   const task=run(c,'checkin');refreshUI();toast(await task);break
  }
  case 'retry':closeSheet();toast(await run(c,'checkin'));break;
  case 'copyBase':copy(c.url);break;
  case 'official':openExternal(profile(c).web);break;
  case 'portal':sitePortal(c);break;
  case 'auth':showAuth(c);break;
  case 'revoke':if(busy.has(id))return toast('请等待同步结束');c.account=c.uid=c.authError=c.signError='';delete c.wallet;delete c.checked;delete c.receipt;delete c.autoCheck;delete c.autoPosted;delete c.funds;delete c.hold;
   for(const d of Object.values(c.days||{})){
    if(d.baseline?.sig?.endsWith('|账户')){delete d.baseline;delete d.delta}
    if(d.spend?.scope==='账户'){delete d.spend;delete d.remote;delete d.calls}
   }
   finish('本机授权已移除');break;
  case 'enable':if(c.oldURL)return connect(null,c);c.enabled=!c.enabled;finish();if(c.enabled){await run(c);await dailySweep()}break;
  case 'models':modelSheet(c);break;
  case 'balanceMode':{
   connect(siteBy(c.site),c);$('#connect details').open=true;
   $('#connect [name=balanceMode]')?.scrollIntoView({block:'center'});break
  }
  case 'hintModel':case 'manualModels':{
   const m=a==='hintModel'?b.textContent.trim():'';
   if(m&&!suggestedModels(c).includes(m))break;
   connect(siteBy(c.site),c);
   $('#connect details').open=true;
   const field=$('#connect [name=manual]');
   if(m)field.value=m;
   field.focus();field.scrollIntoView({block:'center'});break
  }
  case 'allModels':modelSheet();break;
  case 'copyModel':copy(b.querySelector('b').textContent);break;
  case 'del':confirmAction('将移除本机的站点密钥、账户授权及该账户的每日用量。','remove:'+id);break;
  case 'remove':if(busy.has(id))return toast('正在同步，请稍后移除');state.channels=state.channels.filter(x=>x.id!==id);for(const r of state.policy.rules)if(r.first===id)r.first='';finish('已移除');break;
  case 'import':importForm();break;
  case 'accept':{
   if(!staged.length)return;
   const items=staged;state.channels.unshift(...items);
   if(!save()){state.channels.splice(0,items.length);return}
   staged=[];myQuery='';go(1);await batch('manual',items,!!bulk);break
  }
  case 'date':histStep=+id;render();break;
  case 'older':histStep=Math.min(histStep+1,89);render();break;
  case 'newer':histStep=Math.max(histStep-1,0);render();break;
  case 'logs':gatewayTab=2;filter='all';go(4);break;
  case 'toggle':toggle();break;
  case 'gateway':gatewayTab=+id;render();break;
  case 'secret':copy(secret);break;
  case 'url':copy(endpoint);break;
  default:await legacyAction(a,id,k)
 }}catch(err){toast(err.message||'操作失败')}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('#shade').hidden){e.preventDefault();closeSheet();return}
 if(!e.ctrlKey||e.altKey||!$('#shade').hidden)return;
 if(e.key.toLowerCase()==='k'){e.preventDefault();if(page!==0)go(0);$('#site-search')?.focus()}
 if(e.key.toLowerCase()==='n'){e.preventDefault();connect()}
 if(/^[1-5]$/.test(e.key)){e.preventDefault();go(Number(e.key)-1)}
});
boot();
if(!locked)updateSchedule();
page=state.channels.length?1:0;
render();
if(!locked&&native){
 setTimeout(window.resumeHub,400);document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.resumeHub()});
 setInterval(()=>{if(!document.hidden&&state.channels.some(c=>c.until&&Date.now()-c.until<61000))refreshUI()},60000)
}
